(function () {
  "use strict";

  const NAV = [
    { scene: "hub", icon: "☯", label: "轮回广场" },
    { scene: "map", icon: "🗺", label: "真实界" },
    { scene: "battle", icon: "⚔", label: "演武台" },
    { scene: "codex", icon: "📜", label: "命格功法" },
  ];

  let inited = false;
  let unsub = null;
  let toastSeq = 0;
  let modalChoices = [];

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

  function questLabel(quest) {
    if (!quest) return "尚无六道敕令";
    return quest.title || quest.name || "进行中的敕令";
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
    bar.innerHTML = `
      <div class="tb-player">
        <img class="tb-avatar" src="${esc(portraitOf(hero))}" alt="${esc(hero.name)}" />
        <div class="tb-pinfo">
          <div class="tb-pname">
            <span>${esc(hero.name)}</span>
            <span class="seal-tag gold">${esc(s.realm || hero.realm || "开窍")}</span>
          </div>
          <div class="tb-bars" title="气血 / 真气">
            <div class="mini-bar hp"><i style="width:${pct(s.outerHp, s.outerMax)}%"></i></div>
            <div class="mini-bar qi"><i style="width:${pct(s.innerHp, s.innerMax)}%"></i></div>
          </div>
        </div>
      </div>
      <div class="tb-center">
        <span class="seal-tag">敕令</span>
        <span class="tb-quest-text">${esc(questLabel(s.activeQuest))}</span>
      </div>
      <div class="tb-right">
        <div class="tb-stat" id="tbMerit">善功 <strong>${esc(s.merit)}</strong></div>
        <div class="tb-stat tb-silver" id="tbSilver">银两 <strong>${esc(s.silver != null ? s.silver : 0)}</strong></div>
        <div class="tb-stat">时辰 <strong>${esc(s.shichen)}</strong>/${esc(s.shichenMax)}</div>
        <div class="tb-audio">
          <button type="button" data-act="mute" title="${muted ? "取消静音" : "静音"}">${muted ? "🔇" : "🔊"}</button>
          <input type="range" min="0" max="1" step="0.01" value="${vol}" data-act="volume" aria-label="音量" />
        </div>
        <div class="tb-links">
          <button type="button" data-act="title">主菜单</button>
          <a href="index.html">舆图志</a>
          <a href="wiki.html">典籍百科</a>
        </div>
      </div>
    `;
  }

  function renderBottomNav() {
    const nav = $("gameBottomNav");
    const s = st();
    if (!nav || !s) return;
    const scene = s.scene || "hub";
    nav.innerHTML = NAV.map((item) => `
      <button type="button" class="nav-btn${scene === item.scene ? " is-active" : ""}" data-scene="${item.scene}">
        <span class="nav-icon">${item.icon}</span>
        <span class="nav-label">${item.label}</span>
      </button>
    `).join("") + `
      <span class="nav-divider" aria-hidden="true"></span>
      <button type="button" class="nav-btn" data-act="party">
        <span class="nav-icon">👥</span>
        <span class="nav-label">队伍</span>
      </button>
    `;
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
  }

  function playPage() {
    if (window.GameAudio && window.GameAudio.play) window.GameAudio.play("page");
  }

  function isCodexHref(href) {
    if (!href) return false;
    try {
      const path = new URL(href, window.location.href).pathname.replace(/\\/g, "/");
      return /\/(index|wiki)\.html$/i.test(path);
    } catch (err) {
      return /(^|\/)(index|wiki)\.html([?#]|$)/i.test(String(href));
    }
  }

  function closeCodexOverlay() {
    const overlay = $("codexOverlay");
    if (!overlay || !overlay.classList.contains("is-open")) return;
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = "";
    playPage();
  }

  function openCodexOverlay(url, title) {
    const overlay = $("codexOverlay");
    if (!overlay || !url) return;
    const safeUrl = String(url);
    const safeTitle = title || "典籍";
    overlay.innerHTML = `
      <div class="codex-overlay-frame" role="dialog" aria-modal="true" aria-label="${esc(safeTitle)}">
        <div class="codex-overlay-bar">
          <div class="codex-overlay-lead">
            <span class="codex-overlay-seal" aria-hidden="true">卷</span>
            <h3 class="codex-overlay-title">${esc(safeTitle)}</h3>
          </div>
          <div class="codex-overlay-actions">
            <a class="codex-overlay-newtab" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">新标签页打开</a>
            <button type="button" class="btn-gold" data-act="close-codex">返回轮回</button>
          </div>
        </div>
        <iframe class="codex-overlay-iframe" src="${esc(safeUrl)}" title="${esc(safeTitle)}"></iframe>
      </div>
    `;
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    playPage();
  }

  function openEventModal(opts) {
    const modal = $("eventModal");
    if (!modal) return;
    const cfg = opts || {};
    modalChoices = Array.isArray(cfg.choices) ? cfg.choices : [];
    modal.innerHTML = `
      <div class="modal-scroll" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div style="display:flex;align-items:center;gap:8px;min-width:0">
            ${cfg.badge ? `<span class="seal-tag">${esc(cfg.badge)}</span>` : ""}
            <h3>${esc(cfg.title || "江湖际遇")}</h3>
          </div>
          <button type="button" class="btn-ink" data-act="close-modal">收卷</button>
        </div>
        <div class="modal-body">${cfg.body || ""}</div>
        <div class="modal-choices">
          ${modalChoices.map((c, i) => `
            <button type="button" class="modal-choice-btn" data-choice="${i}">
              <span>${esc(c.label || "继续")}</span>
              ${c.tag ? `<span class="seal-tag gold">${esc(c.tag)}</span>` : ""}
            </button>
          `).join("")}
        </div>
      </div>
    `;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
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
    const link = ev.target.closest(".tb-links a");
    if (link && isCodexHref(link.getAttribute("href"))) {
      ev.preventDefault();
      const href = link.getAttribute("href");
      const title = (link.textContent || "").trim() || (/wiki\.html/i.test(href) ? "典籍百科" : "舆图志");
      openCodexOverlay(href, title);
      return;
    }
    const titleBtn = ev.target.closest("[data-act='title']");
    if (titleBtn) {
      playUi();
      if (window.GameTitle && window.GameTitle.open) window.GameTitle.open();
      return;
    }
    const muteBtn = ev.target.closest("[data-act='mute']");
    if (!muteBtn) return;
    unlockAudio();
    if (window.GameAudio && window.GameAudio.toggleMute) {
      const muted = window.GameAudio.toggleMute();
      if (window.GameState) window.GameState.set({ audio: { ...(st().audio || {}), muted: muted, volume: audioVolume() } });
    }
    renderTopbar();
  }

  function onTopbarInput(ev) {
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
    const partyBtn = ev.target.closest("[data-act='party']");
    if (partyBtn) {
      playUi();
      togglePartyDrawer();
      return;
    }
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
      closeEventModal();
      return;
    }
    const choiceBtn = ev.target.closest("[data-choice]");
    if (!choiceBtn) return;
    const idx = Number(choiceBtn.getAttribute("data-choice"));
    const choice = modalChoices[idx];
    closeEventModal();
    if (choice && typeof choice.onClick === "function") choice.onClick();
  }

  function onCodexOverlayClick(ev) {
    const overlay = $("codexOverlay");
    if (!overlay) return;
    if (ev.target === overlay || ev.target.closest("[data-act='close-codex']")) {
      closeCodexOverlay();
    }
  }

  function onKey(ev) {
    if (ev.key === "Escape") {
      const overlay = $("codexOverlay");
      if (overlay && overlay.classList.contains("is-open")) {
        closeCodexOverlay();
        return;
      }
      closeEventModal();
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
    const overlay = $("codexOverlay");
    if (topbar) {
      topbar.addEventListener("click", onTopbarClick);
      topbar.addEventListener("input", onTopbarInput);
    }
    if (nav) nav.addEventListener("click", onNavClick);
    if (drawer) drawer.addEventListener("click", onDrawerClick);
    if (backdrop) backdrop.addEventListener("click", () => togglePartyDrawer(false));
    if (modal) modal.addEventListener("click", onModalClick);
    if (overlay) overlay.addEventListener("click", onCodexOverlayClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", unlockAudio, { once: true });
    if (window.GameState && window.GameState.subscribe) {
      unsub = window.GameState.subscribe(() => render());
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
    openCodexOverlay,
    closeCodexOverlay,
    toast,
  };
})();
