(function(){
  "use strict";

  const scenes = ["hub", "map", "battle", "codex"];
  const fields = ["map", "battle"];
  const scrollLayers = ["partyDrawer", "drawerBackdrop", "eventModal", "gameToastHost"];
  let transition;

  function closeScroll() {
    const scroll = document.getElementById("gameScroll");
    if (!scroll.open) return;
    window.GameHUD.closeEventModal();
    window.GameHUD.togglePartyDrawer(false);
    scroll.close();
    scroll.querySelector(".game-scene.is-active")?.classList.remove("is-active");
    scroll.after(...scrollLayers.map(id => document.getElementById(id)));
    window.GameAudio.play("scroll");
  }

  function openScroll(name, opts) {
    const scroll = document.getElementById("gameScroll");
    const close = scroll.querySelector("[data-close-scroll]");
    document.getElementById("gameScrollTitle").textContent = name === "hub" ? "六道光柱" :
      opts.tab === "techniques" ? "功法突破" :
      opts.tab === "arsenal" ? "神兵典籍" :
      opts.tab === "factions" ? "势力门派" :
      opts.tab === "achievements" ? "成就录" : "命格行囊";
    for (const scene of ["hub", "codex"]) {
      document.getElementById(`scene-${scene}`).classList.toggle("is-active", scene === name);
    }
    const topTabs = scroll.querySelector(".scroll-top-tabs");
    if (topTabs) topTabs.style.display = name === "codex" ? "flex" : "none";
    if (name === "codex") window.GameCodex.onEnter(opts);
    else window.GameHub.render();
    if (!scroll.open) {
      for (const id of scrollLayers) scroll.append(document.getElementById(id));
      scroll.showModal();
    }
    close.focus();
    window.GameAudio.play("scroll");
  }

  let mapInited = false;
  function ensureMapInited() {
    if (mapInited || !window.Game || !window.Game.map) return;
    mapInited = true;
    window.Game.map.init();
  }

  function enter(sceneName, opts) {
    const game = window.Game;
    if (sceneName === "map") ensureMapInited();
    if (sceneName !== "battle") game.battle.onLeave();
    for (const name of fields) {
      document.getElementById(`scene-${name}`).classList.toggle("is-active", name === sceneName);
    }
    const root = document.getElementById("gameRoot");
    root.classList.toggle("is-arena", !!opts.arenaMode);
    root.classList.toggle("is-fighting", sceneName === "battle");
    if (!opts.arenaMode && game.state.get().scene !== sceneName) game.state.set({ scene: sceneName });
    const scene = game[sceneName];
    if (sceneName !== "battle" && !document.getElementById("titleScreen").classList.contains("is-open")) {
      game.audio.playWorld();
    }
    if (scene.onEnter) scene.onEnter(opts);
    else scene.render();
  }

  let _inBattle = false;
  function go(sceneName, opts = {}) {
    if (!scenes.includes(sceneName)) return;
    if (window.GameRelations && window.GameRelations.interceptMapTravel && window.GameRelations.interceptMapTravel(sceneName, opts, () => _goCore(sceneName, opts))) {
      return;
    }
    return _goCore(sceneName, opts);
  }
  function _goCore(sceneName, opts = {}) {
    const wasBattle = _inBattle;
    if (sceneName === "battle") _inBattle = true;
    else if (wasBattle) { _inBattle = false; window.GameRelations?.onBattleReturn?.(); }
    if (!fields.includes(sceneName)) {
      transition?.kill();
      document.getElementById("inkTransition").style.opacity = "0";
      if (!document.getElementById("scene-map").classList.contains("is-active") || opts.restore) {
        enter("map", mapRestoreOptions());
      }
      openScroll(sceneName, opts);
      return;
    }
    if (sceneName === "battle" && !opts.arenaMode && !opts.resume && window.GameState) {
      const s = window.GameState.get();
      if ((Number(s.outerHp) || 0) <= 0 || (Number(s.innerHp) || 0) <= 0) {
        window.GameHUD?.toast("身受重伤，气息衰微，请先前往禅房、客栈调息或服药疗伤后再战");
        return;
      }
    }
    const wasScroll = document.getElementById("gameScroll").open;
    closeScroll();
    if (wasScroll && sceneName === "map" && !opts.poiId && !opts.restore) return;
    const curtain = document.getElementById("inkTransition");
    window.GameAudio.play("page");
    transition?.kill();
    if (opts.restore && curtain) curtain.style.opacity = "0";
    if (opts.restore || !window.gsap || !curtain || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      enter(sceneName, opts);
      return;
    }
    transition = window.gsap.timeline()
      .to(curtain, { opacity: 1, duration: 0.18, ease: "power2.in" })
      .call(() => enter(sceneName, opts))
      .to(curtain, { opacity: 0, duration: 0.28, ease: "power2.out" });
  }

  function mapRestoreOptions() {
    const s = window.GameState.get();
    return { poiId: s.currentPoiId, enterL2: s.activeL2Id === s.currentPoiId };
  }

  function init() {
    const game = window.Game = {
      state: window.GameState, router: window.GameRouter, fx: window.GameFX,
      audio: window.GameAudio, hud: window.GameHUD, hub: window.GameHub,
      map: window.GameMap, battle: window.GameBattle, codex: window.GameCodex,
      save: window.GameSave, title: window.GameTitle
    };
    if (window.GameIcons) {
      game.icons = window.GameIcons;
      const favicon = document.createElement("link");
      favicon.rel = "icon";
      favicon.type = "image/svg+xml";
      favicon.href = "data:image/svg+xml," + encodeURIComponent(game.icons.svg("samsara"));
      document.head.append(favicon);
    }
    if (window.GameCalendar) game.calendar = window.GameCalendar;
    game.state.init?.();
    window.GameAchievements?.init?.();
    window.GameVisibleFoes?.init?.();
    if (window.GameSave && window.GameSave.init) window.GameSave.init();
    if (window.GameSave && window.GameSave.armAutoSave) window.GameSave.armAutoSave(false);
    game.audio.init();
    game.hud.init();
    for (const name of scenes) {
      if (name === "map") continue;
      game[name].init();
    }
    const scroll = document.getElementById("gameScroll");
    scroll.querySelector("[data-close-scroll]").addEventListener("click", closeScroll);
    scroll.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeScroll();
    });
    if (window.GameUI && window.GameUI.boot) window.GameUI.boot();
    if (window.GameTimeline && window.GameTimeline.registerPlugin) window.GameTimeline.registerPlugin();
    if (window.GameTitle && window.GameTitle.onRuntimeReady) window.GameTitle.onRuntimeReady();
    else if (window.GameTitle && window.GameTitle.init) window.GameTitle.init();
    if (!document.getElementById("titleScreen")?.classList.contains("is-open")) {
      enter("map", {});
    }
    window.GameBoot?._markMainReady?.();

    window.addEventListener("resize", () => game.fx.resize());
  }

  window.GameRouter = { go, closeScroll };
  function waitForEngineCore(timeoutMs = 3000) {
    if (window.EngineCore) return Promise.resolve(window.EngineCore);
    return new Promise((resolve) => {
      let settled = false;
      const done = (core, timedOut) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener("engine-core-ready", onReady);
        if (timedOut && !core) {
          console.warn("[GameMain] EngineCore 未在 " + timeoutMs + "ms 内就绪，降级进入壳层初始化");
        }
        resolve(core || null);
      };
      const onReady = () => done(window.EngineCore, false);
      window.addEventListener("engine-core-ready", onReady, { once: true });
      const timer = setTimeout(() => done(window.EngineCore || null, true), timeoutMs);
      if (window.EngineCore) done(window.EngineCore, false);
    });
  }
  function boot() {
    const storyReady = (window.GameStoryVol28 && window.GameStoryVol28.ready && typeof window.GameStoryVol28.ready.then === "function")
      ? window.GameStoryVol28.ready.catch(() => null)
      : Promise.resolve(null);
    Promise.all([waitForEngineCore(), storyReady]).then(init);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
