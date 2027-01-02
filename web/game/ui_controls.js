/* 《一世之尊》统一「青烟墨玉」自定义 UI 控件封装（下拉浮层 / 横向切换牌 / 滑条进度 / 确认弹窗） */
(function () {
  "use strict";

  const CARET_SVG = '<svg class="ui-select-caret" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
  const enhancedSelects = new WeakMap();
  let activeMenu = null;

  function closeMenu() {
    if (!activeMenu) return;
    const { menu, wrap, trigger } = activeMenu;
    menu.remove();
    wrap.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
    activeMenu = null;
  }

  function syncRangeTrack(input) {
    if (!input || input.type !== "range") return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value || 0);
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    input.style.setProperty("--range-pct", pct.toFixed(1) + "%");
  }

  function shouldUseSegmented(selectEl) {
    if (selectEl.dataset.uiVariant === "segmented") return true;
    if (selectEl.dataset.uiVariant === "dropdown") return false;
    if (selectEl.id === "titleTimeline") return true;
    if (selectEl.hasAttribute("data-ddz-setting")) return true;
    return false;
  }

  function buildSegmented(selectEl) {
    const wrap = document.createElement("div");
    wrap.className = "ui-seg";
    wrap.setAttribute("role", "radiogroup");
    if (selectEl.getAttribute("aria-label")) {
      wrap.setAttribute("aria-label", selectEl.getAttribute("aria-label"));
    }

    function sync() {
      wrap.innerHTML = "";
      Array.from(selectEl.options).forEach(opt => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ui-seg-btn" + (opt.value === selectEl.value ? " is-selected" : "");
        btn.textContent = opt.textContent;
        btn.disabled = opt.disabled || selectEl.disabled;
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", opt.value === selectEl.value ? "true" : "false");
        btn.addEventListener("click", () => {
          if (selectEl.value !== opt.value) {
            selectEl.value = opt.value;
            selectEl.dispatchEvent(new Event("change", { bubbles: true }));
          }
          sync();
        });
        wrap.appendChild(btn);
      });
    }

    selectEl.classList.add("ui-select-native");
    selectEl.tabIndex = -1;
    selectEl.setAttribute("aria-hidden", "true");
    selectEl.insertAdjacentElement("afterend", wrap);
    sync();

    const mo = new MutationObserver(sync);
    mo.observe(selectEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    selectEl.addEventListener("change", sync);
    enhancedSelects.set(selectEl, { wrap, sync, mo });
  }

  function openSelectMenu(selectEl, wrap, trigger, sync) {
    if (activeMenu && activeMenu.selectEl === selectEl) {
      closeMenu();
      return;
    }
    closeMenu();

    const menu = document.createElement("div");
    menu.className = "ui-select-menu";
    menu.setAttribute("role", "listbox");

    const addOption = (opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ui-select-opt" + (opt.value === selectEl.value ? " is-selected" : "");
      btn.textContent = opt.textContent;
      btn.disabled = opt.disabled;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", opt.value === selectEl.value ? "true" : "false");
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (selectEl.value !== opt.value) {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        }
        sync();
        closeMenu();
        trigger.focus({ preventScroll: true });
      });
      menu.appendChild(btn);
    };

    Array.from(selectEl.children).forEach(child => {
      if (child.tagName === "OPTGROUP") {
        const g = document.createElement("div");
        g.className = "ui-select-group";
        g.textContent = child.label || "";
        menu.appendChild(g);
        Array.from(child.children).forEach(opt => {
          if (opt.tagName === "OPTION") addOption(opt);
        });
      } else if (child.tagName === "OPTION") {
        addOption(child);
      }
    });

    // Attach inside open top-layer <dialog> if trigger lives inside one, else body
    const parentDialog = trigger.closest("dialog[open]");
    (parentDialog || document.body).appendChild(menu);

    const rect = trigger.getBoundingClientRect();
    const menuW = Math.max(rect.width, 160);
    menu.style.minWidth = menuW + "px";
    menu.style.maxWidth = Math.min(360, window.innerWidth - 16) + "px";

    const mh = Math.min(260, menu.scrollHeight + 10);
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const top = spaceBelow >= mh || spaceBelow >= rect.top ? rect.bottom + 4 : Math.max(8, rect.top - mh - 4);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuW - 8));
    menu.style.top = Math.round(top) + "px";
    menu.style.left = Math.round(left) + "px";

    wrap.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
    activeMenu = { selectEl, wrap, trigger, menu };

    const selOpt = menu.querySelector(".ui-select-opt.is-selected");
    if (selOpt) selOpt.scrollIntoView({ block: "nearest" });
  }

  function buildDropdown(selectEl) {
    const wrap = document.createElement("div");
    wrap.className = "ui-select";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "ui-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    if (selectEl.getAttribute("aria-label")) {
      trigger.setAttribute("aria-label", selectEl.getAttribute("aria-label"));
    }
    const labelSpan = document.createElement("span");
    labelSpan.className = "ui-select-label";
    trigger.appendChild(labelSpan);
    trigger.insertAdjacentHTML("beforeend", CARET_SVG);
    wrap.appendChild(trigger);

    function sync() {
      const opt = selectEl.selectedOptions && selectEl.selectedOptions[0]
        ? selectEl.selectedOptions[0]
        : selectEl.options[selectEl.selectedIndex];
      labelSpan.textContent = opt ? opt.textContent : "请选择";
      trigger.disabled = selectEl.disabled;
    }

    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openSelectMenu(selectEl, wrap, trigger, sync);
    });

    selectEl.classList.add("ui-select-native");
    selectEl.tabIndex = -1;
    selectEl.setAttribute("aria-hidden", "true");
    selectEl.insertAdjacentElement("afterend", wrap);
    sync();

    const mo = new MutationObserver(sync);
    mo.observe(selectEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    selectEl.addEventListener("change", sync);
    enhancedSelects.set(selectEl, { wrap, sync, mo });
  }

  function enhanceSelect(selectEl) {
    if (!selectEl || selectEl.tagName !== "SELECT") return;
    if (enhancedSelects.has(selectEl)) {
      enhancedSelects.get(selectEl).sync();
      return;
    }
    if (shouldUseSegmented(selectEl)) buildSegmented(selectEl);
    else buildDropdown(selectEl);
  }

  function enhanceAll(root) {
    const scope = root || document;
    scope.querySelectorAll("select:not(.ui-select-native)").forEach(enhanceSelect);
    scope.querySelectorAll('input[type="range"]').forEach(syncRangeTrack);
  }

  function confirm(opts) {
    const o = typeof opts === "string" ? { body: opts } : (opts || {});
    return new Promise((resolve) => {
      const backdrop = document.createElement("div");
      backdrop.className = "ui-confirm-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");

      const box = document.createElement("div");
      box.className = "ui-confirm-box";
      const h = document.createElement("h3");
      h.className = "ui-confirm-title";
      h.textContent = o.title || "请确认";
      const p = document.createElement("p");
      p.className = "ui-confirm-body";
      p.textContent = o.body || "";
      const actions = document.createElement("div");
      actions.className = "ui-confirm-actions";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "ui-confirm-btn";
      cancelBtn.textContent = o.cancelText || "取消";

      const okBtn = document.createElement("button");
      okBtn.type = "button";
      okBtn.className = "ui-confirm-btn " + (o.danger ? "is-danger" : "is-primary");
      okBtn.textContent = o.confirmText || "确认";

      actions.append(cancelBtn, okBtn);
      box.append(h, p, actions);
      backdrop.appendChild(box);

      const done = (val) => {
        document.removeEventListener("keydown", onKey);
        backdrop.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); done(false); }
        else if (e.key === "Enter") { e.preventDefault(); done(true); }
      };

      cancelBtn.addEventListener("click", () => done(false));
      okBtn.addEventListener("click", () => done(true));
      backdrop.addEventListener("click", (e) => { if (e.target === backdrop) done(false); });
      document.addEventListener("keydown", onKey);

      document.body.appendChild(backdrop);
      okBtn.focus({ preventScroll: true });
    });
  }

  // Global listeners & automatic DOM observer so dynamically rendered modals/scenes get enhanced immediately
  document.addEventListener("click", (e) => {
    if (activeMenu && !activeMenu.menu.contains(e.target) && !activeMenu.wrap.contains(e.target)) {
      closeMenu();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeMenu) {
      e.preventDefault();
      closeMenu();
    }
  });
  window.addEventListener("resize", closeMenu);
  document.addEventListener("input", (e) => {
    if (e.target && e.target.type === "range") syncRangeTrack(e.target);
  });


  // ---------- P1-3 R2-B: 表现层承接（成就横幅 / 天气画布 / 战斗方式弹窗 / 人脉页签） ----------
  function initPresentationBridges() {
    // 1. 成就解锁横幅队列
    const achQueue = [];
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    function ensureAchHost() {
      const scroll = document.getElementById("gameScroll");
      const parent = (scroll && scroll.open) ? scroll : document.body;
      let host = document.getElementById("achBannerHost");
      if (!host) {
        host = document.createElement("div");
        host.id = "achBannerHost";
        host.className = "ach-banner-host";
        host.setAttribute("aria-live", "polite");
      }
      if (host.parentNode !== parent) parent.appendChild(host);
      return host;
    }
    function pumpAchQueue() {
      while (achQueue.length) {
        const host = ensureAchHost();
        if (host.children.length >= 3) break;
        const item = achQueue.shift();
        const ach = item && item.ach ? item.ach : item;
        if (!ach) continue;
        const el = document.createElement("div");
        el.className = "ach-banner";
        el.setAttribute("role", "status");
        el.dataset.achId = ach.id || "";
        const rew = (item && item.rewardText) || ach.desc || "";
        el.innerHTML =
          '<div class="ach-banner-seal" aria-hidden="true">成就</div>' +
          '<div class="ach-banner-body">' +
            '<div class="ach-banner-kicker">江湖留名 · 成就达成</div>' +
            '<div class="ach-banner-title">' + esc(ach.name) + '</div>' +
            '<div class="ach-banner-sub">' + esc(rew) + '</div>' +
          '</div>';
        host.appendChild(el);
        requestAnimationFrame(() => el.classList.add("is-show"));
        setTimeout(() => {
          el.classList.remove("is-show");
          el.classList.add("is-leaving");
          setTimeout(() => { el.remove(); pumpAchQueue(); }, 260);
        }, 2500);
        if (window.GameAudio && window.GameAudio.play) {
          try { window.GameAudio.play("quest"); } catch (_) {}
        }
      }
    }
    if (window.GameState && typeof window.GameState.on === "function") {
      window.GameState.on("achievementUnlocked", (payload) => { achQueue.push(payload); pumpAchQueue(); });
    }
    if (window.GameAchievements && typeof window.GameAchievements.setPanelRenderer === "function") {
      const renderAchPanel = (container) => {
        if (!container) return;
        const built = window.GameAchievements.buildPanelHtml();
        container.innerHTML = built.html;
        if (built.loading && window.GameAchievements.loadData) {
          window.GameAchievements.loadData().then(() => renderAchPanel(container));
          return;
        }
        container.querySelectorAll("[data-ach-cat]").forEach((btn) => {
          btn.addEventListener("click", () => {
            window.GameAchievements.buildPanelHtml(btn.dataset.achCat || "all", null);
            renderAchPanel(container);
          });
        });
        container.querySelectorAll("[data-ach-status]").forEach((btn) => {
          btn.addEventListener("click", () => {
            window.GameAchievements.buildPanelHtml(null, btn.dataset.achStatus || "all");
            renderAchPanel(container);
          });
        });
      };
      window.GameAchievements.setPanelRenderer(renderAchPanel);
    }

    // 2. 天气画布氛围层 + 调试条
    const atmosState = {
      raf: 0, timer: 0, particles: [], mode: "", lastTs: 0, canvas: null, host: null,
      w: 1, h: 1, dpr: 1, time: 2.4, tint: null, tintKey: ""
    };
    const motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const reducedMotion = () => !!(motionQuery && motionQuery.matches);
    let visualSeed = 24681357;
    function visualRandom() {
      visualSeed = (Math.imul(visualSeed, 1664525) + 1013904223) >>> 0;
      return visualSeed / 4294967296;
    }
    const wrapWeather = (v, size) => ((v % size) + size) % size;
    const weatherSprites = {};
    let atmosObserver = null;
    let atmosResize = null;

    function weatherSprite(kind, color) {
      const key = kind + ":" + color;
      if (weatherSprites[key]) return weatherSprites[key];
      const c = document.createElement("canvas");
      const cloud = kind === "cloud";
      c.width = cloud ? 256 : 48;
      c.height = cloud ? 128 : 48;
      const g = c.getContext("2d");
      if (!g) return c;
      function blob(x, y, rx, ry, alpha) {
        g.save();
        g.translate(x, y);
        g.scale(rx, ry);
        const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        grad.addColorStop(0, "rgba(" + color + "," + alpha + ")");
        grad.addColorStop(0.38, "rgba(" + color + "," + (alpha * 0.72) + ")");
        grad.addColorStop(0.72, "rgba(" + color + "," + (alpha * 0.25) + ")");
        grad.addColorStop(1, "rgba(" + color + ",0)");
        g.fillStyle = grad;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      }
      if (cloud) {
        blob(128, 70, 105, 45, 0.62);
        blob(75, 73, 61, 34, 0.62);
        blob(177, 72, 65, 35, 0.62);
        blob(109, 52, 55, 37, 0.70);
        blob(151, 48, 48, 34, 0.65);
        blob(43, 83, 34, 18, 0.35);
        blob(215, 82, 32, 17, 0.32);
      } else if (kind === "snow") {
        blob(24, 24, 24, 24, 0.30);
        const core = g.createRadialGradient(22, 22, 1, 24, 24, 14);
        core.addColorStop(0, "rgba(248,246,235,0.98)");
        core.addColorStop(0.58, "rgba(240,239,228,0.90)");
        core.addColorStop(0.82, "rgba(93,111,116,0.35)");
        core.addColorStop(1, "rgba(93,111,116,0)");
        g.fillStyle = core;
        g.fillRect(0, 0, 48, 48);
      } else {
        blob(24, 24, 24, 24, 1);
      }
      weatherSprites[key] = c;
      return c;
    }

    function weatherDraw(ctx, sprite, x, y, width, height, alpha) {
      if (alpha <= 0) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(sprite, x - width / 2, y - height / 2, width, height);
      ctx.globalAlpha = 1;
    }

    function initParticles(mode, w, h) {
      const counts = {
        clear: 30, overcast: 0, rain: 112, storm: 180, fog: 0, sea_fog: 0,
        snow: 140, blizzard: 190, sandstorm: 150, miasma: 42, scorching: 36, samsara_jade: 24
      };
      const mobile = w * h < 500000 ? 0.58 : 1;
      const count = Math.round((counts[mode] || 0) * mobile);
      const arr = [];
      for (let i = 0; i < count; i++) {
        const layer = i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2;
        arr.push({
          x: visualRandom(), y: visualRandom(),
          layer: layer, v: visualRandom(), phase: visualRandom() * Math.PI * 2
        });
      }
      return arr.sort((a, b) => a.layer - b.layer);
    }

    function weatherClouds(ctx, w, h, t, color, count, alpha, speed, edgesOnly) {
      const sprite = weatherSprite("cloud", color);
      const scale = Math.max(0.65, Math.min(1.25, w / 1440));
      for (let i = 0; i < count; i++) {
        const cw = Math.max(w * (0.32 + (i % 3) * 0.07), 260) ;
        const ch = Math.max(150, h * (0.25 + (i % 2) * 0.07));
        const span = w + cw;
        const direction = i % 3 === 2 ? -0.65 : 1;
        const drift = t * speed * (0.75 + (i % 4) * 0.18) * scale * direction;
        const x = wrapWeather(((i * 0.371 + 0.12) % 1) * span + drift, span) - cw / 2;
        let y = h * (0.08 + ((i * 0.293 + 0.1) % 0.88));
        if (edgesOnly) {
          const edgeYs = [0.12, 0.88, 0.36, 0.68, 0.02, 0.98, 0.5];
          y = h * edgeYs[i % edgeYs.length];
        }
        y += Math.sin(t * 0.12 + i * 1.7) * 9;
        let a = alpha * (0.78 + 0.22 * Math.sin(t * 0.18 + i * 2.3));
        if (edgesOnly) {
          const dx = (x - w / 2) / (w * 0.42);
          const dy = (y - h / 2) / (h * 0.42);
          a *= Math.min(1, 0.30 + Math.sqrt(dx * dx + dy * dy) * 0.55);
        }
        weatherDraw(ctx, sprite, x, y, cw, ch, a);
      }
    }

    // 将天气放入 Leaflet 底图与地名标记之间，并抵消地图平移。
    let weatherPaneObserver = null;
    let weatherObservedMap = null;
    let weatherObservedPane = null;

    function alignWeatherMapLayer() {
      const st = atmosState, host = st.host;
      if (!host || !host.classList.contains("is-map-layer")) return;
      const pane = host.parentElement;
      const map = document.getElementById("gameMap");
      if (!pane || !map) return;
      const transform = pane.style.transform || getComputedStyle(pane).transform;
      let inverse = "";
      if (transform && transform !== "none" && typeof DOMMatrix !== "undefined") {
        inverse = new DOMMatrix(transform).inverse().toString();
      }
      if (host.style.transform !== inverse) host.style.transform = inverse;
      const width = map.clientWidth + "px", height = map.clientHeight + "px";
      if (host.style.width !== width) host.style.width = width;
      if (host.style.height !== height) host.style.height = height;
    }

    function mountWeatherMapLayer(host) {
      if (host !== document.getElementById("weatherAtmosphere")) return;
      const map = document.getElementById("gameMap");
      if (!map) return;
      const pane = map.querySelector(":scope > .leaflet-map-pane");
      if (pane && host.parentElement !== pane) {
        host.classList.add("is-map-layer");
        pane.insertBefore(host, pane.querySelector(":scope > .leaflet-marker-pane"));
      }
      if (window.MutationObserver && (weatherObservedMap !== map || (pane && weatherObservedPane !== pane))) {
        if (weatherPaneObserver) weatherPaneObserver.disconnect();
        weatherObservedMap = map;
        weatherObservedPane = pane;
        weatherPaneObserver = new MutationObserver(() => {
          if (!atmosState.host || !atmosState.host.isConnected) return;
          mountWeatherMapLayer(atmosState.host);
          alignWeatherMapLayer();
        });
        weatherPaneObserver.observe(map, { childList: true });
        if (pane) weatherPaneObserver.observe(pane, { attributes: true, attributeFilter: ["style", "class"] });
      }
      if (atmosState.host === host) alignWeatherMapLayer();
    }

    function protectWeatherLabels(ctx) {
      // 如地图尚未初始化，天气暂留在原层；初始化后再移入地名之下。
      const st = atmosState;
      if (st.host && !st.host.classList.contains("is-map-layer")) mountWeatherMapLayer(st.host);
    }

    function drawWeatherAtmosphere() {
      const st = atmosState, canvas = st.canvas;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = st.w, h = st.h, t = st.time, mode = st.mode;
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);

      const tintKey = mode + ":" + w + ":" + h;
      if (st.tintKey !== tintKey) {
        const tints = {
          clear: ["rgba(244,220,163,0.18)", "rgba(244,220,163,0)"],
          overcast: ["rgba(43,57,65,0.23)", "rgba(38,51,59,0.13)"],
          rain: ["rgba(39,60,70,0.16)", "rgba(43,65,73,0.08)"],
          storm: ["rgba(26,36,46,0.34)", "rgba(30,43,54,0.20)"],
          fog: ["rgba(220,226,216,0.10)", "rgba(207,219,213,0.34)"],
          sea_fog: ["rgba(207,225,220,0.09)", "rgba(174,204,201,0.34)"],
          snow: ["rgba(205,218,220,0.08)", "rgba(77,99,110,0.15)"],
          blizzard: ["rgba(210,221,223,0.15)", "rgba(68,88,101,0.29)"],
          sandstorm: ["rgba(174,130,73,0.14)", "rgba(139,98,49,0.33)"],
          miasma: ["rgba(100,77,116,0.09)", "rgba(65,45,84,0.34)"],
          scorching: ["rgba(222,164,83,0.23)", "rgba(165,105,49,0.07)"],
          samsara_jade: ["rgba(169,207,185,0.13)", "rgba(169,207,185,0)"]
        };
        const colors = tints[mode] || tints.clear;
        const centered = mode === "fog" || mode === "sea_fog" || mode === "miasma" || mode === "sandstorm" || mode === "snow" || mode === "blizzard";
        const grad = centered
          ? ctx.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.12, w * 0.5, h * 0.52, Math.hypot(w, h) * 0.58)
          : ctx.createRadialGradient(w * 0.16, 0, 0, w * 0.16, 0, Math.hypot(w, h) * 0.9);
        if (centered || mode === "clear" || mode === "scorching" || mode === "samsara_jade") {
          grad.addColorStop(0, colors[0]); grad.addColorStop(1, colors[1]);
          st.tint = grad;
        } else {
          st.tint = colors[0];
        }
        st.tintKey = tintKey;
      }
      ctx.fillStyle = st.tint;
      ctx.fillRect(0, 0, w, h);

      const breath = 0.86 + 0.14 * Math.sin(t * 0.45);
      if (mode === "clear" || mode === "scorching" || mode === "samsara_jade") {
        const jade = mode === "samsara_jade";
        const warm = weatherSprite("soft", jade ? "187,216,190" : mode === "scorching" ? "235,182,105" : "255,237,190");
        weatherDraw(ctx, warm, w * (0.22 + 0.08 * Math.sin(t * 0.08)), h * 0.16, w * 0.95, h * 1.05, (mode === "clear" ? 0.25 : 0.40) * breath);
        weatherDraw(ctx, warm, w * (0.66 + 0.12 * Math.sin(t * 0.06 + 1)), h * 0.62, w * 0.65, h * 0.65, 0.16 * breath);
        if (mode === "clear") weatherClouds(ctx, w, h, t, "92,91,69", 3, 0.10, 9, false);
      } else if (mode === "overcast") {
        weatherClouds(ctx, w, h, t, "35,46,53", 9, 0.43, 16, false);
        weatherClouds(ctx, w, h, t + 18, "205,211,207", 4, 0.22, 10, true);
      } else if (mode === "rain") {
        weatherClouds(ctx, w, h, t, "35,51,60", 5, 0.24, 22, true);
      } else if (mode === "storm") {
        weatherClouds(ctx, w, h, t, "24,32,41", 8, 0.43, 36, false);
        if (!reducedMotion()) {
          const cycle = t % 11.5;
          if (cycle > 7.2 && cycle < 9.0) {
            const flash = Math.sin((cycle - 7.2) / 1.8 * Math.PI);
            weatherDraw(ctx, weatherSprite("cloud", "190,202,210"), w * 0.30, h * 0.12, w * 0.9, h * 0.65, 0.22 * flash);
            ctx.fillStyle = "rgba(174,190,201," + (0.045 * flash).toFixed(3) + ")";
            ctx.fillRect(0, 0, w, h);
          }
        }
      } else if (mode === "fog" || mode === "sea_fog") {
        weatherClouds(ctx, w, h, t, mode === "sea_fog" ? "196,218,213" : "225,230,220", 9, 0.57, 12, true);
        weatherClouds(ctx, w, h, t + 30, "215,226,220", 3, 0.18, 8, false);
      } else if (mode === "snow" || mode === "blizzard") {
        weatherClouds(ctx, w, h, t, "218,226,226", mode === "blizzard" ? 7 : 4, mode === "blizzard" ? 0.34 : 0.18, mode === "blizzard" ? 85 : 14, true);
      } else if (mode === "sandstorm") {
        weatherClouds(ctx, w, h, t, "174,128,70", 8, 0.43, 80, false);
      } else if (mode === "miasma") {
        weatherClouds(ctx, w, h, t, "91,63,112", 8, 0.39, 10, true);
        weatherClouds(ctx, w, h, t + 12, "112,86,128", 3, 0.17, 7, false);
      }

      ctx.lineCap = "round";
      const margin = 60;
      for (let i = 0; i < st.particles.length; i++) {
        const p = st.particles[i], l = p.layer, v = p.v;
        if (mode === "rain" || mode === "storm") {
          const storm = mode === "storm";
          const speed = [310, 455, 610][l] * (0.88 + v * 0.24) * (storm ? 1.30 : 1);
          const slope = (storm ? -0.34 : -0.17) + Math.sin(t * 0.55) * 0.025;
          const len = [8, 14, 23][l] * (0.85 + v * 0.3) * (storm ? 1.25 : 1);
          const x = wrapWeather(p.x * (w + margin * 2) + speed * slope * t, w + margin * 2) - margin;
          const y = wrapWeather(p.y * (h + margin * 2) + speed * t, h + margin * 2) - margin;
          const tx = x - len * slope, ty = y - len;
          ctx.strokeStyle = l === 0 ? "rgba(44,65,75,0.34)" : "rgba(39,57,66,0.34)";
          ctx.lineWidth = [0.7, 1.6, 2.2][l];
          ctx.beginPath(); ctx.moveTo(tx + 0.6, ty); ctx.lineTo(x + 0.6, y); ctx.stroke();
          if (l > 0) {
            ctx.strokeStyle = l === 2 ? "rgba(225,233,231," + (storm ? 0.76 : 0.68) + ")" : "rgba(210,223,225," + (storm ? 0.58 : 0.46) + ")";
            ctx.lineWidth = l === 2 ? 1.15 : 0.85;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
          } else {
            ctx.strokeStyle = "rgba(207,221,224,0.43)";
            ctx.lineWidth = 0.65;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
          }
        } else if (mode === "snow" || mode === "blizzard") {
          const blizz = mode === "blizzard";
          const vy = [23, 39, 61][l] * (0.85 + v * 0.3) * (blizz ? 1.65 : 1);
          const vx = ([8, 15, 24][l] + v * 6) * (blizz ? 5.2 : 1);
          const sway = Math.sin(t * (0.65 + v * 0.65) + p.phase) * [5, 10, 17][l] + Math.sin(t * 0.33) * 12;
          const x = wrapWeather(p.x * (w + margin * 2) + vx * t + sway, w + margin * 2) - margin;
          const y = wrapWeather(p.y * (h + margin * 2) + vy * t, h + margin * 2) - margin;
          const size = [4.0, 7.0, 10.5][l] + v * [1.2, 1.8, 3.0][l];
          if (blizz && l > 0) {
            ctx.strokeStyle = "rgba(231,236,233," + (l === 2 ? 0.30 : 0.20) + ")";
            ctx.lineWidth = l === 2 ? 1.1 : 0.7;
            ctx.beginPath(); ctx.moveTo(x - vx * 0.055, y - vy * 0.055); ctx.lineTo(x, y); ctx.stroke();
          }
          weatherDraw(ctx, weatherSprite("snow", "85,105,112"), x, y, size, size, [0.58, 0.78, 0.91][l]);
        } else if (mode === "sandstorm") {
          const vx = [150, 235, 340][l] * (0.85 + v * 0.3);
          const x = wrapWeather(p.x * (w + 200) + vx * t, w + 200) - 100;
          const y = wrapWeather(p.y * h + Math.sin(t * 0.8 + p.phase) * 12 + t * 12, h);
          if (i % 2 === 0) {
            const len = [35, 62, 100][l] * (0.8 + v * 0.5);
            ctx.strokeStyle = l === 2 ? "rgba(112,76,38,0.58)" : "rgba(229,198,143,0.72)";
            ctx.lineWidth = [0.8, 1.1, 1.45][l];
            ctx.beginPath(); ctx.moveTo(x - len, y - 4);
            ctx.quadraticCurveTo(x - len * 0.5, y - 10 + Math.sin(t + p.phase) * 4, x, y);
            ctx.stroke();
          } else {
            ctx.fillStyle = l === 0 ? "rgba(111,79,43,0.42)" : l === 1 ? "rgba(222,190,137,0.70)" : "rgba(133,94,48,0.65)";
            const r = 0.65 + l * 0.48 + v * 0.55;
            ctx.fillRect(x, y, r * 1.7, r);
          }
        } else if (mode === "miasma") {
          const x = wrapWeather(p.x * w + Math.sin(t * 0.35 + p.phase) * 24 + t * 3, w);
          const y = h - wrapWeather(p.y * h + t * (7 + l * 5 + v * 5), h);
          const pulse = 0.65 + 0.35 * Math.sin(t * 0.9 + p.phase);
          const size = [12, 19, 29][l] + v * 9;
          weatherDraw(ctx, weatherSprite("soft", "157,119,179"), x, y, size * 1.8, size * 1.8, 0.43 * pulse);
          weatherDraw(ctx, weatherSprite("soft", "184,151,195"), x, y, 4 + l * 1.5, 4 + l * 1.5, 0.65 * pulse);
        } else {
          const jade = mode === "samsara_jade";
          const x = wrapWeather(p.x * w + t * (5 + l * 4) + Math.sin(t * 0.35 + p.phase) * 10, w);
          const y = wrapWeather(p.y * h - t * (3 + l * 2) + Math.cos(t * 0.3 + p.phase) * 7, h);
          const pulse = 0.55 + 0.45 * Math.sin(t * 0.7 + p.phase);
          const size = 3.2 + l * 1.8 + v * 1.6;
          weatherDraw(ctx, weatherSprite("soft", jade ? "198,225,200" : "255,235,184"), x, y, size * 1.8, size * 1.8, 0.65 * pulse);
        }
      }

      if ((mode === "rain" || mode === "storm") && !reducedMotion()) {
        const ripples = mode === "storm" ? 9 : 4;
        for (let i = 0; i < ripples; i++) {
          const period = 2.8 + (i % 3) * 0.73;
          const local = t / period + i * 0.618;
          const cycle = Math.floor(local), phase = local - cycle;
          if (phase > 0.48) continue;
          const q = phase / 0.48;
          const rx = 0.06 + wrapWeather(i * 0.381 + cycle * 0.217, 1) * 0.88;
          const ry = 0.16 + wrapWeather(i * 0.617 + cycle * 0.319, 1) * 0.76;
          const radius = 2 + q * (mode === "storm" ? 13 : 9);
          ctx.strokeStyle = "rgba(222,231,226," + (Math.sin(q * Math.PI) * 0.40).toFixed(3) + ")";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.ellipse(rx * w, ry * h, radius, radius * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      protectWeatherLabels(ctx);
    }

    function weatherVisible() {
      const st = atmosState;
      if (!st.host || !st.host.isConnected || document.hidden) return false;
      const scene = document.getElementById("scene-map");
      if (scene && !scene.classList.contains("is-active")) return false;
      const title = document.getElementById("titleScreen");
      if (title && title.classList.contains("is-open")) return false;
      const scroll = document.getElementById("gameScroll");
      if (scroll && scroll.open) return false;
      return true;
    }

    function stopWeatherFrames() {
      const st = atmosState;
      if (st.raf) cancelAnimationFrame(st.raf);
      if (st.timer) clearTimeout(st.timer);
      st.raf = 0;
      st.timer = 0;
      st.lastTs = 0;
    }

    function resizeWeatherCanvas() {
      const st = atmosState;
      if (!st.host || !st.canvas) return false;
      const rect = st.host.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      const changed = st.canvas.width !== cw || st.canvas.height !== ch || st.w !== w || st.h !== h;
      const smallBefore = st.w * st.h < 500000;
      st.w = w; st.h = h; st.dpr = dpr;
      if (changed) {
        st.canvas.width = cw;
        st.canvas.height = ch;
        if (smallBefore !== (w * h < 500000)) st.particles = initParticles(st.mode, w, h);
      }
      return changed;
    }

    function scheduleWeatherFrame(delay) {
      const st = atmosState;
      if (st.raf || st.timer || !weatherVisible() || reducedMotion()) return;
      st.timer = setTimeout(() => {
        st.timer = 0;
        if (weatherVisible() && !reducedMotion()) st.raf = requestAnimationFrame(tickAtmosphere);
      }, delay);
    }

    function tickAtmosphere(ts) {
      const st = atmosState;
      st.raf = 0;
      if (!weatherVisible() || reducedMotion()) {
        stopWeatherFrames();
        return;
      }
      const dt = st.lastTs ? Math.min(0.15, Math.max(0, (ts - st.lastTs) / 1000)) : 0;
      st.lastTs = ts;
      st.time += dt;
      drawWeatherAtmosphere();
      const calm = ["clear", "overcast", "fog", "sea_fog", "miasma", "scorching", "samsara_jade"].includes(st.mode);
      scheduleWeatherFrame(calm ? 50 : 28);
    }

    function resumeWeather() {
      const st = atmosState;
      if (!st.host || !st.canvas || !st.mode) return;
      if (!weatherVisible()) {
        stopWeatherFrames();
        return;
      }
      resizeWeatherCanvas();
      if (reducedMotion()) {
        stopWeatherFrames();
        drawWeatherAtmosphere();
        return;
      }
      if (!st.raf && !st.timer) {
        drawWeatherAtmosphere();
        scheduleWeatherFrame(16);
      }
    }

    function syncWeatherAtmosphere(hostEl, weatherId) {
      if (!window.GameWeather) return;
      const host = hostEl || document.getElementById("weatherAtmosphere");
      if (!host) return;
      const w = weatherId ? window.GameWeather.getDef(weatherId) : window.GameWeather.getDef(window.GameWeather.getCurrent());
      const mode = (w && w.id) || "clear";
      const className = "weather-atmosphere is-" + mode + (host.classList.contains("is-map-layer") ? " is-map-layer" : "");
      if (host.className !== className) host.className = className;
      const st = atmosState;
      let canvas = host.querySelector("canvas");
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        host.appendChild(canvas);
      }
      const hostChanged = st.host !== host || st.canvas !== canvas;
      st.host = host;
      st.canvas = canvas;
      mountWeatherMapLayer(host);
      if (hostChanged) {
        st.w = 0; st.h = 0;
        if (atmosResize) atmosResize.disconnect();
        if (window.ResizeObserver) {
          atmosResize = new ResizeObserver(() => {
            if (!st.host || !st.canvas) return;
            const changed = resizeWeatherCanvas();
            if (changed && weatherVisible()) drawWeatherAtmosphere();
          });
          atmosResize.observe(host);
        }
      }
      if (st.mode !== mode || hostChanged) {
        st.mode = mode;
        const rect = host.getBoundingClientRect();
        st.particles = initParticles(mode, Math.max(1, rect.width || 1200), Math.max(1, rect.height || 800));
        canvas.dataset.weather = mode;
        const wasVisible = weatherVisible();
        if (wasVisible) {
          resizeWeatherCanvas();
          drawWeatherAtmosphere();
        }
      }
      resumeWeather();
    }

    if (!atmosObserver && window.MutationObserver) {
      atmosObserver = new MutationObserver(() => {
        if (!atmosState.host || !atmosState.host.isConnected) {
          if (window.GameWeather && document.getElementById("weatherAtmosphere")) syncWeatherAtmosphere();
          return;
        }
        if (weatherVisible()) resumeWeather();
        else stopWeatherFrames();
      });
      for (const id of ["scene-map", "titleScreen", "gameScroll"]) {
        const el = document.getElementById(id);
        if (el) atmosObserver.observe(el, {
          attributes: true, attributeFilter: ["class", "open"],
          childList: id === "scene-map"
        });
      }
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopWeatherFrames();
      else resumeWeather();
    });
    window.addEventListener("pagehide", stopWeatherFrames);
    window.addEventListener("pageshow", resumeWeather);
    const onWeatherMotionChange = () => {
      stopWeatherFrames();
      resumeWeather();
    };
    if (motionQuery) {
      if (motionQuery.addEventListener) motionQuery.addEventListener("change", onWeatherMotionChange);
      else if (motionQuery.addListener) motionQuery.addListener(onWeatherMotionChange);
    }

    // 顶部天色胶囊：悬停预览，点击固定，委托事件兼容顶栏重绘
    (function initWeatherDetails() {
      let opened = false, pinned = false, suppressed = false;
      let closeTimer = 0;
      const currentPill = () => document.querySelector("#gameTopbar .hud-weather-pill");
      const pillFrom = target => target && target.closest ? target.closest("#gameTopbar .hud-weather-pill") : null;

      function position() {
        const pill = currentPill();
        if (!pill || !opened) return;
        const tip = pill.querySelector(".hud-weather-tip");
        if (!tip) return;
        const anchor = pill.closest(".hud-calendar") || pill;
        const parent = tip.offsetParent || pill;
        const r = parent.getBoundingClientRect();
        const a = anchor.getBoundingClientRect();
        const width = tip.offsetWidth;
        const left = Math.max(10, Math.min(window.innerWidth - width - 10, a.left + (a.width - width) / 2));
        const top = Math.max(10, a.bottom + 8);
        const leftValue = Math.round(left - r.left - parent.clientLeft + parent.scrollLeft) + "px";
        const topValue = Math.round(top - r.top - parent.clientTop + parent.scrollTop) + "px";
        if (tip.style.left !== leftValue) tip.style.left = leftValue;
        if (tip.style.top !== topValue) tip.style.top = topValue;
        tip.style.right = "auto";
        tip.style.maxHeight = Math.max(120, window.innerHeight - top - 12) + "px";
      }

      function apply() {
        document.querySelectorAll("#gameTopbar .hud-weather-pill").forEach(pill => {
          if (pill.classList.contains("is-open") !== opened) pill.classList.toggle("is-open", opened);
          const value = opened ? "true" : "false";
          if (pill.getAttribute("aria-expanded") !== value) pill.setAttribute("aria-expanded", value);
        });
        if (opened) position();
      }
      function cancelClose() {
        if (closeTimer) clearTimeout(closeTimer);
        closeTimer = 0;
      }
      function open(pin) {
        cancelClose();
        opened = true;
        suppressed = false;
        if (pin) pinned = true;
        apply();
      }
      function close(suppress) {
        cancelClose();
        opened = false;
        pinned = false;
        suppressed = !!suppress;
        apply();
      }

      document.addEventListener("pointerover", e => {
        if (e.pointerType && e.pointerType !== "mouse") return;
        const pill = pillFrom(e.target);
        if (!pill || pillFrom(e.relatedTarget) === pill) return;
        cancelClose();
        if (!suppressed) open(false);
      });
      document.addEventListener("pointerout", e => {
        if (e.pointerType && e.pointerType !== "mouse") return;
        const pill = pillFrom(e.target);
        if (!pill || pillFrom(e.relatedTarget) === pill) return;
        suppressed = false;
        cancelClose();
        if (!pinned && opened) {
          closeTimer = setTimeout(() => {
            closeTimer = 0;
            const p = currentPill();
            if (!pinned && !(p && p.matches(":hover"))) close(false);
          }, 160);
        }
      });
      document.addEventListener("click", e => {
        const pill = pillFrom(e.target);
        if (!pill) return;
        const insideTip = e.target.closest && e.target.closest(".hud-weather-tip");
        e.stopPropagation();
        if (insideTip) return;
        if (opened && pinned) close(true);
        else open(true);
      }, true);
      document.addEventListener("pointerdown", e => {
        if (opened && !pillFrom(e.target)) close(false);
      }, true);
      document.addEventListener("focusin", e => {
        const pill = pillFrom(e.target);
        if (pill) {
          if (pill.matches(":focus-visible")) open(false);
        } else if (opened) {
          close(false);
        }
      });
      window.addEventListener("keydown", e => {
        if (e.key === "Escape" && opened) {
          e.preventDefault();
          e.stopImmediatePropagation();
          close(true);
          return;
        }
        const pill = pillFrom(e.target);
        if (pill && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          e.stopPropagation();
          if (opened && pinned) close(true);
          else open(true);
        }
      }, true);
      window.addEventListener("resize", () => { if (opened) position(); });

      const bar = document.getElementById("gameTopbar");
      if (bar && window.MutationObserver) {
        const mo = new MutationObserver(() => {
          if (!currentPill() && opened) {
            close(false);
          } else if (opened) {
            apply();
          }
        });
        mo.observe(bar, { childList: true });
      }
    })();

    if (window.GameWeather && typeof window.GameWeather.registerAtmosphereHook === "function") {
      window.GameWeather.registerAtmosphereHook(syncWeatherAtmosphere);
    }
    if (window.GameState && typeof window.GameState.on === "function") {
      window.GameState.on("weatherChanged", () => {
        if (window.GameHUD && window.GameHUD.renderTopbar) window.GameHUD.renderTopbar();
        syncWeatherAtmosphere();
      });
    }
    // Dev weather bar (?dev=1)
    if (window.GameWeather && new URLSearchParams(window.location.search || "").get("dev") === "1" && !document.getElementById("weatherDevBar")) {
      const cfg = window.GameWeather.getConfig ? window.GameWeather.getConfig() : null;
      if (cfg && cfg.weathers) {
        const bar = document.createElement("div");
        bar.id = "weatherDevBar";
        bar.className = "weather-dev-bar";
        const optsHtml = Object.values(cfg.weathers).map(w => '<option value="' + esc(w.id) + '">' + esc(w.name) + '</option>').join("");
        bar.innerHTML = '<span>天色调试</span><select id="weatherDevSelect" aria-label="选择天气">' + optsHtml + '</select><button type="button" id="weatherDevApply">锁定</button><button type="button" id="weatherDevStep">+4时辰</button>';
        document.body.appendChild(bar);
        const sel = document.getElementById("weatherDevSelect");
        const cur = window.GameWeather.getCurrent && window.GameWeather.getCurrent();
        if (sel && cur) sel.value = cur.id;
        document.getElementById("weatherDevApply")?.addEventListener("click", () => { if (sel) window.GameWeather.setWeather(sel.value, { locked: true, remainingShichen: 8 }); });
        document.getElementById("weatherDevStep")?.addEventListener("click", () => {
          if (window.GameState && window.GameState.advanceTime) {
            const curW = window.GameWeather.getCurrent && window.GameWeather.getCurrent();
            if (curW && curW.locked) window.GameState.set({ weather: Object.assign({}, curW, { locked: false }) });
            window.GameState.advanceTime(4, "dev_weather");
            if (window.GameHUD && window.GameHUD.renderTopbar) window.GameHUD.renderTopbar();
            syncWeatherAtmosphere();
          }
        });
      }
    }

    // 3. 战斗方式弹窗 & 存读档折叠设置
    if (window.GameBattleModes && typeof window.GameBattleModes.setUI === "function") {
      const iconSvg = (n, c) => window.GameIcons ? window.GameIcons.svg(n, c) : "";
      window.GameBattleModes.setUI({
        choose(root) {
          return new Promise(resolve => {
            const pref = window.GameBattleModes.settings();
            const box = document.createElement("div");
            box.className = "ddz-choice";
            box.setAttribute("role", "dialog");
            box.setAttribute("aria-modal", "true");
            box.setAttribute("aria-label", "选择战斗方式");
            const opt = (id, title, desc) => '<button type="button" class="ddz-choice-opt' + (pref.battleMode === id ? " is-last" : "") + '" data-mode="' + id + '"><strong>' + title + '</strong><small>' + desc + '</small></button>';
            box.innerHTML = '<div class="ddz-choice-panel"><h3>选择战斗方式</h3><div class="ddz-choice-list">' +
              opt("taiwu", iconSvg("battle") + " 太吾式对决", "即时交锋，可暂停、施展招式") +
              opt("doudizhu", iconSvg("party") + " 斗地主轮椅", "与队友合力斗地主，五局三胜，每局定 34% 气血") +
              '</div><label class="ddz-choice-remember"><input type="checkbox" data-remember ' + (pref.rememberBattleMode ? "checked" : "") + '> 记住选择（可在「存/读档」里更改）</label></div>';
            root.appendChild(box);
            box.addEventListener("click", ev => {
              const b = ev.target.closest("[data-mode]");
              if (!b) return;
              const id = b.dataset.mode;
              const remember = box.querySelector("[data-remember]").checked;
              window.GameBattleModes.saveSettings({ rememberBattleMode: remember, battleMode: remember ? id : window.GameBattleModes.settings().battleMode });
              box.remove();
              resolve(id);
            });
            box.querySelector(".ddz-choice-opt")?.focus();
          });
        },
        clearChoiceUI() {
          document.querySelectorAll(".ddz-choice").forEach(e => e.remove());
        }
      });
      const saveDlg = document.getElementById("saveLoadDialog");
      const injectBattleModeSettings = () => {
        if (!saveDlg || !saveDlg.open || saveDlg.querySelector(".ddz-leisure-fold")) return;
        const pref = window.GameBattleModes.settings();
        const fold = document.createElement("details");
        fold.className = "ddz-leisure-fold";
        fold.innerHTML = '<summary>更多 · 闲趣旁支与战斗方式设置</summary>' +
          '<div class="ddz-settings"><span>战斗方式</span>' +
          '<select data-ddz-setting data-ui-variant="segmented" aria-label="默认战斗方式">' +
          '<option value="taiwu">太吾式对决（默认）</option>' +
          '<option value="doudizhu">斗地主轮椅（闲趣旁支）</option>' +
          '</select>' +
          '<label><input type="checkbox" data-ddz-ask ' + (pref.askBeforeBattle ? "checked" : "") + '> 每次开战前询问方式</label></div>';
        const head = saveDlg.querySelector(".title-scroll-head");
        if (head) head.after(fold); else saveDlg.prepend(fold);
        const modeSel = fold.querySelector("[data-ddz-setting]");
        modeSel.value = pref.battleMode;
        enhanceSelect(modeSel);
        fold.addEventListener("change", () => {
          const ask = fold.querySelector("[data-ddz-ask]").checked;
          window.GameBattleModes.saveSettings({
            battleMode: fold.querySelector("[data-ddz-setting]").value,
            askBeforeBattle: ask,
            rememberBattleMode: !ask
          });
        });
      };
      if (saveDlg) {
        new MutationObserver(() => injectBattleModeSettings()).observe(saveDlg, { childList: true, attributes: true, attributeFilter: ["open"] });
      }
    }

    // 4. 卷轴「人脉」页签挂载与渲染
    if (window.GameRelations && typeof window.GameRelations.buildTabHtml === "function") {
      let relTabOn = false;
      const mountRelTab = () => {
        const head = document.querySelector("#gameScroll .game-scroll-head");
        if (!head) return;
        const top = head.querySelector(".scroll-top-tabs");
        if (!top || top.querySelector('[data-tab="relations"]')) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.tab = "relations";
        btn.textContent = "人脉";
        top.append(btn);
        top.addEventListener("click", (e) => {
          const b = e.target.closest("button[data-tab]");
          if (!b) return;
          relTabOn = b.dataset.tab === "relations";
          if (relTabOn) setTimeout(renderRelTab, 0);
        });
        head.addEventListener("click", (e) => { if (e.target.closest("[data-close-scroll]")) relTabOn = false; });
        const inner = document.querySelector("#scene-codex .panel-tabs");
        if (inner && !inner.querySelector('[data-tab="relations"]')) {
          const b2 = btn.cloneNode(true);
          b2.className = "tab-chip";
          inner.append(b2);
          inner.addEventListener("click", (e) => {
            const b = e.target.closest("button[data-tab]");
            if (!b) return;
            relTabOn = b.dataset.tab === "relations";
            if (relTabOn) setTimeout(renderRelTab, 0);
          });
        }
      };
      const renderRelTab = () => {
        if (!relTabOn) return;
        mountRelTab();
        const content = document.querySelector("#scene-codex [data-content]");
        if (!content) return;
        document.querySelectorAll("#gameScroll [data-tab]").forEach((b) => {
          const on = b.dataset.tab === "relations";
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on);
        });
        const title = document.getElementById("gameScrollTitle");
        if (title) title.textContent = "江湖人脉";
        content.innerHTML = window.GameRelations.buildTabHtml();
        content.querySelectorAll(".rel-card-portrait img").forEach((img) => { img.addEventListener("error", () => img.remove(), { once: true }); });
      };
      if (typeof window.GameRelations.setTabHook === "function") {
        window.GameRelations.setTabHook(() => { relTabOn = true; renderRelTab(); });
      }
      mountRelTab();
      const scroll = document.getElementById("gameScroll");
      if (scroll) new MutationObserver(() => { mountRelTab(); if (relTabOn && scroll.open) renderRelTab(); }).observe(scroll, { childList: true, subtree: false });
      if (window.GameState && typeof window.GameState.subscribe === "function") {
        window.GameState.subscribe(() => { if (relTabOn) setTimeout(renderRelTab, 0); });
      }
    }
  }

  function boot() {
    enhanceAll(document);
    initPresentationBridges();
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length) {
          m.addedNodes.forEach(node => {
            if (node.nodeType !== 1) return;
            if (node.tagName === "SELECT") enhanceSelect(node);
            else if (node.tagName === "INPUT" && node.type === "range") syncRangeTrack(node);
            else if (node.querySelectorAll) enhanceAll(node);
          });
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  let _uiBooted = false;
  function bootOnce() {
    if (_uiBooted) return;
    _uiBooted = true;
    boot();
  }
  // 静态 defer 模式下等待 DOMContentLoaded；动态延迟加载模式下由 main.js 在全部模块就绪后调用 GameUI.boot()
  if (!window.GameBoot) {
    if (document.readyState === "complete") bootOnce();
    else document.addEventListener("DOMContentLoaded", bootOnce, { once: true });
  }

  window.GameUI = {
    boot: bootOnce,
    enhanceSelect,
    enhanceAll,
    syncRangeTrack,
    closeMenu,
    confirm
  };
})();
