(function () {
  "use strict";

  var listeners = [];
  var events = {};

  function wikiChars() {
    var data = window.WIKI_DATA;
    return data && Array.isArray(data.characters) ? data.characters : [];
  }

  function findChar(id) {
    if (!id) return null;
    var chars = wikiChars();
    for (var i = 0; i < chars.length; i++) {
      if (chars[i] && chars[i].id === id) return chars[i];
    }
    return null;
  }

  function hasPortrait(ch) {
    return !!(ch && ch.portrait && String(ch.portrait).trim());
  }

  function escapeXml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function songMoPortrait(ch) {
    var name = (ch && (ch.name || ch.alias)) || "无名";
    if (ch && !ch.name && Array.isArray(ch.aliases) && ch.aliases[0]) name = ch.aliases[0];
    var label = String(name).slice(0, 2);
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">' +
      '<rect width="128" height="128" fill="#16120e"/>' +
      '<rect x="5" y="5" width="118" height="118" fill="none" stroke="#d4af67" stroke-width="2"/>' +
      '<rect x="11" y="11" width="106" height="106" fill="none" stroke="#8f2319" stroke-width="1"/>' +
      '<circle cx="64" cy="50" r="18" fill="#2a2218" stroke="#d4af67" stroke-width="1.4"/>' +
      '<path d="M34 104c8-22 20-32 30-32s22 10 30 32" fill="#2a2218" stroke="#d4af67" stroke-width="1.4"/>' +
      '<text x="64" y="122" text-anchor="middle" font-size="13" font-family="Songti SC, STSong, serif" fill="#ede3cf">' +
      escapeXml(label) +
      "</text>" +
      "</svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function getPortraitChars() {
    return wikiChars().filter(hasPortrait);
  }

  function pickProtagonistId() {
    if (findChar("char_001")) return "char_001";
    var portraits = getPortraitChars();
    if (portraits.length) return portraits[0].id;
    var chars = wikiChars();
    return chars.length ? chars[0].id : "char_001";
  }

  function pickPartyIds(protagonistId) {
    var ids = [];
    if (protagonistId) ids.push(protagonistId);
    var preferred = ["char_003", "char_004", "char_002", "char_005"];
    preferred.forEach(function (id) {
      if (ids.length >= 3) return;
      var ch = findChar(id);
      if (ch && hasPortrait(ch) && ids.indexOf(id) < 0) ids.push(id);
    });
    if (ids.length < 3) {
      getPortraitChars().forEach(function (ch) {
        if (ids.length >= 3) return;
        if (ids.indexOf(ch.id) < 0) ids.push(ch.id);
      });
    }
    var chars = wikiChars();
    var i = 0;
    while (ids.length < 3 && i < chars.length) {
      if (chars[i] && ids.indexOf(chars[i].id) < 0) ids.push(chars[i].id);
      i += 1;
    }
    while (ids.length < 3) ids.push(protagonistId || "char_001");
    return ids.slice(0, 3);
  }

  function emptyFighter() {
    return {
      outer: 100,
      inner: 100,
      breath: 60,
      posture: 60,
      orbs: 2,
      parts: { head: 0, chest: 0, belly: 0, hand: 0, foot: 0 },
      guard: false
    };
  }

  function makeBattle(leftId, rightId) {
    return {
      leftId: leftId,
      rightId: rightId,
      realmKey: "xuqi_kaiqiao",
      left: emptyFighter(),
      right: emptyFighter(),
      log: []
    };
  }

  var protagonistId = pickProtagonistId();
  var partyIds = pickPartyIds(protagonistId);

  var state = {
    scene: "hub",
    protagonistId: protagonistId,
    realm: "开窍",
    outerHp: 100,
    outerMax: 100,
    innerHp: 100,
    innerMax: 100,
    merit: 1200,
    shichen: 12,
    shichenMax: 12,
    partyIds: partyIds,
    activeQuest: null,
    currentPoiId: "poi_shaolin",
    activeL2Id: null,
    ownedIds: [],
    audio: { muted: false, volume: 0.65 },
    battle: makeBattle(partyIds[0], partyIds[1] || partyIds[0]),
    silver: 120,
    inventory: [
      { id: "food:军中干粮", qty: 3 },
      { id: "medicine:普通疗伤丹药", qty: 2 },
      { id: "item:万界通识符", qty: 1 }
    ],
    equipment: {
      weaponShort: null,
      weaponMid: null,
      weaponLong: null,
      armor: null,
      treasure: null,
      accessory: null,
      mask: null
    },
    quickSlots: [null, null, null, null],
    equippedTechniques: {
      neigong: null,
      cuipo1: null,
      cuipo2: null,
      huti: null,
      qingling: null,
      tiaoxi: null
    },
    questStats: { completed: 0, failed: 0 }
  };

  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  var BREAKTHROUGH_COST = {
    蓄气: { merit: 80, shichen: 2 },
    开窍: { merit: 200, shichen: 3 },
    外景: { merit: 600, shichen: 4 },
    法身: { merit: 1500, shichen: 6 },
    传说: { merit: 4000, shichen: 8 },
    造化: { merit: 10000, shichen: 12 }
  };
  var EQUIP_SLOTS = ["weaponShort", "weaponMid", "weaponLong", "armor", "treasure", "accessory", "mask"];
  var TECH_SLOTS = ["neigong", "cuipo1", "cuipo2", "huti", "qingling", "tiaoxi"];

  function emptyEquipment() {
    return {
      weaponShort: null,
      weaponMid: null,
      weaponLong: null,
      armor: null,
      treasure: null,
      accessory: null,
      mask: null
    };
  }

  function emptyTechniques() {
    return {
      neigong: null,
      cuipo1: null,
      cuipo2: null,
      huti: null,
      qingling: null,
      tiaoxi: null
    };
  }

  function cloneInv(list) {
    return (Array.isArray(list) ? list : []).map(function (row) {
      return { id: row.id, qty: Math.max(0, Number(row.qty) || 0) };
    }).filter(function (row) { return row.id && row.qty > 0; });
  }

  function itemsApi() {
    return window.GameItems || null;
  }

  function resolveItemId(id) {
    var api = itemsApi();
    if (api && api.resolveId) return api.resolveId(id) || id;
    return id;
  }

  function findInvIndex(list, id) {
    id = resolveItemId(id);
    for (var i = 0; i < list.length; i++) {
      if (resolveItemId(list[i].id) === id || list[i].id === id) return i;
    }
    return -1;
  }

  function rememberOwned(id) {
    if (!id) return;
    var owned = Array.isArray(state.ownedIds) ? state.ownedIds.slice() : [];
    if (owned.indexOf(id) < 0) owned.push(id);
    state.ownedIds = owned;
  }

  function applyStarterKit(origin, weaponChoice) {
    var api = itemsApi();
    var kit = api && api.getStarterKit ? api.getStarterKit(origin, weaponChoice) : {
      silver: 120,
      items: [
        { id: "food:军中干粮", qty: 3 },
        { id: "medicine:普通疗伤丹药", qty: 2 },
        { id: "item:万界通识符", qty: 1 }
      ],
      equipment: emptyEquipment()
    };
    state.silver = kit.silver != null ? kit.silver : 120;
    state.inventory = cloneInv(kit.items);
    state.equipment = Object.assign(emptyEquipment(), kit.equipment || {});
    state.quickSlots = [null, null, null, null];
    if (state.inventory[0]) state.quickSlots[0] = state.inventory[0].id;
    if (state.inventory[1]) state.quickSlots[1] = state.inventory[1].id;
    state.equippedTechniques = emptyTechniques();
    state.questStats = { completed: 0, failed: 0 };
    state.inventory.forEach(function (row) { rememberOwned(row.id); });
  }

  function migrateOwnedIntoInventory() {
    var owned = Array.isArray(state.ownedIds) ? state.ownedIds : [];
    var inv = cloneInv(state.inventory);
    owned.forEach(function (id) {
      if (!id) return;
      if (findInvIndex(inv, id) < 0) inv.push({ id: id, qty: 1 });
    });
    state.inventory = inv;
  }

  function ensurePackFields() {
    if (state.silver == null || !isFinite(Number(state.silver))) state.silver = 120;
    if (!Array.isArray(state.inventory)) state.inventory = [];
    state.inventory = cloneInv(state.inventory);
    state.equipment = Object.assign(emptyEquipment(), state.equipment || {});
    EQUIP_SLOTS.forEach(function (slot) {
      if (state.equipment[slot] == null) state.equipment[slot] = null;
    });
    if (!Array.isArray(state.quickSlots) || state.quickSlots.length < 4) {
      var qs = Array.isArray(state.quickSlots) ? state.quickSlots.slice(0, 4) : [];
      while (qs.length < 4) qs.push(null);
      state.quickSlots = qs;
    } else {
      state.quickSlots = state.quickSlots.slice(0, 4);
    }
    state.equippedTechniques = Object.assign(emptyTechniques(), state.equippedTechniques || {});
    TECH_SLOTS.forEach(function (slot) {
      if (state.equippedTechniques[slot] == null) state.equippedTechniques[slot] = null;
    });
    if (!state.questStats || typeof state.questStats !== "object") {
      state.questStats = { completed: 0, failed: 0 };
    } else {
      state.questStats = {
        completed: Number(state.questStats.completed) || 0,
        failed: Number(state.questStats.failed) || 0
      };
    }
  }

  function looksLikeFullState(patch) {
    return !!(patch && patch.protagonistId && patch.battle && Object.prototype.hasOwnProperty.call(patch, "ownedIds"));
  }

  function hydrateAfterSet(patch) {
    var missingPack = !patch || !Object.prototype.hasOwnProperty.call(patch, "inventory");
    if (looksLikeFullState(patch) && missingPack) {
      if (Array.isArray(patch.ownedIds) && patch.ownedIds.length) {
        ensurePackFields();
        migrateOwnedIntoInventory();
        if (!state.inventory.length) applyStarterKit(state.origin, state.weapon);
      } else {
        applyStarterKit(state.origin, state.weapon);
      }
    }
    ensurePackFields();
  }

  function notify() {
    var snapshot = state;
    listeners.slice().forEach(function (fn) {
      try {
        fn(snapshot);
      } catch (err) {}
    });
  }

  function get() {
    return state;
  }

  function set(patch) {
    if (!patch || typeof patch !== "object") return state;
    Object.keys(patch).forEach(function (key) {
      state[key] = patch[key];
    });
    hydrateAfterSet(patch);
    notify();
    emit("change", state);
    return state;
  }

  function subscribe(fn) {
    if (typeof fn !== "function") {
      return function () {};
    }
    listeners.push(fn);
    return function unsub() {
      var idx = listeners.indexOf(fn);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  function on(evt, fn) {
    if (!evt || typeof fn !== "function") return function () {};
    if (!events[evt]) events[evt] = [];
    events[evt].push(fn);
    return function () {
      var arr = events[evt];
      if (!arr) return;
      var idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    };
  }

  function emit(evt, payload) {
    var arr = events[evt];
    if (!arr || !arr.length) return;
    arr.slice().forEach(function (fn) {
      try {
        fn(payload);
      } catch (err) {}
    });
  }

  function getChar(id) {
    return findChar(id);
  }

  function getPortraitUrl(ch) {
    if (typeof ch === "string") ch = findChar(ch);
    if (hasPortrait(ch)) return ch.portrait;
    return songMoPortrait(ch);
  }

  function addMerit(delta, reason) {
    delta = Number(delta) || 0;
    var merit = (Number(state.merit) || 0) + delta;
    set({ merit: merit });
    emit("merit", { delta: delta, reason: reason || "", merit: merit });
    return merit;
  }

  function spendMerit(cost, itemId, label) {
    cost = Number(cost) || 0;
    if ((Number(state.merit) || 0) < cost) return false;
    var owned = Array.isArray(state.ownedIds) ? state.ownedIds.slice() : [];
    if (itemId && owned.indexOf(itemId) < 0) owned.push(itemId);
    set({ merit: state.merit - cost, ownedIds: owned });
    if (itemId) addItem(itemId, 1);
    emit("spend", { cost: cost, itemId: itemId || null, label: label || "", merit: state.merit });
    return true;
  }

  function addSilver(delta, reason) {
    delta = Number(delta) || 0;
    var silver = Math.max(0, (Number(state.silver) || 0) + delta);
    set({ silver: silver });
    emit("silver", { delta: delta, reason: reason || "", silver: silver });
    return silver;
  }

  function spendSilver(cost, reason) {
    cost = Number(cost) || 0;
    if ((Number(state.silver) || 0) < cost) return false;
    addSilver(-cost, reason || "花费");
    return true;
  }

  function addItem(id, qty) {
    id = resolveItemId(id);
    qty = qty == null ? 1 : Number(qty) || 0;
    if (!id || qty <= 0) return getItemQty(id);
    ensurePackFields();
    var inv = cloneInv(state.inventory);
    var idx = findInvIndex(inv, id);
    if (idx >= 0) inv[idx].qty += qty;
    else inv.push({ id: id, qty: qty });
    rememberOwned(id);
    set({ inventory: inv, ownedIds: state.ownedIds });
    emit("inventory", { id: id, qty: getItemQty(id), delta: qty });
    return getItemQty(id);
  }

  function removeItem(id, qty) {
    id = resolveItemId(id);
    qty = qty == null ? 1 : Number(qty) || 0;
    if (!id || qty <= 0) return false;
    ensurePackFields();
    var inv = cloneInv(state.inventory);
    var idx = findInvIndex(inv, id);
    if (idx < 0 || inv[idx].qty < qty) return false;
    inv[idx].qty -= qty;
    if (inv[idx].qty <= 0) inv.splice(idx, 1);
    var equipment = Object.assign(emptyEquipment(), state.equipment || {});
    var still = findInvIndex(inv, id) >= 0;
    if (!still) {
      EQUIP_SLOTS.forEach(function (slot) {
        if (resolveItemId(equipment[slot]) === id) equipment[slot] = null;
      });
    }
    var quickSlots = (state.quickSlots || [null, null, null, null]).slice(0, 4);
    while (quickSlots.length < 4) quickSlots.push(null);
    if (!still) {
      quickSlots = quickSlots.map(function (qid) {
        return resolveItemId(qid) === id ? null : qid;
      });
    }
    set({ inventory: inv, equipment: equipment, quickSlots: quickSlots });
    emit("inventory", { id: id, qty: getItemQty(id), delta: -qty });
    return true;
  }

  function getItemQty(id) {
    id = resolveItemId(id);
    if (!id) return 0;
    var inv = Array.isArray(state.inventory) ? state.inventory : [];
    var idx = findInvIndex(inv, id);
    return idx >= 0 ? Number(inv[idx].qty) || 0 : 0;
  }

  function equippedCount(id) {
    id = resolveItemId(id);
    var n = 0;
    var equipment = state.equipment || {};
    EQUIP_SLOTS.forEach(function (slot) {
      if (resolveItemId(equipment[slot]) === id) n += 1;
    });
    return n;
  }

  function equipItem(slot, itemId) {
    if (EQUIP_SLOTS.indexOf(slot) < 0) return false;
    itemId = resolveItemId(itemId);
    var api = itemsApi();
    var item = api && api.getItem ? api.getItem(itemId) : null;
    if (!itemId || getItemQty(itemId) <= 0) return false;
    if (item && item.slot && item.slot !== slot) {
      var weaponish = slot.indexOf("weapon") === 0 && String(item.slot).indexOf("weapon") === 0;
      if (!weaponish) return false;
    }
    ensurePackFields();
    var equipment = Object.assign(emptyEquipment(), state.equipment || {});
    var prev = equipment[slot];
    if (prev && resolveItemId(prev) === itemId) return true;
    var alreadyHere = resolveItemId(prev) === itemId;
    var free = getItemQty(itemId) - equippedCount(itemId) + (alreadyHere ? 1 : 0);
    var wornElsewhere = false;
    EQUIP_SLOTS.forEach(function (other) {
      if (other !== slot && resolveItemId(equipment[other]) === itemId) wornElsewhere = true;
    });
    if (!alreadyHere && free <= 0 && !wornElsewhere) return false;
    EQUIP_SLOTS.forEach(function (other) {
      if (other !== slot && resolveItemId(equipment[other]) === itemId) equipment[other] = null;
    });
    equipment[slot] = itemId;
    set({ equipment: equipment });
    emit("equip", { slot: slot, itemId: itemId, prev: prev || null });
    return true;
  }

  function unequipItem(slot) {
    if (EQUIP_SLOTS.indexOf(slot) < 0) return false;
    ensurePackFields();
    var equipment = Object.assign(emptyEquipment(), state.equipment || {});
    var prev = equipment[slot];
    if (!prev) return false;
    equipment[slot] = null;
    set({ equipment: equipment });
    emit("unequip", { slot: slot, itemId: prev });
    return true;
  }

  function setQuickSlot(idx, itemId) {
    idx = Number(idx);
    if (!isFinite(idx) || idx < 0 || idx > 3) return false;
    ensurePackFields();
    var quickSlots = state.quickSlots.slice(0, 4);
    if (itemId == null || itemId === "") {
      quickSlots[idx] = null;
    } else {
      itemId = resolveItemId(itemId);
      if (getItemQty(itemId) <= 0) return false;
      quickSlots[idx] = itemId;
    }
    set({ quickSlots: quickSlots });
    emit("quickSlot", { idx: idx, itemId: quickSlots[idx] });
    return true;
  }

  function applyHeal(effect) {
    effect = effect || {};
    var outerHp = Math.min(Number(state.outerMax) || 100, (Number(state.outerHp) || 0) + (Number(effect.healOuter) || 0));
    var innerHp = Math.min(Number(state.innerMax) || 100, (Number(state.innerHp) || 0) + (Number(effect.healInner) || 0));
    var patch = { outerHp: outerHp, innerHp: innerHp };
    if (state.battle && state.battle.left) {
      var battle = JSON.parse(JSON.stringify(state.battle));
      battle.left.outer = Math.min(100, (Number(battle.left.outer) || 0) + (Number(effect.healOuter) || 0));
      battle.left.inner = Math.min(100, (Number(battle.left.inner) || 0) + (Number(effect.healInner) || 0));
      if (effect.restoreBreath) {
        battle.left.breath = Math.min(100, (Number(battle.left.breath) || 0) + (Number(effect.restoreBreath) || 0));
      }
      if (effect.healPart && battle.left.parts) {
        Object.keys(battle.left.parts).forEach(function (part) {
          if (battle.left.parts[part] > 0) {
            battle.left.parts[part] = Math.max(0, battle.left.parts[part] - (Number(effect.healPart) || 0));
          }
        });
      }
      patch.battle = battle;
    }
    set(patch);
  }

  function useItem(itemId, context) {
    itemId = resolveItemId(itemId);
    context = context || "codex";
    var api = itemsApi();
    var item = api && api.getItem ? api.getItem(itemId) : null;
    if (!item) return { ok: false, message: "未知物品" };
    if (getItemQty(itemId) <= 0) return { ok: false, message: "行囊中没有此物" };
    var effect = item.effect || {};
    if (item.slot && (item.category === "weapon" || item.category === "armor" || item.slot)) {
      var slot = item.slot;
      if (slot && equipItem(slot, itemId)) {
        return { ok: true, message: "已装备「" + item.name + "」", equipped: true };
      }
    }
    if (effect.combatThrow && context !== "battle") {
      return { ok: false, message: "此物需在交锋中使用" };
    }
    if (effect.silverValue && item.name === "银票") {
      if (!removeItem(itemId, 1)) return { ok: false, message: "使用失败" };
      addSilver(effect.silverValue, "兑换银票");
      return { ok: true, message: "兑出银两 " + effect.silverValue };
    }
    var consumable = item.category === "medicine" || item.category === "food" ||
      effect.healOuter || effect.healInner || effect.restoreBreath || effect.ration || effect.breakthrough;
    if (!consumable && !effect.combatThrow) {
      return { ok: false, message: "此物无法直接使用" };
    }
    if (!removeItem(itemId, 1)) return { ok: false, message: "使用失败" };
    applyHeal(effect);
    emit("useItem", { itemId: itemId, context: context, effect: effect });
    return { ok: true, message: "已使用「" + item.name + "」", effect: effect };
  }

  function equipTechnique(slot, techName) {
    if (TECH_SLOTS.indexOf(slot) < 0) return false;
    ensurePackFields();
    var equippedTechniques = Object.assign(emptyTechniques(), state.equippedTechniques || {});
    equippedTechniques[slot] = techName || null;
    set({ equippedTechniques: equippedTechniques });
    emit("technique", { slot: slot, techName: equippedTechniques[slot] });
    return true;
  }

  function realmIndex(realm) {
    var name = String(realm || "开窍");
    for (var i = 0; i < REALM_ORDER.length; i++) {
      if (name.indexOf(REALM_ORDER[i]) >= 0) return i;
    }
    return 1;
  }

  function realmKeyFor(realm) {
    var idx = realmIndex(realm);
    if (idx <= 1) return "xuqi_kaiqiao";
    if (idx === 2) return "waijing";
    if (idx === 3) return "fashen";
    return "chuanshuo_zaohua_bian";
  }

  function findBreakthroughPill() {
    var api = itemsApi();
    var inv = Array.isArray(state.inventory) ? state.inventory : [];
    for (var i = 0; i < inv.length; i++) {
      var item = api && api.getItem ? api.getItem(inv[i].id) : null;
      if (item && item.effect && item.effect.breakthrough) return item.id;
    }
    return null;
  }

  function attemptBreakthrough() {
    ensurePackFields();
    var current = state.realm || "开窍";
    var idx = realmIndex(current);
    if (idx >= REALM_ORDER.length - 1) {
      return { ok: false, message: "已至彼岸，无可再进" };
    }
    var next = REALM_ORDER[idx + 1];
    var cost = BREAKTHROUGH_COST[REALM_ORDER[idx]] || { merit: 200, shichen: 3 };
    if ((Number(state.merit) || 0) < cost.merit) {
      return { ok: false, message: "善功不足，需 " + cost.merit };
    }
    if ((Number(state.shichen) || 0) < cost.shichen) {
      return { ok: false, message: "时辰不足，需 " + cost.shichen };
    }
    var pillId = findBreakthroughPill();
    set({ merit: state.merit - cost.merit });
    consumeShichen(cost.shichen);
    if (pillId) removeItem(pillId, 1);
    var battle = state.battle ? JSON.parse(JSON.stringify(state.battle)) : makeBattle(state.protagonistId, state.protagonistId);
    battle.realmKey = realmKeyFor(next);
    set({ realm: next, battle: battle });
    emit("breakthrough", {
      from: current,
      to: next,
      merit: cost.merit,
      shichen: cost.shichen,
      pillId: pillId
    });
    return {
      ok: true,
      from: current,
      to: next,
      pillId: pillId,
      message: "突破成功，踏入「" + next + "」"
    };
  }

  function equipmentEmpty() {
    var equipment = state.equipment || {};
    return EQUIP_SLOTS.every(function (slot) { return !equipment[slot]; });
  }

  function init() {
    if (window.GameItems && window.GameItems.init) window.GameItems.init();
    hydrateAfterSet(null);
    ensurePackFields();
    if (!state.inventory.length || equipmentEmpty()) applyStarterKit(state.origin, state.weapon);
  }

  function setActiveQuest(quest) {
    set({ activeQuest: quest == null ? null : quest });
    emit("quest", state.activeQuest);
    return state.activeQuest;
  }

  function setPartySlot(idx, charId) {
    idx = Number(idx);
    if (!isFinite(idx) || idx < 0 || idx > 2) return state.partyIds;
    var ids = Array.isArray(state.partyIds) ? state.partyIds.slice() : [];
    while (ids.length < 3) ids.push(state.protagonistId);
    ids[idx] = charId;
    set({ partyIds: ids });
    emit("party", ids);
    return ids;
  }

  function consumeShichen(n) {
    n = n == null ? 1 : Number(n) || 0;
    var next = Math.max(0, (Number(state.shichen) || 0) - n);
    set({ shichen: next });
    emit("shichen", next);
    return next;
  }

  function resetBattle() {
    var leftId = (state.battle && state.battle.leftId) || state.partyIds[0] || state.protagonistId;
    var rightId = (state.battle && state.battle.rightId) || state.partyIds[1] || leftId;
    var battle = makeBattle(leftId, rightId);
    if (state.battle && state.battle.realmKey) battle.realmKey = state.battle.realmKey;
    set({
      battle: battle,
      outerHp: state.outerMax || 100,
      innerHp: state.innerMax || 100
    });
    emit("battleReset", battle);
    return battle;
  }

  window.GameState = {
    get: get,
    set: set,
    subscribe: subscribe,
    on: on,
    emit: emit,
    getChar: getChar,
    getPortraitChars: getPortraitChars,
    getPortraitUrl: getPortraitUrl,
    addMerit: addMerit,
    spendMerit: spendMerit,
    setActiveQuest: setActiveQuest,
    setPartySlot: setPartySlot,
    consumeShichen: consumeShichen,
    resetBattle: resetBattle,
    init: init,
    addSilver: addSilver,
    spendSilver: spendSilver,
    addItem: addItem,
    removeItem: removeItem,
    getItemQty: getItemQty,
    equipItem: equipItem,
    unequipItem: unequipItem,
    setQuickSlot: setQuickSlot,
    useItem: useItem,
    equipTechnique: equipTechnique,
    attemptBreakthrough: attemptBreakthrough,
    realmOrder: REALM_ORDER.slice(),
    breakthroughCost: function (realm) {
      var idx = realmIndex(realm || state.realm);
      return BREAKTHROUGH_COST[REALM_ORDER[idx]] || null;
    }
  };

  ensurePackFields();
})();
