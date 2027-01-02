(function () {
  "use strict";

  const MANIFEST = "../data/game_hd_assets.json";
  const ASSET_ROOT = "../assets/";
  const CORE_TIMEOUT = 6000;
  const CORE_DEADLINE = 10000;
  const HD_TIMEOUT = 15000;
  const BG_CONCURRENCY = 2;

  let mapping = new Map();
  let reverse = new Map();
  let manifestPromise = null;
  const ready = new Set();
  const failed = new Set();
  const dimensions = new Map();
  const retained = new Map();
  const failures = [];
  const listeners = new Set();
  const inflight = new Map();
  let coreCache = [];
  let lastCore = null;
  let generation = 0;
  let bg = null;
  let scheduled = false;

  try { if (window.performance && performance.setResourceTimingBufferSize) performance.setResourceTimingBufferSize(5000); } catch (_) {}

  const assetUrl = (key) => ASSET_ROOT + key.slice("assets/".length);

  function keyOf(url) {
    if (!url || typeof url !== "string") return "";
    if (/^(data:|blob:|#)/i.test(url)) return "";
    let p = url.split("#")[0].split("?")[0];
    try {
      const base = new URL(ASSET_ROOT, window.location.href);
      const abs = new URL(p, window.location.href);
      if (abs.origin !== base.origin || !abs.pathname.startsWith(base.pathname)) return "";
      return "assets/" + decodeURI(abs.pathname.slice(base.pathname.length));
    } catch (_) {
      return "";
    }
  }

  function originalKey(url) {
    const k = keyOf(url);
    return reverse.has(k) ? reverse.get(k) : k;
  }

  function isHD(url) {
    return reverse.has(keyOf(url));
  }

  function resolve(url) {
    const k = originalKey(url);
    return ready.has(k) ? assetUrl(mapping.get(k)) : url;
  }

  function same(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    const ka = originalKey(a);
    return Boolean(ka && ka === originalKey(b));
  }

  function logicalSize(url, w, h) {
    const k = originalKey(url);
    if (dimensions.has(k)) return dimensions.get(k);
    if (isHD(url)) return { w: Math.round(w / 2), h: Math.round(h / 2) };
    return { w, h };
  }

  function recordFailure(url, status) {
    const item = { url: keyOf(url) || String(url), status: status || "error" };
    failures.push(item);
    if (failures.length > 100) failures.shift();
    try {
      if (window.YSZZFeedback && window.YSZZFeedback.recordFailedResource) {
        window.YSZZFeedback.recordFailedResource(url, item.status);
      }
    } catch (_) {}
  }

  function retain(img, hd) {
    if (!hd) {
      if (coreCache.length < 80) coreCache.push(img);
      return;
    }
    const k = img.src;
    retained.delete(k);
    retained.set(k, img);
    while (retained.size > 24) retained.delete(retained.keys().next().value);
  }

  function imageJob(url, timeout, hd, record) {
    let cancelFn = null;
    let resolveFn = null;
    const job = { promise: null, cancel() {} };
    job.promise = new Promise((resolveJob) => {
      const img = new window.Image();
      let done = false;
      let timer = 0;
      const finish = (ok, status, silent) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
        if (!ok) {
          try { img.removeAttribute("src"); } catch (_) {}
          if (!silent && record !== false) recordFailure(url, status);
        }
        resolveJob({ ok, status: status || "", w: ok ? img.naturalWidth : 0, h: ok ? img.naturalHeight : 0, img: ok ? img : null, cancelled: Boolean(silent) });
      };
      resolveFn = finish;
      cancelFn = () => finish(false, "cancelled", true);
      job.timeout = (status) => finish(false, status || "timeout", false);
      timer = window.setTimeout(() => finish(false, "timeout", false), timeout);
      img.onload = () => {
        if (done) return;
        if (hd && typeof img.decode === "function") {
          img.decode().then(() => {
            if (!done) { retain(img, true); finish(true); }
          }, () => {
            if (!done) finish(false, "decode");
          });
        } else {
          if (!hd) retain(img, false);
          finish(true);
        }
      };
      img.onerror = () => finish(false, "error", false);
      try {
        if (hd && "fetchPriority" in img) img.fetchPriority = "low";
        img.decoding = "async";
        img.src = url;
      } catch (_) {
        finish(false, "error", false);
      }
    });
    job.cancel = () => { if (cancelFn) cancelFn(); };
    return job;
  }

  function loadManifest() {
    if (manifestPromise) return manifestPromise;
    manifestPromise = new Promise((resolveManifest) => {
      let done = false;
      const controller = typeof window.AbortController === "function" ? new window.AbortController() : null;
      const finish = (data, status) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        if (data && typeof data === "object") {
          mapping = new Map();
          reverse = new Map();
          Object.keys(data).forEach((k) => {
            const v = data[k];
            if (typeof v === "string" && k.startsWith("assets/") && v.startsWith("assets/game/hd/")) {
              mapping.set(k, v);
              reverse.set(v, k);
            }
          });
        } else {
          recordFailure(MANIFEST, status || "error");
          manifestPromise = null;
          try { controller?.abort(); } catch (_) {}
        }
        resolveManifest(Boolean(data));
      };
      const timer = window.setTimeout(() => finish(null, "timeout"), CORE_TIMEOUT);
      try {
        window.fetch(MANIFEST, controller ? { signal: controller.signal } : undefined)
          .then((r) => {
            if (!r.ok) throw new Error(String(r.status));
            return r.json();
          })
          .then((data) => finish(data))
          .catch(() => finish(null, "error"));
      } catch (_) {
        finish(null, "error");
      }
    });
    return manifestPromise;
  }

  function world() { return window.WORLD_DATA || {}; }
  function state() { return window.GameState.get(); }

  function context() {
    const W = world();
    const s = state();
    const pois = W.pois || [];
    const byId = new Map(pois.map((p) => [p.id, p]));
    const cur = byId.get(s.currentPoiId) || pois[0] || { x: 3072, y: 1728, plane: "real" };
    const interiors = W.interior_maps || {};
    const neighborIds = new Set();
    for (const rt of W.routes || []) {
      if (rt.from === cur.id) neighborIds.add(rt.to);
      else if (rt.to === cur.id) neighborIds.add(rt.from);
    }
    const dist = (p) => Math.hypot((p.x || 0) - (cur.x || 0), (p.y || 0) - (cur.y || 0));
    const neighbors = [...neighborIds].map((id) => byId.get(id)).filter(Boolean).sort((a, b) => dist(a) - dist(b));
    if (neighbors.length < 4) {
      pois.filter((p) => p.id !== cur.id && p.plane === cur.plane && !neighborIds.has(p.id))
        .sort((a, b) => dist(a) - dist(b))
        .slice(0, 4 - neighbors.length)
        .forEach((p) => neighbors.push(p));
    }
    return { W, s, pois, cur, interiors, neighbors, dist };
  }

  function portrait(ch) {
    if (!ch) return "";
    try { return window.GameState.getPortraitUrl(ch) || ""; } catch (_) { return ""; }
  }

  function bytesOf(url, fallback) {
    try {
      const abs = new URL(url, window.location.href).href;
      const entries = performance.getEntriesByName(abs, "resource");
      for (let i = entries.length - 1; i >= 0; i--) {
        const e = entries[i];
        const n = e.decodedBodySize || e.encodedBodySize || e.transferSize;
        if (n) return n;
      }
    } catch (_) {}
    return fallback || 0;
  }

  function coreList(fontItems) {
    const c = context();
    const { W, s, cur, interiors, neighbors } = c;
    const items = [];
    const seen = new Set();
    const add = (url, hint, extra) => {
      if (!url || typeof url !== "string" || url.startsWith("data:")) return;
      let key;
      try { key = new URL(url, window.location.href).href; } catch (_) { return; }
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ url, hint, ...(extra || {}) });
    };
    add("../assets/v3/terrain/real_world_terrain_v3.jpg?v=703", "研墨铺舆图…");

    const im = interiors[cur.id];
    if (im && im.image) add(im.image, "展卷细看山门街市…");

    const player = window.GameState.getPlayerChar ? window.GameState.getPlayerChar() : null;
    add(s.portrait || portrait(player), "整束行装，描摹行客…");

    const md = W.meta || {};
    const maxZoom = md.max_zoom || 5;
    const width = md.canvas_width || 6144;
    const height = md.canvas_height || 3456;
    const tile = (z, x, y) => {
      const span = 256 * Math.pow(2, maxZoom - z);
      if (x < 0 || y < 0 || x >= Math.ceil(width / span) || y >= Math.ceil(height / span)) return;
      add("../assets/tiles_webp/real/" + z + "/" + x + "/" + y + ".webp?v=703", "拨开云雾，辨认山川…");
    };
    tile(0, 0, 0);
    for (let z = 1; z <= 1; z++) {
      const span = 256 * Math.pow(2, maxZoom - z);
      for (let x = 0; x < Math.ceil(width / span); x++)
        for (let y = 0; y < Math.ceil(height / span); y++) tile(z, x, y);
    }
    const px = cur.plane === "real" && Number.isFinite(cur.x) ? cur.x : width / 2;
    const py = cur.plane === "real" && Number.isFinite(cur.y) ? cur.y : height / 2;
    for (const z of [2, 3]) {
      const span = 256 * Math.pow(2, maxZoom - z);
      const tx = Math.floor(px / span), ty = Math.floor(py / span);
      tile(z, tx, ty);
      if (z === 3) {
        const ox = (px / span - tx) < 0.5 ? -1 : 1;
        const oy = (py / span - ty) < 0.5 ? -1 : 1;
        tile(z, tx + ox, ty);
        tile(z, tx, ty + oy);
        tile(z, tx + ox, ty + oy);
      }
    }

    [cur, ...neighbors.slice(0, 2)].forEach((p) => add(p.sprite, "点明城郭，标记驿站…"));
    ["yi", "shi", "zhu", "xing"].forEach((k) => add("../assets/game_ui/anchor_" + k + ".png", "擦拭铜牌，陈列器物…"));
    [
      "style1/bronze_frame_9slice.webp",
      "style1/bronze_card_9slice.webp",
      "style1/bronze_portrait_ring.webp",
      "style1/bronze_tally_btn.webp",
      "style1/bronze_tally_crimson.webp",
      "style1/tex_obsidian_lacquer.webp",
      "tex_dark_wood.webp",
      "tex_xuan_paper.webp"
    ].forEach((p) => add("../assets/ui/" + p, "擦拭铜牌，陈列器物…"));

    (fontItems || []).forEach((f) => add(f.url, "落墨题字…", { font: f }));

    const fields = (window.GameCombatEngine && window.GameCombatEngine.BATTLEFIELDS) || [];
    const field = fields.find((f) => "poi_" + f.id === cur.id) || fields[0];
    if (field) add(field.img, "铺设演武场，试一试锋刃…");

    const chars = (window.WIKI_DATA && window.WIKI_DATA.characters) || [];
    const byName = new Map(chars.map((ch) => [ch.name, ch]));
    (cur.key_figures || []).map((n) => byName.get(n)).filter(Boolean).slice(0, 2)
      .forEach((ch) => add(portrait(ch), "拜访当地人物…"));
    return items;
  }

  function preloadCore(opts) {
    const options = opts || {};
    const started = performance.now();
    const items = coreList(options.fonts);
    let completed = 0;
    let index = 0;
    let finished = false;
    const active = new Set();
    const results = new Map();

    loadManifest();

    return new Promise((resolveAll) => {
      let overall = 0;
      const finish = (forced) => {
        if (finished) return;
        finished = true;
        window.clearTimeout(overall);
        if (forced) {
          for (const entry of [...active]) {
            if (entry.job.timeout) entry.job.timeout("forced-timeout");
            else if (entry.job.cancel) entry.job.cancel();
          }
          items.forEach((it, i) => {
            if (!results.has(i)) {
              if (!activeHas(i)) recordFailure(it.url, "forced-timeout");
              else if (it.font) recordFailure(it.url, "forced-timeout");
              results.set(i, { ok: false, status: "forced-timeout" });
            }
          });
        }
        const resources = items.map((it, i) => {
          const r = results.get(i) || {};
          return { url: it.url, ok: Boolean(r.ok), status: r.status || "", bytes: r.ok ? bytesOf(it.url) : 0 };
        });
        lastCore = {
          count: items.length,
          loaded: resources.filter((r) => r.ok).length,
          failed: resources.filter((r) => !r.ok).map((r) => ({ url: r.url, status: r.status })),
          bytes: resources.reduce((n, r) => n + r.bytes, 0),
          elapsedMs: Math.round(performance.now() - started),
          forced: Boolean(forced),
          resources
        };
        resolveAll(lastCore);
      };
      const activeIndices = new Set();
      const activeHas = (i) => activeIndices.has(i);

      const pump = () => {
        if (finished) return;
        while (active.size < 6 && index < items.length) {
          const i = index++;
          const it = items[i];
          if (options.onProgress) options.onProgress({ completed, total: items.length, hint: it.hint });
          let job;
          if (it.font) {
            let timeoutFn;
            let done = false;
            const promise = new Promise((res) => {
              const end = (ok, status) => {
                if (done) return;
                done = true;
                window.clearTimeout(t);
                if (!ok && status !== "forced-timeout") recordFailure(it.url, status);
                res({ ok, status: status || "" });
              };
              const t = window.setTimeout(() => end(false, "timeout"), CORE_TIMEOUT);
              timeoutFn = (status) => end(false, status);
              Promise.resolve().then(() => it.font.load()).then(
                (r) => end(r !== false, r === false ? "error" : ""),
                () => end(false, "error")
              );
            });
            job = { promise, timeout: (status) => timeoutFn(status), cancel() {} };
          } else {
            job = imageJob(it.url, CORE_TIMEOUT, false, true);
          }
          const entry = { job, i };
          active.add(entry);
          activeIndices.add(i);
          job.promise.then((r) => {
            active.delete(entry);
            activeIndices.delete(i);
            if (!results.has(i)) results.set(i, r);
            if (r.ok && !it.font && !isHD(it.url)) {
              const k = keyOf(it.url);
              if (k && !dimensions.has(k)) dimensions.set(k, { w: r.w, h: r.h });
            }
            if (finished) return;
            completed++;
            if (options.onProgress) options.onProgress({ completed, total: items.length, hint: it.hint });
            if (completed >= items.length) finish(false);
            else pump();
          });
        }
      };
      overall = window.setTimeout(() => finish(true), CORE_DEADLINE);
      if (!items.length) finish(false);
      else pump();
    });
  }

  function emit(type, key) {
    listeners.forEach((fn) => {
      try { fn(type, key); } catch (_) {}
    });
  }

  function idle(fn) {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 1000 });
    else window.setTimeout(fn, 150);
  }

  function buildQueue() {
    const c = context();
    const { W, s, cur, interiors, neighbors, dist } = c;
    const queue = [];
    const seen = new Set();
    const add = (url) => {
      const k = originalKey(url);
      if (!k || !mapping.has(k) || seen.has(k)) return;
      if (ready.has(k) || failed.has(k) || inflight.has(k)) return;
      seen.add(k);
      queue.push(k);
    };
    const addInterior = (id) => {
      const im = interiors[id];
      if (im) add(im.image);
    };
    addInterior(cur.id);
    c.pois.filter((p) => p.id !== cur.id && p.region_id === cur.region_id && p.plane === cur.plane)
      .sort((a, b) => dist(a) - dist(b))
      .forEach((p) => addInterior(p.id));
    neighbors.forEach((p) => addInterior(p.id));

    const chars = (window.WIKI_DATA && window.WIKI_DATA.characters) || [];
    const byId = new Map(chars.map((ch) => [ch.id, ch]));
    const byName = new Map(chars.map((ch) => [ch.name, ch]));
    const addChar = (ch) => {
      if (!ch) return;
      add(portrait(ch));
      add(ch.portrait);
    };
    add(s.portrait);
    if (window.GameState.getPlayerChar) {
      const p = window.GameState.getPlayerChar();
      if (p) {
        add(portrait(p));
        (p.portrait_stages || []).forEach((st) => add(st.url));
      }
    }
    (s.partyIds || []).concat(Object.keys(s.companions || {})).forEach((id) => {
      if (typeof id === "string") addChar(byId.get(id));
    });
    [cur, ...neighbors].forEach((p) => (p.key_figures || []).forEach((n) => addChar(byName.get(n))));
    chars.filter((ch) => ch.tier === "core").forEach(addChar);
    chars.filter((ch) => ch.tier === "major").forEach(addChar);

    const byCategory = { l2: [], portraits: [], codex: [], planes: [] };
    mapping.forEach((v, k) => {
      const cat = v.split("/")[3];
      if (byCategory[cat]) byCategory[cat].push(k);
    });
    byCategory.portraits.forEach((k) => add(assetUrl(k)));
    byCategory.codex.forEach((k) => add(assetUrl(k)));
    byCategory.planes.forEach((k) => add(assetUrl(k)));
    byCategory.l2.forEach((k) => add(assetUrl(k)));
    mapping.forEach((v, k) => add(assetUrl(k)));
    return queue;
  }

  function paused() {
    if (!bg) return true;
    try { return Boolean(bg.isPaused && bg.isPaused()); } catch (_) { return false; }
  }

  function schedule(delay) {
    if (!bg || scheduled) return;
    scheduled = true;
    const run = () => idle(() => {
      scheduled = false;
      pumpBackground();
    });
    if (delay) window.setTimeout(run, delay);
    else run();
  }

  function pauseInflight() {
    if (!bg || !paused()) return;
    for (const [k, job] of [...inflight.entries()]) {
      inflight.delete(k);
      job.cancel();
      failed.delete(k);
      bg.dirty = true;
    }
  }

  function pumpBackground() {
    if (!bg) return;
    if (paused()) {
      pauseInflight();
      emit("status");
      schedule(400);
      return;
    }
    const loc = state().currentPoiId;
    if (bg.dirty || bg.location !== loc) {
      bg.location = loc;
      bg.dirty = false;
      bg.queue = buildQueue();
    }
    while (inflight.size < BG_CONCURRENCY && bg.queue.length) {
      const k = bg.queue.shift();
      if (ready.has(k) || failed.has(k) || inflight.has(k)) continue;
      const job = imageJob(assetUrl(mapping.get(k)), HD_TIMEOUT, true, true);
      inflight.set(k, job);
      const session = bg;
      job.promise.then((r) => {
        if (inflight.get(k) === job) inflight.delete(k);
        if (r.ok) {
          ready.add(k);
          emit("ready", k);
        } else if (!r.cancelled) {
          failed.add(k);
        } else if (bg) {
          bg.dirty = true;
        }
        if (bg && bg !== session && !r.ok && !failed.has(k)) bg.dirty = true;
        emit("status");
        schedule(30);
      });
      // Up to two downloads run together; each starts from an idle callback.
    }
    if (inflight.size < BG_CONCURRENCY && bg.queue.length) {
      schedule(80);
    } else if (!bg.queue.length && !inflight.size) {
      if (bg.dirty) {
        schedule(80);
        return;
      }
      bg.done = true;
      emit("done");
    }
  }

  function stopBackground() {
    generation++;
    bg = null;
    for (const [k, job] of [...inflight.entries()]) {
      inflight.delete(k);
      job.cancel();
    }
    emit("status");
  }

  function startBackground(opts) {
    const gen = ++generation;
    return loadManifest().then(() => {
      if (gen !== generation) return;
      bg = { queue: buildQueue(), location: state().currentPoiId, dirty: false, done: false, isPaused: opts && opts.isPaused };
      emit("status");
      schedule(300);
    });
  }

  function discard(url) {
    const k = originalKey(url);
    if (!k || !ready.has(k)) return;
    ready.delete(k);
    failed.add(k);
    recordFailure(url, "display-error");
  }

  function status() {
    let loading = Boolean(bg && !bg.done);
    const total = mapping.size;
    return {
      active: loading,
      paused: loading && paused(),
      ready: ready.size,
      failed: failed.size,
      total,
      inflight: inflight.size,
      remaining: bg ? bg.queue.length : 0,
      concurrency: BG_CONCURRENCY
    };
  }

  window.GameHDAssets = {
    has(url) { return mapping.has(originalKey(url)); },
    resolve,
    same,
    isHD,
    originalKey,
    logicalSize,
    assetUrl,
    preloadCore,
    startBackground,
    stopBackground,
    pauseInflight,
    discard,
    status,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getDiagnostics() {
      return {
        core: lastCore ? { ...lastCore, bytes: lastCore.resources.reduce((n, r) => n + (r.ok ? bytesOf(r.url, r.bytes) : 0), 0) } : null,
        background: status(),
        failures: failures.slice()
      };
    },
    remember(url, w, h) {
      const k = keyOf(url);
      if (k && w && h && !reverse.has(k)) dimensions.set(k, { w, h });
    }
  };
})();
