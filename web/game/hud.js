(function () {
  "use strict";

  const NAV = [
    { scene: "map", icon: "map", label: "真实界大地图" },
    { scene: "codex", icon: "codex", label: "命格行囊" },
    { scene: "battle", icon: "battle", label: "演武战斗" },
    { scene: "hub", icon: "samsara", label: "六道光柱" },
  ];

  let inited = false;
  let toastSeq = 0;
  let modalChoices = [];
  let modalDismiss = null;
  let modalTrigger = null;

  const icon = window.GameIcons.svg;
  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function st() {
    return window.GameState ? window.GameState.get() : null;
  }

  function charOf(id) {
    if (!window.GameState || !id) return null;
    return window.GameState.getChar(id);
  }

  function portraitOf(ch) {
    if (window.GameState && window.GameState.getPortraitUrl) {
      return window.GameState.getPortraitUrl(ch);
    }
    return (ch && ch.portrait) || "";
  }

  function aliasOf(ch) {
    if (!ch) return "";
    if (ch.alias) return ch.alias;
    if (Array.isArray(ch.aliases) && ch.aliases.length) return ch.aliases[0];
    return "";
  }

  function pct(cur, max) {
    const m = Math.max(1, Number(max) || 1);
    return Math.max(0, Math.min(100, (Number(cur) || 0) / m * 100));
  }

  function unlockAudio() {
    if (window.GameAudio && window.GameAudio.unlockBgm) window.GameAudio.unlockBgm();
  }

  function playUi() {
    unlockAudio();
    if (window.GameFX && window.GameFX.play) window.GameFX.play("ui");
    else if (window.GameAudio && window.GameAudio.play) window.GameAudio.play("page");
  }

  function audioMuted() {
    if (window.GameAudio && window.GameAudio.isMuted) return !!window.GameAudio.isMuted();
    const s = st();
    return !!(s && s.audio && s.audio.muted);
  }

  function audioVolume() {
    if (window.GameAudio && window.GameAudio.getVolume) return Number(window.GameAudio.getVolume()) || 0;
    const s = st();
    return s && s.audio ? Number(s.audio.volume) || 0 : 0.65;
  }

  function renderTopbar() {
    const bar = $("gameTopbar");
    const s = st();
    if (!bar || !s) return;
    const hero = charOf(s.protagonistId) || { name: "轮回者", realm: s.realm };
    const muted = audioMuted();
    const vol = audioVolume();
    const calendar = window.GameCalendar.normalize(s.calendar);
    const period = window.GameCalendar.getPeriod(calendar.shichen);
    const date = window.GameCalendar.format(calendar).split(" ").join(" · ");
    const rations = window.GameState.getItemQty(window.GameEvents.FOOD_ID);
    const resource = (name, label, value, id = "") =>
      `<div class="tb-stat" ${id ? `id="${id}"` : ""}>${icon(name)}<span>${label}</span><strong>${esc(value)}</strong></div>`;
    const action = (name, label, glyph, extra = "") =>
      `<button type="button" class="btn-ink" data-act="${name}" title="${label}" aria-label="${label}" ${extra}>${icon(glyph)}<span>${label}</span></button>`;
    const vital = (glyph, label, cur, max, cls) =>
      `<span class="tb-vital" title="${label} ${esc(cur)}/${esc(max)}">${icon(glyph)}
        <span class="mini-bar ${cls}" role="meter" aria-label="${label}" aria-valuenow="${pct(cur, max)}"><i style="width:${pct(cur, max)}%"></i></span>
      </span>`;
    bar.innerHTML = `
      <div class="tb-player">
        <button type="button" class="tb-identity" data-act="character" title="查看命格">
          ${window.GameIcons.logo("hud-crest")}
          <span class="tb-pname">${esc(hero.name)} <span class="seal-tag gold">${esc(s.realm || hero.realm || "开窍")}</span></span>
        </button>
        <div class="tb-bars">
          ${vital("hp", "气血", s.outerHp, s.outerMax, "hp")}
          ${vital("guard", "护体真气", s.innerHp, s.innerMax, "qi")}
        </div>
      </div>
      <div class="hud-calendar">
        ${icon(period.icon)}
        <div><strong>大晋江湖历</strong><time>${esc(date)} · ${esc(period.label)}</time></div>
      </div>
      <div class="tb-resources">
        ${resource("silver", "银两", s.silver ?? 0, "tbSilver")}
        ${resource("rations", "干粮", rations)}
        ${resource("merit", "善功", s.merit, "tbMerit")}
      </div>
      <div class="tb-actions">
        ${action("hub", "六道光柱", "samsara")}
        ${action("party", "队伍", "party")}
        ${action("mute", muted ? "开启音效" : "关闭音效", muted ? "soundOff" : "soundOn")}
        <input type="range" min="0" max="1" step="0.01" value="${vol}" data-act="volume" aria-label="音量" />
        ${action("title", "回到主菜单", "exit")}
      </div>
    `;
  }

  function renderBottomNav() {
    const nav = $("gameBottomNav");
    const s = st();
    if (!nav || !s) return;
    const scene = s.scene || "map";
    nav.innerHTML = NAV.map((item) => `
      <button type="button" class="nav-btn${scene === item.scene ? " is-active" : ""}" data-scene="${item.scene}"
        ${scene === item.scene ? 'aria-current="page"' : ""}>
        ${icon(item.icon, "nav-icon")}
        <span class="nav-label">${item.label}</span>
      </button>
    `).join("");
  }

  function renderPartyDrawer() {
    const drawer = $("partyDrawer");
    const s = st();
    if (!drawer || !s) return;
    const ids = Array.isArray(s.partyIds) ? s.partyIds : [];
    drawer.innerHTML = `
      <div class="panel-head">
        <h3>轮回小队</h3>
        <button type="button" class="btn-ink" data-act="close-party">收起</button>
      </div>
      <div class="panel-body">
        ${ids.map((id, idx) => {
          const ch = charOf(id) || { name: "空位", faction: "尚未编入" };
          const leader = id === s.protagonistId || idx === 0;
          return `
            <article class="party-card${leader ? " is-leader" : ""}">
              <img src="${esc(portraitOf(ch))}" alt="${esc(ch.name)}" />
              <div class="party-card-meta">
                <div class="party-card-name">
                  <span>${esc(ch.name)}</span>
                  ${leader ? '<span class="seal-tag gold">队长</span>' : ""}
                </div>
                <div class="party-card-sub">${esc(ch.faction || ch.camp || "")}${aliasOf(ch) ? " · " + esc(aliasOf(ch)) : ""}</div>
                <div class="party-card-sub">${esc(ch.realm || s.realm || "")}</div>
              </div>
            </article>
          `;
        }).join("")}
        <p class="party-card-sub" style="padding:4px 2px 0">气血 ${esc(s.outerHp)}/${esc(s.outerMax)} · 真气 ${esc(s.innerHp)}/${esc(s.innerMax)}</p>
      </div>
    `;
  }

  function render() {
    renderTopbar();
    renderBottomNav();
    renderPartyDrawer();
  }

  function togglePartyDrawer(open) {
    const drawer = $("partyDrawer");
    const backdrop = $("drawerBackdrop");
    if (!drawer || !backdrop) return;
    const next = typeof open === "boolean" ? open : !drawer.classList.contains("is-open");
    drawer.classList.toggle("is-open", next);
    backdrop.classList.toggle("is-open", next);
    drawer.setAttribute("aria-hidden", next ? "false" : "true");
    if (next) renderPartyDrawer();
  }

  function closeEventModal() {
    const modal = $("eventModal");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = "";
    modalChoices = [];
    modalDismiss = null;
    modalTrigger?.focus();
    modalTrigger = null;
  }

  function openEventModal(opts) {
    const modal = $("eventModal");
    if (!modal) return;
    const cfg = opts || {};
    if (!modal.classList.contains("is-open")) modalTrigger = document.activeElement;
    modalChoices = Array.isArray(cfg.choices) ? cfg.choices : [];
    modalDismiss = cfg.onDismiss;
    modal.innerHTML = `
      <div class="modal-scroll${cfg.variant === "samsara" ? " modal-samsara" : cfg.variant === "services" ? " modal-services" : ""}" role="dialog" aria-modal="true" aria-labelledby="eventTitle">
        <div class="modal-head">
          <div style="display:flex;align-items:center;gap:8px;min-width:0">
            ${cfg.badge ? `<span class="seal-tag">${esc(cfg.badge)}</span>` : ""}
            <h3 id="eventTitle">${esc(cfg.title || "江湖际遇")}</h3>
          </div>
          <button type="button" class="btn-ink" data-act="close-modal">收卷</button>
        </div>
        <div class="modal-body">${cfg.body || ""}</div>
        <div class="modal-choices">
          ${modalChoices.map((c, i) => `
            <button type="button" class="modal-choice-btn" data-choice="${i}" ${c.disabled ? "disabled" : ""}>
              <span>${c.icon ? icon(c.icon) : ""}${esc(c.label || "继续")}${window.GameItems.originalBadge(c.item)}</span>
              ${c.tag ? `<span class="seal-tag gold">${esc(c.tag)}</span>` : ""}
            </button>
          `).join("")}
        </div>
      </div>
    `;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    (modal.querySelector("[data-choice]:not(:disabled)") || modal.querySelector("[data-act=close-modal]")).focus();
    playUi();
  }

  function toast(msg) {
    const host = $("gameToastHost");
    if (!host || !msg) return;
    const el = document.createElement("div");
    el.className = "game-toast";
    el.textContent = String(msg);
    host.appendChild(el);
    const id = ++toastSeq;
    el.dataset.toastId = String(id);
    if (window.gsap) {
      window.gsap.fromTo(el, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.22 });
    }
    window.setTimeout(() => {
      if (window.gsap) {
        window.gsap.to(el, {
          opacity: 0,
          y: -6,
          duration: 0.28,
          onComplete: () => el.remove(),
        });
      } else {
        el.remove();
      }
    }, 2400);
  }

  function onTopbarClick(ev) {
    const action = ev.target.closest("button[data-act]")?.dataset.act;
    if (!action) return;
    if (action !== "mute") {
      playUi();
      if (action === "party") return togglePartyDrawer();
      togglePartyDrawer(false);
      if (action === "title") return window.GameTitle.open();
      window.GameRouter.go(action === "character" ? "codex" : "hub");
      return;
    }
    unlockAudio();
    if (window.GameAudio && window.GameAudio.toggleMute) {
      const muted = window.GameAudio.toggleMute();
      if (window.GameState) window.GameState.set({ audio: { ...(st().audio || {}), muted: muted, volume: audioVolume() } });
    }
    renderTopbar();
  }

  function onTopbarVolumeChange(ev) {
    const slider = ev.target.closest("[data-act='volume']");
    if (!slider) return;
    unlockAudio();
    const v = Math.max(0, Math.min(1, Number(slider.value) || 0));
    if (window.GameAudio && window.GameAudio.setVolume) window.GameAudio.setVolume(v);
    if (window.GameState) {
      const s = st();
      window.GameState.set({ audio: { ...(s.audio || {}), muted: audioMuted(), volume: v } });
    }
  }

  function onNavClick(ev) {
    const btn = ev.target.closest(".nav-btn[data-scene]");
    if (!btn) return;
    playUi();
    togglePartyDrawer(false);
    if (window.GameRouter && window.GameRouter.go) window.GameRouter.go(btn.getAttribute("data-scene"), {});
  }

  function onDrawerClick(ev) {
    if (ev.target.closest("[data-act='close-party']")) {
      playUi();
      togglePartyDrawer(false);
    }
  }

  function onModalClick(ev) {
    const modal = $("eventModal");
    if (!modal) return;
    if (ev.target === modal || ev.target.closest("[data-act='close-modal']")) {
      dismissEventModal();
      return;
    }
    const choiceBtn = ev.target.closest("[data-choice]");
    if (!choiceBtn || choiceBtn.disabled) return;
    const idx = Number(choiceBtn.getAttribute("data-choice"));
    const choice = modalChoices[idx];
    closeEventModal();
    if (choice && typeof choice.onClick === "function") choice.onClick();
  }

  function dismissEventModal() {
    const onDismiss = modalDismiss;
    closeEventModal();
    onDismiss?.();
  }

  function onKey(ev) {
    if (ev.key === "Tab" && $("eventModal").classList.contains("is-open")) {
      const buttons = $("eventModal").querySelectorAll("button");
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if ((!ev.shiftKey && document.activeElement === last) || (ev.shiftKey && document.activeElement === first)) {
        ev.preventDefault();
        (ev.shiftKey ? last : first).focus();
      }
    }
    if (ev.key === "Escape") {
      dismissEventModal();
      togglePartyDrawer(false);
    }
  }

  function init() {
    if (inited) {
      render();
      return;
    }
    inited = true;
    const topbar = $("gameTopbar");
    const nav = $("gameBottomNav");
    const drawer = $("partyDrawer");
    const backdrop = $("drawerBackdrop");
    const modal = $("eventModal");
    if (topbar) {
      topbar.addEventListener("click", onTopbarClick);
      topbar.addEventListener("change", onTopbarVolumeChange);
    }
    if (nav) nav.addEventListener("click", onNavClick);
    if (drawer) drawer.addEventListener("click", onDrawerClick);
    if (backdrop) backdrop.addEventListener("click", () => togglePartyDrawer(false));
    if (modal) modal.addEventListener("click", onModalClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", unlockAudio, { once: true });
    if (window.GameState && window.GameState.subscribe) {
      window.GameState.subscribe(() => render());
    }
    if (window.GameState && window.GameState.on) {
      window.GameState.on("merit", (payload) => {
        const delta = payload && payload.delta;
        if (delta) toast((delta > 0 ? "善功 +" : "善功 ") + delta + (payload.reason ? " · " + payload.reason : ""));
      });
      window.GameState.on("silver", (payload) => {
        const delta = payload && payload.delta;
        if (delta) toast((delta > 0 ? "银两 +" : "银两 ") + delta + (payload.reason ? " · " + payload.reason : ""));
      });
      window.GameState.on("breakthrough", (payload) => {
        if (payload && payload.to) toast("破境成功 · 踏入" + payload.to);
      });
    }
    render();
  }

  window.GameHUD = {
    init,
    render,
    togglePartyDrawer,
    openEventModal,
    closeEventModal,
    escapeHtml: esc,
    toast,
  };
})();
