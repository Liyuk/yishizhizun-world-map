(function(){
  "use strict";

  const scenes = ["hub", "map", "battle", "codex"];
  let transition;

  function enter(sceneName, opts) {
    const game = window.Game;
    for (const name of scenes) {
      document.getElementById(`scene-${name}`).classList.toggle("is-active", name === sceneName);
    }
    if (game.state.get().scene !== sceneName) game.state.set({ scene: sceneName });
    const scene = game[sceneName];
    if (scene.onEnter) scene.onEnter(opts);
    else scene.render();
  }

  function go(sceneName, opts = {}) {
    if (!scenes.includes(sceneName)) return;
    const curtain = document.getElementById("inkTransition");
    window.GameAudio.play("page");
    transition?.kill();
    if (!window.gsap || !curtain) {
      enter(sceneName, opts);
      return;
    }
    transition = window.gsap.timeline()
      .to(curtain, { opacity: 1, duration: 0.18, ease: "power2.in" })
      .call(() => enter(sceneName, opts))
      .to(curtain, { opacity: 0, duration: 0.28, ease: "power2.out" });
  }

  function init() {
    const game = window.Game = {
      state: window.GameState, router: window.GameRouter, fx: window.GameFX,
      audio: window.GameAudio, hud: window.GameHUD, hub: window.GameHub,
      map: window.GameMap, battle: window.GameBattle, codex: window.GameCodex,
      save: window.GameSave, title: window.GameTitle
    };
    game.audio.init();
    game.state.init?.();
    if (window.GameSave && window.GameSave.init) window.GameSave.init();
    if (window.GameSave && window.GameSave.armAutoSave) window.GameSave.armAutoSave(false);
    game.hud.init();
    for (const name of scenes) game[name].init();
    enter(game.state.get().scene, {});
    if (window.GameTitle && window.GameTitle.init) window.GameTitle.init();

    function unlock() {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      game.audio.unlockBgm();
    }
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    window.addEventListener("resize", () => game.fx.resize());
  }

  window.GameRouter = { go };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
