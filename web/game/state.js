(function () {
  "use strict";

  var listeners = [];
  var events = {};
  var calendarApi = window.GameCalendar;
  var packInitialized = false;
  var ATTR_META = [
    { key: "gengu", name: "根骨", desc: "气血上限与外伤抗性" },
    { key: "bili", name: "臂力", desc: "外功威力与破防刚猛" },
    { key: "shenfa", name: "身法", desc: "出手速度、闪避与位移拉距" },
    { key: "zhenqi", name: "真气", desc: "护体真气、内功威力与提气速度" },
    { key: "wuxing", name: "悟性", desc: "功法运功增益与暴击洞察" },
    { key: "dingli", name: "定力", desc: "抗封脉、抗打断与内伤减免" }
  ];
  var ORIGIN_ATTRS = {
    shaolin: { gengu: 3, dingli: 2 },
    clan: { wuxing: 3, shenfa: 2 },
    wanderer: { bili: 2, shenfa: 3 },
    sect: { zhenqi: 3, wuxing: 2 }
  };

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
    var label = Array.from(String(name)).slice(0, 2).join("");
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
  var partyIds = [protagonistId];

  var defaults = {
    schemaVersion: 3,
    scene: "map",
    protagonistId: protagonistId,
    realm: "开窍",
    outerHp: 100,
    outerMax: 100,
    innerHp: 100,
    innerMax: 100,
    merit: 1200,
    calendar: calendarApi.normalize(calendarApi.DEFAULT_START),
    weather: null,
    day: 1,
    shichen: 9,
    shichenMax: 12,
    lastSamsaraDay: 0,
    samsaraPromptedDay: 0,
    partyIds: partyIds,
    companions: {},
    portrait: "",
    activeQuest: null,
    acceptedQuests: [],
    missionProgress: null,
    missionHistory: {},
    drawnMissionId: null,
    samsaraClaimedNodes: {},
    samsaraReturnContext: null,
    samsaraActiveRun: null,
    samsaraCooldowns: {},
    samsaraSettledRuns: {},
    storyConsequences: {},
    guideProgress: { dismissed: {}, seen: {} },
    storyFlags: {},
    revealedRegions: ["zone_zhongzhou"],
    exploredPois: ["poi_shaolin"],
    ownedRegionMaps: [],
    sectContrib: 0,
    sectId: "fac_shaolin",
    sectRank: 0,
    wanted: false,
    taiko: null,
    factionRep: {
      fac_shaolin: 35,
      fac_dajin: 10,
      fac_liushanmen: 5,
      fac_huanhua: 5,
      fac_xijiange: 5,
      fac_xuantian: 5,
      fac_zhenwu: 5,
      fac_luojiao: -10,
      fac_mietianmen: -15
    },
    techniquePractice: {},
    acupoints: [],
    currentPoiId: "poi_shaolin",
    name: "",
    destinyTrait: null,
    innateTraits: [],
    learnedTalents: [],
    activeTalents: [],
    itemAffixes: {},
    scenarioId: "reincarnator",
    storyStage: 0,
    timelineMode: "main_shaolin",
    activeL2Id: null,
    ownedIds: [],
    audio: { muted: false, volume: 0.65 },
    battle: makeBattle(partyIds[0], partyIds[1] || partyIds[0]),
    silver: 120,
    hungry: false,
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
    questStats: { completed: 0, failed: 0 },
    relations: {},
    karma: 0,
    bounty: 0,
    npcRoam: {},
    timeline: null
  };
  var state = JSON.parse(JSON.stringify(defaults));
  var pendingEvents = null;

  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  var ACUPOINTS = [
    { id: "qihai", name: "气海", x: 120, y: 172, cost: 20, stat: "zhenqi" },
    { id: "danzhong", name: "膻中", x: 120, y: 113, cost: 25, parent: "qihai", stat: "gengu" },
    { id: "mingmen", name: "命门", x: 144, y: 154, cost: 30, parent: "qihai", stat: "zhenqi" },
    { id: "quchi", name: "曲池", x: 72, y: 143, cost: 30, parent: "danzhong", stat: "gengu" },
    { id: "laogong", name: "劳宫", x: 49, y: 194, cost: 35, parent: "quchi", stat: "bili" },
    { id: "yongquan", name: "涌泉", x: 151, y: 279, cost: 35, parent: "mingmen", stat: "shenfa" },
    { id: "shenque", name: "神阙", x: 120, y: 146, cost: 40, parent: "danzhong", stat: "zhenqi" },
    { id: "yuzhen", name: "玉枕", x: 136, y: 59, cost: 45, parent: "shenque", stat: "dingli" },
    { id: "zuqiao", name: "眉心祖窍", x: 117, y: 44, cost: 50, parent: "yuzhen", stat: "wuxing" },
    { id: "baihui", name: "百会", x: 120, y: 22, cost: 55, parent: "zuqiao", stat: "zhenqi" }
  ];
  var REALM_STAT_CAPS = { 蓄气: 100, 开窍: 160, 外景: 260, 法身: 420, 传说: 650, 造化: 950, 彼岸: 1400 };
  var BREAKTHROUGH_POINTS = [5, 10, 10, 10, 10, 10];
  var BREAKTHROUGH_COST = {
    蓄气: { merit: 200, shichen: 2, acupoints: 5, wins: 0, halfInner: 1, halfOuter: 1, fullArts: 0 },
    开窍: { merit: 1200, shichen: 3, acupoints: 10, wins: 2, halfInner: 0, halfOuter: 0, fullArts: 2 },
    外景: { merit: 6000, shichen: 4, acupoints: 10, wins: 6, halfInner: 0, halfOuter: 0, fullArts: 4 },
    法身: { merit: 18000, shichen: 6, acupoints: 10, wins: 10, halfInner: 0, halfOuter: 0, fullArts: 6 },
    传说: { merit: 48000, shichen: 8, acupoints: 10, wins: 16, halfInner: 0, halfOuter: 0, fullArts: 8 },
    造化: { merit: 120000, shichen: 12, acupoints: 10, wins: 24, halfInner: 0, halfOuter: 0, fullArts: 10 }
  };
  var EQUIP_SLOTS = ["weaponShort", "weaponMid", "weaponLong", "armor", "treasure", "accessory", "mask"];
  var TECH_SLOTS = ["neigong", "cuipo1", "cuipo2", "huti", "qingling", "tiaoxi"];
  var TECH_BONUSES = {
    neigong: { zhenqi: 2, qiRate: 2 },
    cuipo1: { bili: 1, outerAtk: 3 },
    cuipo2: { wuxing: 1, pierce: 2 },
    huti: { gengu: 1, maxGuard: 6 },
    qingling: { shenfa: 2, dodge: 2, speed: 1 },
    tiaoxi: { dingli: 1, qiRate: 2, resistSeal: 2 }
  };

  var DESTINY_PERKS = {
    "佛缘深厚": { summary: "调息回血 +25% · 善功获取 +15%", healMul: 0.25, meritMul: 0.15 },
    "剑心通明": { summary: "剑/短兵外功 +15% · 功法研习 +20%", weaponKinds: ["sword", "dagger"], weaponAtkMul: 0.15, practiceMul: 0.20 },
    "世家遗孤": { summary: "商铺采购九折 · 初始银两 +60", shopDiscount: 0.9, startSilver: 60 },
    "江湖散修": { summary: "赶路耗粮减半 · 身法速率 +10%", rationMul: 0.5, speedMul: 0.10 },
    "天生神力": { summary: "气血上限 +15% · 外功威力 +12%", maxHpMul: 0.15, outerAtkMul: 0.12 },
    "气海宽阔": { summary: "护体真气 +20% · 提气速率 +15%", maxGuardMul: 0.20, qiRateMul: 0.15 },
    "玲珑心窍": { summary: "抗封脉 +25% · 破防 +12% · 善功 +10%", resistSealMul: 0.25, pierceMul: 0.12, meritMul: 0.10 },
    "刀骨天成": { summary: "刀/中兵外功 +18% · 功法研习 +15%", weaponKinds: ["blade"], weaponAtkMul: 0.18, practiceMul: 0.15 }
  };
  function getDestinyPerk(traitName) {
    var key = traitName || state.destinyTrait || state.originLabel;
    return DESTINY_PERKS[key] ? Object.assign({ name: key }, DESTINY_PERKS[key]) : null;
  }
  var SECT_RANKS = [
    { id: "zayi", name: "杂役僧", minContrib: 0, minRealmIdx: 0, discount: 1.0, perk: "斋堂免费领干粮 · 禅房免费挂单", rewardSilver: 0, rewardMerit: 0 },
    { id: "waiyuan", name: "外院弟子", minContrib: 30, minRealmIdx: 0, discount: 0.9, perk: "藏经阁 / 药王院 / 执事库房 9折", rewardSilver: 35, rewardMerit: 20 },
    { id: "luohan", name: "罗汉堂弟子", minContrib: 120, minRealmIdx: 1, discount: 0.8, perk: "藏经阁 / 药王院 / 执事库房 8折 · 解锁罗汉阵高阶试炼", rewardSilver: 90, rewardMerit: 60 },
    { id: "damo", name: "达摩院弟子", minContrib: 300, minRealmIdx: 2, discount: 0.7, perk: "藏经阁 / 药王院 / 执事库房 7折 · 达摩院高阶指点", rewardSilver: 200, rewardMerit: 150 }
  ];
  function getSectRankInfo() {
    var idx = Math.max(0, Math.min(SECT_RANKS.length - 1, Math.floor(Number(state.sectRank) || 0)));
    var current = SECT_RANKS[idx];
    var next = SECT_RANKS[idx + 1] || null;
    var contrib = Math.max(0, Number(state.sectContrib) || 0);
    var rIdx = realmIndex(state.realm);
    var canPromote = false;
    var reason = "已达本门最高阶位";
    if (next) {
      if (contrib < next.minContrib) {
        reason = "尚缺 " + (next.minContrib - contrib) + " 门派贡献（需 " + next.minContrib + "）";
      } else if (rIdx < next.minRealmIdx) {
        reason = "境界需达「" + REALM_ORDER[next.minRealmIdx] + "」方能晋升";
      } else {
        canPromote = true;
        reason = "条件齐备，可晋升「" + next.name + "」";
      }
    }
    return { rankIdx: idx, current: current, next: next, canPromote: canPromote, reason: reason, discount: current.discount, contrib: contrib, ranks: SECT_RANKS };
  }
  function addSectContrib(amount, reason) {
    var delta = Math.max(0, Math.round(Number(amount) || 0));
    if (!delta) return state.sectContrib || 0;
    var next = Math.max(0, (Number(state.sectContrib) || 0) + delta);
    var rep = Object.assign({}, state.factionRep || {});
    var sid = state.sectId || "fac_shaolin";
    rep[sid] = Math.max(-100, Math.min(100, (Number(rep[sid]) || 0) + Math.max(1, Math.round(delta / 5))));
    set({ sectContrib: next, factionRep: rep });
    emit("sectContrib", { delta: delta, total: next, reason: reason || "" });
    return next;
  }
  function spendSectContrib(amount, reason) {
    var cost = Math.max(0, Math.round(Number(amount) || 0));
    var cur = Math.max(0, Number(state.sectContrib) || 0);
    if (cur < cost) return false;
    set({ sectContrib: cur - cost });
    emit("sectContrib", { delta: -cost, total: cur - cost, reason: reason || "" });
    return true;
  }
  function promoteSectRank() {
    var info = getSectRankInfo();
    if (!info.next) return { ok: false, message: "已位列达摩院弟子，无需再升" };
    if (!info.canPromote) return { ok: false, message: info.reason };
    var nextIdx = info.rankIdx + 1;
    var target = info.next;
    var rep = Object.assign({}, state.factionRep || {});
    var sid = state.sectId || "fac_shaolin";
    rep[sid] = Math.min(100, (Number(rep[sid]) || 0) + 15);
    set({ sectRank: nextIdx, factionRep: rep });
    if (target.rewardSilver) addSilver(target.rewardSilver, "晋升" + target.name + "赐银");
    if (target.rewardMerit) addMerit(target.rewardMerit, "晋升" + target.name + "赐善功");
    return { ok: true, rank: target, message: "已晋升为「" + target.name + "」，获赐 " + target.rewardSilver + " 两银子、" + target.rewardMerit + " 善功！" };
  }
  function getFactionRep(facId) {
    return Number((state.factionRep || {})[facId]) || 0;
  }
  function addFactionRep(facId, delta, reason) {
    if (!facId || !delta) return getFactionRep(facId);
    var rep = Object.assign({}, state.factionRep || {});
    rep[facId] = Math.max(-100, Math.min(100, (Number(rep[facId]) || 0) + Math.round(delta)));
    set({ factionRep: rep });
    emit("factionRep", { facId: facId, delta: delta, total: rep[facId], reason: reason || "" });
    return rep[facId];
  }
  function getTalentMods() {
    if (!window.GameTalents) return null;
    var traits = window.GameTalents.normalizeTraits(state.innateTraits, state.destinyTrait || state.originLabel);
    var active = Array.isArray(state.activeTalents) ? state.activeTalents : [];
    var gearAffixSets = [];
    var weaponKinds = [];
    EQUIP_SLOTS.forEach(function (slot) {
      var id = state.equipment && state.equipment[slot];
      if (!id) return;
      var af = state.itemAffixes && state.itemAffixes[id];
      if (af && Array.isArray(af.affixes)) gearAffixSets.push(af.affixes);
      var it = itemsApi() && itemsApi().getItem ? itemsApi().getItem(id) : null;
      if (it && slot.indexOf("weapon") === 0) {
        var blob = ((it.name || "") + " " + (it.weaponType || "") + " " + (it.weaponKind || "")).toLowerCase();
        if (/刀|blade/.test(blob)) weaponKinds.push("blade");
        if (/剑|sword/.test(blob)) weaponKinds.push("sword");
        if (/匕|短|dagger/.test(blob)) weaponKinds.push("dagger");
        if (/拳|掌|指|爪|fist/.test(blob)) weaponKinds.push("fist");
        if (/棍|杖|staff/.test(blob)) weaponKinds.push("staff");
        if (/枪|戟|spear|polearm/.test(blob)) weaponKinds.push("spear");
      }
    });
    return window.GameTalents.aggregateModifiers({
      traitIds: traits,
      activeTalentIds: active,
      gearAffixSets: gearAffixSets,
      weaponKinds: weaponKinds
    });
  }
  function getShopDiscount() {
    var tm = getTalentMods();
    var destiny = tm ? Math.max(0.65, 1 + (tm.economy.shopDiscountDelta || 0)) : ((getDestinyPerk()?.shopDiscount) || 1);
    var sect = getSectRankInfo().discount || 1;
    var base = Math.max(0.55, Number((destiny * sect).toFixed(2)));
    if (window.GameRelations && window.GameRelations.adjustShopDiscount) {
      return window.GameRelations.adjustShopDiscount(base);
    }
    return base;
  }
  function getTravelRationFactor() {
    var tm = getTalentMods();
    if (tm) return Math.max(0.45, Number((1 + (tm.economy.rationMulDelta || 0)).toFixed(2)));
    var p = getDestinyPerk();
    return (p && p.rationMul) ? p.rationMul : 1;
  }
  var STAGE1_CANON_REALMS = {
    "孟奇": "蓄气", "苏孟": "蓄气", "真定": "蓄气",
    "江芷微": "开窍", "齐正言": "开窍", "阮玉书": "开窍",
    "张远山": "开窍", "清景": "开窍", "戚夏": "开窍",
    "真慧": "蓄气", "真明": "开窍", "真量": "开窍", "真常": "开窍",
    "真永": "外景", "玄悲": "法身", "玄心": "法身", "空闻": "外景·方丈",
    "顾小桑": "开窍", "王载": "开窍"
  };
  function getStoryStage(snapshot) {
    var s = snapshot || state;
    if (window.GameStoryDirector && window.GameStoryDirector.getStoryStage) {
      return window.GameStoryDirector.getStoryStage(s);
    }
    return (s && Number(s.storyStage)) || 1;
  }
  function getCanonEraRealm(charOrName, stage) {
    var stg = typeof stage === "number" ? stage : getStoryStage(state);
    if (window.GameStoryDirector && window.GameStoryDirector.getCanonRealmForStage) {
      return window.GameStoryDirector.getCanonRealmForStage(charOrName, stg);
    }
    var name = typeof charOrName === "string" ? charOrName : (charOrName && charOrName.name) || "";
    var rawRealm = (typeof charOrName === "object" && charOrName && charOrName.realm) || "";
    if (stg <= 1) {
      if (STAGE1_CANON_REALMS[name]) return STAGE1_CANON_REALMS[name];
      if (/彼岸|造化|元始|道果|传说/.test(rawRealm)) return "外景";
    }
    return rawRealm || "开窍";
  }

  function normalizeAttrs(attrs, origin, originLabel) {
    var bonus = ORIGIN_ATTRS[origin];
    if (!bonus && /宗门外门/.test(originLabel || origin || "")) bonus = ORIGIN_ATTRS.sect;
    if (!bonus && /少林/.test(originLabel || origin || "")) bonus = ORIGIN_ATTRS.shaolin;
    if (!bonus && /世家/.test(originLabel || origin || "")) bonus = ORIGIN_ATTRS.clan;
    if (!bonus && /散修/.test(originLabel || origin || "")) bonus = ORIGIN_ATTRS.wanderer;
    attrs = attrs || {};
    var result = {};
    ATTR_META.forEach(function (meta) {
      var value = Number(attrs[meta.key]);
      result[meta.key] = Number.isFinite(value) && value > 0
        ? Math.trunc(Math.max(1, value))
        : 14 + (bonus && bonus[meta.key] || 0);
    });
    return result;
  }

  function legacyCalendar(day, remaining) {
    day = Math.max(1, Math.trunc(Number(day) || 1));
    var shichen = remaining == null ? calendarApi.DEFAULT_START.shichen : 12 - Math.trunc(Number(remaining));
    shichen = Number.isFinite(shichen) ? Math.min(11, Math.max(0, shichen)) : calendarApi.DEFAULT_START.shichen;
    return calendarApi.fromTotalShichen((day - 1) * 12 + shichen);
  }

  function syncCalendar(cal) {
    state.calendar = calendarApi.normalize(cal);
    state.day = calendarApi.dayNumber(state.calendar);
    state.shichen = 12 - state.calendar.shichen;
  }

  function milestone(value) {
    var day = Number(value);
    return Number.isSafeInteger(day) && day > 0 ? day : 0;
  }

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
    return (Array.isArray(list) ? list : []).filter(Boolean).map(function (row) {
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
    state.attrs = normalizeAttrs(null, origin || "shaolin", state.originLabel);
    if (state.currentPoiId === "poi_shaolin") {
      var manual = state.weapon === "棍" ? "orig_tech_courtyard_staff" : "orig_tech_reed_blade";
      state.inventory.push({ id: manual, qty: 1 }, { id: "orig_tech_pine_guard", qty: 1 });
      state.equippedTechniques.cuipo1 = manual;
      state.equippedTechniques.huti = "orig_tech_pine_guard";
    }
    state.inventory.forEach(function (row) { rememberOwned(row.id); });
    if (window.GameTalents && window.GameTalents.rollItemAffixes) {
      EQUIP_SLOTS.forEach(function (slot) {
        var eqId = state.equipment && state.equipment[slot];
        if (!eqId) return;
        if (!state.itemAffixes) state.itemAffixes = {};
        if (!state.itemAffixes[eqId]) {
          var eqItem = itemsApi() && itemsApi().getItem ? itemsApi().getItem(eqId) : null;
          if (eqItem) state.itemAffixes[eqId] = window.GameTalents.rollItemAffixes(eqItem, { slot: slot });
        }
      });
    }
  }

  function migrateOwnedIntoInventory() {
    var owned = Array.isArray(state.ownedIds) ? state.ownedIds : [];
    var inv = cloneInv(state.inventory);
    var equipped = EQUIP_SLOTS.map(function (slot) { return state.equipment[slot]; });
    owned.concat(equipped).forEach(function (id) {
      if (!id) return;
      if (findInvIndex(inv, id) < 0) inv.push({ id: id, qty: 1 });
    });
    state.inventory = inv;
  }

  var ALL_REAL_REGIONS = [
    "zone_zhongzhou", "zone_hanhai", "zone_gezhou_hexi", "zone_beizhou",
    "zone_jiangdong", "zone_steppe", "zone_huanzhou_longxi", "zone_kunlun_snow",
    "zone_east_sea", "zone_south_wildlands", "zone_lingshan"
  ];
  var STAGE_REVEAL_REGIONS = {
    1: ["zone_zhongzhou"],
    2: ["zone_hanhai", "zone_gezhou_hexi"],
    3: ["zone_beizhou", "zone_jiangdong"],
    4: ["zone_steppe", "zone_huanzhou_longxi"],
    5: ["zone_kunlun_snow"],
    6: ["zone_east_sea", "zone_south_wildlands"],
    7: ["zone_lingshan"],
    8: ["zone_lingshan"]
  };
  var SUB_REGION_ALIAS = {
    zone_qinzhou: "zone_zhongzhou",
    zone_ganzhou: "zone_zhongzhou",
    zone_ningzhou: "zone_jiangdong"
  };

  function inferEffectiveStage(s) {
    var st = Math.max(1, Number(s && s.storyStage) || 1);
    var hist = (s && s.missionHistory) || {};
    var flags = (s && s.storyFlags) || {};
    if (flags["vol1:completed"] || hist.m_shaolin_05) st = Math.max(st, 2);
    if (flags["hanhai:completed"] || hist.m_hanhai_04) st = Math.max(st, 3);
    if (flags["vol3:completed"] || hist.m_vol3_04) st = Math.max(st, 4);
    if (flags["vol4:completed"] || hist.m_vol4_04) st = Math.max(st, 5);
    if (flags["vol5:completed"] || hist.m_vol5_04) st = Math.max(st, 6);
    if (flags["vol6:completed"] || hist.m_vol6_03) st = Math.max(st, 7);
    if (flags["vol7:completed"] || hist.m_vol7_03) st = Math.max(st, 8);
    return st;
  }

  function regionOfPoiId(poiId) {
    if (!poiId || !window.WORLD_DATA || !Array.isArray(window.WORLD_DATA.pois)) return null;
    var p = window.WORLD_DATA.pois.find(function (x) { return x && x.id === poiId; });
    if (!p || !p.region_id) return null;
    return SUB_REGION_ALIAS[p.region_id] || p.region_id;
  }

  function syncRevealedRegionsOnState(target) {
    if (!target || typeof target !== "object") return [];
    var setObj = {};
    var existing = Array.isArray(target.revealedRegions) ? target.revealedRegions : [];
    existing.forEach(function (r) {
      if (typeof r === "string" && r) setObj[SUB_REGION_ALIAS[r] || r] = true;
    });
    setObj["zone_zhongzhou"] = true;
    var effStage = inferEffectiveStage(target);
    for (var st = 1; st <= effStage; st++) {
      var list = STAGE_REVEAL_REGIONS[st];
      if (list) list.forEach(function (r) { setObj[r] = true; });
    }
    var curReg = regionOfPoiId(target.currentPoiId);
    if (curReg) setObj[curReg] = true;
    var arr = Object.keys(setObj);
    target.revealedRegions = arr;
    return arr;
  }

  function getRevealedRegions(s) {
    return syncRevealedRegionsOnState(s || state).slice();
  }

  function revealRegion(regionId) {
    if (!regionId || typeof regionId !== "string") return false;
    var canon = SUB_REGION_ALIAS[regionId] || regionId;
    var cur = getRevealedRegions(state);
    if (cur.indexOf(canon) >= 0) return false;
    var next = cur.concat([canon]);
    set({ revealedRegions: next });
    emit("fog", { revealedRegions: next, added: canon });
    return true;
  }

  function revealAllRegions() {
    var next = ALL_REAL_REGIONS.slice();
    set({ revealedRegions: next });
    emit("fog", { revealedRegions: next, all: true });
    return next;
  }

  /* 真实界足迹迷雾：exploredPois 为已踏足据点（含沿途经过站），旧存档自动从 currentPoiId / visitedPois 迁移 */
  var fogDevCleared = false;

  function realPoiIndex() {
    var idx = {};
    if (!window.WORLD_DATA || !Array.isArray(window.WORLD_DATA.pois)) return idx;
    window.WORLD_DATA.pois.forEach(function (p) {
      if (p && p.id && (!p.plane || p.plane === "real")) idx[p.id] = p;
    });
    return idx;
  }

  function routeNodePath(fromId, toId) {
    if (!fromId || !toId || fromId === toId || !window.WORLD_DATA) return [];
    var idx = realPoiIndex();
    if (!idx[fromId] || !idx[toId]) return [];
    var adj = {};
    (window.WORLD_DATA.routes || []).forEach(function (rt) {
      if (!rt || !idx[rt.from] || !idx[rt.to]) return;
      (adj[rt.from] = adj[rt.from] || []).push(rt.to);
      if (rt.bidirectional !== false) (adj[rt.to] = adj[rt.to] || []).push(rt.from);
    });
    var prev = {};
    var seen = {};
    seen[fromId] = true;
    var queue = [fromId];
    while (queue.length) {
      var cur = queue.shift();
      if (cur === toId) break;
      (adj[cur] || []).forEach(function (n) {
        if (!seen[n]) { seen[n] = true; prev[n] = cur; queue.push(n); }
      });
    }
    if (!seen[toId]) return [];
    var path = [];
    var node = toId;
    while (node !== fromId) { path.unshift(node); node = prev[node]; }
    path.unshift(fromId);
    return path;
  }

  /* 州郡舆图：只标出城镇位置，不驱散迷雾 */
  function normalizeRegionMaps(value) {
    var out = [];
    if (Array.isArray(value)) value.forEach(function (id) {
      if (typeof id === "string" && id && out.indexOf(id) < 0) out.push(id);
    });
    return out;
  }

  function listRegionMaps() {
    var wd = window.WORLD_DATA || {};
    var owned = normalizeRegionMaps(state.ownedRegionMaps);
    var counts = {};
    (wd.pois || []).forEach(function (p) {
      if (p && p.plane === "real" && p.region_id && !p.isPlayerTown) counts[p.region_id] = (counts[p.region_id] || 0) + 1;
    });
    return (wd.regions || []).filter(function (r) {
      return r && r.plane === "real" && counts[r.id] > 0;
    }).map(function (r) {
      var n = counts[r.id];
      return {
        id: r.id,
        name: r.name || r.short_name || r.id,
        count: n,
        price: n <= 6 ? 40 : n <= 11 ? 50 : 60,
        owned: owned.indexOf(r.id) >= 0
      };
    });
  }

  function buyRegionMap(regionId, poiId) {
    var idx = realPoiIndex();
    var here = state.currentPoiId;
    if (!idx[here] || (poiId && poiId !== here)) return { ok: false, message: "须亲至真实界客栈或驿站方可购图" };
    var item = listRegionMaps().find(function (r) { return r.id === regionId; });
    if (!item) return { ok: false, message: "此处没有这一州的舆图" };
    if (item.owned) return { ok: false, owned: true, message: "已购此州舆图，无需重复购置" };
    var silver = Number(state.silver) || 0;
    if (silver < item.price) return { ok: false, message: "银两不足，此图需 " + item.price + " 两" };
    return transaction(function () {
      var next = normalizeRegionMaps(state.ownedRegionMaps);
      next.push(item.id);
      set({ silver: silver - item.price, ownedRegionMaps: next });
      emit("silver", { delta: -item.price, reason: "购置州郡舆图 · " + item.name, silver: state.silver });
      emit("fog", { ownedRegionMaps: next.slice(), regionId: item.id });
      return { ok: true, price: item.price, name: item.name };
    });
  }

  var pendingTravelPath = null;

  function syncExploredPoisOnState(target, previousPoiId) {
    if (!target || typeof target !== "object") return [];
    var idx = realPoiIndex();
    var hasIndex = Object.keys(idx).length > 0;
    var out = [];
    var seen = {};
    function add(id) {
      if (typeof id !== "string" || !id || seen[id]) return;
      if (hasIndex && !idx[id]) return;
      seen[id] = true;
      out.push(id);
    }
    if (Array.isArray(target.exploredPois)) target.exploredPois.forEach(add);
    if (Array.isArray(target.visitedPois)) target.visitedPois.forEach(add);
    var ach = target.achievements;
    if (ach && typeof ach === "object") {
      if (ach.stats && Array.isArray(ach.stats.visitedPois)) ach.stats.visitedPois.forEach(add);
      Object.keys(ach).forEach(function (k) {
        var b = ach[k];
        if (b && typeof b === "object" && b.stats && Array.isArray(b.stats.visitedPois)) b.stats.visitedPois.forEach(add);
      });
    }
    var cur = target.currentPoiId || "poi_shaolin";
    if (previousPoiId && previousPoiId !== cur) {
      var planned = pendingTravelPath;
      if (planned && planned[0] === previousPoiId && planned[planned.length - 1] === cur) {
        planned.forEach(add);
      } else {
        routeNodePath(previousPoiId, cur).forEach(add);
      }
      add(previousPoiId);
    }
    add(cur);
    if (!out.length) add("poi_shaolin");
    target.exploredPois = out;
    return out;
  }

  // 按地图实际规划的行程推进时间，沿途点亮的据点与地图计价路线一致
  function advanceTravelTime(shichenDelta, fromId, toId, path) {
    pendingTravelPath = Array.isArray(path) && path.length > 1 && path[0] === fromId && path[path.length - 1] === toId ? path.slice() : null;
    try {
      return advanceTime(shichenDelta, "travel", { currentPoiId: toId });
    } finally {
      pendingTravelPath = null;
    }
  }

  function getExploredPois(s) {
    return syncExploredPoisOnState(s || state).slice();
  }

  function setFogDevCleared(flag) {
    fogDevCleared = !!flag;
    emit("fog", { devCleared: fogDevCleared });
    return fogDevCleared;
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
    if (state.bagExpansions == null || !isFinite(Number(state.bagExpansions))) {
      if (state.bagTier != null && isFinite(Number(state.bagTier))) {
        var legacyCaps = [30, 50, 80, 120, 180, 260];
        var legacyTier = Math.max(0, Math.min(legacyCaps.length - 1, Math.floor(Number(state.bagTier))));
        state.bagExpansions = Math.floor((legacyCaps[legacyTier] - 24) / 4);
      } else state.bagExpansions = 0;
    }
    state.bagExpansions = Math.max(0, Math.min(18, Math.floor(Number(state.bagExpansions))));
    if (!state.relations || typeof state.relations !== "object" || Array.isArray(state.relations)) state.relations = {};
    if (state.karma == null && state.sin != null) state.karma = Number(state.sin) || 0;
    state.karma = Math.max(0, Math.min(100, Math.round(Number(state.karma) || 0)));
    state.bounty = Math.max(0, Math.round(Number(state.bounty) || 0));
    if (!state.npcRoam || typeof state.npcRoam !== "object" || Array.isArray(state.npcRoam)) state.npcRoam = {};
    delete state.bagTier;
    if (!state.tradeCargo || typeof state.tradeCargo !== "object" || Array.isArray(state.tradeCargo)) state.tradeCargo = {};
    if (!state.samsaraClaimedNodes || typeof state.samsaraClaimedNodes !== "object" || Array.isArray(state.samsaraClaimedNodes)) state.samsaraClaimedNodes = {};
    if (state.samsaraReturnContext && typeof state.samsaraReturnContext !== "object") state.samsaraReturnContext = null;
    if (state.samsaraActiveRun && typeof state.samsaraActiveRun !== "object") state.samsaraActiveRun = null;
    if (!state.samsaraCooldowns || typeof state.samsaraCooldowns !== "object" || Array.isArray(state.samsaraCooldowns)) state.samsaraCooldowns = {};
    if (!state.samsaraSettledRuns || typeof state.samsaraSettledRuns !== "object" || Array.isArray(state.samsaraSettledRuns)) state.samsaraSettledRuns = {};
    if (!state.storyConsequences || typeof state.storyConsequences !== "object" || Array.isArray(state.storyConsequences)) state.storyConsequences = {};
    if (!state.guideProgress || typeof state.guideProgress !== "object" || Array.isArray(state.guideProgress)) state.guideProgress = { dismissed: {}, seen: {} };
    else { state.guideProgress.dismissed = state.guideProgress.dismissed || {}; state.guideProgress.seen = state.guideProgress.seen || {}; }
    if (!state.tradeMarket || typeof state.tradeMarket !== "object") state.tradeMarket = { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} };
    syncRevealedRegionsOnState(state);
    syncExploredPoisOnState(state);
    state.ownedRegionMaps = normalizeRegionMaps(state.ownedRegionMaps);
    if (!state.questStats || typeof state.questStats !== "object") {
      state.questStats = { completed: 0, failed: 0 };
    } else {
      state.questStats = {
        completed: Number(state.questStats.completed) || 0,
        failed: Number(state.questStats.failed) || 0
      };
    }
  }

  function newGameParty(protagonistId) {
    // 新一世独自上路，同伴日后在江湖中结识
    return [protagonistId];
  }

  function resolveLegacyProfile(profile) {
    var origin = profile.origin || "shaolin";
    var canonId = profile.canonId || profile.protagonistId || "";
    var protagonistId = "char_001";
    var originLabel = "少林杂役";
    var poi = "poi_shaolin";
    if (origin === "clan") {
      protagonistId = "char_003";
      originLabel = "世家子弟";
      poi = "poi_shendu";
    } else if (origin === "wanderer") {
      protagonistId = "char_004";
      originLabel = "散修剑客";
      poi = "poi_maoling";
    } else if (origin === "sect") {
      originLabel = "宗门外门";
    } else if (origin === "canon") {
      protagonistId = canonId || "char_001";
      originLabel = "原著角色直扮";
      poi = "poi_shaolin";
    }
    if (profile.protagonistId) protagonistId = profile.protagonistId;
    return {
      origin: origin,
      originLabel: profile.originLabel || originLabel,
      protagonistId: protagonistId,
      weapon: profile.weapon || "刀",
      currentPoiId: profile.currentPoiId || poi
    };
  }

  function initNewGame(profile) {
    profile = profile || {};
    var scenarioId = profile.scenarioId || (window.GameStoryDirector ? window.GameStoryDirector.DEFAULT_SCENARIO_ID : "reincarnator");
    if (window.GameStoryDirector && window.GameStoryDirector.buildScenarioProfile) {
      profile = window.GameStoryDirector.buildScenarioProfile(scenarioId, profile);
      scenarioId = profile.scenarioId || scenarioId;
    }
    var isMengqi = scenarioId === "mengqi";
    var sandbox = isMengqi || ["name", "attrs", "destinyTrait", "spawnPoiId", "timelineMode", "scenarioId"].some(function (key) {
      return Object.prototype.hasOwnProperty.call(profile, key);
    });
    var spawnPoiId = profile.spawnPoiId || "poi_shaolin";
    var cfg = sandbox ? {
      scenarioId: scenarioId,
      portrait: isMengqi
        ? (profile.portrait || "../assets/v6_bespoke/portraits/char_001.webp")
        : (getCreationPortraits().some(function (ch) { return ch.portrait === profile.portrait; }) ? profile.portrait : ""),
      name: isMengqi ? (profile.name || "真定") : (Array.from(String(profile.name || "").trim()).slice(0, 16).join("") || "无名客"),
      origin: isMengqi ? "shaolin" : "sandbox",
      originLabel: isMengqi ? (profile.originLabel || "少林杂役 · 真定") : (profile.destinyTrait || "江湖散修"),
      protagonistId: isMengqi ? (profile.protagonistId || "char_001") : "player_custom",
      weapon: profile.weapon || "刀",
      currentPoiId: spawnPoiId,
      activeL2Id: window.WORLD_DATA?.interior_maps?.[spawnPoiId] ? spawnPoiId : null,
      attrs: profile.attrs || { gengu: 56, bili: 56, shenfa: 56, zhenqi: 56, wuxing: 56, dingli: 56 },
      destinyTrait: profile.destinyTrait || null,
      innateTraits: window.GameTalents ? window.GameTalents.normalizeTraits(profile.innateTraits, profile.destinyTrait) : [],
      learnedTalents: [],
      activeTalents: [],
      itemAffixes: {},
      timelineMode: isMengqi ? "main_shaolin" : (profile.timelineMode === "free_wanderer" ? "free_wanderer" : "main_shaolin")
    } : Object.assign({ scenarioId: scenarioId }, resolveLegacyProfile(profile));
    if (cfg.currentPoiId === "poi_shaolin") {
      if (!cfg.activeQuest && cfg.timelineMode !== "free_wanderer" && window.GameMissions?.getRealWorldQuests) {
        var realQuests = window.GameMissions.getRealWorldQuests();
        var starterQ = realQuests.find(function (q) { return q.id === "m_shaolin_00"; }) || realQuests.find(function (q) { return q.id === "m_shaolin_01"; });
        if (starterQ) { cfg.activeQuest = starterQ; cfg.acceptedQuests = [starterQ.id]; cfg.missionProgress = { id: starterQ.id, status: "arrived" }; }
      }
      cfg.activeL2Id = cfg.currentPoiId;
      cfg.realm = "蓄气";
    }
    cfg.storyStage = cfg.timelineMode === "free_wanderer" ? 0 : 1;
    var party = newGameParty(cfg.protagonistId);
    return restore(Object.assign(cfg, {
      partyIds: party,
      audio: Object.assign({}, state.audio || defaults.audio),
      battle: makeBattle(party[0], party[1] || party[0]),
      started: true
    }), true);
  }

  function looksLikeFullState(patch) {
    return !!(patch && patch.protagonistId && patch.battle && Object.prototype.hasOwnProperty.call(patch, "ownedIds"));
  }

  function restore(snapshot, fresh) {
    var migrated = (snapshot && window.EngineCore && typeof window.EngineCore.migrateSavePayload === "function")
      ? window.EngineCore.migrateSavePayload(snapshot)
      : snapshot;
    snapshot = migrated || {};
    state = Object.assign(JSON.parse(JSON.stringify(defaults)), snapshot);
    state.schemaVersion = snapshot.schemaVersion || (window.EngineCore && window.EngineCore.CURRENT_SAVE_SCHEMA_VERSION) || 3;
    ensurePackFields();
    if (fresh) {
      applyStarterKit(state.origin, state.weapon);
    } else if (!Array.isArray(snapshot.inventory)) {
      state.inventory = [];
      if (equipmentEmpty() && !(Array.isArray(state.ownedIds) && state.ownedIds.length)) {
        applyStarterKit(state.origin, state.weapon);
        var starterInventory = state.inventory;
        Object.assign(state, snapshot);
        state.inventory = starterInventory;
      } else {
        migrateOwnedIntoInventory();
      }
    }
    ensurePackFields();
    var maxParty = (window.GameStoryDirector && window.GameStoryDirector.MAX_PARTY_SIZE) || 4;
    state.scenarioId = snapshot.scenarioId || state.scenarioId || "reincarnator";
    state.partyIds = Array.from(new Set([state.protagonistId].concat(
      Array.isArray(state.partyIds) ? state.partyIds.filter(findChar) : []
    ))).slice(0, maxParty);
    state.storyStage = getStoryStage(state);
    state.companions = Object.fromEntries(state.partyIds.slice(1).map(function (id) {
      var member = state.companions?.[id];
      return [id, { ...member, equipment: hydrateCompanionEquipment(id, member?.equipment),
        equippedTechniques: Object.assign(emptyTechniques(), member?.equippedTechniques) }];
    }));
    state.techniquePractice = Object.fromEntries(Object.entries(state.techniquePractice || {}).map(function ([id, value]) {
      return [id, Math.max(0, Math.min(100, Number(value) || 0))];
    }));
    state.acupoints = ACUPOINTS.filter(function (point) {
      return Array.isArray(state.acupoints) && state.acupoints.includes(point.id);
    }).map(function (point) { return point.id; });
    state.storyFlags = { ...state.storyFlags };
    state.missionHistory = { ...state.missionHistory };
    {
      const acc = new Set(Array.isArray(state.acceptedQuests) ? state.acceptedQuests : []);
      if (state.activeQuest && state.activeQuest.id) acc.add(state.activeQuest.id);
      Object.keys(state.storyFlags || {}).forEach(function (k) {
        const m = /^mission:([^:]+):accepted$/.exec(k);
        if (m && state.storyFlags[k]) acc.add(m[1]);
      });
      Object.keys(state.missionHistory || {}).forEach(function (k) { acc.delete(k); });
      state.acceptedQuests = Array.from(acc);
    }
    state.sectContrib = Math.max(0, Number(state.sectContrib) || 0);
    state.sectId = state.sectId || "fac_shaolin";
    state.sectRank = Math.max(0, Math.min(SECT_RANKS.length - 1, Math.floor(Number(state.sectRank) || 0)));
    state.karma = Math.max(0, Math.min(100, Math.round(Number(state.karma) || 0)));
    state.wanted = !!state.wanted;
    if (window.GameTaiko && window.GameTaiko.ensureTaikoState) window.GameTaiko.ensureTaikoState(state);
    state.factionRep = Object.assign({
      fac_shaolin: 35, fac_dajin: 10, fac_liushanmen: 5, fac_huanhua: 5,
      fac_xijiange: 5, fac_xuantian: 5, fac_zhenwu: 5, fac_luojiao: -10, fac_mietianmen: -15
    }, state.factionRep || {});
    packInitialized = true;
    syncCalendar(snapshot.calendar || (fresh ? defaults.calendar : legacyCalendar(snapshot.day, snapshot.shichen)));
    if (window.GameWeather) state.weather = window.GameWeather.ensureState(state);
    state.attrs = normalizeAttrs(snapshot.attrs, state.origin, state.originLabel);
    state.itemAffixes = (snapshot.itemAffixes && typeof snapshot.itemAffixes === "object") ? Object.assign({}, snapshot.itemAffixes) : (state.itemAffixes || {});
    if (window.GameTalents && window.GameTalents.migrateItemAffixes) state.itemAffixes = window.GameTalents.migrateItemAffixes(state.itemAffixes);
    if (window.GameTalents) {
      state.innateTraits = window.GameTalents.normalizeTraits(snapshot.innateTraits, state.destinyTrait || state.originLabel);
      if (!state.innateTraits.length && fresh) {
        var rolled = window.GameTalents.rollCreationTraits();
        state.innateTraits = rolled.traitIds;
        if (!state.destinyTrait) state.destinyTrait = rolled.primaryName;
      }
      state.learnedTalents = Array.isArray(snapshot.learnedTalents) ? snapshot.learnedTalents.slice() : [];
      state.activeTalents = Array.isArray(snapshot.activeTalents) ? snapshot.activeTalents.slice(0, 6) : state.learnedTalents.slice(0, 6);
    }
    state.lastSamsaraDay = milestone(snapshot.lastSamsaraDay);
    state.samsaraPromptedDay = Math.max(milestone(snapshot.samsaraPromptedDay), state.lastSamsaraDay);
    return publish();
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

  function publish() {
    if (pendingEvents) return state;
    notify();
    emit("change", state);
    return state;
  }

  function transaction(apply) {
    if (pendingEvents) return apply();
    var previous = state;
    state = JSON.parse(JSON.stringify(state));
    pendingEvents = [];
    var notifications = pendingEvents;
    var result;
    try {
      result = apply();
      if (result?.ok === false) state = previous;
    } catch (error) {
      state = previous;
      throw error;
    } finally {
      pendingEvents = null;
    }
    if (result?.ok !== false) {
      publish();
      notifications.forEach(function ([event, payload]) { emit(event, payload); });
    }
    return result;
  }

  function set(patch) {
    if (!patch || typeof patch !== "object") return state;
    if (looksLikeFullState(patch)) return restore(patch);
    var previous = state.calendar;
    var previousPoiId = state.currentPoiId;
    Object.assign(state, patch);
    if (patch.currentPoiId || patch.storyStage != null || patch.storyFlags || patch.missionHistory || patch.revealedRegions) {
      syncRevealedRegionsOnState(state);
    }
    if (patch.currentPoiId || patch.exploredPois || patch.visitedPois) {
      syncExploredPoisOnState(state, patch.currentPoiId ? previousPoiId : null);
    }
    if (patch.calendar) {
      syncCalendar(patch.calendar);
    } else if (patch.day != null || patch.shichen != null) {
      var legacy = legacyCalendar(patch.day == null ? state.day : patch.day,
        patch.shichen == null ? state.shichen : patch.shichen);
      if (patch.day == null && legacy.shichen < previous.shichen) {
        advanceTime(12 - previous.shichen + legacy.shichen, "休整");
        return state;
      }
      syncCalendar(legacy);
    } else {
      syncCalendar(previous);
    }
    state.attrs = normalizeAttrs(state.attrs, state.origin, state.originLabel);
    if (patch.currentPoiId && !patch.weather && window.GameWeather) state.weather = window.GameWeather.ensureState(state);
    ensurePackFields();
    return publish();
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
    if (pendingEvents) {
      pendingEvents.push([evt, payload]);
      return;
    }
    var arr = events[evt];
    if (!arr || !arr.length) return;
    arr.slice().forEach(function (fn) {
      try {
        fn(payload);
      } catch (err) {}
    });
  }

  function getChar(id) {
    if (id === "player_custom" && state.protagonistId === id) {
      return { id: id, name: state.name || "无名客", realm: state.realm, faction: "江湖散修" };
    }
    return findChar(id);
  }

  function getCreationPortraits() {
    var excluded = /魔佛|元始天尊|阿弥陀佛|天帝|灵宝天尊|道德天尊|阿难|菩提古佛|妖皇|妖圣|陆压|金皇|伏皇|东皇|昊天|彼岸|六道轮回之主/;
    return wikiChars().filter(function (ch) {
      return /^(?:\.\.?\/)?assets\/[\w/-]+\.(webp|png|jpe?g)$/i.test(ch.portrait || "") && !excluded.test(ch.name);
    });
  }

  function getPlayerChar(snapshot = state) {
    var canon = findChar(snapshot.protagonistId);
    return { ...canon, id: snapshot.protagonistId, name: snapshot.name || canon?.name || "轮回者",
      realm: snapshot.realm, faction: canon?.faction || "江湖散修", portrait: snapshot.portrait || canon?.portrait };
  }


  function defaultCompanionEquipment(charId) {
    var eq = emptyEquipment();
    var ch = findChar(charId) || {};
    var name = String(ch.name || "");
    if (charId === "char_015" || /真慧/.test(name)) {
      eq.weaponLong = "wp_ex_074";
      eq.armor = "orig_cotton_robe";
      return eq;
    }
    if (charId === "char_002" || /江芷微/.test(name)) {
      eq.weaponMid = "wp_ex_068";
      eq.armor = "orig_reed_armor";
      return eq;
    }
    if (charId === "char_001" || /孟奇/.test(name)) {
      eq.weaponMid = "wp_ex_069";
      eq.armor = "orig_reed_armor";
      return eq;
    }
    var blob = name + " " + ((ch.signatures || []).join(" ")) + " " + (ch.faction || "");
    if (/棍|杖|少林|佛/.test(blob)) eq.weaponLong = "wp_ex_074";
    else if (/剑/.test(blob)) eq.weaponMid = "wp_ex_068";
    else if (/刀/.test(blob)) eq.weaponMid = "wp_ex_069";
    else eq.weaponShort = "orig_river_blade";
    eq.armor = /少林|僧|佛/.test(blob) ? "orig_cotton_robe" : "orig_reed_armor";
    return eq;
  }

  function hydrateCompanionEquipment(charId, rawEq) {
    var eq = Object.assign(emptyEquipment(), rawEq || {});
    var hasWeapon = Boolean(eq.weaponShort || eq.weaponMid || eq.weaponLong);
    var hasArmor = Boolean(eq.armor);
    if (!hasWeapon && !hasArmor) {
      return Object.assign(eq, defaultCompanionEquipment(charId));
    }
    return eq;
  }

  function getMember(id) {
    if (!id || id === state.protagonistId) return state;
    if (!state.partyIds.includes(id)) return null;
    var ch = findChar(id);
    if (!ch) return null;
    var saved = state.companions[id] || {};
    var eraRealm = getCanonEraRealm(ch);
    return {
      attrs: ch.attrs, equipment: hydrateCompanionEquipment(id, saved.equipment), equippedTechniques: emptyTechniques(),
      ...saved,
      realm: eraRealm
    };
  }

  function updateMember(id, patch) {
    if (!id || id === state.protagonistId) return set(patch);
    set({ companions: { ...state.companions, [id]: { ...state.companions[id], ...patch } } });
  }

  function shaolinInviteStatus() {
    if (state.currentPoiId !== "poi_shaolin") return "请先抵达少林寺";
    if (state.partyIds.includes("char_015")) return "真慧已同行";
    if (Math.max(state.victories || 0, state.combatWins || 0) >= 1 || state.merit >= 200 || state.sectContrib >= 30) return "";
    return "邀约条件：得胜一次、拥有 200 善功或拥有 30 门派贡献，满足其一即可。";
  }

  function recruitCompanion(charId) {
    var maxParty = (window.GameStoryDirector && window.GameStoryDirector.MAX_PARTY_SIZE) || 4;
    if (!charId || charId === state.protagonistId || !findChar(charId)) return { ok: false, message: "未找到该角色" };
    if (state.partyIds.includes(charId)) return { ok: false, message: "该同伴已在队中" };
    if (state.partyIds.length >= maxParty) return { ok: false, message: "小队已满（最多 " + maxParty + " 人：主角 + " + (maxParty - 1) + " 名队友）" };
    set({
      partyIds: state.partyIds.concat(charId),
      companions: { ...state.companions, [charId]: { equipment: defaultCompanionEquipment(charId), equippedTechniques: emptyTechniques() } }
    });
    emit("party", state.partyIds);
    return { ok: true, partyIds: state.partyIds.slice() };
  }

  function inviteShaolinCompanion() {
    if (shaolinInviteStatus() || !findChar("char_015")) return false;
    return recruitCompanion("char_015").ok;
  }

  function getPortraitUrl(ch) {
    if (typeof ch === "string") ch = getChar(ch);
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
    if (itemId && window.GameTrade && !window.GameTrade.checkFit(itemId, 1)) return false;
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

  function addItem(id, qty, reason, options) {
    id = resolveItemId(id);
    qty = qty == null ? 1 : Number(qty) || 0;
    if (!id || qty <= 0) return getItemQty(id);
    if (window.GameTrade && !window.GameTrade.canFitItem(id, qty, state)) {
      if (options && options.preserve) window.GameTrade.preserveOverflow(id, qty);
      else window.GameTrade.checkFit(id, qty);
      return getItemQty(id);
    }
    ensurePackFields();
    var inv = cloneInv(state.inventory);
    var idx = findInvIndex(inv, id);
    if (idx >= 0) inv[idx].qty += qty;
    else inv.push({ id: id, qty: qty });
    rememberOwned(id);
    set({ inventory: inv, ownedIds: state.ownedIds });
    if (state.hungry && /干粮|food:/i.test(id)) set({ hungry: false });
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
    var remaining = inv.find(function (row) { return row.id === id; })?.qty || 0;
    var still = remaining > 0;
    var companions = { ...state.companions };
    function releaseExcess(loadout) {
      EQUIP_SLOTS.forEach(function (slot) {
        if (resolveItemId(loadout[slot]) !== id) return;
        if (remaining > 0) remaining -= 1;
        else loadout[slot] = null;
      });
    }
    releaseExcess(equipment);
    state.partyIds.slice(1).forEach(function (memberId) {
      var member = companions[memberId];
      if (!member?.equipment) return;
      var loadout = { ...member.equipment };
      releaseExcess(loadout);
      companions[memberId] = { ...member, equipment: loadout };
    });
    var quickSlots = (state.quickSlots || [null, null, null, null]).slice(0, 4);
    while (quickSlots.length < 4) quickSlots.push(null);
    if (!still) {
      quickSlots = quickSlots.map(function (qid) {
        return resolveItemId(qid) === id ? null : qid;
      });
    }
    set({ inventory: inv, equipment: equipment, companions: companions, quickSlots: quickSlots });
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
    state.partyIds.forEach(function (memberId) {
      var equipment = getMember(memberId)?.equipment;
      EQUIP_SLOTS.forEach(function (slot) {
        if (resolveItemId(equipment?.[slot]) === id) n += 1;
      });
    });
    return n;
  }

  function equipItem(slot, itemId, memberId) {
    var member = getMember(memberId);
    if (!member) return false;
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
    var equipment = Object.assign(emptyEquipment(), member.equipment || {});
    var prev = equipment[slot];
    if (prev && resolveItemId(prev) === itemId) return true;
    var free = getItemQty(itemId) - equippedCount(itemId);
    var wornElsewhere = false;
    EQUIP_SLOTS.forEach(function (other) {
      if (other !== slot && resolveItemId(equipment[other]) === itemId) wornElsewhere = true;
    });
    if (free <= 0 && !wornElsewhere) return false;
    EQUIP_SLOTS.forEach(function (other) {
      if (other !== slot && resolveItemId(equipment[other]) === itemId) equipment[other] = null;
    });
    equipment[slot] = itemId;
    updateMember(memberId, { equipment: equipment });
    emit("equip", { slot: slot, itemId: itemId, prev: prev || null });
    return true;
  }

  function unequipItem(slot, memberId) {
    var member = getMember(memberId);
    if (!member) return false;
    if (EQUIP_SLOTS.indexOf(slot) < 0) return false;
    ensurePackFields();
    var equipment = Object.assign(emptyEquipment(), member.equipment || {});
    var prev = equipment[slot];
    if (!prev) return false;
    if (window.GameTrade && !window.GameTrade.checkFit(prev, 1)) return false;
    equipment[slot] = null;
    updateMember(memberId, { equipment: equipment });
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
    var minimum = effect.nonlethal ? 1 : 0;
    var adjust = function (value, max, delta) {
      return Math.max(minimum, Math.min(Number(max) || 100, (Number(value) || 0) + (Number(delta) || 0)));
    };
    var patch = {
      outerHp: adjust(state.outerHp, state.outerMax, effect.healOuter),
      innerHp: adjust(state.innerHp, state.innerMax, effect.healInner)
    };
    var reduceParts = function (parts, amount) {
      return Object.fromEntries(Object.entries(parts || {}).map(function ([part, severity]) {
        return [part, Math.max(0, severity - amount)];
      }));
    };
    if (effect.healPart && state.parts) patch.parts = reduceParts(state.parts, effect.healPart);
    if (effect.detox) patch.poison = 0;
    var breath = Number(effect.restoreBreath ?? effect.restoreQi) || 0;
    if (breath) patch.qi = adjust(getQi(), 100, breath);
    if (state.battle?.left) {
      var battle = JSON.parse(JSON.stringify(state.battle));
      battle.left.outer = patch.outerHp;
      battle.left.inner = patch.innerHp;
      if (breath) battle.left.breath = patch.qi;
      if (effect.healPart && battle.left.parts) {
        var scale = battle.mode ? 100 / 3 : 1;
        battle.left.parts = reduceParts(battle.left.parts, effect.healPart * scale);
      }
      if (effect.detox) battle.left.sealTimerMs = 0;
      patch.battle = battle;
    }
    set(patch);
    if (Number(effect.healOuter) > 0 || Number(effect.healInner) > 0 ||
        Number(effect.healPart) > 0 || breath > 0 || effect.detox) {
      emit("audio", "heal");
    }
  }

  function getQi() {
    return state.qi ?? state.battle?.left?.breath ?? 48;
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
      effect.healOuter || effect.healInner || effect.restoreBreath || effect.ration;
    if (!consumable && !effect.combatThrow) {
      return { ok: false, message: "此物无法直接使用" };
    }
    if (!removeItem(itemId, 1)) return { ok: false, message: "使用失败" };
    applyHeal(effect);
    emit("useItem", { itemId: itemId, context: context, effect: effect });
    return { ok: true, message: "已使用「" + item.name + "」", effect: effect };
  }

  function equipTechnique(slot, techName, memberId) {
    var member = getMember(memberId);
    if (!member) return false;
    if (TECH_SLOTS.indexOf(slot) < 0) return false;
    if (techName && (!memberId || memberId === state.protagonistId) && window.GameTaiko && window.GameTaiko.checkExternalManualLimit) {
      var capRes = window.GameTaiko.checkExternalManualLimit(techName, state);
      if (capRes && !capRes.allowed) {
        emit("toast", capRes.reason);
        return false;
      }
    }
    ensurePackFields();
    var equippedTechniques = Object.assign(emptyTechniques(), member.equippedTechniques);
    equippedTechniques[slot] = techName || null;
    updateMember(memberId, { equippedTechniques: equippedTechniques });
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

  function resolveGear(entry) {
    var api = itemsApi();
    if (!entry) return null;
    if (typeof entry === "object" && entry.stats) return entry;
    return api ? api.getItem(typeof entry === "object" ? entry.id : entry) : null;
  }

  function getComputedStats(overrideEquipment, overrideTechniques, memberId) {
    var member = getMember(memberId) || state;
    var base = normalizeAttrs(member.attrs, member.origin, member.originLabel);
    var realm = {};
    var gear = {};
    var art = {};
    var attrs = {};
    var weapons = { weaponShort: null, weaponMid: null, weaponLong: null };
    var equipment = Object.assign({}, member.equipment, overrideEquipment);
    var techniques = Object.assign({}, member.equippedTechniques, overrideTechniques);
    var level = Math.max(0, realmIndex(member.realm) - 1);
    var points = {};
    ACUPOINTS.forEach(function (point) {
      if (member.acupoints?.includes(point.id)) points[point.stat] = (points[point.stat] || 0) + 1;
    });
    var countedGear = new Set();
    var countedArt = new Set();
    var manuals = itemsApi() ? itemsApi().listByCategory("manual") : [];

    function addBonuses(target, bonuses) {
      Object.keys(bonuses || {}).forEach(function (key) {
        target[key] = (target[key] || 0) + (Number(bonuses[key]) || 0);
      });
    }

    // Prefer the preview slot when an item is moved from an existing slot.
    var slots = EQUIP_SLOTS.filter(function (slot) {
      return overrideEquipment && Object.prototype.hasOwnProperty.call(overrideEquipment, slot);
    });
    slots.concat(EQUIP_SLOTS.filter(function (slot) { return slots.indexOf(slot) < 0; })).forEach(function (slot) {
      var item = resolveGear(equipment[slot]);
      var weaponSlot = Object.prototype.hasOwnProperty.call(weapons, slot);
      if (!item || (weaponSlot ? !item.range : item.slot !== slot) || countedGear.has(item.id)) return;
      countedGear.add(item.id);
      addBonuses(gear, item.stats);
      if (weaponSlot) weapons[slot] = item;
    });

    TECH_SLOTS.forEach(function (slot) {
      var entry = techniques[slot];
      var name = typeof entry === "object" && entry ? entry.name || entry.id : entry;
      if (!name) return;
      var manual = manuals.find(function (item) { return item.id === name || item.name === name; });
      var key = manual ? manual.id : name;
      if (countedArt.has(key)) return;
      countedArt.add(key);
      addBonuses(art, TECH_BONUSES[slot]);
      addBonuses(art, manual ? manual.stats : entry.stats);
    });

    // M1 P0 Fix: practice stat bonuses apply ONLY to equipped techniques + capped heritage bonus (<= 15) for mastered unequipped manuals
    if (member === state) {
      var equippedSet = new Set();
      TECH_SLOTS.forEach(function (slot) {
        var entry = techniques[slot];
        if (!entry) return;
        var manual = getTechnique(entry);
        var key = manual ? manual.id : (typeof entry === "object" ? entry.id || entry.name : entry);
        if (!key || equippedSet.has(key)) return;
        equippedSet.add(key);
        var practice = getTechniquePractice(key);
        if (practice < 25) return;
        var tier = practice >= 100 ? 4 : practice >= 75 ? 3 : practice >= 50 ? 2 : 1;
        var tName = String((manual && manual.name) || (typeof entry === "object" ? entry.name : entry) || "");
        var tKind = (manual && manual.techniqueKind) || slot;
        var bonus = {};
        if (/腿|步|身法/.test(tName) || tKind === "qingling") bonus.shenfa = tier;
        else if (/钟|护体|金身/.test(tName) || tKind === "huti") bonus.gengu = tier;
        else if (/调息|吐纳|易筋|心法|内功/.test(tName) || tKind === "tiaoxi" || tKind === "neigong") bonus.zhenqi = tier;
        else bonus.bili = tier;
        addBonuses(art, bonus);
      });
      var heritageUsed = 0;
      listPracticeTechniques().forEach(function (tech) {
        if (heritageUsed >= 15) return;
        var tid = tech.id || tech.name;
        if (equippedSet.has(tid)) return;
        if (getTechniquePractice(tid) < 100) return;
        var hName = String(tech.name || "");
        var hKind = tech.techniqueKind || "";
        var statKey = (/腿|步|身法/.test(hName) || hKind === "qingling") ? "shenfa"
          : (/钟|护体|金身/.test(hName) || hKind === "huti") ? "gengu"
          : (/调息|吐纳|易筋|心法|内功/.test(hName) || hKind === "tiaoxi" || hKind === "neigong") ? "zhenqi"
          : "bili";
        art[statKey] = (art[statKey] || 0) + 1;
        heritageUsed += 1;
      });
    }

    var realmName = REALM_ORDER[realmIndex(member.realm)] || "蓄气";
    var statCap = REALM_STAT_CAPS[realmName] || 160;
    var isHero = !memberId || memberId === state.protagonistId;
    var talentMod = null;
    if (isHero && window.GameTalents) {
      var heroAffixSets = [];
      var heroWeaponKinds = [];
      EQUIP_SLOTS.forEach(function (slot) {
        var eqId = equipment[slot];
        if (!eqId) return;
        var af = state.itemAffixes && state.itemAffixes[eqId];
        if (af && Array.isArray(af.affixes)) {
          // Only pass percentage/special affixes here because flat affixes are already merged in item.stats
          heroAffixSets.push(af.affixes.filter(function (a) { return a.kind === "pct"; }));
        }
        var it = resolveGear(eqId);
        if (it && slot.indexOf("weapon") === 0) {
          var blob = ((it.name || "") + " " + (it.weaponType || "") + " " + (it.weaponKind || "")).toLowerCase();
          if (/刀|blade/.test(blob)) heroWeaponKinds.push("blade");
          if (/剑|sword/.test(blob)) heroWeaponKinds.push("sword");
          if (/匕|短|dagger/.test(blob)) heroWeaponKinds.push("dagger");
          if (/拳|掌|指|爪|fist/.test(blob)) heroWeaponKinds.push("fist");
          if (/棍|杖|staff/.test(blob)) heroWeaponKinds.push("staff");
          if (/枪|戟|spear|polearm/.test(blob)) heroWeaponKinds.push("spear");
        }
      });
      talentMod = window.GameTalents.aggregateModifiers({
        traitIds: window.GameTalents.normalizeTraits(state.innateTraits, state.destinyTrait || state.originLabel),
        activeTalentIds: state.activeTalents || [],
        gearAffixSets: heroAffixSets,
        weaponKinds: heroWeaponKinds
      });
    }
    var curioMod = (isHero && window.GameTaiko && window.GameTaiko.getCurioStatBonuses) ? window.GameTaiko.getCurioStatBonuses(state) : null;
    var traitFlat = Object.assign({}, (talentMod && talentMod.flatAttrs) || {});
    if (curioMod && curioMod.flatAttrs) { Object.keys(curioMod.flatAttrs).forEach(function (ck) { traitFlat[ck] = (traitFlat[ck] || 0) + curioMod.flatAttrs[ck]; }); }
    ATTR_META.forEach(function (meta) {
      var key = meta.key;
      realm[key] = level * (key === "gengu" || key === "zhenqi" ? 2 : 1) + (points[key] || 0);
      gear[key] = gear[key] || 0;
      art[key] = art[key] || 0;
      attrs[key] = Math.max(10, Math.min(statCap, base[key] + realm[key] + gear[key] + art[key] + (traitFlat[key] || 0)));
    });
    var result = {
      attrs: attrs,
      breakdown: { base: base, realm: realm, gear: gear, art: art, talent: traitFlat },
      maxHp: 30 + attrs.gengu * 5,
      maxGuard: 30 + attrs.zhenqi * 5,
      outerAtk: attrs.bili * 2,
      innerAtk: attrs.zhenqi * 2 + Math.floor(attrs.wuxing / 2),
      pierce: Math.floor(attrs.bili / 2),
      dodge: Math.floor(attrs.shenfa / 2),
      speed: 20 + attrs.shenfa * 2,
      qiRate: Math.floor((attrs.zhenqi + attrs.wuxing) / 4),
      resistSeal: attrs.dingli,
      weapons: weapons
    };
    Object.keys(result).forEach(function (key) {
      if (typeof result[key] === "number") {
        result[key] += (gear[key] || 0) + (art[key] || 0) + ((talentMod && talentMod.flatStats[key]) || 0) + ((curioMod && curioMod.flatStats && curioMod.flatStats[key]) || 0);
      }
    });
    if (isHero && talentMod) {
      var pct = talentMod.pctStats;
      if (pct.maxHpPct) result.maxHp = Math.max(40, Math.round(result.maxHp * (1 + pct.maxHpPct)));
      if (pct.maxGuardPct) result.maxGuard = Math.max(30, Math.round(result.maxGuard * (1 + pct.maxGuardPct)));
      if (pct.outerAtkPct || pct.weaponAtkPct) result.outerAtk = Math.max(10, Math.round(result.outerAtk * (1 + (pct.outerAtkPct || 0) + (pct.weaponAtkPct || 0))));
      if (pct.innerAtkPct) result.innerAtk = Math.max(10, Math.round(result.innerAtk * (1 + pct.innerAtkPct)));
      if (pct.speedPct) result.speed = Math.max(10, Math.round(result.speed * (1 + pct.speedPct)));
      if (pct.qiRatePct) result.qiRate = Math.max(4, Math.round(result.qiRate * (1 + pct.qiRatePct)));
      if (pct.piercePct) result.pierce = Math.max(4, Math.round(result.pierce * (1 + pct.piercePct)));
      if (pct.dodgePct) result.dodge = Math.max(4, Math.round(result.dodge * (1 + pct.dodgePct)));
      if (pct.resistSealPct) result.resistSeal = Math.max(5, Math.round(result.resistSeal * (1 + pct.resistSealPct)));
      result.talentMods = talentMod;
    }
    return result;
  }

  function getTechnique(entry) {
    var key = entry && typeof entry === "object" ? entry.id || entry.name : entry;
    var manuals = itemsApi()?.listByCategory("manual") || [];
    return manuals.find(function (item) { return item.id === key || item.name === key; }) || null;
  }

  function getTechniquePractice(entry) {
    var manual = getTechnique(entry);
    var key = entry && typeof entry === "object" ? entry.id || entry.name : entry;
    return state.techniquePractice[manual?.id || key] ?? state.techniquePractice[manual?.name] ?? 0;
  }

  function listPracticeTechniques() {
    var learned = new Map();
    var add = function (entry) {
      if (!entry) return;
      var manual = getTechnique(entry);
      var technique = manual || (typeof entry === "string" ? { id: entry, name: entry } : entry);
      learned.set(technique.id || technique.name, technique);
    };
    Object.values(state.equippedTechniques).forEach(add);
    (itemsApi()?.listByCategory("manual") || []).forEach(function (item) {
      if (getItemQty(item.id) > 0 || state.ownedIds?.includes(item.id)) add(item);
    });
    var tiers = ["xuqi_kaiqiao", "waijing", "fashen", "chuanshuo_zaohua_bian"];
    var allowed = tiers.indexOf(realmKeyFor(state.realm));
    var packs = getChar(state.protagonistId)?.techniques_by_realm;
    tiers.slice(0, allowed + 1).forEach(function (key) {
      Object.values(packs?.[key] || {}).forEach(function (group) {
        if (Array.isArray(group)) group.forEach(add);
      });
    });
    return Array.from(learned.values());
  }

  function practiceTechnique(entry, options) {
    var manual = getTechnique(entry);
    var id = manual?.id || entry;
    var technique = listPracticeTechniques().find(function (item) { return (item.id || item.name) === id; });
    if (!technique) return { ok: false, message: "尚未习得此功法" };
    if (window.GameTaiko && window.GameTaiko.checkExternalManualLimit) {
      var capP = window.GameTaiko.checkExternalManualLimit(technique, state);
      if (capP && !capP.allowed) return { ok: false, message: capP.reason };
    }
    var before = getTechniquePractice(id);
    if (before >= 100) return { ok: false, message: "此功法已修至圆满" };
    var _pp = getDestinyPerk(); var _baseGain = Math.max(1, Math.floor(Number(options?.gain) || 10)); var gain = (_pp && _pp.practiceMul) ? Math.round(_baseGain * (1 + _pp.practiceMul)) : _baseGain;
    var shichen = Math.max(1, Math.floor(Number(options?.shichen) || 1));
    var practice = Math.min(100, before + gain);
    var elapsed = advanceTime(shichen, "practice", {
      techniquePractice: { ...state.techniquePractice, [id]: practice }
    });
    var result = { ok: true, id: id, practice: practice, ...elapsed,
      message: "「" + technique.name + "」熟练度 " + practice + "%" };
    emit("practice", result);
    return result;
  }

  function illuminateAcupoint(id) {
    var point = ACUPOINTS.find(function (entry) { return entry.id === id; });
    if (!point) return { ok: false, message: "此窍穴无记载" };
    if (state.acupoints.includes(id)) return { ok: false, message: point.name + "已点亮" };
    if (point.parent && !state.acupoints.includes(point.parent)) return { ok: false, message: "请先点亮上游窍穴" };
    if (state.merit < point.cost) return { ok: false, message: "善功不足，需 " + point.cost };
    var elapsed = advanceTime(1, "acupoint", {
      merit: state.merit - point.cost,
      acupoints: state.acupoints.concat(id)
    });
    return { ok: true, ...elapsed, message: point.name + "已点亮" };
  }

  function masteryCount(min) {
    return listPracticeTechniques().filter(function (art) {
      return getTechniquePractice(art.id || art.name) >= min;
    });
  }

  function isInnerArt(art) {
    var kind = art.techniqueKind || "";
    var name = String(art.name || "");
    return kind === "tiaoxi" || /内功|心法|吐纳|调息|易筋|真经|神经|气功/.test(name);
  }

  function breakthroughGate(realm) {
    var current = realm || state.realm || "蓄气";
    var idx = realmIndex(current);
    if (idx >= REALM_ORDER.length - 1) return { ok: false, missing: ["已至彼岸"], checks: [] };
    var cfg = BREAKTHROUGH_COST[REALM_ORDER[idx]] || { merit: 200, acupoints: 5, wins: 0, halfInner: 0, halfOuter: 0, fullArts: 0 };
    var wins = Number(state.combatWins) || 0;
    var checks = [];
    function need(label, have, req) {
      if (req > 0) checks.push({ label: label, have: have, req: req, ok: have >= req });
    }
    var half = masteryCount(50);
    var full = masteryCount(100);
    need("内功心法修至 50%", half.filter(isInnerArt).length, cfg.halfInner || 0);
    need("武学招式修至 50%", half.filter(function (a) { return !isInnerArt(a); }).length, cfg.halfOuter || 0);
    need("点亮窍穴", state.acupoints.length, cfg.acupoints || 0);
    need("功法修至圆满", full.length, cfg.fullArts || 0);
    need("善功", state.merit, cfg.merit || 0);
    need("江湖胜绩", wins, cfg.wins || 0);
    var missing = checks.filter(function (c) { return !c.ok; }).map(function (c) {
      return c.label + " " + c.have + "/" + c.req;
    });
    var points = cfg.acupoints || 0;
    return { ok: missing.length === 0, missing: missing, checks: checks, points: points, next: REALM_ORDER[idx + 1], cost: cfg };
  }

  function attemptBreakthrough() {
    var current = state.realm || "开窍";
    var idx = realmIndex(current);
    if (idx >= REALM_ORDER.length - 1) return { ok: false, message: "已至彼岸，无可再进" };
    var next = REALM_ORDER[idx + 1];
    var cost = BREAKTHROUGH_COST[REALM_ORDER[idx]];
    var gate = breakthroughGate(current);
    if (!gate.ok) return { ok: false, message: "突破条件未足：" + gate.missing.join("；") };
    var battle = state.battle ? { ...state.battle, realmKey: realmKeyFor(next) } : makeBattle(state.protagonistId, state.protagonistId);
    battle.realmKey = realmKeyFor(next);
    // M1 P0 Fix: no double stat addition; realm bonus & stat ceiling are computed from state.realm in getComputedStats()
    var elapsed = advanceTime(cost.shichen, "breakthrough", { realm: next, battle: battle, merit: state.merit - cost.merit });
    var fresh = getComputedStats();
    set({ outerMax: fresh.maxHp, innerMax: fresh.maxHp, outerHp: fresh.maxHp, innerHp: fresh.maxHp, guardHp: fresh.maxGuard });
    syncTalentsAndTraits();
    emit("breakthrough", { from: current, to: next, ...cost });
    var res = { ok: true, from: current, to: next, ...elapsed, message: "突破成功，踏入「" + next + "」，属性上限跃升至 " + (REALM_STAT_CAPS[next] || 160) };
    if (window.GameRelations && window.GameRelations.onBreakthroughSuccess) {
      window.GameRelations.onBreakthroughSuccess(res, gate);
    }
    return res;
  }

  function equipmentEmpty() {
    var equipment = state.equipment || {};
    return EQUIP_SLOTS.every(function (slot) { return !equipment[slot]; });
  }

  function init() {
    if (window.GameItems && window.GameItems.init) window.GameItems.init();
    ensurePackFields();
    if (!packInitialized) {
      if (!state.inventory.length || equipmentEmpty()) applyStarterKit(state.origin, state.weapon);
      packInitialized = true;
    }
  }

  function setActiveQuest(quest) {
    set({ activeQuest: quest == null ? null : quest });
    emit("quest", state.activeQuest);
    return state.activeQuest;
  }

  function consumeShichen(n) {
    advanceTime(n == null ? 1 : n);
    return state.shichen;
  }

  function advanceTime(shichenDelta, reason, changes) {
    var prev = calendarApi.normalize(state.calendar);
    var next = calendarApi.advance(prev, shichenDelta);
    var prevDay = calendarApi.dayNumber(prev);
    var nextDay = calendarApi.dayNumber(next);
    var crossed = Math.floor(nextDay / 15) * 15;
    var samsaraTrigger = crossed > prevDay && crossed > milestone(state.samsaraPromptedDay) &&
      crossed > milestone(state.lastSamsaraDay);
    var patch = { ...changes, calendar: next };
    if (window.GameWeather) {
      var wxRegion = window.GameWeather.regionOfPoi((changes && changes.currentPoiId) || state.currentPoiId);
      patch.weather = window.GameWeather.advance(state.weather, shichenDelta, wxRegion, next);
    }
    if (samsaraTrigger) {
      patch.lastSamsaraDay = crossed;
      patch.samsaraPromptedDay = crossed;
    }
    set(patch);
    if (nextDay > prevDay && window.GameTrade && window.GameTrade.decayMarketIfNeeded) window.GameTrade.decayMarketIfNeeded();
    if (nextDay > prevDay && window.EngineCore && window.EngineCore.plugins) {
      window.EngineCore.plugins.runHook("onDayPass", { prevDay: prevDay, nextDay: nextDay, deltaDays: nextDay - prevDay, reason: reason || "", state: get() });
    }
    var result = { prev: prev, next: next, daysPassed: nextDay - prevDay, samsaraTrigger: samsaraTrigger };
    emit("shichen", state.shichen);
    emit("time", Object.assign({ reason: reason || "" }, result));
    return result;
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

  function sellItem(itemId) {
    var item = itemsApi()?.getItem(itemId);
    if (!item || getItemQty(itemId) <= 0) return { ok: false, message: "行囊中无此物" };
    if (item.category === "manual" || /通识符|敕令/.test(item.name || "")) return { ok: false, message: "此物不可典当" };
    var eqCount = Object.values(state.equipment || {}).filter(function (id) { return id === itemId; }).length;
    if (getItemQty(itemId) <= eqCount) return { ok: false, message: "请先卸下装备再典当" };
    var price = Math.max(2, Math.round((Number(item.price || item.silver || 12) || 12) * 0.5));
    if (item.category === "weapon") price = Math.max(price, 15);
    if (item.category === "armor") price = Math.max(price, 12);
    if (item.category === "medicine") price = Math.max(price, 5);
    if (!removeItem(itemId, 1)) return { ok: false, message: "典当失败" };
    addSilver(price, "典当 " + item.name);
    return { ok: true, price: price, item: item };
  }
  function claimDailyRations() {
    if (state.currentPoiId !== "poi_shaolin") return { ok: false, message: "须在少林寺伙房领取" };
    var day = Math.floor((Number(state.timeShichen) || 0) / 12);
    var flags = Object.assign({}, state.storyFlags || {});
    if (flags.lastRationDay === day) return { ok: false, message: "今日已领过斋粮，明日再来" };
    var rationId = (window.GameEventEngine && window.GameEventEngine.FOOD_ID) || "food:军中干粮";
    if (window.GameTrade && !window.GameTrade.canFitItem(rationId, 2)) return { ok: false, message: window.GameTrade.capacityMessage(rationId, 2) };
    flags.lastRationDay = day;
    set({ storyFlags: flags });
    addItem((window.GameEventEngine && window.GameEventEngine.FOOD_ID) || "food:军中干粮", 2, "少林伙房斋粮");
    return { ok: true, qty: 2 };
  }

  function syncTalentsAndTraits() {
    if (!window.GameTalents) return { newlyUnlocked: [], addedTraits: [], removedTraits: [] };
    var practices = listPracticeTechniques().map(function (t) {
      return { name: t.name || t.id, value: getTechniquePractice(t) };
    });
    var ctx = {
      wins: Number(state.combatWins) || 0,
      realmIdx: realmIndex(state.realm),
      sectRank: Number(state.sectRank) || 0,
      acupointCount: Array.isArray(state.acupoints) ? state.acupoints.length : 0,
      questsCompleted: Number(state.questStats && state.questStats.completed) || 0,
      silver: Number(state.silver) || 0,
      practices: practices
    };
    var talRes = window.GameTalents.evaluateTalentUnlocks(ctx, state.learnedTalents, state.activeTalents);
    var trRes = window.GameTalents.evolveTraits(ctx, state.innateTraits);
    var changed = talRes.newlyUnlocked.length > 0 || trRes.added.length > 0 || trRes.removed.length > 0;
    if (changed) {
      set({
        learnedTalents: talRes.unlockedIds,
        activeTalents: talRes.activeIds,
        innateTraits: trRes.traitIds
      });
    }
    return { newlyUnlocked: talRes.newlyUnlocked, addedTraits: trRes.added, removedTraits: trRes.removed };
  }

  function toggleActiveTalent(talentId) {
    if (!window.GameTalents) return false;
    var unlocked = Array.isArray(state.learnedTalents) ? state.learnedTalents : [];
    if (unlocked.indexOf(talentId) < 0) return false;
    var active = Array.isArray(state.activeTalents) ? state.activeTalents.slice() : [];
    var idx = active.indexOf(talentId);
    if (idx >= 0) {
      active.splice(idx, 1);
    } else {
      var maxActive = (window.GameTalents.getData && window.GameTalents.getData().maxActiveTalents) || 6;
      if (active.length >= maxActive) return false;
      active.push(talentId);
    }
    set({ activeTalents: active });
    return true;
  }

  function grantTrait(traitId, replaceMutex) {
    if (!window.GameTalents) return { changed: false };
    var res = window.GameTalents.grantTrait(state.innateTraits, traitId, replaceMutex);
    if (res.changed) set({ innateTraits: res.traitIds });
    return res;
  }

  function removeTrait(traitId) {
    if (!window.GameTalents) return { changed: false };
    var res = window.GameTalents.removeTrait(state.innateTraits, traitId);
    if (res.changed) set({ innateTraits: res.traitIds });
    return res;
  }

  function getItemAffixData(id) {
    return (state.itemAffixes && state.itemAffixes[id]) || null;
  }

  function setItemAffixData(id, data) {
    if (!id || !data) return;
    var next = Object.assign({}, state.itemAffixes || {});
    next[id] = data;
    set({ itemAffixes: next });
  }

  function addRolledItem(baseId, opts) {
    var api = itemsApi();
    if (!api || !api.rollEquipmentInstance) return null;
    var rolled = api.rollEquipmentInstance(baseId, opts);
    if (!rolled) return null;
    addItem(rolled.id, 1);
    return rolled;
  }

  window.GameState = {
    getTalentMods: getTalentMods,
    syncTalentsAndTraits: syncTalentsAndTraits,
    toggleActiveTalent: toggleActiveTalent,
    grantTrait: grantTrait,
    removeTrait: removeTrait,
    getItemAffixData: getItemAffixData,
    setItemAffixData: setItemAffixData,
    addRolledItem: addRolledItem,
    get: get,
    set: set,
    restore: restore,
    transaction: transaction,
    applyHeal: applyHeal,
    getQi: getQi,
    getTechnique: getTechnique,
    getTechniquePractice: getTechniquePractice,
    listPracticeTechniques: listPracticeTechniques,
    practiceTechnique: practiceTechnique,
    acupoints: ACUPOINTS,
    illuminateAcupoint: illuminateAcupoint,
    realmIndex: realmIndex,
    initNewGame: initNewGame,
    subscribe: subscribe,
    on: on,
    emit: emit,
    getChar: getChar,
    getPortraitChars: getPortraitChars,
    getPortraitUrl: getPortraitUrl,
    addMerit: addMerit,
    spendMerit: spendMerit,
    setActiveQuest: setActiveQuest,
    getMember: getMember,
    shaolinInviteStatus: shaolinInviteStatus,
    inviteShaolinCompanion: inviteShaolinCompanion,
    recruitCompanion: recruitCompanion,
    getStoryStage: getStoryStage,
    getPlayerChar: getPlayerChar,
    getCreationPortraits: getCreationPortraits,
    consumeShichen: consumeShichen,
    advanceTime: advanceTime,
    ATTR_META: ATTR_META,
    getComputedStats: getComputedStats,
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
    breakthroughGate: breakthroughGate,
    realmStatCaps: REALM_STAT_CAPS,
    defaultCompanionEquipment: defaultCompanionEquipment,
    DESTINY_PERKS: DESTINY_PERKS,
    getDestinyPerk: getDestinyPerk,
    getCanonEraRealm: getCanonEraRealm,
    MAX_PARTY_SIZE: (window.GameStoryDirector && window.GameStoryDirector.MAX_PARTY_SIZE) || 4,
    getShopDiscount: getShopDiscount,
    getTravelRationFactor: getTravelRationFactor,
    sellItem: sellItem,
    sellAllSpareGear: function () {
      var eqCounts = {};
      Object.values(state.equipment || {}).forEach(function (id) { if (id) eqCounts[id] = (eqCounts[id] || 0) + 1; });
      var soldCount = 0;
      var totalSilver = 0;
      var rows = (state.inventory || []).slice();
      rows.forEach(function (row) {
        var item = itemsApi()?.getItem(row.id);
        if (!item || (item.category !== "weapon" && item.category !== "armor")) return;
        var keep = eqCounts[row.id] || 0;
        var spare = Math.max(0, (Number(row.qty) || 0) - keep);
        for (var i = 0; i < spare; i++) {
          var r = sellItem(row.id);
          if (r && r.ok) { soldCount += 1; totalSilver += r.price; }
        }
      });
      if (!soldCount) return { ok: false, count: 0, totalSilver: 0, message: "行囊中并无多余未装备的兵器或防具" };
      return { ok: true, count: soldCount, totalSilver: totalSilver, message: "已一键典当 " + soldCount + " 件多余装备，得银 " + totalSilver + " 两" };
    },
    refillRationsFree: function (targetQty) {
      var cap = Math.max(6, Math.round(Number(targetQty) || 10));
      var foodId = (window.GameEventEngine && window.GameEventEngine.FOOD_ID) || "food:军中干粮";
      var cur = getItemQty(foodId);
      if (cur >= cap) return { ok: false, added: 0, total: cur, message: "行囊干粮已满 " + cur + " 份，足敷远行" };
      var diff = cap - cur;
      if (window.GameTrade && !window.GameTrade.canFitItem(foodId, diff)) return { ok: false, added: 0, total: cur, message: window.GameTrade.capacityMessage(foodId, diff) };
      addItem(foodId, diff, "大斋堂免费补满干粮");
      return { ok: true, added: diff, total: cap, message: "大斋堂已为你免费补足 " + diff + " 份干粮（现存 " + cap + " 份）" };
    },
    SECT_RANKS: SECT_RANKS,
    getSectRankInfo: getSectRankInfo,
    addSectContrib: addSectContrib,
    spendSectContrib: spendSectContrib,
    promoteSectRank: promoteSectRank,
    getFactionRep: getFactionRep,
    addFactionRep: addFactionRep,
    addKarma: function (delta, reason) { var next = Math.max(0, (Number(state.karma) || 0) + Math.round(Number(delta) || 0)); set({ karma: next }); emit("karma", { delta: delta, total: next, reason: reason || "" }); return next; },
    setWanted: function (flag, reason) { set({ wanted: !!flag }); emit("wanted", { wanted: !!flag, reason: reason || "" }); return !!flag; },
    claimDailyRations: claimDailyRations,
    ALL_REAL_REGIONS: ALL_REAL_REGIONS.slice(),
    getRevealedRegions: getRevealedRegions,
    revealRegion: revealRegion,
    revealAllRegions: revealAllRegions,
    getExploredPois: getExploredPois,
    isFogDevCleared: function () { return fogDevCleared; },
    setFogDevCleared: setFogDevCleared,
    getRouteNodePath: routeNodePath,
    advanceTravelTime: advanceTravelTime,
    listRegionMaps: listRegionMaps,
    buyRegionMap: buyRegionMap,
    realmOrder: REALM_ORDER.slice(),
    breakthroughCost: function (realm) {
      var idx = realmIndex(realm || state.realm);
      var cost = BREAKTHROUGH_COST[REALM_ORDER[idx]];
      return cost ? { ...cost, points: BREAKTHROUGH_POINTS[idx] } : null;
    }
  };

  ensurePackFields();
  state.attrs = normalizeAttrs(null);
})();
