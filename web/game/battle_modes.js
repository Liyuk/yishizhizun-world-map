/* 战斗方式接口：注册多种战斗模式，共用 battle.js 的结算出口 */
(function () {
  "use strict";
  const modes = new Map();
  const icon = (n, c) => window.GameIcons ? window.GameIcons.svg(n, c) : "";
  let sessionChoice = null;
  let pending = false;

  function register(mode) {
    if (!mode || !mode.id || typeof mode.start !== "function") throw new Error("战斗模式需要 id 与 start");
    modes.set(mode.id, mode);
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

  function choose(root) {
    return new Promise(resolve => {
      const pref = settings();
      const box = document.createElement("div");
      box.className = "ddz-choice";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", "选择战斗方式");
      const opt = (id, title, desc) => `<button type="button" class="ddz-choice-opt${pref.battleMode === id ? " is-last" : ""}" data-mode="${id}">
          <strong>${title}</strong><small>${desc}</small></button>`;
      box.innerHTML = `<div class="ddz-choice-panel">
        <h3>选择战斗方式</h3>
        <div class="ddz-choice-list">
          ${opt("taiwu", icon("battle") + " 太吾式对决", "即时交锋，可暂停、施展招式")}
          ${opt("doudizhu", icon("party") + " 斗地主轮椅", "与队友合力斗地主，五局三胜，每局定 34% 气血")}
        </div>
        <label class="ddz-choice-remember"><input type="checkbox" data-remember ${pref.rememberBattleMode ? "checked" : ""}> 记住选择（可在「存/读档」里更改）</label>
      </div>`;
      root.appendChild(box);
      box.addEventListener("click", ev => {
        const b = ev.target.closest("[data-mode]");
        if (!b) return;
        const id = b.dataset.mode;
        const remember = box.querySelector("[data-remember]").checked;
        saveSettings({ rememberBattleMode: remember, battleMode: remember ? id : settings().battleMode });
        box.remove();
        resolve(id);
      });
      const first = box.querySelector(".ddz-choice-opt");
      if (first) first.focus();
    });
  }

  async function afterEnter(info) {
    const bridge = window.GameBattle && window.GameBattle.modeBridge;
    if (!bridge || info.arena || !bridge.getMatch()) return;
    if (info.resumed && !info.doudizhuState) return;
    if (pending) return;
    pending = true;
    try {
      const pref = settings();
      let id;
      if (info.resumed && info.doudizhuState) id = "doudizhu";
      else if (info.restart && sessionChoice) id = sessionChoice;
      else if (pref.askBeforeBattle) id = await choose(bridge.root());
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
    document.querySelectorAll(".ddz-choice").forEach(e => e.remove());
    pending = false;
  }

  // 设置入口：挂在「存/读档」面板顶部
  function injectSettings() {
    const dialog = document.getElementById("saveLoadDialog");
    if (!dialog || !dialog.open || dialog.querySelector(".ddz-leisure-fold")) return;
    const pref = settings();
    const fold = document.createElement("details");
    fold.className = "ddz-leisure-fold";
    fold.innerHTML = '<summary>更多 · 闲趣旁支与战斗方式设置</summary>' +
      '<div class="ddz-settings"><span>战斗方式</span>' +
      '<select data-ddz-setting data-ui-variant="segmented" aria-label="默认战斗方式">' +
      '<option value="taiwu">太吾式对决（默认）</option>' +
      '<option value="doudizhu">斗地主轮椅（闲趣旁支）</option>' +
      '</select>' +
      '<label><input type="checkbox" data-ddz-ask ' + (pref.askBeforeBattle ? "checked" : "") + '> 每次开战前询问方式</label></div>';
    const head = dialog.querySelector(".title-scroll-head");
    if (head) head.after(fold); else dialog.prepend(fold);
    const modeSel = fold.querySelector("[data-ddz-setting]");
    modeSel.value = pref.battleMode;
    if (window.GameUI && window.GameUI.enhanceSelect) window.GameUI.enhanceSelect(modeSel);
    fold.addEventListener("change", () => {
      const ask = fold.querySelector("[data-ddz-ask]").checked;
      saveSettings({
        battleMode: fold.querySelector("[data-ddz-setting]").value,
        askBeforeBattle: ask,
        rememberBattleMode: !ask
      });
    });
  }

  function initSettingsHook() {
    const dialog = document.getElementById("saveLoadDialog");
    if (!dialog) return;
    new MutationObserver(() => injectSettings()).observe(dialog, { childList: true, attributes: true, attributeFilter: ["open"] });
  }

  window.GameBattleModes = { register, afterEnter, onLeave, settings, list: () => [...modes.values()].map(m => ({ id: m.id, label: m.label })) };

  register({ id: "taiwu", label: "太吾式对决", start: async () => null });
  if (window.GameDoudizhu) register({ id: "doudizhu", label: "斗地主轮椅", start: ctx => window.GameDoudizhu.start(ctx) });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSettingsHook);
  else initSettingsHook();
})();
