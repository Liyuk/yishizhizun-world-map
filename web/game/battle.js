(function () {
  "use strict";

  const realmChoices = [
    ["0", "蓄气"], ["1", "开窍"], ["2", "外景"], ["3", "法身"],
    ["4", "传说"], ["5", "造化"], ["6", "彼岸"]
  ];
  const parts = { head: "头", chest: "胸", belly: "腹", hand: "手", foot: "脚" };
  const bars = { outer: "外伤", inner: "内伤", breath: "提气", posture: "架势" };
  const skills = [
    ["cuipo1", "催破①", "聚式 / 催破"],
    ["cuipo2", "催破②", "耗二式 · 偏内伤"],
    ["huti", "护体", "三回合减伤反震"],
    ["qingling", "轻灵", "闪避 · 拉扯距离"],
    ["tiaoxi", "调息", "疗伤回气"]
  ];

  let root, leftSelect, rightSelect, realmSelect, logEl;
  let busy = false;
  let match = null;
  let mode = "free";
  let missionContext = null;
  let settled = false;
  const cards = {};
  const state = () => window.GameState;
  const engine = () => window.GameCombatEngine;
  const current = () => state().get().battle;

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function itemOf(id) {
    return window.GameItems && id ? window.GameItems.getItem(id) : null;
  }

  function realmIdxFromKey(key) {
    if (key === "waijing") return 2;
    if (key === "fashen") return 3;
    if (key === "chuanshuo_zaohua_bian") return 4;
    return 1;
  }

  function card(side) {
    return `<article class="fighter-card is-${side}" style="min-width:0">
      <div class="fighter-head">
        <img class="fighter-portrait" alt="">
        <div class="fighter-meta">
          <div class="fighter-name"></div><div class="fighter-sub"></div>
          <span class="seal-tag gold"></span>
        </div>
      </div>
      <div>${Object.entries(bars).map(([key, label]) => `
        <div class="bar-row"><span>${label}</span>
          <div class="bar-track"><div class="bar-fill ${key}"></div></div>
          <span data-value="${key}"></span>
        </div>`).join("")}</div>
      <div class="fighter-subgrid" style="flex-wrap:wrap">
        <div class="stance-orbs">式 ${'<i class="orb"></i>'.repeat(6)}</div>
        <div class="parts-row">${Object.keys(parts).map((key) =>
          `<span class="part-pill" data-part="${key}"></span>`).join("")}</div>
      </div>
      <div class="fighter-weapon" data-weapon></div>
    </article>`;
  }

  function fighterView(side) {
    if (!match) return current()[side];
    return engine().publicFighter(match[side]);
  }

  function renderFighter(el, ch, fighter) {
    const img = el.querySelector("img");
    const src = state().getPortraitUrl(ch);
    if (img.getAttribute("src") !== src) img.src = src;
    img.alt = ch.name;
    el.querySelector(".fighter-name").textContent = ch.name;
    el.querySelector(".fighter-sub").textContent = (fighter.realmName || "") + " · " + (ch.faction || ch.camp || "江湖散人");
    const ended = match && match.ended;
    const lost = fighter.outer <= 0 || fighter.inner <= 0;
    el.querySelector(".seal-tag").textContent = lost ? "落败" :
      fighter.hutiTurns ? ("护体" + fighter.hutiTurns) :
      fighter.qinglingTurns ? ("轻灵" + fighter.qinglingTurns) :
      fighter.acupoint ? ("封穴×" + fighter.acupoint) :
      (ended ? "收势" : "交锋中");
    for (const key of Object.keys(bars)) {
      const val = key === "posture" ? (fighter.posture != null ? fighter.posture : fighter.stance) : fighter[key];
      el.querySelector(`.bar-fill.${key}`).style.width = `${val}%`;
      el.querySelector(`[data-value="${key}"]`).textContent = `${val}/100`;
    }
    el.querySelectorAll(".orb").forEach((orb, i) => orb.classList.toggle("is-lit", i < fighter.orbs));
    el.querySelector(".stance-orbs").setAttribute("aria-label", `式 ${fighter.orbs}/6`);
    for (const [key, label] of Object.entries(parts)) {
      const pill = el.querySelector(`[data-part="${key}"]`);
      const injury = (fighter.parts && fighter.parts[key]) || 0;
      pill.classList.toggle("is-hurt", injury > 0);
      pill.textContent = label + (injury || "");
    }
    const wep = el.querySelector("[data-weapon]");
    if (wep) wep.textContent = fighter.weaponName ? ("兵刃 · " + fighter.weaponName) : "";
  }

  function syncBattleState() {
    if (!match) return;
    const left = engine().publicFighter(match.left);
    const right = engine().publicFighter(match.right);
    const b = current() || {};
    state().set({
      battle: {
        leftId: match.left.id,
        rightId: match.right.id,
        realmKey: match.left.realmKey,
        left: left,
        right: right,
        log: match.log.slice(),
        turn: match.turn,
        distance: engine().currentDistance(match),
        mode: mode
      }
    });
    void b;
  }

  function render() {
    if (!root || !match) return;
    const left = state().getChar(match.left.id) || { name: match.left.name };
    const right = state().getChar(match.right.id) || { name: match.right.name };
    if (leftSelect) leftSelect.value = match.left.id;
    if (rightSelect) rightSelect.value = match.right.id;
    if (realmSelect) realmSelect.value = String(match.left.realmIdx);
    renderFighter(cards.left, left, fighterView("left"));
    renderFighter(cards.right, right, fighterView("right"));
    const dist = engine().currentDistance(match);
    const band = engine().bandOfDistance(dist);
    const distEl = root.querySelector("[data-distance]");
    if (distEl) distEl.textContent = `身距 ${dist.toFixed(1)} 丈 · ${band.name} · 第 ${match.turn} 回合`;
    const ended = match.ended;
    const techs = match.left.techniques || {};
    root.querySelectorAll(".skill-btn").forEach((btn) => {
      const key = btn.dataset.action;
      const row = skills.find((s) => s[0] === key);
      if (!row) return;
      btn.querySelector("strong").textContent = techs[key] || row[1];
      btn.querySelector("span").textContent = row[1] + " · " + row[2];
      btn.disabled = busy || ended;
    });
    root.querySelectorAll("[data-band]").forEach((btn) => {
      const idx = btn.dataset.band === "short" ? 0 : btn.dataset.band === "mid" ? 1 : 2;
      btn.classList.toggle("is-active", match.left.wepIdx === idx);
      btn.disabled = busy || ended;
      const wep = match.left.weapons[idx];
      btn.querySelector("span").textContent = wep ? wep.name : "";
    });
    const s = state().get();
    root.querySelectorAll("[data-quick]").forEach((btn) => {
      const idx = Number(btn.dataset.quick);
      const id = (s.quickSlots || [])[idx];
      const item = itemOf(id);
      const qty = id && state().getItemQty ? state().getItemQty(id) : 0;
      btn.querySelector("strong").textContent = item ? item.name : "空快捷栏";
      btn.querySelector("span").textContent = item ? ("余 " + qty + " · 耗一回合") : "未装配";
      btn.disabled = busy || ended || !item || qty <= 0;
    });
    const retreatBtn = root.querySelector("[data-retreat]");
    if (retreatBtn) retreatBtn.disabled = busy || ended;
    const selectors = root.querySelector(".battle-selectors");
    if (selectors) selectors.classList.toggle("is-locked", mode !== "free");
    const modeTag = root.querySelector("[data-mode-tag]");
    if (modeTag) modeTag.textContent = mode === "free" ? "自由演武" : (missionContext && missionContext.type === "quest_boss" ? "敕令首领" : "真实交锋");
    logEl.replaceChildren();
    for (const line of match.log) {
      const entry = document.createElement("div");
      entry.className = "log-entry";
      entry.textContent = line;
      logEl.append(entry);
    }
    if (!match.log.length) logEl.textContent = "双方就位。外伤或内伤槽归零即分胜负。";
    logEl.scrollTop = logEl.scrollHeight;
  }

  function leftCfgFromState(opts) {
    const s = state().get();
    const eq = s.equipment || {};
    const stats = window.GameItems && window.GameItems.getEquipStats ? window.GameItems.getEquipStats(eq) : {};
    const techs = s.equippedTechniques || {};
    const carry = mode !== "free";
    return {
      id: opts.leftId || s.protagonistId,
      char: state().getChar(opts.leftId || s.protagonistId),
      realmIdx: opts.realmIdx != null ? opts.realmIdx : engine().realmIndexOf(s.realm),
      outer: carry ? s.outerHp : 100,
      inner: carry ? s.innerHp : 100,
      parts: carry ? (s.parts || (s.battle && s.battle.left && s.battle.left.parts) || undefined) : undefined,
      equipment: stats,
      weaponShort: eq.weaponShort,
      weaponMid: eq.weaponMid,
      weaponLong: eq.weaponLong,
      techniques: {
        cuipo1: techs.cuipo1,
        cuipo2: techs.cuipo2,
        huti: techs.huti,
        qingling: techs.qingling,
        tiaoxi: techs.tiaoxi
      }
    };
  }

  function rightCfgFromOpts(opts) {
    const id = opts.rightId || (current() && current().rightId) || state().get().partyIds[1];
    const ch = state().getChar(id);
    return {
      id: id,
      char: ch,
      name: opts.foeName || (ch && ch.name),
      realmIdx: opts.realmIdx != null ? opts.realmIdx : engine().realmIndexOf((ch && ch.realm) || state().get().realm),
      boss: !!opts.boss
    };
  }

  function startMatch(opts) {
    opts = opts || {};
    const leftId = opts.leftId || state().get().protagonistId;
    const rightId = opts.rightId || state().get().partyIds[1] || leftId;
    const realmIdx = opts.realmIdx != null ? Number(opts.realmIdx) : engine().realmIndexOf(state().get().realm);
    match = engine().createMatch(
      leftCfgFromState({ leftId, realmIdx }),
      rightCfgFromOpts({ rightId, realmIdx, boss: opts.boss, foeName: opts.foeName })
    );
    settled = false;
    syncBattleState();
    render();
  }

  function writeBackCampaign() {
    if (mode === "free" || !match) return;
    const left = engine().publicFighter(match.left);
    state().set({
      outerHp: left.outer,
      innerHp: left.inner,
      parts: left.parts,
      battle: Object.assign({}, current(), { left: left, right: engine().publicFighter(match.right), log: match.log.slice() })
    });
  }

  function grantVictoryLoot() {
    const merit = missionContext && missionContext.type === "quest_boss" ? 80 : 36;
    const silver = missionContext && missionContext.type === "quest_boss" ? 24 : 10;
    state().addMerit(merit, "战斗胜利");
    state().addSilver(silver, "战斗缴获");
    const lootId = Math.random() < 0.5 ? "medicine:普通疗伤丹药" : "food:军中干粮";
    state().addItem(lootId, 1);
    if (window.GameFX) window.GameFX.play("merit", { delta: merit, text: "战胜缴获" });
    return { merit, silver, lootId };
  }

  function openQuestSettle(loot) {
    const s = state().get();
    const quest = s.activeQuest;
    const stats = Object.assign({ completed: 0, failed: 0 }, s.questStats || {});
    stats.completed = (Number(stats.completed) || 0) + 1;
    state().set({ questStats: stats, activeQuest: null });
    if (state().setActiveQuest) state().setActiveQuest(null);
    const title = (quest && quest.title) || "六道敕令";
    window.GameHUD.openEventModal({
      badge: "结算",
      title: "六道轮回 · 任务结算",
      body: `<p>敕令「${title}」已了。目标首领伏诛，轮回柱垂光记功。</p>
        <p class="party-card-sub">善功 +${loot.merit} · 银两 +${loot.silver} · 完成敕令 ${stats.completed} 桩</p>`,
      choices: [
        {
          label: "一键回广场",
          tag: "轮回",
          onClick: function () {
            if (window.GameRouter) window.GameRouter.go("hub");
          }
        }
      ]
    });
  }

  async function finishIfNeeded() {
    if (!match || !match.ended || settled) return;
    settled = true;
    writeBackCampaign();
    render();
    if (match.retreated) {
      toast(mode === "free" ? "已收势离开演武" : "你抽身撤退，伤势已记入此身");
      return;
    }
    if (match.draw) {
      toast("七十回合已满，双方战成平局");
      return;
    }
    if (match.winner === "left") {
      if (mode === "free") {
        toast("演武得胜，点到为止");
        return;
      }
      const loot = grantVictoryLoot();
      const quest = state().get().activeQuest;
      const bossWin = missionContext && missionContext.type === "quest_boss" && quest &&
        (!missionContext.questId || missionContext.questId === quest.id);
      if (bossWin) {
        const extraMerit = Number(quest.meritReward) || 0;
        const extraSilver = Number(quest.silverReward) || 0;
        if (extraMerit) state().addMerit(extraMerit, "敕令赏格");
        if (extraSilver) state().addSilver(extraSilver, "敕令赏银");
        loot.merit += extraMerit;
        loot.silver += extraSilver;
        openQuestSettle(loot);
      } else toast("战胜！善功 +" + loot.merit + " · 银两 +" + loot.silver);
    } else {
      toast(mode === "free" ? "此局落败，可重整再战" : "此战失利，伤势已写入此身");
    }
  }

  async function playEvents(events, actorSide) {
    const other = actorSide === "left" ? "right" : "left";
    for (const ev of events || []) {
      const fx = ev.fx || "slash";
      const opts = {
        side: actorSide,
        fromEl: cards[actorSide],
        toEl: cards[other],
        targetEl: fx === "guard" || fx === "merit" ? cards[actorSide] : cards[other],
        dmg: ev.dmg,
        kindLabel: ev.kindLabel,
        text: ev.text
      };
      if (window.GameFX && window.GameFX.play) await window.GameFX.play(fx, opts);
      if (ev.dmg && fx !== "merit" && window.GameFX) {
        await window.GameFX.play("hit", Object.assign({}, opts, { targetEl: cards[other] }));
      }
    }
  }

  async function act(action) {
    if (!match || busy || match.ended) return;
    busy = true;
    render();
    try {
      const result = engine().playerAct(match, action);
      if (!result.ok) {
        toast(result.message || "此招未成");
        if (window.GameFX) window.GameFX.play("ui");
        return;
      }
      syncBattleState();
      render();
      await playEvents(result.events, "left");
      if (match.ended) {
        await finishIfNeeded();
        return;
      }
      await wait(420);
      const enemy = engine().enemyAct(match);
      syncBattleState();
      render();
      await playEvents(enemy.events, "right");
      if (match.ended) await finishIfNeeded();
    } finally {
      busy = false;
      render();
    }
  }

  async function useQuick(idx) {
    if (!match || busy || match.ended) return;
    const s = state().get();
    const id = (s.quickSlots || [])[idx];
    const item = itemOf(id);
    if (!item) {
      toast("此快捷栏未装配丹药");
      return;
    }
    if (state().getItemQty(id) <= 0) {
      toast("行囊中已无此物");
      return;
    }
    if (!state().removeItem(id, 1)) {
      toast("服用失败");
      return;
    }
    await act({ type: "use_item", effect: item.effect || {}, itemName: item.name, itemId: id });
  }

  function init() {
    if (root) return;
    root = document.getElementById("scene-battle");
    root.innerHTML = `<div class="battle-layout">
      <div class="battle-toolbar">
        <div class="battle-selectors">
          <span class="seal-tag" data-mode-tag>演武</span>
          <label>左方 <select data-side="left"></select></label>
          <label>右方 <select data-side="right"></select></label>
          <label>境界 <select data-realm></select></label>
        </div>
        <div class="battle-toolbar-right">
          <span class="battle-distance" data-distance>身距 —</span>
          <button class="btn-ink" data-reset>重置演武</button>
        </div>
      </div>
      <div class="battle-stage" style="min-height:260px">
        ${card("left")}<div class="battle-vs">武<span>太吾演武</span></div>${card("right")}
        <div id="battleFxLayer" aria-hidden="true"></div>
        <div id="battleFloatLayer" aria-hidden="true"></div>
      </div>
      <div class="battle-bottom">
        <div class="battle-controls">
          <div class="skill-bar">${skills.map(([key]) => `
            <button class="skill-btn is-${key}" data-action="${key}">
              <strong></strong><span></span>
            </button>`).join("")}</div>
          <div class="weapon-bar">
            <button type="button" class="weapon-btn" data-band="short"><strong>短兵</strong><span></span></button>
            <button type="button" class="weapon-btn" data-band="mid"><strong>中兵</strong><span></span></button>
            <button type="button" class="weapon-btn" data-band="long"><strong>长兵</strong><span></span></button>
            <button type="button" class="btn-crimson retreat-btn" data-retreat>撤退</button>
          </div>
          <div class="quick-bar">${[0, 1, 2, 3].map((i) => `
            <button type="button" class="quick-btn" data-quick="${i}"><strong></strong><span></span></button>`).join("")}</div>
        </div>
        <section class="combat-log" role="log" aria-label="战报竹简">
          <strong class="serif">战报竹简</strong><div data-entries></div>
        </section>
      </div>
    </div>`;
    leftSelect = root.querySelector('[data-side="left"]');
    rightSelect = root.querySelector('[data-side="right"]');
    realmSelect = root.querySelector("[data-realm]");
    logEl = root.querySelector("[data-entries]");
    cards.left = root.querySelector(".fighter-card.is-left");
    cards.right = root.querySelector(".fighter-card.is-right");
    for (const ch of state().getPortraitChars()) {
      leftSelect.add(new Option(ch.name, ch.id));
      rightSelect.add(new Option(ch.name, ch.id));
    }
    for (const [key, label] of realmChoices) realmSelect.add(new Option(label, key));
    function restart() {
      window.GameFX.play("page");
      startMatch({
        leftId: leftSelect.value,
        rightId: rightSelect.value,
        realmIdx: Number(realmSelect.value)
      });
    }
    root.querySelector(".battle-selectors").addEventListener("change", () => {
      if (mode !== "free") return;
      restart();
    });
    root.querySelector("[data-reset]").addEventListener("click", restart);
    root.querySelector(".skill-bar").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-action]");
      if (btn) act({ type: btn.dataset.action });
    });
    root.querySelector(".weapon-bar").addEventListener("click", (event) => {
      const bandBtn = event.target.closest("[data-band]");
      if (bandBtn) act({ type: "switch_weapon", band: bandBtn.dataset.band });
      if (event.target.closest("[data-retreat]")) act({ type: "retreat" });
    });
    root.querySelector(".quick-bar").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-quick]");
      if (btn) useQuick(Number(btn.dataset.quick));
    });
    window.GameFX.mount(root.querySelector("#battleFxLayer"), root.querySelector("#battleFloatLayer"));
    startMatch({});
  }

  function onEnter(opts = {}) {
    const b = current() || {};
    mode = opts.mode || ((opts.missionContext || opts.encounter) ? "campaign" : "free");
    missionContext = opts.missionContext || null;
    const realmIdx = opts.realmIdx != null ? Number(opts.realmIdx) :
      (opts.realmKey ? realmIdxFromKey(opts.realmKey) : engine().realmIndexOf(state().get().realm));
    startMatch({
      leftId: opts.leftId || (mode === "free" ? b.leftId : state().get().protagonistId),
      rightId: opts.rightId || b.rightId,
      realmIdx: realmIdx,
      boss: !!opts.boss,
      foeName: opts.foeName
    });
    window.GameFX.resize();
  }

  function setFighters(leftId, rightId) {
    startMatch({ leftId, rightId, realmIdx: match ? match.left.realmIdx : 1 });
  }

  window.GameBattle = { init, onEnter, render, setFighters };
})();
