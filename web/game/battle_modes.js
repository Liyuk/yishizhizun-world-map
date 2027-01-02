/* 战斗方式接口：注册多种战斗模式，共用 battle.js 的结算出口（纯能力层：0 DOM） */
(function () {
  "use strict";
  const modes = new Map();
  let sessionChoice = null;
  let pending = false;
  let uiDelegate = null;

  function register(mode) {
    if (!mode || !mode.id || typeof mode.start !== "function") throw new Error("战斗模式需要 id 与 start");
    modes.set(mode.id, mode);
  }

  function setUI(delegate) {
    uiDelegate = delegate || null;
  }

  function settings() {
    const s = window.GameState && window.GameState.get();
    const st = (s && s.settings && typeof s.settings === "object") ? s.settings : {};
    return {
      battleMode: modes.has(st.battleMode) ? st.battleMode : "taiwu",
      rememberBattleMode: st.rememberBattleMode !== false,
      askBeforeBattle: st.askBeforeBattle === true
    };
  }

  function saveSettings(patch) {
    const s = window.GameState.get();
    const st = (s.settings && typeof s.settings === "object") ? s.settings : {};
    window.GameState.set({ settings: Object.assign({}, st, patch) });
  }

  async function afterEnter(info) {
    const bridge = info && info.bridge;
    if (!bridge || info.arena || !bridge.getMatch()) return;
    if (info.resumed && !info.doudizhuState) return;
    if (pending) return;
    pending = true;
    try {
      const pref = settings();
      let id;
      if (info.resumed && info.doudizhuState) id = "doudizhu";
      else if (info.restart && sessionChoice) id = sessionChoice;
      else if (pref.askBeforeBattle && uiDelegate && typeof uiDelegate.choose === "function") id = await uiDelegate.choose(bridge.root());
      else id = pref.battleMode || "taiwu";
      sessionChoice = id;
      if (!bridge.getMatch()) return;
      const mode = modes.get(id);
      if (!mode || id === "taiwu") return;
      const result = await mode.start({ bridge, mode: bridge.getMode(), missionContext: bridge.getMissionContext(), resumeState: info.doudizhuState || null });
      if (!result || result.aborted) return;
      bridge.settleExternal(result);
    } finally {
      pending = false;
    }
  }

  function onLeave() {
    if (window.GameDoudizhu && window.GameDoudizhu.isActive()) window.GameDoudizhu.abort();
    if (uiDelegate && typeof uiDelegate.clearChoiceUI === "function") uiDelegate.clearChoiceUI();
    pending = false;
  }

  window.GameBattleModes = {
    register,
    setUI,
    afterEnter,
    onLeave,
    settings,
    saveSettings,
    list: () => [...modes.values()].map(m => ({ id: m.id, label: m.label }))
  };
})();
