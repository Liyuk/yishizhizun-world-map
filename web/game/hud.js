(function () {
  "use strict";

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
    window.GameAudio.play("click");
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
    const hero = window.GameState.getPlayerChar();
    const muted = audioMuted();
    const vol = audioVolume();
    const calendar = window.GameCalendar.normalize(s.calendar);
    const period = window.GameCalendar.getPeriod(calendar.shichen);
    const date = window.GameCalendar.format(calendar).split(" ").join(" · ");
    const location = window.WORLD_DATA?.pois?.find(poi => poi.id === s.currentPoiId)?.name || "真实界";
    const quest = s.activeQuest;
    const rations = window.GameState.getItemQty(window.GameEvents.FOOD_ID);
    const fighter = s.scene === "battle" && s.battle?.left;
    const guardMax = fighter?.maxGuard ?? window.GameState.getComputedStats().maxGuard;
    const focused = bar.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    const resource = (name, label, value) =>
      `<div class="tb-stat" title="${label}">${icon(name)}<span>${label}</span><strong>${esc(value)}</strong></div>`;
    const action = (name, label, glyph, className) =>
      `<button type="button" class="${className}" data-act="${name}" title="${label}" aria-label="${label}">${icon(glyph)}<span>${label}</span></button>`;
    const vital = (glyph, label, cur, max, cls) =>
      `<span class="tb-vital" title="${label} ${esc(cur)}/${esc(max)}">${icon(glyph)}
        <span class="mini-bar ${cls}" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100"
          aria-valuenow="${pct(cur, max)}" aria-valuetext="${esc(cur)}/${esc(max)}"><i style="width:${pct(cur, max)}%"></i></span>
      </span>`;
    const html = `
      <div class="hud-cluster hud-hero">
        <div class="tb-player">
          <button type="button" class="tb-identity" data-act="character" title="查看命格">
            <span class="hud-avatar-ring">
              <img class="hud-crest hud-portrait" src="${esc(portraitOf(hero))}" alt="">
              <span class="hud-ring-overlay" aria-hidden="true"></span>
            </span>
            <span class="tb-pname">${esc(hero.name)} <small>${esc(s.realm || hero.realm || "开窍")}</small></span>
          </button>
          <div class="tb-bars">
            ${vital("hp", "外伤气血", fighter?.outerHp ?? s.outerHp, fighter?.maxOuter ?? s.outerMax, "hp")}
            ${vital("qi", "内伤气血", fighter?.innerHp ?? s.innerHp, fighter?.maxInner ?? s.innerMax, "qi")}
            ${vital("guard", "护体", Math.round(fighter?.guardHp ?? guardMax), guardMax, "guard")}
          </div>
        </div>
        ${Array.isArray(s.partyIds) && s.partyIds.length > 1 ? `<div class="hud-companions" aria-label="同行队友">${s.partyIds.slice(1).map((cid) => {
          const ch = charOf(cid) || { id: cid, name: "同伴" };
          const cStats = window.GameState.getComputedStats ? window.GameState.getComputedStats(null, null, cid) : { maxHp: 100 };
          const cRec = (s.companions && s.companions[cid]) || {};
          const cMax = Number(cRec.outerMax) || cStats.maxHp || 100;
          const cHp = cRec.outerHp != null ? Number(cRec.outerHp) : cMax;
          return `<button type="button" class="hud-comp-btn" data-act="companion" data-member-id="${esc(cid)}" title="${esc(ch.name)} · 点击查看命格装备" aria-label="查看队友 ${esc(ch.name)}">
            <span class="hud-comp-ring"><img src="${esc(portraitOf(ch))}" alt="${esc(ch.name)}" /></span>
            <span class="hud-comp-hp"><i style="width:${pct(cHp, cMax)}%"></i></span>
          </button>`;
        }).join("")}</div>` : ""}
        ${quest ? `<button type="button" class="hud-quest" id="hudQuestPill" data-act="track" title="${esc("任务志 · " + quest.title + (window.GameStoryDirector?.formatGuideText?.(quest) ? (" | " + window.GameStoryDirector.formatGuideText(quest)) : ""))}">
          ${icon("quest")}<span>${esc(quest.title || "当前敕令")}</span>
        </button>` : ""}
      </div>
      <div class="hud-cluster hud-calendar">
        ${icon(period.icon)}
        <div><time>${esc(date)}</time><strong>${esc(location)}</strong></div>
        ${window.GameWeather ? window.GameWeather.renderHudBadge(s.weather, window.GameWeather.regionOfPoi(s.currentPoiId)) : ""}
      </div>
      <div class="hud-cluster hud-purse">
        <div class="tb-resources">
          ${resource("silver", "银两", s.silver ?? 0)}
          ${resource("rations", "干粮", rations)}${s.hungry ? '<span class="hud-hungry-tag" title="干粮耗尽：脚程变慢、暂停行旅回血">饥疲</span>' : ""}
          ${resource("merit", "善功", s.merit)}
        </div>
        <div class="tb-actions">
          ${action("save", "存/读档", "save", "hud-round")}
          ${action("mute", muted ? "开启音效" : "静音", muted ? "soundOff" : "soundOn", "hud-round")}
          ${action("title", "回主菜单", "exit", "hud-round")}
          <input type="range" min="0" max="1" step="0.01" value="${vol}" data-act="volume" aria-label="音量" />
        </div>
        ${window.GameTimeline ? `<div class="hud-tracker" aria-label="行程期限">${window.GameTimeline.renderHudStrip(s)}</div>` : ""}
      </div>
      <nav class="hud-cluster hud-strip" aria-label="江湖行止">
        <button type="button" class="hud-strip-btn" data-act="inventory" title="卷册（行囊 · 功法 · 典籍 · 势力 · 任务志）">${icon("codex")}<span>卷册</span></button>
        <i class="hud-strip-sep" aria-hidden="true"></i>
        <button type="button" class="hud-strip-btn is-crimson" data-act="hub" title="六道轮回广场">${icon("samsara")}<span>六道</span></button>
        <i class="hud-strip-sep" aria-hidden="true"></i>
        <button type="button" class="hud-strip-btn" data-act="location" title="${window.GameMap?.hasInteriorServices?.() ? "据点服务总览" : "当前据点"}">${icon("map")}<span>据点</span></button>
      </nav>
    `;
    if (bar.renderedHud === html) return;
    bar.renderedHud = html;
    bar.innerHTML = html;
    if (window.GameWeather && window.GameWeather.syncAtmosphere) window.GameWeather.syncAtmosphere();
    if (focused) bar.querySelector(`[data-act="${focused}"]`)?.focus({ preventScroll: true });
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
          const ch = (id === s.protagonistId ? window.GameState.getPlayerChar() : charOf(id)) || { name: "空位", faction: "尚未编入" };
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
                <div class="party-card-sub">${esc(leader ? (s.realm || window.GameState.getCanonEraRealm(ch)) : window.GameState.getCanonEraRealm(ch))}</div>
              </div>
            </article>
          `;
        }).join("")}
        <p class="party-card-sub" style="padding:4px 2px 0">气血 ${esc(s.outerHp)}/${esc(s.outerMax)} · 真气 ${esc(s.innerHp)}/${esc(s.innerMax)}</p>
      </div>
    `;
  }

  function renderGuideBanner() {
    const s = st();
    const topbar = $("gameTopbar");
    if (!topbar || !s) return;
    let banner = $("gameGuideBanner");
    const guide = (window.GameStoryDirector && window.GameStoryDirector.getProgressiveGuide)
      ? window.GameStoryDirector.getProgressiveGuide(s)
      : null;
    const step = guide && guide.activeStep;
    const inMapOrHub = s.scene === "map" || s.scene === "hub" || !s.scene;
    if (!step || !inMapOrHub) {
      if (banner) banner.hidden = true;
      return;
    }
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "gameGuideBanner";
      banner.className = "guide-banner";
      banner.setAttribute("role", "status");
      topbar.insertAdjacentElement("afterend", banner);
      banner.addEventListener("click", (ev) => {
        const dismissBtn = ev.target.closest("[data-guide-dismiss]");
        if (dismissBtn) {
          playUi();
          window.GameStoryDirector?.dismissGuideStep?.(dismissBtn.dataset.guideDismiss);
          renderGuideBanner();
          return;
        }
        const goBtn = ev.target.closest("[data-guide-go]");
        if (goBtn) {
          playUi();
          const scene = goBtn.dataset.guideGo;
          const tab = goBtn.dataset.guideTab || undefined;
          const stepId = goBtn.dataset.guideStep;
          if (stepId) window.GameStoryDirector?.dismissGuideStep?.(stepId);
          if (scene && window.GameRouter) window.GameRouter.go(scene, tab ? { tab } : {});
          renderGuideBanner();
        }
      });
    }
    banner.hidden = false;
    const actionBtn = step.action ? '<button type="button" class="btn-ink btn-xs" data-guide-go="' + esc(step.action.scene) + '" data-guide-tab="' + esc(step.action.tab || "") + '" data-guide-step="' + esc(step.id) + '">' + esc(step.actionLabel || "前往") + '</button>' : "";
    banner.innerHTML = '<span class="seal-tag gold">' + esc(step.badge) + '</span>' +
      '<strong class="guide-banner-title">' + esc(step.title) + '</strong>' +
      '<span class="guide-banner-body">' + esc(step.body) + '</span>' +
      '<span class="guide-banner-actions">' + actionBtn + '<button type="button" class="btn-ghost btn-xs" data-guide-dismiss="' + esc(step.id) + '">已知晓</button></span>';
  }

  function render() {
    renderTopbar();
    renderPartyDrawer();
    renderGuideBanner();
  }

  function togglePartyDrawer(open) {
    const drawer = $("partyDrawer");
    const backdrop = $("drawerBackdrop");
    if (!drawer || !backdrop) return;
    const next = typeof open === "boolean" ? open : !drawer.classList.contains("is-open");
    drawer.classList.toggle("is-open", next);
    backdrop.classList.toggle("is-open", next);
    drawer.setAttribute("aria-hidden", next ? "false" : "true");
    drawer.inert = !next;
    if (next) renderPartyDrawer();
  }

  function closeEventModal(sound = true) {
    const modal = $("eventModal");
    if (!modal?.classList.contains("is-open")) return;
    if (sound) window.GameAudio.play("scroll");
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    modal.inert = true;
    modalChoices = [];
    modalDismiss = null;
    modalTrigger?.focus();
    modalTrigger = null;
  }

  function openEventModal(opts) {
    const modal = $("eventModal");
    if (!modal) return;
    const cfg = (window.GameRelations && window.GameRelations.decorateEventModal) ? window.GameRelations.decorateEventModal(opts || {}) : (opts || {});
    if (!modal.classList.contains("is-open")) modalTrigger = document.activeElement;
    modalChoices = Array.isArray(cfg.choices) ? cfg.choices : [];
    modalDismiss = cfg.onDismiss;
    const hasNpc = Boolean(cfg.npc);
    const choicesHtml = `<div class="modal-choices">
      ${modalChoices.map((c, i) => `
        <button type="button" class="modal-choice-btn" data-choice="${i}" ${c.disabled ? "disabled" : ""}>
          <span class="choice-main">${c.icon ? `<span class="choice-icon-slot">${icon(c.icon)}</span>` : ""}<span class="choice-text">${esc(c.label || "继续")}${window.GameItems.originalBadge(c.item)}</span></span>
          ${c.tag ? `<span class="seal-tag gold">${esc(c.tag)}</span>` : ""}
        </button>
      `).join("")}
    </div>`;
    modal.innerHTML = `
      <div class="modal-scroll${cfg.variant === "samsara" ? " modal-samsara" : cfg.variant === "services" ? " modal-services" : ""}${hasNpc ? " has-npc-stage" : ""}" role="dialog" aria-modal="true" aria-labelledby="eventTitle">
        <div class="modal-head">
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            ${cfg.badge ? `<span class="seal-tag">${esc(cfg.badge)}</span>` : ""}
            <h3 id="eventTitle">${esc(cfg.title || "江湖际遇")}</h3>
          </div>
          <button type="button" class="btn-ink" data-act="close-modal">收卷</button>
        </div>
        ${hasNpc ? `
          <div class="modal-rpg-stage">
            <aside class="npc-stage-col">${npcDialogue(cfg.npc)}</aside>
            <div class="npc-content-col">
              <div class="modal-body">${cfg.body || ""}</div>
              ${choicesHtml}
            </div>
          </div>
        ` : `
          <div class="modal-body">${cfg.body || ""}</div>
          ${choicesHtml}
        `}
      </div>
    `;
    const portrait = modal.querySelector(".npc-portrait img");
    portrait?.addEventListener("error", () => portrait.remove(), { once: true });
    modal.inert = false;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    (modal.querySelector("[data-choice]:not(:disabled)") || modal.querySelector("[data-act=close-modal]")).focus();
    window.GameAudio.play("scroll");
  }

  function npcDialogue(npc) {
    return `<div class="npc-dialogue">
      <div class="npc-hanging-scroll">
        <div class="npc-portrait" aria-hidden="true">${icon(npc.icon || "user")}
          ${npc.portrait ? `<img src="${esc(npc.portrait)}" alt="${esc(npc.title || "")}">` : ""}
        </div>
        <div class="npc-plaque"><span>${esc(npc.title)}</span></div>
      </div>
      <div class="npc-words"><p>「${esc(npc.greeting)}」</p></div>
    </div>`;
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
      togglePartyDrawer(false);
      if (action === "save") return window.GameSave.openSaveLoadModal();
      if (action === "title") return window.GameTitle.open();
      if (action === "location") return window.GameMap.openCurrent();
      if (action === "track") return window.GameRouter.go("codex", { tab: "quests" });
      if (action === "timeline") return window.GameTimeline && window.GameTimeline.openOverviewModal();
      if (action === "companion") {
        const cid = ev.target.closest("button[data-act]")?.dataset.memberId;
        return window.GameRouter.go("codex", { tab: "inventory", memberId: cid });
      }
      if (action === "hub") return window.GameRouter.go("hub");
      window.GameRouter.go("codex", { tab: action === "techniques" ? "techniques" : "inventory" });
      return;
    }
    unlockAudio();
    if (window.GameAudio && window.GameAudio.toggleMute) {
      const muted = window.GameAudio.toggleMute();
      window.GameState.set({ audio: { ...(st().audio || {}), muted, volume: audioVolume() } });
      if (!muted) playUi();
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
    closeEventModal(false);
    playUi();
    if (choice && typeof choice.onClick === "function") choice.onClick();
  }

  function dismissEventModal() {
    const onDismiss = modalDismiss;
    closeEventModal();
    onDismiss?.();
  }

  function onKey(ev) {
    if (document.getElementById("saveLoadDialog")?.open) return;
    if (ev.key === "Tab" && $("eventModal").classList.contains("is-open")) {
      const buttons = $("eventModal").querySelectorAll("button:enabled");
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if ((!ev.shiftKey && document.activeElement === last) || (ev.shiftKey && document.activeElement === first)) {
        ev.preventDefault();
        (ev.shiftKey ? last : first).focus();
      }
    }
    if (ev.key !== "Escape") return;
    if ($("eventModal").classList.contains("is-open")) {
      ev.preventDefault();
      dismissEventModal();
    } else if ($("partyDrawer").classList.contains("is-open")) {
      ev.preventDefault();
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
    const drawer = $("partyDrawer");
    const backdrop = $("drawerBackdrop");
    const modal = $("eventModal");
    if (topbar) {
      topbar.addEventListener("click", onTopbarClick);
      topbar.addEventListener("change", onTopbarVolumeChange);
    }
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
        if (payload && payload.to) {
          window.GameAudio.play("breakthrough");
          toast("破境成功 · 踏入" + payload.to);
        }
      });
      window.GameState.on("toast", (msg) => { if (msg) toast(String(msg)); });
      window.GameState.on("audio", (sfx) => { if (sfx && window.GameAudio && window.GameAudio.play) window.GameAudio.play(sfx); });
    }
    initDevDrawer();
    render();
  }

  // Hidden ?dev=1 Debug Drawer (zero trace without ?dev=1)
  function initDevDrawer() {
    if (new URLSearchParams(location.search).get("dev") !== "1") return;
    window.GameDevCheats = window.GameDevCheats || { active: true, godMode: false, oneHitKo: false };
    window.GameDevCheats.active = true;
    if (document.getElementById("gameDevDrawer")) return;
    const drawer = document.createElement("aside");
    drawer.id = "gameDevDrawer";
    drawer.className = "dev-drawer";
    drawer.innerHTML = `<div class="dev-drawer-head" data-dev-toggle><span>天道调试</span><span>收起/展开</span></div>
      <div class="dev-drawer-body">
        <button type="button" data-dev="heal">满血满气</button>
        <button type="button" data-dev="silver">+1000 银两</button>
        <button type="button" data-dev="merit">+5000 善功</button>
        <button type="button" data-dev="rations">+20 干粮</button>
        <button type="button" data-dev="master">全功法+10窍</button>
        <button type="button" data-dev="realm">破境 (+1 阶)</button>
        <button type="button" data-dev="god">无敌模式: 关</button>
        <button type="button" data-dev="ohko">一刀秒杀: 关</button>
        <button type="button" data-dev="town_ready">置业就绪</button>
        <button type="button" data-dev="next_day">过 1 日</button>
        <button type="button" data-dev="clear_fog">散尽云雾</button>
      </div>`;
    drawer.addEventListener("click", (e) => {
      if (e.target.closest("[data-dev-toggle]")) {
        drawer.classList.toggle("is-collapsed");
        return;
      }
      const btn = e.target.closest("[data-dev]");
      if (!btn || !window.GameState) return;
      const gs = window.GameState;
      const s = gs.get();
      const act = btn.dataset.dev;
      if (act === "heal") {
        gs.applyHeal({ healOuter: 99999, healInner: 99999, restoreBreath: 100, healPart: 99 });
        toast("天道调试：气血内外伤全满");
      } else if (act === "silver") {
        gs.addSilver(1000, "天道调试");
      } else if (act === "merit") {
        gs.addMerit(5000, "天道调试");
      } else if (act === "rations") {
        gs.addItem((window.GameEventEngine && window.GameEventEngine.FOOD_ID) || "food:军中干粮", 20, "天道调试");
        toast("天道调试：干粮 +20");
      } else if (act === "master") {
        const tp = Object.assign({}, s.techniquePractice || {});
        (gs.listPracticeTechniques ? gs.listPracticeTechniques() : []).forEach((t) => { tp[t.id || t.name] = 100; });
        const pts = Object.assign({}, s.acupoints || {});
        for (let i = 1; i <= 10; i++) pts["ac_" + i] = true;
        gs.set({ techniquePractice: tp, acupoints: pts, acupointCount: 10 });
        toast("天道调试：已习功法圆满 · 10 窍全开");
      } else if (act === "realm") {
        const order = gs.realmOrder || ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
        const idx = gs.realmIndex ? gs.realmIndex(s.realm) : 0;
        const next = order[Math.min(order.length - 1, idx + 1)];
        gs.set({ realm: next });
        toast("天道调试：破境至「" + next + "」");
      } else if (act === "god") {
        window.GameDevCheats.godMode = !window.GameDevCheats.godMode;
        btn.classList.toggle("is-on", window.GameDevCheats.godMode);
        btn.textContent = "无敌模式: " + (window.GameDevCheats.godMode ? "开" : "关");
      } else if (act === "ohko") {
        window.GameDevCheats.oneHitKo = !window.GameDevCheats.oneHitKo;
        btn.classList.toggle("is-on", window.GameDevCheats.oneHitKo);
        btn.textContent = "一刀秒杀: " + (window.GameDevCheats.oneHitKo ? "开" : "关");
      } else if (act === "town_ready") {
        const flags = Object.assign({}, s.storyFlags || {}, { "vol1:completed": true, "town:realm_ready": true });
        const hist = Object.assign({}, s.missionHistory || {}, { m_shaolin_05: { id: "m_shaolin_05", at: Date.now() } });
        gs.set({ storyFlags: flags, missionHistory: hist, storyStage: Math.max(2, Number(s.storyStage) || 2), realm: s.realm === "蓄气" ? "开窍" : s.realm });
        gs.addSilver(1200, "天道调试·置业资金");
        toast("天道调试：已满足置业条件（卷一完结·开窍·+1200银两）");
      } else if (act === "next_day") {
        if (gs.advanceTime) gs.advanceTime(12, "天道调试·过一日");
        toast("天道调试：已推进 1 游戏日");
      } else if (act === "clear_fog") {
        if (gs.revealAllRegions) gs.revealAllRegions();
        if (window.GameMap && window.GameMap.refreshFog) window.GameMap.refreshFog();
        toast("天道调试：真实界诸大区青烟云雾已尽数散开");
      }
      render();
    });
    document.body.appendChild(drawer);
  }

  window.GameHUD = {
    init,
    render,
    renderTopbar,
    togglePartyDrawer,
    openEventModal,
    closeEventModal,
    escapeHtml: esc,
    toast,
  };
})();
