#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const T = require(path.join(ROOT, "web/game/talents.js"));

// Load combat_engine.js into a lightweight VM sandbox
const sandbox = {
  window: {},
  console,
  Math: Object.create(Math),
  Date,
  Object, Array, Number, String, Boolean, Set, Map, JSON,
  isFinite, isNaN, parseInt, parseFloat
};
sandbox.globalThis = sandbox;
const engineCode = fs.readFileSync(path.join(ROOT, "web/game/combat_engine.js"), "utf8");
vm.runInNewContext(engineCode, sandbox, { filename: "combat_engine.js" });
const CE = sandbox.window.GameCombatEngine;
if (!CE) throw new Error("Failed to load GameCombatEngine");

// Deterministic PRNG (Mulberry32) for reproducible verification
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================================
// 1. Monte Carlo: 5,000 character rolls & 5,000 item rolls per grade
// =========================================================================
const rng = makeRng(20270101);
const N_CHARS = 5000;
const traitTierCounts = { fan: 0, liang: 0, jing: 0, zhen: 0, jue: 0, shen: 0 };
const polarityCounts = { positive: 0, neutral: 0, negative: 0 };
let mutexViolations = 0;
let maxAttrSeen = 0;
let minAttrSeen = 999;

for (let i = 0; i < N_CHARS; i++) {
  const rolled = T.rollCreationTraits(rng);
  const seenGroups = new Set();
  for (const tr of rolled.traits) {
    traitTierCounts[tr.tier] = (traitTierCounts[tr.tier] || 0) + 1;
    polarityCounts[tr.polarity] = (polarityCounts[tr.polarity] || 0) + 1;
    if (tr.mutexGroup) {
      if (seenGroups.has(tr.mutexGroup)) mutexViolations++;
      seenGroups.add(tr.mutexGroup);
    }
  }
  const mod = T.aggregateModifiers({ traitIds: rolled.traitIds });
  for (const k of ["bili", "gengu", "shenfa", "zhenqi", "wuxing", "dingli"]) {
    const val = Math.max(10, Math.min(100, 56 + (mod.flatAttrs[k] || 0)));
    if (val > maxAttrSeen) maxAttrSeen = val;
    if (val < minAttrSeen) minAttrSeen = val;
  }
}

const grades = ["fan", "liqi", "baobing", "shenbing", "zaohua"];
const slots = ["weaponShort", "weaponMid", "weaponLong", "armor", "treasure", "accessory", "mask"];
const affixStats = {};
for (const g of grades) {
  const counts = { fan: 0, liang: 0, jing: 0, zhen: 0, jue: 0, shen: 0 };
  let totalAffixes = 0;
  let totalBudget = 0;
  let dupStatViolations = 0;
  const N_ITEMS = 2000;
  for (let i = 0; i < N_ITEMS; i++) {
    const slot = slots[i % slots.length];
    const res = T.rollItemAffixes({ slot }, { grade: g, rng });
    totalAffixes += res.affixes.length;
    totalBudget += res.budget;
    const seenS = new Set();
    for (const af of res.affixes) {
      counts[af.tier]++;
      if (seenS.has(af.stat)) dupStatViolations++;
      seenS.add(af.stat);
    }
  }
  const pct = {};
  for (const k of Object.keys(counts)) pct[k] = ((counts[k] / Math.max(1, totalAffixes)) * 100).toFixed(1) + "%";
  affixStats[g] = {
    avgAffixes: (totalAffixes / N_ITEMS).toFixed(2),
    avgBudget: (totalBudget / N_ITEMS).toFixed(1),
    dupStatViolations,
    tierDist: pct
  };
}

// =========================================================================
// 2. Strongest theoretical combo cap verification
// =========================================================================
const maxComboMod = T.aggregateModifiers({
  traitIds: ["tr_innate_might", "tr_blade_bone", "tr_swift_shadow", "tr_heaven_favored"],
  activeTalentIds: ["lt_blade_1", "lt_blade_2", "lt_blade_3", "lt_fist_2", "lt_body_3", "lt_light_3"],
  gearAffixSets: [
    [{ stat: "critChance", kind: "pct", value: 0.11 }, { stat: "critDmgPct", kind: "pct", value: 0.22 }, { stat: "guardIgnorePct", kind: "pct", value: 0.15 }],
    [{ stat: "critChance", kind: "pct", value: 0.11 }, { stat: "skillPowerPct", kind: "pct", value: 0.15 }, { stat: "dmgReducePct", kind: "pct", value: 0.11 }],
    [{ stat: "critChance", kind: "pct", value: 0.11 }, { stat: "dmgReducePct", kind: "pct", value: 0.11 }, { stat: "reflectPct", kind: "pct", value: 0.11 }],
    [{ stat: "critChance", kind: "pct", value: 0.11 }, { stat: "critDmgPct", kind: "pct", value: 0.22 }]
  ],
  weaponKinds: ["blade"]
});

const caps = T.getData().stackCaps;
let capViolations = [];
for (const [k, lim] of Object.entries(caps)) {
  const v = (maxComboMod.pctStats[k] ?? maxComboMod.combat[k] ?? maxComboMod.economy[k] ?? 0);
  if (v > lim.max + 1e-9 || v < lim.min - 1e-9) capViolations.push({ stat: k, value: v, cap: lim });
}

// =========================================================================
// 3. Shaolin Xuqi 3 Builds x 3 Trait/Affix Tiers x (Same-tier & Boss)
// =========================================================================
function buildComputedStats(baseAttrs, gearFlat, mod, realmCap) {
  const attrs = {};
  for (const k of ["bili", "gengu", "shenfa", "zhenqi", "wuxing", "dingli"]) {
    attrs[k] = Math.max(10, Math.min(realmCap, (baseAttrs[k] || 56) + (gearFlat[k] || 0) + (mod.flatAttrs[k] || 0)));
  }
  const s = {
    attrs,
    maxHp: 30 + attrs.gengu * 5 + (gearFlat.maxHp || 0) + (mod.flatStats.maxHp || 0),
    maxGuard: 30 + attrs.zhenqi * 5 + (gearFlat.maxGuard || 0) + (mod.flatStats.maxGuard || 0),
    outerAtk: attrs.bili * 2 + (gearFlat.outerAtk || 0) + (mod.flatStats.outerAtk || 0),
    innerAtk: attrs.zhenqi * 2 + Math.floor(attrs.wuxing / 2) + (gearFlat.innerAtk || 0) + (mod.flatStats.innerAtk || 0),
    pierce: Math.floor(attrs.bili / 2) + (gearFlat.pierce || 0) + (mod.flatStats.pierce || 0),
    dodge: Math.floor(attrs.shenfa / 2) + (gearFlat.dodge || 0) + (mod.flatStats.dodge || 0),
    speed: 20 + attrs.shenfa * 2 + (gearFlat.speed || 0) + (mod.flatStats.speed || 0),
    qiRate: Math.floor((attrs.zhenqi + attrs.wuxing) / 4) + (gearFlat.qiRate || 0) + (mod.flatStats.qiRate || 0),
    resistSeal: attrs.dingli + (gearFlat.resistSeal || 0) + (mod.flatStats.resistSeal || 0),
    talentMods: mod
  };
  const pct = mod.pctStats;
  s.maxHp = Math.max(40, Math.round(s.maxHp * (1 + (pct.maxHpPct || 0))));
  s.maxGuard = Math.max(30, Math.round(s.maxGuard * (1 + (pct.maxGuardPct || 0))));
  s.outerAtk = Math.max(10, Math.round(s.outerAtk * (1 + (pct.outerAtkPct || 0) + (pct.weaponAtkPct || 0))));
  s.innerAtk = Math.max(10, Math.round(s.innerAtk * (1 + (pct.innerAtkPct || 0))));
  s.speed = Math.max(10, Math.round(s.speed * (1 + (pct.speedPct || 0))));
  s.qiRate = Math.max(4, Math.round(s.qiRate * (1 + (pct.qiRatePct || 0))));
  s.pierce = Math.max(4, Math.round(s.pierce * (1 + (pct.piercePct || 0))));
  s.dodge = Math.max(4, Math.round(s.dodge * (1 + (pct.dodgePct || 0))));
  s.resistSeal = Math.max(5, Math.round(s.resistSeal * (1 + (pct.resistSealPct || 0))));
  return s;
}

const BUILDS = [
  {
    id: "blade", name: "刀法爆发（阿难破戒刀）", weaponKinds: ["blade"],
    baseAttrs: { bili: 64, gengu: 56, shenfa: 54, zhenqi: 54, wuxing: 56, dingli: 54 },
    gearFlat: { bili: 3, outerAtk: 14, maxGuard: 12 },
    weapons: [
      { name: "少林短刃", rangeMin: 2.0, rangeMax: 4.2, speed: 1.15, stances: ["劈", "点", "撩"], outerRatio: 0.78, innerRatio: 0.22, atkBonus: 10 },
      { name: "少林戒刀", rangeMin: 3.5, rangeMax: 6.5, speed: 1.0, stances: ["劈", "撩", "崩"], outerRatio: 0.82, innerRatio: 0.18, atkBonus: 16 },
      { name: "长柄戒刀", rangeMin: 5.8, rangeMax: 9.0, speed: 0.86, stances: ["劈", "崩", "撩"], outerRatio: 0.65, innerRatio: 0.35, atkBonus: 14 }
    ],
    bestTraits: ["tr_blade_bone", "tr_innate_might", "tr_first_strike", "tr_lucky_star"],
    bestTalents: ["lt_blade_1", "lt_blade_2"],
    normalTraits: ["tr_iron_arm", "tr_lucky_star", "tr_reckless_chop", "tr_empty_purse"],
    negTraits: ["tr_frail_limbs", "tr_blade_shy", "tr_hesitant", "tr_lavish_hand"]
  },
  {
    id: "fist", name: "拳腿身法（如影随形腿）", weaponKinds: ["fist", "dagger"],
    baseAttrs: { bili: 56, gengu: 54, shenfa: 64, zhenqi: 54, wuxing: 56, dingli: 54 },
    gearFlat: { shenfa: 3, outerAtk: 12, dodge: 5, speed: 6 },
    weapons: [
      { name: "罗汉拳掌", rangeMin: 2.0, rangeMax: 4.2, speed: 1.24, stances: ["点", "扫", "崩"], outerRatio: 0.74, innerRatio: 0.26, atkBonus: 13 },
      { name: "少林短棍", rangeMin: 3.5, rangeMax: 6.5, speed: 1.04, stances: ["撩", "点", "劈"], outerRatio: 0.70, innerRatio: 0.30, atkBonus: 12 },
      { name: "飞石暗器", rangeMin: 5.8, rangeMax: 9.0, speed: 0.90, stances: ["点", "撩", "扫"], outerRatio: 0.55, innerRatio: 0.45, atkBonus: 10 }
    ],
    bestTraits: ["tr_wind_step", "tr_fist_spirit", "tr_first_strike", "tr_exquisite_heart"],
    bestTalents: ["lt_fist_1", "lt_light_1"],
    normalTraits: ["tr_iron_palm", "tr_jianghu_wanderer", "tr_nimble_frail", "tr_pampered"],
    negTraits: ["tr_heavy_foot", "tr_soft_knuckle", "tr_hesitant", "tr_restless_mind"]
  },
  {
    id: "tank", name: "金钟罩硬抗（少林棍杖）", weaponKinds: ["staff"],
    baseAttrs: { bili: 54, gengu: 64, shenfa: 50, zhenqi: 60, wuxing: 52, dingli: 58 },
    gearFlat: { gengu: 4, maxHp: 28, maxGuard: 28, outerAtk: 10 },
    weapons: [
      { name: "金刚拳掌", rangeMin: 2.0, rangeMax: 4.2, speed: 1.12, stances: ["崩", "扫", "劈"], outerRatio: 0.70, innerRatio: 0.30, atkBonus: 10 },
      { name: "少林禅杖", rangeMin: 3.5, rangeMax: 6.5, speed: 0.96, stances: ["劈", "崩", "撩"], outerRatio: 0.74, innerRatio: 0.26, atkBonus: 15 },
      { name: "长杆齐眉棍", rangeMin: 5.8, rangeMax: 9.0, speed: 0.86, stances: ["扫", "崩", "劈"], outerRatio: 0.65, innerRatio: 0.35, atkBonus: 13 }
    ],
    bestTraits: ["tr_vajra_body", "tr_subdue_staff", "tr_vast_qihai", "tr_buddha_fate"],
    bestTalents: ["lt_body_1", "lt_staff_1"],
    normalTraits: ["tr_sturdy_frame", "tr_zen_mountain", "tr_thorn_shell", "tr_empty_purse"],
    negTraits: ["tr_chronic_chill", "tr_thin_guard", "tr_clumsy_pole", "tr_medicine_reject"]
  }
];

function makeHighAffixSet(buildId) {
  if (buildId === "blade") {
    return [[
      { stat: "outerAtk", kind: "flat", value: 12 },
      { stat: "critChance", kind: "pct", value: 0.05 },
      { stat: "guardIgnorePct", kind: "pct", value: 0.06 }
    ], [
      { stat: "maxHp", kind: "flat", value: 36 },
      { stat: "dmgReducePct", kind: "pct", value: 0.04 }
    ]];
  }
  if (buildId === "fist") {
    return [[
      { stat: "outerAtk", kind: "flat", value: 10 },
      { stat: "critChance", kind: "pct", value: 0.05 },
      { stat: "speed", kind: "flat", value: 10 }
    ], [
      { stat: "dodge", kind: "flat", value: 8 },
      { stat: "dmgReducePct", kind: "pct", value: 0.04 }
    ]];
  }
  return [[
    { stat: "maxHp", kind: "flat", value: 42 },
    { stat: "maxGuard", kind: "flat", value: 42 },
    { stat: "reflectPct", kind: "pct", value: 0.05 }
  ], [
    { stat: "dmgReducePct", kind: "pct", value: 0.05 },
    { stat: "outerAtk", kind: "flat", value: 10 }
  ]];
}

function makeNormalAffixSet() {
  return [[
    { stat: "outerAtk", kind: "flat", value: 4 },
    { stat: "maxGuard", kind: "flat", value: 14 }
  ]];
}

function currentAffixes(sets, talents = T) {
  if ((talents.getData().version || 1) < 2) return sets;
  return sets.map(set => set.map(a => ({
    ...a,
    value: a.kind === "pct" ? Math.round(a.value * 0.35 * 1000) / 1000 : Math.max(1, Math.round(a.value * 0.35)),
    balanceVersion: 2
  })));
}

function simulateWinRate(build, mode, enemyType, trials) {
  let traitIds, activeTalents, affixSets;
  if (mode === "baseline") {
    traitIds = [];
    activeTalents = [];
    affixSets = [];
  } else if (mode === "normal") {
    traitIds = build.normalTraits;
    activeTalents = [];
    affixSets = makeNormalAffixSet();
  } else if (mode === "strongest") {
    traitIds = build.bestTraits;
    activeTalents = build.bestTalents;
    affixSets = makeHighAffixSet(build.id);
  } else {
    traitIds = build.negTraits;
    activeTalents = [];
    affixSets = [];
  }

  affixSets = currentAffixes(affixSets);
  const mod = T.aggregateModifiers({
    traitIds,
    activeTalentIds: activeTalents,
    gearAffixSets: affixSets,
    weaponKinds: build.weaponKinds
  });
  const playerStats = buildComputedStats(build.baseAttrs, build.gearFlat, mod, 100);

  const peerBase = { bili: 60, gengu: 60, shenfa: 58, zhenqi: 58, wuxing: 56, dingli: 58 };
  const bossBase = { bili: 63, gengu: 63, shenfa: 60, zhenqi: 60, wuxing: 58, dingli: 60 };
  const enemyStats = buildComputedStats(
    enemyType === "boss" ? bossBase : peerBase,
    enemyType === "boss" ? { outerAtk: 18, maxHp: 38, maxGuard: 30 } : { outerAtk: 14, maxHp: 24, maxGuard: 20 },
    T.aggregateModifiers({}),
    100
  );
  const enemyWeapons = [
    { name: "少林短棍", rangeMin: 2.0, rangeMax: 4.2, speed: 1.15, stances: ["崩", "点", "扫"], outerRatio: 0.72, innerRatio: 0.28, atkBonus: enemyType === "boss" ? 13 : 10 },
    { name: "少林长刀", rangeMin: 3.5, rangeMax: 6.5, speed: 1.00, stances: ["劈", "撩", "崩"], outerRatio: 0.76, innerRatio: 0.24, atkBonus: enemyType === "boss" ? 15 : 12 },
    { name: "少林禅杖", rangeMin: 5.8, rangeMax: 9.0, speed: 0.88, stances: ["扫", "劈", "崩"], outerRatio: 0.68, innerRatio: 0.32, atkBonus: enemyType === "boss" ? 14 : 11 }
  ];

  let wins = 0;
  for (let i = 0; i < trials; i++) {
    const match = CE.createMatch({
      left: {
        id: "player_" + build.id,
        name: "主角·" + build.name,
        realmIdx: 0,
        computedStats: playerStats,
        isCampaignPlayer: true,
        techniques: {"blade":{"cuipo1":"燃木刀法","cuipo2":"阿难破戒刀法","huti":"铁布衫","qingling":"如影随形腿","tiaoxi":"吐纳诀"},"fist":{"cuipo1":"罗汉拳","cuipo2":"如影随形腿","huti":"金钟罩","qingling":"如影随形腿","tiaoxi":"吐纳诀"},"tank":{"cuipo1":"韦陀杵","cuipo2":"伏魔杖法","huti":"金钟罩","qingling":"如影随形腿","tiaoxi":"易筋调息"}}[build.id],
        weapons: build.weapons,
        equipment: { defOuter: build.id === "tank" ? 8 : 4, defInner: build.id === "tank" ? 6 : 3, reflect: build.id === "tank" ? 3 : 0 }
      },
      right: {
        id: enemyType === "boss" ? "shaolin_boss" : "shaolin_peer",
        name: enemyType === "boss" ? "蓄气首领" : "同阶武僧",
        realmIdx: 0,
        computedStats: enemyStats,
        weapons: enemyWeapons,
        equipment: { defOuter: enemyType === "boss" ? 7 : 4, defInner: enemyType === "boss" ? 5 : 3 },
        sparScale: enemyType === "boss" ? 1.08 : 1.04
      },
      field: CE.BATTLEFIELDS[0],
      aiLeft: true,
      aiRight: true
    });

    let steps = 0;
    while (!match.ended && steps < 900) {
      CE.step(match, 100);
      steps++;
    }
    if (match.winner === "left") wins++;
  }
  return ((wins / trials) * 100).toFixed(1) + "%";
}


// Campaign benchmark uses the approved Shaolin opponents, equipment and casual AI.
function runCampaignBenchmark(trials) {
  let seed = 20270101;
  const ctx = {
    console, Math, Date, Object, Array, Number, String, Boolean, Set, Map, JSON, RegExp, Error, parseInt, parseFloat, isNaN, isFinite,
    localStorage: { _d: {}, getItem(k){ return this._d[k] ?? null; }, setItem(k,v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; } },
    document: { addEventListener(){}, getElementById(){ return null; }, querySelector(){ return null; }, querySelectorAll(){ return []; } },
    location: { search: "", hash: "" },
    addEventListener(){},
    setTimeout, clearTimeout,
  };

  ctx.Math=Object.create(Math);
  ctx.Math.random=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};
  ctx.window=ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  for (const f of [
    "web/data.js",
    "web/wiki_data.js",
    "web/codex_data.js",
    "web/game/talents.js", "web/game/calendar.js",
    "web/game/items.js",
    "web/game/state.js",
    "web/game/combat_engine.js"
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  }

  const gs = ctx.GameState;
  const ce = ctx.GameCombatEngine;
  const gi = ctx.GameItems;
  gs.init();

  const BUILDS = [
    {
    name: "刀法爆发流",
    destiny: "刀骨天成",
    weapon: "刀",
    equipment: { weaponShort: "orig_river_blade", weaponMid: "orig_river_blade", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "燃木刀法", cuipo2: "阿难破戒刀法", huti: "铁布衫", qingling: "如影随形腿", tiaoxi: "吐纳诀" },
    practice: { "燃木刀法": 60, "阿难破戒刀法": 40, "铁布衫": 30, "吐纳诀": 30 },
    pill: "orig_med_bruise"
    },
    {
    name: "拳腿身法流",
    destiny: "江湖散修",
    weapon: "拳掌",
    equipment: { weaponMid: "orig_wood_staff", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "罗汉拳", cuipo2: "如影随形腿", huti: "金钟罩", qingling: "如影随形腿", tiaoxi: "吐纳诀" },
    practice: { "罗汉拳": 60, "如影随形腿": 60, "金钟罩": 30, "吐纳诀": 30 },
    pill: "orig_med_qi"
    },
    {
    name: "金钟罩硬抗流",
    destiny: "气海宽阔",
    weapon: "棍杖",
    equipment: { weaponMid: "orig_bell_staff", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "韦陀杵", cuipo2: "伏魔杖法", huti: "金钟罩", qingling: "如影随形腿", tiaoxi: "易筋调息" },
    practice: { "韦陀杵": 50, "伏魔杖法": 40, "金钟罩": 75, "易筋调息": 50 },
    pill: "orig_med_inner"
    }
  ];

  function findChar(name) {
    return (ctx.WIKI_DATA?.characters || []).find(c => c && c.name === name);
  }

  const MATCHUPS = [
    { name: "同阶切磋(真慧)", foe: () => ({ id: findChar("真慧")?.id, char: findChar("真慧"), name: "真慧", realmIdx: 0, boss: false, sparScale: 1.03 }) },
    { name: "首领战(邪派细作)", foe: () => ({ id: "foe_local", char: { id: "foe_local", name: "邪派细作", faction: "邪派", camp: "世家江湖" }, name: "邪派细作", realmIdx: 0, boss: true, sparScale: 1 }) },
    { name: "高阶试炼(开窍真明)", foe: () => ({ id: findChar("真明")?.id, char: findChar("真明"), name: "真明", realmIdx: 1, boss: false, sparScale: 1.09 }) }
  ];


  const talents = ctx.GameTalents;
  const sets = [{"normal": ["tr_iron_arm", "tr_lucky_star", "tr_reckless_chop", "tr_empty_purse"], "strongest": ["tr_blade_bone", "tr_innate_might", "tr_first_strike", "tr_lucky_star"], "negative": ["tr_frail_limbs", "tr_blade_shy", "tr_hesitant", "tr_lavish_hand"], "talents": ["lt_blade_1", "lt_blade_2"]}, {"normal": ["tr_iron_palm", "tr_jianghu_wanderer", "tr_nimble_frail", "tr_pampered"], "strongest": ["tr_wind_step", "tr_fist_spirit", "tr_first_strike", "tr_exquisite_heart"], "negative": ["tr_heavy_foot", "tr_soft_knuckle", "tr_hesitant", "tr_restless_mind"], "talents": ["lt_fist_1", "lt_light_1"]}, {"normal": ["tr_sturdy_frame", "tr_zen_mountain", "tr_thorn_shell", "tr_empty_purse"], "strongest": ["tr_vajra_body", "tr_subdue_staff", "tr_vast_qihai", "tr_buddha_fate"], "negative": ["tr_chronic_chill", "tr_thin_guard", "tr_clumsy_pole", "tr_medicine_reject"], "talents": ["lt_body_1", "lt_staff_1"]}];
  const report = {};
  BUILDS.forEach((build, bi) => {
    const cfg = sets[bi];
    report[build.name] = {};
    for (const mode of ["baseline", "normal", "strongest", "negative"]) {
      const run = (matchup, profile) => {
        const index = MATCHUPS.indexOf(matchup);
        seed = 20270101 + bi * 1000 + index * 100 + (profile === "optimal" ? 10 : 0);
        let wins = 0;
        for (let i = 0; i < trials; i++) {
          gs.initNewGame({ name: "试剑客", destinyTrait: build.destiny, weapon: build.weapon, spawnPoiId: "poi_shaolin" });
          const state = gs.get();
          state.equipment = { ...state.equipment, ...build.equipment };
          state.equippedTechniques = { ...state.equippedTechniques, ...build.techniques };
          state.techniquePractice = { ...build.practice };
          state.inventory = [{ id: build.pill, qty: 2 }];
          state.itemAffixes = {};
          state.activeTalents = mode === "strongest" ? cfg.talents.slice() : [];
          if (mode === "baseline") { state.destinyTrait = null; state.originLabel = ""; state.innateTraits = []; }
          else state.innateTraits = cfg[mode].slice();
          if (mode === "normal" || mode === "strongest") {
            const id = ["blade", "fist", "tank"][bi];
            let setsForMode = mode === "normal" ? makeNormalAffixSet() : makeHighAffixSet(id);
            // The campaign setup uses one equipped item in the middle weapon slot.
            if (mode === "strongest") setsForMode = [[{ stat: "outerAtk", kind: "flat", value: 12 }, { stat: "critChance", kind: "pct", value: 0.05 }, { stat: "guardIgnorePct", kind: "pct", value: 0.06 }]];
            state.itemAffixes = { [state.equipment.weaponMid]: { affixes: currentAffixes(setsForMode, talents)[0] } };
          }
          const left = ce.cfgFromGameState("left");
          left.realmIdx = 0; left.outer = 100; left.inner = 100; left.parts = undefined;
          const match = ce.createMatch({ left, right: matchup.foe(), aiLeft: true, aiRight: true, aiLeftProfile: profile, aiRightProfile: "enemy" });
          match.paused = false;
          let steps = 0;
          while (!match.ended && steps < 2000) { ce.step(match, 60); steps++; }
          if (match.winner === "left") wins++;
        }
        return ((wins / trials) * 100).toFixed(1) + "%";
      };
      const row = { sameTier: run(MATCHUPS[0], "casual"), boss: run(MATCHUPS[1], "casual") };
      if (mode === "normal") row.higherCasual = run(MATCHUPS[2], "casual");
      if (mode === "strongest" || mode === "normal") row.higherOptimal = run(MATCHUPS[2], "optimal");
      report[build.name][mode] = row;
    }
  });
  return report;
}

const TRIALS = 200;
const battleReport = {};
BUILDS.forEach((b, bi) => {
  battleReport[b.name] = {};
  for (const mode of ["baseline", "normal", "strongest", "negative"]) {
    const row = {};
    for (const enemy of ["same", "boss"]) {
      sandbox.Math.random = makeRng(555 + bi * 100 + (enemy === "boss" ? 10 : 0));
      row[enemy === "same" ? "sameTier" : "boss"] = simulateWinRate(b, mode, enemy, TRIALS);
    }
    battleReport[b.name][mode] = row;
  }
});
sandbox.Math.random = Math.random;

console.log("=== 1. CHARACTER CREATION TRAIT ROLLS (N=" + N_CHARS + ") ===");
const totalDrawn = N_CHARS * 4;
const traitTierPct = {};
for (const [k, v] of Object.entries(traitTierCounts)) traitTierPct[k] = ((v / totalDrawn) * 100).toFixed(2) + "%";
console.log("Tier distribution:", traitTierPct);
console.log("Polarity distribution:", Object.fromEntries(Object.entries(polarityCounts).map(([k, v]) => [k, ((v / totalDrawn) * 100).toFixed(1) + "%"])));
console.log("Mutex violations:", mutexViolations, "| Attr range (Xuqi cap 100):", minAttrSeen, "..", maxAttrSeen);

console.log("\n=== 2. EQUIPMENT AFFIX ROLLS BY GRADE (N=2000 each) ===");
console.log(JSON.stringify(affixStats, null, 2));

console.log("\n=== 3. STRONGEST COMBO CAP CHECK ===");
console.log("Cap violations:", capViolations.length);
console.log("Capped pctStats:", maxComboMod.pctStats);
console.log("Capped combat:", maxComboMod.combat);

console.log("\n=== 4. [参考用/非真实配装] SYNTHETIC HARNESS (以第5节真实少林配装为准) (N=" + TRIALS + " fights each) ===");
console.log(JSON.stringify(battleReport, null, 2));

const campaignReport = runCampaignBenchmark(TRIALS);
console.log("\n=== 5. APPROVED SHAOLIN CAMPAIGN BENCHMARK (N=" + TRIALS + " fights each, casual AI) ===");
console.log(JSON.stringify(campaignReport, null, 2));

const failures = [];
for (const [name, rows] of Object.entries(campaignReport)) {
  const check = (ok, label, value) => { if (!ok) failures.push(name + " " + label + ": " + value); };
  const same = parseFloat(rows.normal.sameTier);
  check(same >= 60 && same <= 85, "normal same-tier (60-85%)", rows.normal.sameTier);
  check(parseFloat(rows.normal.boss) >= 60, "normal boss (>=60%)", rows.normal.boss);
  check(parseFloat(rows.strongest.boss) <= 95, "strongest boss (<=95%)", rows.strongest.boss);
  check(parseFloat(rows.negative.boss) >= 35, "negative boss (>=35%)", rows.negative.boss);
  const hiC = parseFloat(rows.normal.higherCasual);
  check(hiC >= 20 && hiC <= 45, "normal higherCasual (20-45%)", rows.normal.higherCasual);
  const hiO = parseFloat(rows.normal.higherOptimal);
  check(hiO >= 55 && hiO <= 80, "normal higherOptimal (55-80%)", rows.normal.higherOptimal);
}
console.log("\n=== CAMPAIGN TARGET CHECK ===");
if (failures.length) { console.error(failures.join("\n")); process.exitCode = 1; }
else console.log("All campaign targets met.");
process.exit(process.exitCode || 0);
