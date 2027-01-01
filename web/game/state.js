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
    battle: makeBattle(partyIds[0], partyIds[1] || partyIds[0])
  };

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
    emit("spend", { cost: cost, itemId: itemId || null, label: label || "", merit: state.merit });
    return true;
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
    resetBattle: resetBattle
  };
})();
