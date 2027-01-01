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
  Math,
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

function simulateWinRate(build, mode, enemyType, trials) {
  let traitIds, activeTalents, affixSets;
  if (mode === "normal") {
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

const TRIALS = 200;
const battleReport = {};
for (const b of BUILDS) {
  battleReport[b.name] = {
    normal:    { sameTier: simulateWinRate(b, "normal", "same", TRIALS),    boss: simulateWinRate(b, "normal", "boss", TRIALS) },
    strongest: { sameTier: simulateWinRate(b, "strongest", "same", TRIALS), boss: simulateWinRate(b, "strongest", "boss", TRIALS) },
    negative:  { sameTier: simulateWinRate(b, "negative", "same", TRIALS),  boss: simulateWinRate(b, "negative", "boss", TRIALS) }
  };
}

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

console.log("\n=== 4. SHAOLIN XUQI 3 BUILDS WIN RATES (N=" + TRIALS + " fights each) ===");
console.log(JSON.stringify(battleReport, null, 2));
