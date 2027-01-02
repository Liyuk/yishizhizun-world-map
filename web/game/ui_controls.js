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
    const atmosState = { raf: 0, particles: [], mode: "none", lastTs: 0, canvas: null, host: null };
    const reducedMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const rngNext = () => (window.EngineCore && window.EngineCore.rng ? window.EngineCore.rng.next() : 0.5);
    function initParticles(mode, w, h) {
      const count = mode === "storm" ? 56 : mode === "rain" ? 36 : mode === "blizzard" ? 52 : mode === "snow" ? 32 : mode === "sandstorm" ? 48 : mode === "miasma" ? 22 : 0;
      const arr = [];
      for (let i = 0; i < count; i++) {
        arr.push({
          x: rngNext() * w, y: rngNext() * h,
          len: mode === "storm" ? 14 + rngNext() * 10 : 8 + rngNext() * 7,
          r: mode === "miasma" ? 2.2 + rngNext() * 3.5 : 1 + rngNext() * 1.6,
          vx: mode === "sandstorm" ? 4.2 + rngNext() * 2.8 : mode === "blizzard" ? 2.4 + rngNext() * 1.8 : mode === "storm" ? -1.4 : mode === "rain" ? -0.7 : (rngNext() - 0.5) * 0.5,
          vy: mode === "storm" ? 7.5 + rngNext() * 3 : mode === "rain" ? 4.8 + rngNext() * 2 : mode === "blizzard" ? 2.5 + rngNext() * 1.6 : mode === "snow" ? 0.9 + rngNext() * 0.8 : mode === "sandstorm" ? 0.9 + rngNext() * 0.7 : -0.35 - rngNext() * 0.35,
          a: mode === "miasma" ? 0.14 + rngNext() * 0.14 : 0.22 + rngNext() * 0.28
        });
      }
      return arr;
    }
    function tickAtmosphere(ts) {
      atmosState.raf = 0;
      const host = atmosState.host, canvas = atmosState.canvas;
      if (!host || !canvas || atmosState.mode === "none" || reducedMotion()) return;
      const scene = document.getElementById("scene-map");
      if (scene && !scene.classList.contains("is-active")) return;
      if (ts - atmosState.lastTs >= 40) {
        atmosState.lastTs = ts;
        const rect = host.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w; canvas.height = h;
          atmosState.particles = initParticles(atmosState.mode, w, h);
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, w, h);
          const mode = atmosState.mode, list = atmosState.particles;
          for (let i = 0; i < list.length; i++) {
            const p = list[i];
            p.x += p.vx; p.y += p.vy;
            if (p.x > w + 12) p.x = -8; if (p.x < -12) p.x = w + 8;
            if (p.y > h + 12) p.y = -8; if (p.y < -12) p.y = h + 8;
            if (mode === "rain" || mode === "storm") {
              ctx.strokeStyle = mode === "storm" ? "rgba(176,198,212," + p.a + ")" : "rgba(164,188,200," + (p.a * 0.85) + ")";
              ctx.lineWidth = mode === "storm" ? 1.25 : 0.9;
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 1.6, p.y + p.len); ctx.stroke();
            } else if (mode === "sandstorm") {
              ctx.strokeStyle = "rgba(198,168,118," + (p.a * 0.9) + ")";
              ctx.lineWidth = 1.1;
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.len * 0.9, p.y + 1.5); ctx.stroke();
            } else if (mode === "snow" || mode === "blizzard") {
              ctx.fillStyle = "rgba(226,234,236," + p.a + ")";
              ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
            } else if (mode === "miasma") {
              ctx.fillStyle = "rgba(154,126,178," + p.a + ")";
              ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      }
      atmosState.raf = requestAnimationFrame(tickAtmosphere);
    }
    function syncWeatherAtmosphere(hostEl, weatherId) {
      if (!window.GameWeather) return;
      const host = hostEl || document.getElementById("weatherAtmosphere");
      if (!host) return;
      const w = weatherId ? window.GameWeather.getDef(weatherId) : window.GameWeather.getDef(window.GameWeather.getCurrent());
      const mode = (w && w.particle) || "none";
      host.className = "weather-atmosphere is-" + (w ? w.id : "clear");
      atmosState.host = host;
      let canvas = host.querySelector("canvas");
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        host.appendChild(canvas);
      }
      atmosState.canvas = canvas;
      if (mode === "none" || mode === "fog" || mode === "heat" || reducedMotion()) {
        atmosState.mode = "none";
        if (atmosState.raf) { cancelAnimationFrame(atmosState.raf); atmosState.raf = 0; }
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      if (atmosState.mode !== mode) {
        atmosState.mode = mode;
        const rect = host.getBoundingClientRect();
        atmosState.particles = initParticles(mode, Math.max(300, rect.width || 1200), Math.max(200, rect.height || 800));
      }
      if (!atmosState.raf) atmosState.raf = requestAnimationFrame(tickAtmosphere);
    }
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

  // ui_controls 先于 achievements 等模块加载；defer 脚本执行时 readyState 已是 interactive，
  // 必须等到 DOMContentLoaded（全部 defer 脚本执行完毕）再注册成就录渲染器，否则成就录空白。
  if (document.readyState === "complete") boot();
  else document.addEventListener("DOMContentLoaded", boot, { once: true });

  window.GameUI = {
    enhanceSelect,
    enhanceAll,
    syncRangeTrack,
    closeMenu,
    confirm
  };
})();
