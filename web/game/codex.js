(function(){
  "use strict";

  const tabs = { techniques: "分境界功法", arsenal: "神兵与丹药", party: "同行小队（3人）" };
  const realms = {
    xuqi_kaiqiao: "蓄气·开窍", waijing: "外景", fashen: "法身",
    chuanshuo_zaohua_bian: "传说·造化·彼岸"
  };
  const categories = { cuipo: "摧破", huti: "护体", qingling: "轻灵", tiaoxi: "调息" };
  let root, profile, content;
  let tab = "techniques";
  let slot = 1;

  function node(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }

  function portrait(ch) {
    const img = node("img", "");
    img.src = window.GameState.getPortraitUrl(ch);
    img.alt = ch.name;
    img.loading = "lazy";
    return img;
  }

  function showProfile(s, ch) {
    const box = node("div", "codex-portrait-box");
    box.style.flexShrink = "0";
    box.append(portrait(ch));
    const name = node("div", "party-card-name", ch.name);
    name.append(node("span", "seal-tag", s.realm));
    const stats = node("div", "stat-grid");
    for (const [label, value] of [
      ["善功", s.merit], ["剩余时辰", `${s.shichen} / ${s.shichenMax}`],
      ["气血", `${s.outerHp} / ${s.outerMax}`], ["内息", `${s.innerHp} / ${s.innerMax}`],
      ["门派", ch.faction || "无门无派"], ["阵营", ch.camp || "江湖"]
    ]) {
      const cell = node("div", "stat-cell", label);
      cell.append(node("strong", "", value));
      stats.append(cell);
    }
    profile.replaceChildren(box, name, stats, node("div", "mission-desc", ch.summary || ch.bio));
  }

  function showTechniques(ch) {
    const grid = node("div", "codex-grid");
    for (const [key, label] of Object.entries(realms)) {
      const techniques = ch.techniques_by_realm?.[key];
      const card = node("article", "mission-slip");
      card.append(node("span", "seal-tag gold", label));
      for (const [group, title] of Object.entries(categories)) {
        const row = node("div", "mission-desc");
        row.append(node("strong", "serif", `${title}　`), techniques?.[group]?.join("、") || "暂无记载");
        card.append(row);
      }
      grid.append(card);
    }
    content.append(grid);
  }

  function showArsenal(s) {
    const owned = new Set(s.ownedIds);
    const arsenal = window.CODEX_DATA.arsenal;
    const items = [];
    for (const [key, label] of [["weapons", "神兵"], ["medicines", "丹药"], ["manuals", "功法"]]) {
      arsenal[key].forEach(item => {
        // 无 id 的丹药与广场兑换栏使用相同的标识。
        const acquired = owned.has(item.id || `medicine:${item.name}`);
        items.push({ item, label, acquired });
      });
    }
    items.sort((a, b) => Number(b.acquired) - Number(a.acquired));
    content.append(node("div", "mission-title", `已兑换 ${items.filter(row => row.acquired).length} 件 · 共 ${items.length} 件`));
    const grid = node("div", "codex-grid");
    for (const { item, label, acquired } of items) {
      const card = node("article", "shop-item");
      const head = node("div", "shop-item-head");
      head.append(node("span", "shop-item-name", item.name),
        node("span", acquired ? "seal-tag jade" : "seal-tag gold", acquired ? "已兑换" : label));
      const foot = node("div", "shop-item-foot");
      foot.append(node("span", "", item.tier || item.kind), node("span", "", item.price));
      card.append(head, node("div", "shop-item-desc", item.traits || item.desc), foot);
      grid.append(card);
    }
    content.append(grid);
  }

  function showParty(s) {
    const slots = node("div", "panel-tabs");
    slots.style.flexWrap = "wrap";
    s.partyIds.forEach((id, i) => {
      const ch = window.GameState.getChar(id);
      const btn = node("button", i === slot ? "tab-chip is-active" : "tab-chip",
        `${i + 1} · ${ch?.name || "空位"}`);
      btn.dataset.slot = i;
      btn.setAttribute("aria-pressed", i === slot);
      slots.append(btn);
    });
    const grid = node("div", "codex-grid");
    for (const ch of window.GameState.getPortraitChars()) {
      const index = s.partyIds.indexOf(ch.id);
      const card = node("article", index < 0 ? "roster-card" : "roster-card in-party");
      const meta = node("div", "party-card-meta");
      meta.append(node("div", "party-card-name", ch.name),
        node("div", "party-card-sub", ch.faction || ch.camp),
        node("div", "party-card-sub", ch.realm));
      const btn = node("button", "tab-chip", index < 0 ? "入队" : `第 ${index + 1} 位`);
      btn.dataset.recruit = ch.id;
      btn.disabled = index >= 0;
      btn.setAttribute("aria-label", `${ch.name} · ${btn.textContent}`);
      card.append(portrait(ch), meta, btn);
      grid.append(card);
    }
    content.append(slots, node("div", "shop-item-desc", `选择席位后，点击「入队」替换第 ${slot + 1} 位。`), grid);
  }

  function render() {
    if (!root) return;
    const s = window.GameState.get();
    const ch = window.GameState.getChar(s.protagonistId);
    showProfile(s, ch);
    root.querySelectorAll("[data-tab]").forEach(btn => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active);
    });
    content.replaceChildren();
    if (tab === "techniques") showTechniques(ch);
    if (tab === "arsenal") showArsenal(s);
    if (tab === "party") showParty(s);
  }

  function init() {
    if (root) return;
    root = document.getElementById("scene-codex");
    root.innerHTML = `<div class="codex-layout">
      <aside class="scroll-panel" style="min-height:320px">
        <div class="panel-head"><h3>轮回者命格</h3></div>
        <div class="panel-body" data-profile></div>
      </aside>
      <section class="scroll-panel" style="min-height:360px">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px">
          <h3>功法舱</h3>
          <div class="panel-tabs" style="flex-wrap:wrap"></div>
        </div>
        <div class="panel-body" data-content></div>
      </section>
    </div>`;
    profile = root.querySelector("[data-profile]");
    content = root.querySelector("[data-content]");
    const nav = root.querySelector(".panel-tabs");
    for (const [key, label] of Object.entries(tabs)) {
      const btn = node("button", "tab-chip", label);
      btn.dataset.tab = key;
      nav.append(btn);
    }
    root.addEventListener("click", event => {
      const btn = event.target.closest("button");
      if (!btn || btn.disabled) return;
      window.GameFX.play("page");
      if (btn.dataset.tab) {
        tab = btn.dataset.tab;
        content.scrollTop = 0;
      } else if (btn.dataset.slot != null) {
        slot = Number(btn.dataset.slot);
      } else if (btn.dataset.recruit) {
        const id = btn.dataset.recruit;
        window.GameState.setPartySlot(slot, id);
        return;
      }
      render();
    });
    window.GameState.subscribe(() => {
      if (window.GameState.get().scene === "codex") render();
    });
    render();
  }

  function onEnter() {
    render();
  }

  window.GameCodex = { init, onEnter, render };
})();
