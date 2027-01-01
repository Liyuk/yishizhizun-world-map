(function(){
  "use strict";

  const realms = {
    xuqi_kaiqiao: "蓄气·开窍", waijing: "外景", fashen: "法身",
    chuanshuo_zaohua_bian: "传说·造化·彼岸"
  };
  const parts = { head: "头", chest: "胸", belly: "腹", hand: "手", foot: "脚" };
  const bars = { outer: "外伤", inner: "内伤", breath: "提气", posture: "架势" };
  const skills = [
    ["slash", "刀气斩", "外伤 · 聚一式"],
    ["thunder", "紫雷击", "内伤 · 耗二式"],
    ["guard", "护体", "减伤一次"],
    ["ink_dash", "轻灵身法", "回架 · 聚二式"],
    ["heal", "调息回气", "疗伤 · 善功 +5"],
    ["counter", "敌方反击", "由右方出招"]
  ];
  let root, leftSelect, rightSelect, realmSelect, logEl;
  let busy = false;
  const cards = {};
  const state = () => window.GameState;
  const current = () => state().get().battle;
  const clamp = (n, max = 100) => Math.max(0, Math.min(n, max));
  const defeated = fighter => fighter.outer <= 0 || fighter.inner <= 0;

  function moves(ch, realmKey) {
    const t = ch.techniques_by_realm?.[realmKey] || {};
    return {
      slash: t.cuipo?.[0], thunder: t.cuipo?.[1], guard: t.huti?.[0],
      ink_dash: t.qingling?.[0], heal: t.tiaoxi?.[0]
    };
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
        <div class="parts-row">${Object.keys(parts).map(key =>
          `<span class="part-pill" data-part="${key}"></span>`).join("")}</div>
      </div>
    </article>`;
  }

  function renderFighter(el, ch, fighter) {
    const img = el.querySelector("img");
    const src = state().getPortraitUrl(ch);
    if (img.getAttribute("src") !== src) img.src = src;
    img.alt = ch.name;
    el.querySelector(".fighter-name").textContent = ch.name;
    el.querySelector(".fighter-sub").textContent = ch.faction || ch.camp || "江湖散人";
    el.querySelector(".seal-tag").textContent = defeated(fighter) ? "落败" :
      fighter.guard ? "护体中" : realms[current().realmKey];
    for (const key of Object.keys(bars)) {
      el.querySelector(`.bar-fill.${key}`).style.width = `${fighter[key]}%`;
      el.querySelector(`[data-value="${key}"]`).textContent = `${fighter[key]}/100`;
    }
    el.querySelectorAll(".orb").forEach((orb, i) => orb.classList.toggle("is-lit", i < fighter.orbs));
    el.querySelector(".stance-orbs").setAttribute("aria-label", `式 ${fighter.orbs}/6`);
    for (const [key, label] of Object.entries(parts)) {
      const pill = el.querySelector(`[data-part="${key}"]`);
      const injury = fighter.parts[key];
      pill.classList.toggle("is-hurt", injury > 0);
      pill.textContent = label + (injury || "");
    }
  }

  function render() {
    if (!root) return;
    const b = current();
    const left = state().getChar(b.leftId);
    const right = state().getChar(b.rightId);
    leftSelect.value = b.leftId;
    rightSelect.value = b.rightId;
    realmSelect.value = b.realmKey;
    renderFighter(cards.left, left, b.left);
    renderFighter(cards.right, right, b.right);
    const names = moves(left, b.realmKey);
    const ended = defeated(b.left) || defeated(b.right);
    root.querySelectorAll(".skill-btn").forEach((btn, i) => {
      const [key, label, tip] = skills[i];
      btn.querySelector("strong").textContent = names[key] || label;
      btn.querySelector("span").textContent = names[key] ? `${label} · ${tip}` : tip;
      btn.disabled = busy || ended;
    });
    logEl.replaceChildren();
    for (const line of b.log) {
      const entry = document.createElement("div");
      entry.className = "log-entry";
      entry.textContent = line;
      logEl.append(entry);
    }
    if (!b.log.length) logEl.textContent = "双方就位。外伤或内伤槽归零即分胜负。";
    logEl.scrollTop = logEl.scrollHeight;
  }

  function reset(leftId, rightId, realmKey) {
    const left = state().getChar(leftId);
    const right = state().getChar(rightId);
    if (!left || !right) return;
    state().resetBattle();
    const log = [`${left.name} 对阵 ${right.name} · ${realms[realmKey]}，重新开局。`];
    state().set({ battle: { ...current(), leftId, rightId, realmKey, log } });
    render();
  }

  function setFighters(leftId, rightId) {
    reset(leftId, rightId, current().realmKey);
  }

  function strike(actor, target, kind) {
    const inner = kind === "thunder";
    const pool = inner ? "inner" : "outer";
    const guarded = target.guard;
    const power = (inner ? 26 : 17) + (target.posture === 0 ? 6 : 0);
    const dmg = Math.min(target[pool], guarded ? Math.ceil(power / 3) : power);
    const keys = Object.keys(parts);
    const part = keys[Math.floor(Math.random() * keys.length)];
    target[pool] -= dmg;
    target.posture = clamp(target.posture - (guarded ? 4 : 14));
    target.guard = false;
    target.parts[part] += 1;
    actor.breath = clamp(actor.breath - (inner ? 18 : 8));
    actor.orbs = clamp(actor.orbs + (inner ? -2 : 1), 6);
    const message = `${guarded ? "护体卸力，" : ""}${parts[part]}部受创，${bars[pool]} −${dmg}`;
    return { dmg, kindLabel: pool, message };
  }

  async function act(action) {
    const old = current();
    if (busy || defeated(old.left) || defeated(old.right)) return;
    const side = action === "counter" ? "right" : "left";
    const other = side === "left" ? "right" : "left";
    const ch = state().getChar(old[`${side}Id`]);
    const actor = { ...old[side] };
    const target = { ...old[other], parts: { ...old[other].parts } };
    const kind = action === "counter" ? (actor.orbs >= 4 ? "thunder" : "slash") : action;
    const name = moves(ch, old.realmKey)[kind] || skills.find(([key]) => key === kind)[1];
    const opts = { side, fromEl: cards[side], toEl: cards[other], targetEl: cards[side] };
    let message, hit;
    if (kind === "thunder" && actor.orbs < 2) {
      window.GameFX.play("ui");
      window.GameHUD.toast("紫雷击需要二式，可用刀气斩或轻灵身法聚式。");
      return;
    }
    if (kind === "guard") {
      actor.guard = true;
      actor.posture = clamp(actor.posture + 25);
      actor.orbs = clamp(actor.orbs + 1, 6);
      message = "凝气护体，下次受击减伤。";
    } else if (kind === "ink_dash") {
      actor.orbs = clamp(actor.orbs + 2, 6);
      actor.posture = clamp(actor.posture + 30);
      actor.breath = clamp(actor.breath + 10);
      message = "移形换位，重整架势，凝聚二式。";
    } else if (kind === "heal") {
      const healed = Math.min(12, 100 - actor.outer) + Math.min(16, 100 - actor.inner);
      actor.outer = clamp(actor.outer + 12);
      actor.inner = clamp(actor.inner + 16);
      actor.breath = clamp(actor.breath + 32);
      actor.orbs = clamp(actor.orbs + 1, 6);
      message = `调息回气，疗伤 ${healed}，善功 +5。`;
      Object.assign(opts, { kindLabel: "heal", delta: 5, text: `回气 · 疗伤 +${healed}` });
    } else {
      hit = strike(actor, target, kind);
      opts.targetEl = cards[other];
      message = hit.message + (defeated(target) ? `，${ch.name}胜！` : "。");
    }

    const line = `${side === "right" ? "反击 · " : ""}${ch.name}使出「${name}」：${message}`;
    const battle = { ...old, [side]: actor, [other]: target, log: [...old.log, line] };
    busy = true;
    try {
      state().set({ battle });
      if (kind === "heal") state().addMerit(5, "演武调息");
      render();
      await window.GameFX.play(kind === "heal" ? "merit" : kind, opts);
      if (hit && current() === battle) {
        await window.GameFX.play("hit", { ...opts, dmg: hit.dmg, kindLabel: hit.kindLabel });
      }
    } finally {
      busy = false;
      render();
    }
  }

  function init() {
    if (root) return;
    root = document.getElementById("scene-battle");
    root.innerHTML = `<div class="battle-layout" style="overflow-y:auto">
      <div class="battle-toolbar">
        <div class="battle-selectors">
          <span class="seal-tag">演武</span>
          <label>左方 <select data-side="left"></select></label>
          <label>右方 <select data-side="right"></select></label>
          <label>境界 <select data-realm></select></label>
        </div>
        <button class="btn-ink" data-reset>重置演武</button>
      </div>
      <div class="battle-stage" style="min-height:300px">
        ${card("left")}<div class="battle-vs">武<span>点到为止</span></div>${card("right")}
        <div id="battleFxLayer" aria-hidden="true"></div>
        <div id="battleFloatLayer" aria-hidden="true"></div>
      </div>
      <div class="battle-bottom" style="height:auto;flex-shrink:0">
        <div class="skill-bar">${skills.map(([key]) => `
          <button class="skill-btn is-${key === "ink_dash" ? "dash" : key}" data-action="${key}">
            <strong></strong><span></span>
          </button>`).join("")}</div>
        <section class="combat-log" role="log" aria-label="战报竹简" style="height:136px">
          <strong class="serif">战报竹简</strong><div data-entries style="overflow-y:auto"></div>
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
    for (const [key, label] of Object.entries(realms)) realmSelect.add(new Option(label, key));
    function restart() {
      window.GameFX.play("page");
      reset(leftSelect.value, rightSelect.value, realmSelect.value);
    }
    root.querySelector(".battle-selectors").addEventListener("change", restart);
    root.querySelector("[data-reset]").addEventListener("click", restart);
    root.querySelector(".skill-bar").addEventListener("click", event => {
      const btn = event.target.closest("[data-action]");
      if (btn) act(btn.dataset.action);
    });
    window.GameFX.mount(root.querySelector("#battleFxLayer"), root.querySelector("#battleFloatLayer"));
    render();
  }

  function onEnter(opts = {}) {
    const b = current();
    if (opts.leftId || opts.rightId || opts.realmKey) {
      reset(opts.leftId || b.leftId, opts.rightId || b.rightId,
        Object.hasOwn(realms, opts.realmKey) ? opts.realmKey : b.realmKey);
    } else {
      render();
    }
    window.GameFX.resize();
  }

  window.GameBattle = { init, onEnter, render, setFighters };
})();
