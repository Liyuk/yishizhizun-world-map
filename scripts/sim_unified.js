#!/usr/bin/env node
/**
 * Unified Combat Balance Simulation (Weather + Talents + Affixes stacked)
 * Tests 3 real Shaolin Xuqi builds across Clear, Sandstorm, and Blizzard.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const TRIALS = Number(process.env.TRIALS) || 160;

let seed = 20270102;
const ctx = {
  console, Math, Date, Object, Array, Number, String, Boolean, Set, Map, JSON, RegExp, Error, parseInt, parseFloat, isNaN, isFinite,
  localStorage: { _d: {}, getItem(k){ return this._d[k] ?? null; }, setItem(k,v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; } },
  document: { addEventListener(){}, getElementById(){ return null; }, querySelector(){ return null; }, querySelectorAll(){ return []; } },
  location: { search: "", hash: "" },
  addEventListener(){},
  setTimeout, clearTimeout, URLSearchParams
};
ctx.Math = Object.create(Math);
ctx.Math.random = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
ctx.window = ctx;
// 确定性随机源：战斗引擎优先读取 EngineCore.rng，这里显式绑定到本脚本的固定种子序列，
// 避免引擎回退到基于 Date.now() 的种子导致每次运行结果漂移。
ctx.EngineCore = { rng: { next: () => ctx.Math.random() } };
ctx.globalThis = ctx;
vm.createContext(ctx);

for (const f of [
  "web/data.js",
  "web/wiki_data.js",
  "web/codex_data.js",
  "web/game/calendar.js",
  "web/game/weather.js",
  "web/game/talents.js",
  "web/game/items.js",
  "web/game/state.js",
  "web/game/combat_engine.js"
]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
}

const weatherJson = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_weather.json"), "utf8"));
const talentsJson = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_talents.json"), "utf8"));
if (ctx.GameWeather.setData) ctx.GameWeather.setData(weatherJson); else if (ctx.GameWeather.init) ctx.GameWeather.init(weatherJson);
if (ctx.GameTalents.loadData) ctx.GameTalents.loadData(talentsJson); else if (ctx.GameTalents.setData) ctx.GameTalents.setData(talentsJson);

const gs = ctx.GameState;
const ce = ctx.GameCombatEngine;
gs.init();

const BUILDS = [
  {
    name: "刀法爆发流",
    destiny: "刀骨天成",
    weapon: "刀",
    equipment: { weaponShort: "orig_river_blade", weaponMid: "orig_river_blade", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "燃木刀法", cuipo2: "阿难破戒刀法", huti: "铁布衫", qingling: "如影随形腿", tiaoxi: "吐纳诀" },
    practice: { "燃木刀法": 60, "阿难破戒刀法": 40, "铁布衫": 30, "吐纳诀": 30 },
    pill: "orig_med_bruise",
    traits: {
      normal: ["tr_iron_arm", "tr_lucky_star", "tr_reckless_chop", "tr_empty_purse"],
      strongest: ["tr_blade_bone", "tr_innate_might", "tr_first_strike", "tr_lucky_star"],
      negative: ["tr_frail_limbs", "tr_blade_shy", "tr_hesitant", "tr_lavish_hand"],
      talents: ["lt_blade_1", "lt_blade_2"]
    }
  },
  {
    name: "拳腿身法流",
    destiny: "江湖散修",
    weapon: "拳掌",
    equipment: { weaponMid: "orig_wood_staff", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "罗汉拳", cuipo2: "如影随形腿", huti: "金钟罩", qingling: "如影随形腿", tiaoxi: "吐纳诀" },
    practice: { "罗汉拳": 60, "如影随形腿": 60, "金钟罩": 30, "吐纳诀": 30 },
    pill: "orig_med_qi",
    traits: {
      normal: ["tr_iron_palm", "tr_jianghu_wanderer", "tr_nimble_frail", "tr_pampered"],
      strongest: ["tr_wind_step", "tr_fist_spirit", "tr_first_strike", "tr_exquisite_heart"],
      negative: ["tr_heavy_foot", "tr_soft_knuckle", "tr_hesitant", "tr_restless_mind"],
      talents: ["lt_fist_1", "lt_light_1"]
    }
  },
  {
    name: "金钟罩硬抗流",
    destiny: "气海宽阔",
    weapon: "棍杖",
    equipment: { weaponMid: "orig_bell_staff", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "韦陀杵", cuipo2: "伏魔杖法", huti: "金钟罩", qingling: "如影随形腿", tiaoxi: "易筋调息" },
    practice: { "韦陀杵": 50, "伏魔杖法": 40, "金钟罩": 75, "易筋调息": 50 },
    pill: "orig_med_inner",
    traits: {
      normal: ["tr_sturdy_frame", "tr_zen_mountain", "tr_thorn_shell", "tr_empty_purse"],
      strongest: ["tr_vajra_body", "tr_subdue_staff", "tr_vast_qihai", "tr_buddha_fate"],
      negative: ["tr_chronic_chill", "tr_thin_guard", "tr_clumsy_pole", "tr_medicine_reject"],
      talents: ["lt_body_1", "lt_staff_1"]
    }
  }
];

function findChar(name) {
  return (ctx.WIKI_DATA?.characters || []).find(c => c && c.name === name);
}

const MATCHUPS = {
  sameTier: () => ({ id: findChar("真慧")?.id, char: findChar("真慧"), name: "真慧", realmIdx: 0, boss: false, sparScale: 1.03 }),
  boss: () => ({ id: "foe_local", char: { id: "foe_local", name: "邪派细作", faction: "邪派", camp: "世家江湖" }, name: "邪派细作", realmIdx: 0, boss: true, sparScale: 1 }),
  higher: () => ({ id: findChar("真明")?.id, char: findChar("真明"), name: "真明", realmIdx: 1, boss: false, sparScale: 1.09 })
};

const WEATHERS = [
  { id: "clear", label: "晴朗" },
  { id: "sandstorm", label: "黄沙暴" },
  { id: "blizzard", label: "暴风雪" }
];

function runFight(build, mode, matchupKey, profile, weatherId, seedOffset) {
  seed = 20270102 + seedOffset;
  let wins = 0;
  for (let i = 0; i < TRIALS; i++) {
    gs.initNewGame({ name: "试剑客", destinyTrait: build.destiny, weapon: build.weapon, spawnPoiId: "poi_shaolin" });
    const state = gs.get();
    state.equipment = { ...state.equipment, ...build.equipment };
    state.equippedTechniques = { ...state.equippedTechniques, ...build.techniques };
    state.techniquePractice = { ...build.practice };
    state.inventory = [{ id: build.pill, qty: 2 }];
    state.innateTraits = build.traits[mode].slice();
    state.activeTalents = mode === "strongest" ? build.traits.talents.slice() : [];
    state.itemAffixes = {};
    if (mode === "normal") {
      state.itemAffixes = { [state.equipment.weaponMid]: { affixes: [{ stat: "outerAtk", kind: "flat", value: 3, balanceVersion: 2 }] } };
    } else if (mode === "strongest") {
      state.itemAffixes = { [state.equipment.weaponMid]: { affixes: [
        { stat: "outerAtk", kind: "flat", value: 4, balanceVersion: 2 },
        { stat: "critChance", kind: "pct", value: 0.018, balanceVersion: 2 },
        { stat: "guardIgnorePct", kind: "pct", value: 0.021, balanceVersion: 2 }
      ] } };
    }
    const left = ce.cfgFromGameState("left");
    left.realmIdx = 0; left.outer = 100; left.inner = 100; left.parts = undefined;
    const match = ce.createMatch({
      left,
      right: MATCHUPS[matchupKey](),
      weather: { id: weatherId, name: weatherJson.weathers[weatherId].name },
      aiLeft: true,
      aiRight: true,
      aiLeftProfile: profile,
      aiRightProfile: "enemy"
    });
    match.paused = false;
    let steps = 0;
    while (!match.ended && steps < 2000) { ce.step(match, 60); steps++; }
    if (match.winner === "left") wins++;
  }
  return Number(((wins / TRIALS) * 100).toFixed(1));
}

const failures = [];
console.log("=== UNIFIED COMBAT BENCHMARK (Weather + Talents + Affixes, N=" + TRIALS + ") ===");
for (const w of WEATHERS) {
  console.log("\n--- 天气：" + w.label + " (" + w.id + ") ---");
  const rows = [];
  BUILDS.forEach((b, bi) => {
    const base = WEATHERS.indexOf(w) * 10000 + bi * 1000;
    const sameNorm = runFight(b, "normal", "sameTier", "casual", w.id, base + 1);
    const bossNorm = runFight(b, "normal", "boss", "casual", w.id, base + 2);
    const bossStr = runFight(b, "strongest", "boss", "casual", w.id, base + 3);
    const bossNeg = runFight(b, "negative", "boss", "casual", w.id, base + 4);
    const hiCas = runFight(b, "normal", "higher", "casual", w.id, base + 5);
    const hiOpt = runFight(b, "normal", "higher", "optimal", w.id, base + 6);
    rows.push({
      流派: b.name,
      "同阶普通(60-85%)": sameNorm + "%",
      "首领普通(>=60%)": bossNorm + "%",
      "最强首领(<=95%)": bossStr + "%",
      "多负首领(>=35%)": bossNeg + "%",
      "高阶休闲(20-45%)": hiCas + "%",
      "高阶最优(55-80%)": hiOpt + "%"
    });
    const chk = (ok, msg) => { if (!ok) failures.push(w.label + " | " + b.name + " | " + msg); };
    chk(sameNorm >= 60 && sameNorm <= 85, "同阶普通=" + sameNorm + "% (目标60-85%)");
    chk(bossNorm >= 60, "首领普通=" + bossNorm + "% (目标>=60%)");
    chk(bossStr <= 95, "最强首领=" + bossStr + "% (目标<=95%)");
    chk(bossNeg >= 35, "多负首领=" + bossNeg + "% (目标>=35%)");
    if (w.id === "clear") {
      chk(hiCas >= 20 && hiCas <= 45, "高阶休闲=" + hiCas + "% (目标20-45%)");
      chk(hiOpt >= 55 && hiOpt <= 80, "高阶最优=" + hiOpt + "% (目标55-80%)");
    }
  });
  console.table(rows);
}

if (failures.length) {
  console.log("\n=== FAILURES (" + failures.length + ") ===");
  failures.forEach(f => console.log(" - " + f));
  process.exitCode = 1;
} else {
  console.log("\nALL UNIFIED TARGETS MET!");
}
