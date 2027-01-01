(function(){
  "use strict";

  const tabs = {
    inventory: "行囊装备",
    techniques: "功法突破",
    arsenal: "神兵典籍",
    party: "同行小队（3人）"
  };
  const realms = {
    xuqi_kaiqiao: "蓄气·开窍", waijing: "外景", fashen: "法身",
    chuanshuo_zaohua_bian: "传说·造化·彼岸"
  };
  const categories = { cuipo: "摧破", huti: "护体", qingling: "轻灵", tiaoxi: "调息" };
  const EQUIP_SLOTS = [
    { id: "weaponShort", label: "短兵" },
    { id: "weaponMid", label: "中兵" },
    { id: "weaponLong", label: "长兵" },
    { id: "armor", label: "护甲" },
    { id: "treasure", label: "秘宝" },
    { id: "accessory", label: "饰品" },
    { id: "mask", label: "面具" }
  ];
  const BAG_FILTERS = [
    { id: "all", label: "全部" },
    { id: "weapon", label: "兵器" },
    { id: "armor", label: "防具秘宝" },
    { id: "medicine", label: "丹药" },
    { id: "food", label: "干粮" },
    { id: "item", label: "道具" }
  ];
  const TECH_SLOTS = [
    { id: "neigong", label: "主修内功" },
    { id: "cuipo1", label: "催破①" },
    { id: "cuipo2", label: "催破②" },
    { id: "huti", label: "护体" },
    { id: "qingling", label: "轻灵" },
    { id: "tiaoxi", label: "调息" }
  ];
  const REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];

  let root, profile, content;
  let tab = "inventory";
  let slot = 1;
  let bagFilter = "all";
  let selectedItemId = null;
  let selectedTechSlot = "neigong";
  let selectedEquipSlot = null;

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

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function itemOf(id) {
    return window.GameItems && id ? window.GameItems.getItem(id) : null;
  }

  function qtyOf(id) {
    return window.GameState.getItemQty ? window.GameState.getItemQty(id) : 0;
  }

  function realmIndex(realm) {
    const name = String(realm || "开窍");
    for (let i = 0; i < REALM_ORDER.length; i++) {
      if (name.indexOf(REALM_ORDER[i]) >= 0) return i;
    }
    return 1;
  }

  function unlockedRealmKeys(realm) {
    const idx = realmIndex(realm);
    const keys = ["xuqi_kaiqiao"];
    if (idx >= 2) keys.push("waijing");
    if (idx >= 3) keys.push("fashen");
    if (idx >= 4) keys.push("chuanshuo_zaohua_bian");
    return keys;
  }

  function showProfile(s, ch) {
    const box = node("div", "codex-portrait-box");
    box.style.flexShrink = "0";
    box.append(portrait(ch));
    const name = node("div", "party-card-name", ch.name);
    name.append(node("span", "seal-tag gold", s.realm));
    const stats = node("div", "stat-grid");
    for (const [label, value] of [
      ["善功", s.merit], ["银两", s.silver != null ? s.silver : 0],
      ["剩余时辰", `${s.shichen} / ${s.shichenMax}`],
      ["气血", `${s.outerHp} / ${s.outerMax}`], ["内息", `${s.innerHp} / ${s.innerMax}`],
      ["门派", ch.faction || "无门无派"], ["阵营", ch.camp || "江湖"]
    ]) {
      const cell = node("div", "stat-cell", label);
      cell.append(node("strong", "", value));
      stats.append(cell);
    }
    profile.replaceChildren(box, name, stats, node("div", "mission-desc", ch.summary || ch.bio));
  }

  function bagRows(s) {
    const inv = Array.isArray(s.inventory) ? s.inventory : [];
    return inv.map(row => {
      const item = itemOf(row.id) || { id: row.id, name: row.id, category: "item", desc: "", slot: null };
      return { row, item };
    }).filter(({ item }) => {
      if (bagFilter === "all") return true;
      if (bagFilter === "weapon") return item.category === "weapon" || (item.slot && String(item.slot).indexOf("weapon") === 0);
      if (bagFilter === "armor") return item.category === "armor" || ["armor", "treasure", "accessory", "mask"].includes(item.slot);
      return item.category === bagFilter || item.sourceCategory === bagFilter;
    });
  }

  function canEquip(item) {
    return !!(item && item.slot);
  }

  function canUse(item) {
    if (!item) return false;
    return item.category === "medicine" || item.category === "food" || item.name === "银票";
  }

  function canQuick(item) {
    if (!item) return false;
    return item.category === "medicine" || item.category === "food" || !!(item.effect && item.effect.combatThrow);
  }

  function showInventory(s) {
    const wrap = node("div", "inv-layout");
    const left = node("div", "paper-doll");
    left.append(node("div", "mission-title", "七槽纸娃娃"));
    const doll = node("div", "paper-doll-slots");
    EQUIP_SLOTS.forEach(slotInfo => {
      const equippedId = s.equipment && s.equipment[slotInfo.id];
      const item = itemOf(equippedId);
      const btn = node("button", "equip-slot" + (selectedEquipSlot === slotInfo.id ? " is-active" : "") + (item ? " is-filled" : ""));
      btn.type = "button";
      btn.dataset.unequip = slotInfo.id;
      btn.append(node("span", "equip-slot-label", slotInfo.label));
      btn.append(node("strong", "equip-slot-name", item ? item.name : "空"));
      doll.append(btn);
    });
    left.append(doll);
    const stats = window.GameItems ? window.GameItems.getEquipStats(s.equipment) : { atkBonus: 0, defOuter: 0, defInner: 0, reflect: 0, rangeBonus: 0 };
    const sum = node("div", "equip-summary");
    [["攻击", stats.atkBonus], ["外防", stats.defOuter], ["内防", stats.defInner], ["反震", stats.reflect], ["距离", stats.rangeBonus]].forEach(([label, value]) => {
      const cell = node("div", "stat-cell", label);
      cell.append(node("strong", "", value));
      sum.append(cell);
    });
    left.append(sum);

    const right = node("div", "bag-panel");
    const filters = node("div", "panel-tabs bag-filters");
    BAG_FILTERS.forEach(f => {
      const btn = node("button", f.id === bagFilter ? "tab-chip is-active" : "tab-chip", f.label);
      btn.type = "button";
      btn.dataset.bag = f.id;
      filters.append(btn);
    });
    right.append(filters);

    const grid = node("div", "bag-grid");
    const rows = bagRows(s);
    if (!rows.length) grid.append(node("div", "mission-desc", "此栏暂无物品。"));
    rows.forEach(({ row, item }) => {
      const card = node("article", "bag-card" + (selectedItemId === row.id ? " is-selected" : ""));
      card.dataset.selectItem = row.id;
      const head = node("div", "shop-item-head");
      head.append(node("span", "shop-item-name", item.name), node("span", "seal-tag gold", "×" + row.qty));
      card.append(head, node("div", "shop-item-desc", item.desc || item.tier || ""));
      const actions = node("div", "bag-actions");
      if (canEquip(item)) {
        const eq = node("button", "btn-gold", "装备");
        eq.type = "button";
        eq.dataset.equipItem = row.id;
        actions.append(eq);
      }
      if (canUse(item)) {
        const use = node("button", "btn-crimson", item.category === "food" ? "食用" : "服用");
        use.type = "button";
        use.dataset.useItem = row.id;
        actions.append(use);
      }
      if (canQuick(item)) {
        const q = node("button", "btn-ink", "放入快捷栏");
        q.type = "button";
        q.dataset.quickItem = row.id;
        actions.append(q);
      }
      const drop = node("button", "btn-ink", "丢弃");
      drop.type = "button";
      drop.dataset.dropItem = row.id;
      actions.append(drop);
      card.append(actions);
      grid.append(card);
    });
    right.append(grid);

    const quick = node("div", "quick-bar");
    quick.append(node("div", "mission-title", "快捷消耗品"));
    const slots = node("div", "quick-slots");
    (s.quickSlots || [null, null, null, null]).forEach((id, i) => {
      const item = itemOf(id);
      const btn = node("button", "quick-slot" + (item ? " is-filled" : ""));
      btn.type = "button";
      btn.dataset.quickUse = String(i);
      btn.append(node("span", "equip-slot-label", "快捷 " + (i + 1)));
      btn.append(node("strong", "", item ? item.name + " ×" + qtyOf(id) : "空"));
      if (item) {
        const clear = node("span", "quick-clear", "卸下");
        clear.dataset.quickClear = String(i);
        btn.append(clear);
      }
      slots.append(btn);
    });
    quick.append(slots);

    wrap.append(left, right);
    content.append(wrap, quick);
  }

  function ownedManuals(s) {
    const owned = new Set(s.ownedIds || []);
    (s.inventory || []).forEach(row => owned.add(row.id));
    const list = window.GameItems ? window.GameItems.listByCategory("manual") : [];
    return list.filter(item => owned.has(item.id));
  }

  function techniqueCandidates(s, ch) {
    const names = [];
    const seen = new Set();
    function add(name, group) {
      if (!name || seen.has(name)) return;
      seen.add(name);
      names.push({ name, group });
    }
    unlockedRealmKeys(s.realm).forEach(key => {
      const pack = ch.techniques_by_realm?.[key] || {};
      Object.keys(categories).forEach(group => {
        (pack[group] || []).forEach(name => add(name, group));
      });
    });
    ownedManuals(s).forEach(manual => {
      const blob = `${manual.name} ${manual.tier || ""} ${manual.desc || ""} ${manual.school || ""}`;
      let group = "neigong";
      if (/身法|轻灵|缩地|筋斗|幻魔/.test(blob)) group = "qingling";
      else if (/护体|金钟|铁布|玄功|不坏|金身/.test(blob)) group = "huti";
      else if (/调息|救人|疗|长春/.test(blob)) group = "tiaoxi";
      else if (/刀|剑|掌|拳|斩|击|印|破戒|飞仙/.test(blob)) group = "cuipo";
      else if (/经|功|典|章|总纲|心诀/.test(blob)) group = "neigong";
      add(manual.name, group);
    });
    return names;
  }

  function slotAccepts(slotId, group) {
    if (slotId === "neigong") return group === "neigong" || group === "tiaoxi";
    if (slotId === "cuipo1" || slotId === "cuipo2") return group === "cuipo";
    if (slotId === "huti") return group === "huti";
    if (slotId === "qingling") return group === "qingling";
    if (slotId === "tiaoxi") return group === "tiaoxi" || group === "neigong";
    return true;
  }

  function showTechniques(s, ch) {
    const slots = node("div", "tech-slots");
    TECH_SLOTS.forEach(info => {
      const current = s.equippedTechniques && s.equippedTechniques[info.id];
      const btn = node("button", "tech-slot" + (selectedTechSlot === info.id ? " is-active" : "") + (current ? " is-filled" : ""));
      btn.type = "button";
      btn.dataset.techSlot = info.id;
      btn.append(node("span", "equip-slot-label", info.label));
      btn.append(node("strong", "", current || "未装配"));
      slots.append(btn);
    });
    content.append(node("div", "mission-title", "功法装配 · 5+1"), slots);

    const candWrap = node("div", "tech-candidates");
    const list = techniqueCandidates(s, ch).filter(row => slotAccepts(selectedTechSlot, row.group) || row.group === "neigong");
    if (!list.length) candWrap.append(node("div", "mission-desc", "当前境界尚无对应招式，可先兑换典籍。"));
    list.forEach(row => {
      const btn = node("button", "tab-chip tech-cand", row.name);
      btn.type = "button";
      btn.dataset.equipTech = row.name;
      candWrap.append(btn);
    });
    content.append(node("div", "shop-item-desc", "先点选装配槽，再点候选功法。候选来自已解锁境界招式与已兑换典籍。"), candWrap);

    const idx = realmIndex(s.realm);
    const next = idx < REALM_ORDER.length - 1 ? REALM_ORDER[idx + 1] : null;
    const cost = window.GameState.breakthroughCost ? window.GameState.breakthroughCost(s.realm) : null;
    const panel = node("div", "break-panel");
    panel.append(node("div", "mission-title", "闭关突破"));
    const grid = node("div", "stat-grid");
    [["当前境界", s.realm || "开窍"], ["下一境界", next || "已至彼岸"],
      ["所需善功", cost ? cost.merit : "—"], ["所需时辰", cost ? cost.shichen : "—"]].forEach(([label, value]) => {
      const cell = node("div", "stat-cell", label);
      cell.append(node("strong", "", value));
      grid.append(cell);
    });
    panel.append(grid);
    panel.append(node("div", "mission-desc", "突破顺序：蓄气 → 开窍 → 外景 → 法身 → 传说 → 造化 → 彼岸。囊中若有突破丹药，闭关时会一并服用。"));
    const go = node("button", "btn-crimson", next ? "闭关突破" : "已至绝巅");
    go.type = "button";
    go.dataset.breakthrough = "1";
    go.disabled = !next;
    panel.append(go);
    content.append(panel);

    const lore = node("div", "codex-grid");
    for (const [key, label] of Object.entries(realms)) {
      const techniques = ch.techniques_by_realm?.[key];
      const card = node("article", "mission-slip");
      card.append(node("span", "seal-tag gold", label));
      for (const [group, title] of Object.entries(categories)) {
        const row = node("div", "mission-desc");
        row.append(node("strong", "serif", `${title}　`), techniques?.[group]?.join("、") || "暂无记载");
        card.append(row);
      }
      lore.append(card);
    }
    content.append(node("div", "mission-title", "分境界功法"), lore);
  }

  function isOwned(s, item) {
    const id = item.id || (item.sourceCategory === "medicine" || item.category === "medicine" ? `medicine:${item.name}` : item.id);
    if (qtyOf(id) > 0) return true;
    const owned = new Set(s.ownedIds || []);
    return owned.has(id) || owned.has(item.id) || owned.has(`medicine:${item.name}`);
  }

  function showArsenal(s) {
    const arsenal = window.CODEX_DATA.arsenal;
    const items = [];
    for (const [key, label] of [["weapons", "神兵"], ["medicines", "丹药"], ["manuals", "功法"]]) {
      arsenal[key].forEach(item => {
        const id = item.id || `medicine:${item.name}`;
        const acquired = isOwned(s, { ...item, id, category: key === "medicines" ? "medicine" : key === "manuals" ? "manual" : "weapon" });
        items.push({ item, label, acquired, id });
      });
    }
    items.sort((a, b) => Number(b.acquired) - Number(a.acquired));
    content.append(node("div", "mission-title", `已拥有 ${items.filter(row => row.acquired).length} 件 · 共 ${items.length} 件`));
    const grid = node("div", "codex-grid");
    for (const { item, label, acquired, id } of items) {
      const card = node("article", "shop-item");
      const head = node("div", "shop-item-head");
      const qty = qtyOf(id);
      head.append(node("span", "shop-item-name", item.name + (qty ? ` ×${qty}` : "")),
        node("span", acquired ? "seal-tag jade" : "seal-tag gold", acquired ? "已拥有" : label));
      const source = item.poi_name || item.school || item.kind || "轮回兑换 / 江湖流传";
      const foot = node("div", "shop-item-foot");
      foot.append(node("span", "", item.tier || item.kind), node("span", "", item.price));
      card.append(head, node("div", "shop-item-desc", item.traits || item.desc),
        node("div", "shop-item-desc", "来源：" + source), foot);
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

  function firstEmptyQuick(s) {
    const slots = s.quickSlots || [];
    for (let i = 0; i < 4; i++) if (!slots[i]) return i;
    return 0;
  }

  function handleAction(btn) {
    const s = window.GameState.get();
    if (btn.dataset.tab) {
      tab = btn.dataset.tab;
      content.scrollTop = 0;
      return true;
    }
    if (btn.dataset.bag) {
      bagFilter = btn.dataset.bag;
      return true;
    }
    if (btn.dataset.slot != null) {
      slot = Number(btn.dataset.slot);
      return true;
    }
    if (btn.dataset.recruit) {
      window.GameState.setPartySlot(slot, btn.dataset.recruit);
      return false;
    }
    if (btn.dataset.techSlot) {
      selectedTechSlot = btn.dataset.techSlot;
      return true;
    }
    if (btn.dataset.equipTech) {
      window.GameState.equipTechnique(selectedTechSlot, btn.dataset.equipTech);
      toast("已装配「" + btn.dataset.equipTech + "」");
      return false;
    }
    if (btn.dataset.breakthrough) {
      const result = window.GameState.attemptBreakthrough();
      toast(result && result.message ? result.message : "突破未成");
      return false;
    }
    if (btn.dataset.unequip) {
      selectedEquipSlot = btn.dataset.unequip;
      if (s.equipment && s.equipment[selectedEquipSlot]) {
        window.GameState.unequipItem(selectedEquipSlot);
        toast("已卸下" + (EQUIP_SLOTS.find(x => x.id === selectedEquipSlot) || {}).label);
        return false;
      }
      return true;
    }
    if (btn.dataset.equipItem) {
      const item = itemOf(btn.dataset.equipItem);
      const target = (item && item.slot) || selectedEquipSlot;
      if (!target) {
        toast("此物无法装备");
        return true;
      }
      const ok = window.GameState.equipItem(target, btn.dataset.equipItem);
      toast(ok ? "已装备「" + (item && item.name) + "」" : "无法装备此物");
      return false;
    }
    if (btn.dataset.useItem) {
      const result = window.GameState.useItem(btn.dataset.useItem, "codex");
      toast(result && result.message ? result.message : "无法使用");
      return false;
    }
    if (btn.dataset.quickItem) {
      const idx = firstEmptyQuick(s);
      const ok = window.GameState.setQuickSlot(idx, btn.dataset.quickItem);
      toast(ok ? "已放入快捷栏 " + (idx + 1) : "无法放入快捷栏");
      return false;
    }
    if (btn.dataset.dropItem) {
      const item = itemOf(btn.dataset.dropItem);
      const ok = window.GameState.removeItem(btn.dataset.dropItem, 1);
      toast(ok ? "已丢弃「" + ((item && item.name) || "物品") + "」" : "丢弃失败");
      return false;
    }
    if (btn.dataset.quickClear != null) {
      window.GameState.setQuickSlot(Number(btn.dataset.quickClear), null);
      return false;
    }
    if (btn.dataset.quickUse != null) {
      const idx = Number(btn.dataset.quickUse);
      const id = (s.quickSlots || [])[idx];
      if (!id) return true;
      const result = window.GameState.useItem(id, "codex");
      toast(result && result.message ? result.message : "无法使用");
      return false;
    }
    return true;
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
    if (tab === "inventory") showInventory(s);
    if (tab === "techniques") showTechniques(s, ch);
    if (tab === "arsenal") showArsenal(s);
    if (tab === "party") showParty(s);
  }

  function init() {
    if (root) return;
    if (window.GameItems && window.GameItems.init) window.GameItems.init();
    root = document.getElementById("scene-codex");
    root.innerHTML = `<div class="codex-layout">
      <aside class="scroll-panel" style="min-height:320px">
        <div class="panel-head"><h3>轮回者命格</h3></div>
        <div class="panel-body" data-profile></div>
      </aside>
      <section class="scroll-panel" style="min-height:360px">
        <div class="panel-head" style="flex-wrap:wrap;gap:8px">
          <h3>命格功法</h3>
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
      const select = event.target.closest("[data-select-item]");
      if (select && !event.target.closest("button")) {
        selectedItemId = select.dataset.selectItem;
        render();
        return;
      }
      const btn = event.target.closest("button");
      if (!btn || btn.disabled) return;
      window.GameFX.play("page");
      const shouldRender = handleAction(btn);
      if (shouldRender) render();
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
