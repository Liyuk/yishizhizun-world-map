(function () {
  "use strict";
  const HD = () => window.GameHDAssets;
  let overlay = null;
  let indicator = null;
  let observer = null;
  let token = 0;
  let active = false;
  let started = false;
  let scanPending = false;
  const waiting = new Map();
  const leafletLayers = new WeakMap();

  function isPaused() {
    if (active) return true;
    const title = document.getElementById("titleScreen");
    if (title && title.classList.contains("is-open")) return true;
    const root = document.getElementById("gameRoot");
    if (root && (root.classList.contains("is-fighting") || root.classList.contains("is-arena"))) return true;
    const battle = document.getElementById("scene-battle");
    if (battle && battle.classList.contains("is-active")) return true;
    return Boolean(window.GameMap && window.GameMap.isMoving && window.GameMap.isMoving());
  }

  function rememberWaiting(k, el) {
    if (!waiting.has(k)) waiting.set(k, new Set());
    waiting.get(k).add(el);
  }

  function setImage(img, url) {
    const layer = leafletLayers.get(img);
    if (layer) layer.setUrl(url);
    else img.src = url;
  }

  function processImage(img) {
    const hd = HD();
    const src = img.getAttribute("src");
    if (!src) return;
    const target = hd.resolve(src);
    if (target !== src) setImage(img, target);
  }

  function cssUrls(el) {
    const style = el.getAttribute("style");
    return style && style.indexOf("url(") !== -1 ? style : "";
  }

  const URL_RE = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

  function processStyle(el) {
    const hd = HD();
    const style = cssUrls(el);
    if (!style || el.closest("#titleScreen")) return;
    let changed = false;
    const next = style.replace(URL_RE, (whole, quote, url) => {
      const k = hd.originalKey(url);
      if (!k || !hd.has(url)) return whole;
      const target = hd.resolve(url);
      if (target !== url) {
        changed = true;
        return "url(" + quote + target + quote + ")";
      }
      if (!hd.isHD(url)) rememberWaiting(k, el);
      return whole;
    });
    if (changed) el.setAttribute("style", next);
  }

  function processElement(el) {
    const hd = HD();
    if (!hd || !el || el.nodeType !== 1 || el.closest("#titleScreen")) return;
    if (el.tagName === "IMG") {
      const src = el.getAttribute("src");
      if (src && hd.has(src)) {
        processImage(el);
        const now = el.getAttribute("src");
        if (!hd.isHD(now)) rememberWaiting(hd.originalKey(now), el);
      }
    } else if (el.tagName.toLowerCase() === "image") {
      for (const attr of ["href", "xlink:href"]) {
        const src = el.getAttribute(attr);
        if (!src || !hd.has(src)) continue;
        const target = hd.resolve(src);
        if (target !== src) el.setAttribute(attr, target);
        else if (!hd.isHD(src)) rememberWaiting(hd.originalKey(src), el);
      }
    }
    if (el.hasAttribute("style")) processStyle(el);
  }

  function processTree(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.closest("#titleScreen")) return;
    processElement(node);
    if (!node.firstElementChild) return;
    const list = node.querySelectorAll("img, image, [style*='url(']");
    for (const el of list) processElement(el);
  }

  function applyReady(k) {
    const set = waiting.get(k);
    if (!set) return;
    waiting.delete(k);
    set.forEach((el) => {
      if (el.isConnected) processElement(el);
    });
  }

  const readyQueue = [];
  function flushReady() {
    scanPending = false;
    if (isPaused() && started) {
      scanPending = true;
      window.setTimeout(scheduleFlush, 400);
      return;
    }
    const keys = readyQueue.splice(0, readyQueue.length);
    keys.forEach(applyReady);
  }
  function scheduleFlush() {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(flushReady, { timeout: 500 });
    else window.setTimeout(flushReady, 100);
  }

  function updateIndicator() {
    if (!indicator) return;
    const st = HD().status();
    const title = document.getElementById("titleScreen");
    const visible = started && !active && st.active && !(title && title.classList.contains("is-open"));
    indicator.hidden = !visible;
    if (visible) {
      const pct = st.total ? Math.floor(((st.ready + st.failed) / st.total) * 100) : 0;
      indicator.querySelector("i").style.transform = "scaleX(" + pct / 100 + ")";
    }
  }

  function ensureObserver() {
    if (observer) return;
    indicator = document.createElement("div");
    indicator.id = "gameBackgroundLoading";
    indicator.setAttribute("aria-hidden", "true");
    indicator.hidden = true;
    indicator.innerHTML = "<i></i>";
    document.body.appendChild(indicator);

    observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "childList") {
          for (const n of r.addedNodes) if (n.nodeType === 1) processTree(n);
        } else if (r.type === "attributes") {
          if (r.target.id === "gameRoot" || r.target.id === "titleScreen" || r.target.id === "scene-battle") {
            HD().pauseInflight();
            updateIndicator();
          } else if (r.attributeName === "class") {
            continue;
          } else if (r.attributeName === "style") {
            processStyle(r.target);
          } else {
            processElement(r.target);
          }
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "href", "xlink:href", "style", "class"]
    });
    // Ignore class changes except on scene containers by handling only those above.
    HD().subscribe((type, key) => {
      if (type === "ready") {
        if (waiting.has(key)) {
          readyQueue.push(key);
          if (!scanPending) {
            scanPending = true;
            scheduleFlush();
          }
        }
      }
      if (type === "done" || type === "status" || type === "ready") updateIndicator();
    });
    window.addEventListener("error", (e) => {
      const img = e.target;
      if (!img || img.tagName !== "IMG") return;
      const src = img.getAttribute("src");
      const hd = HD();
      if (src && hd.isHD(src)) {
        const original = hd.assetUrl(hd.originalKey(src));
        hd.discard(src);
        setImage(img, original);
      }
    }, true);
  }

  // Class mutations are frequent in battle; keep the handler cheap.
  function wait(ms) { return new Promise((r) => window.setTimeout(r, ms)); }

  function raise(el) {
    if (!el || !el.isConnected || typeof el.showPopover !== "function") return;
    try {
      // Modal dialogs make everything outside them inert; place the overlay inside the active dialog.
      const dialogs = [...document.querySelectorAll("dialog[open]")].filter((d) => d.matches(":modal"));
      const host = dialogs.length ? dialogs[dialogs.length - 1] : document.body;
      if (el.matches(":popover-open")) el.hidePopover();
      if (el.parentNode !== host) host.appendChild(el);
      el.showPopover();
    } catch (_) {}
  }

  function blockKeys(e) {
    if (!active) return;
    e.stopImmediatePropagation();
    if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key === "Escape") e.preventDefault();
  }
  window.addEventListener("keydown", blockKeys, true);
  window.addEventListener("keyup", blockKeys, true);

  async function run(enter) {
    const my = ++token;
    active = true;
    HD().stopBackground();
    if (overlay) overlay.remove();

    const el = document.createElement("div");
    el.id = "gameLoading";
    el.className = "game-loading";
    el.setAttribute("popover", "manual");
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML =
      '<div class="game-loading-inner">' +
      '<div class="game-loading-seal" aria-hidden="true">游</div>' +
      '<div class="game-loading-track" role="progressbar" aria-label="入世进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="game-loading-fill"></div></div>' +
      '<div class="game-loading-meta"><span class="game-loading-hint">研墨铺舆图…</span><span class="game-loading-percent">0%</span></div>' +
      "</div>";
    if (typeof el.showPopover !== "function") el.removeAttribute("popover");
    document.body.appendChild(el);
    overlay = el;
    raise(el);
    updateIndicator();

    const fill = el.querySelector(".game-loading-fill");
    const pct = el.querySelector(".game-loading-percent");
    const hint = el.querySelector(".game-loading-hint");
    const track = el.querySelector(".game-loading-track");
    let shown = 0;
    const began = performance.now();
    const render = (value, text) => {
      if (my !== token) return;
      shown = Math.max(shown, Math.min(100, Math.floor(value)));
      fill.style.transform = "scaleX(" + shown / 100 + ")";
      pct.textContent = shown + "%";
      track.setAttribute("aria-valuenow", String(shown));
      if (text && hint.textContent !== text) hint.textContent = text;
    };

    const fonts = [
      {
        url: "./vendor/fonts/LXGWWenKaiLite-Regular.woff2",
        load: () => document.fonts ? document.fonts.load("16px 'LXGWWenKaiLite'", "研墨铺舆图").then((f) => f.length > 0) : true
      },
      {
        url: "../assets/fonts/MaShanZheng-Subset.woff2",
        load: () => document.fonts ? document.fonts.load("16px 'MaShanZhengLocal'", "一世之尊").then((f) => f.length > 0) : true
      }
    ];

    let guard = 0;
    try {
      await Promise.race([
        HD().preloadCore({
          fonts,
          onProgress(p) {
            // Reserve the final step until every core resource has settled.
            render(Math.min(99, p.total ? p.completed / p.total * 100 : 99), p.hint);
          }
        }),
        new Promise((r) => { guard = window.setTimeout(r, 11000); })
      ]);
    } catch (err) {
      console.warn("[GameLoading] 预加载未全部完成，继续入世", err);
    } finally {
      window.clearTimeout(guard);
    }
    if (my !== token) return;
    const elapsed = performance.now() - began;
    if (elapsed < 350) await wait(350 - elapsed);
    if (my !== token) return;

    render(100, "卷轴已展，踏入江湖");
    await wait(100);
    if (my !== token) return;

    ensureObserver();
    started = true;
    try {
      processTree(document.getElementById("gameRoot"));
      enter();
    } catch (err) {
      console.error(err);
    }
    await wait(480);
    if (my !== token) return;
    if (document.querySelector("dialog[open]")) raise(el);

    el.classList.add("is-leaving");
    render(100);
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await wait(reduced ? 0 : 360);
    if (my !== token) return;
    el.remove();
    overlay = null;
    active = false;
    processTree(document.getElementById("gameRoot"));
    HD().startBackground({ isPaused });
    updateIndicator();
  }

  // Raise the loading layer immediately if entering opens a modal dialog.
  new MutationObserver(() => {
    if (active && overlay && document.querySelector("dialog[open]")) {
      const top = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      if (top && !overlay.contains(top)) raise(overlay);
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });

  // Track attributes efficiently: observers for open dialogs only act while loading.
  window.GameLoading = {
    run,
    bindLayer(layer, original) {
      const img = layer && layer.getElement && layer.getElement();
      if (img) leafletLayers.set(img, layer);
      if (started && img) processElement(img);
      return original;
    },
    isActive: () => active
  };
})();
