#!/usr/bin/env node
"use strict";

const fs = require("fs");
const vm = require("vm");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

const sandbox = {
  console, Math, Date, Object, Array, Number, String, Boolean, JSON,
  Map, Set, RegExp, Error, isNaN, isFinite, parseInt, parseFloat, URLSearchParams,
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

function loadJs(relPath) {
  const code = fs.readFileSync(path.join(ROOT, relPath), "utf8");
  vm.runInContext(code, sandbox, { filename: relPath });
}

loadJs("web/data.js");
loadJs("web/wiki_data.js");
loadJs("web/codex_data.js");
loadJs("web/game/calendar.js");
loadJs("web/game/weather.js");
loadJs("web/game/items.js");
loadJs("web/game/state.js");
loadJs("web/game/combat_engine.js");

const weatherJson = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_weather.json"), "utf8"));
const GW = sandbox.GameWeather;
const GC = sandbox.GameCalendar;
const GS = sandbox.GameState;
const CE = sandbox.GameCombatEngine;
GW.loadConfig(weatherJson);

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// PART 1: Annual Regional Weather Distribution
const REAL_REGIONS = [
  "zone_zhongzhou", "zone_jiangdong", "zone_huanzhou_longxi", "zone_beizhou",
  "zone_gezhou_hexi", "zone_hanhai", "zone_steppe", "zone_kunlun_snow",
  "zone_lingshan", "zone_south_wildlands", "zone_east_sea"
];

console.log("=== PART 1: Annual Regional Weather Distribution (20 years / 86,400 shichen per region) ===");
const YEARS = 20;
const STEPS_PER_YEAR = 12 * 30 * 12;

for (let ri = 0; ri < REAL_REGIONS.length; ri++) {
  const rid = REAL_REGIONS[ri];
  const rng = makeRng(1000 + ri * 97);
  let cal = { year: 1, month: 1, day: 1, shichen: 0 };
  let w = GW.createInitial(rid, cal, rng);
  const counts = {};
  let transitions = 0;
  for (let step = 0; step < YEARS * STEPS_PER_YEAR; step++) {
    counts[w.id] = (counts[w.id] || 0) + 1;
    const prevId = w.id;
    cal = GC.advance(cal, 1);
    w = GW.advance(w, 1, rid, cal, rng);
    if (w.id !== prevId) transitions++;
  }
  const total = YEARS * STEPS_PER_YEAR;
  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ name: GW.getDef(k).name, pct: +(v * 100 / total).toFixed(1) }));
  const avgDur = +(total / Math.max(1, transitions)).toFixed(1);
  console.log(rid.padEnd(22), ("avgDur=" + avgDur + "h").padEnd(12), sorted.map(x => x.name + " " + x.pct + "%").join(" | "));
}

// PART 2: Real GameState Shaolin Xuqi 3 Builds Combat Win-Rate Across Weathers
console.log("\n=== PART 2: Real GameState Shaolin Xuqi 3 Builds Win-Rate Across Weathers (100 matches/cell) ===");

const BUILD_PROFILES = [
  {
    id: "blade_burst",
    name: "刀法爆发",
    weapon: "刀",
    attrs: { gengu: 58, bili: 68, shenfa: 56, zhenqi: 54, wuxing: 56, dingli: 54 }
  },
  {
    id: "fist_agile",
    name: "拳腿身法",
    weapon: "拳",
    attrs: { gengu: 58, bili: 58, shenfa: 68, zhenqi: 58, wuxing: 58, dingli: 56 }
  },
  {
    id: "bell_tank",
    name: "金钟罩硬抗",
    weapon: "棍",
    attrs: { gengu: 68, bili: 58, shenfa: 52, zhenqi: 62, wuxing: 54, dingli: 66 }
  }
];

const TEST_WEATHERS = ["clear", "rain", "storm", "fog", "snow", "blizzard", "sandstorm", "scorching", "sea_fog", "miasma"];
const MATCHES = 100;
const FIELD = CE.BATTLEFIELDS[0];

function buildLeftCfg(bp) {
  GS.initNewGame({
    name: bp.name,
    origin: "shaolin",
    weapon: bp.weapon,
    attrs: bp.attrs,
    timelineMode: "main_shaolin"
  });
  return Object.assign(CE.cfgFromGameState("left"), { realmIdx: 0 });
}

const leftCfgs = {};
for (const bp of BUILD_PROFILES) {
  leftCfgs[bp.id] = buildLeftCfg(bp);
}

function runMatchSet(bp, opponentType, weatherId) {
  let wins = 0;
  const leftCfg = leftCfgs[bp.id];
  const rightCfg = opponentType === "boss"
    ? {
        id: "foe_boss",
        name: "沙海悍匪首领",
        realmIdx: 0,
        boss: true,
        sparScale: 0.96,
        weaponKind: "blade",
        char: { id: "foe_boss", name: "沙海悍匪首领", camp: "江湖散修" }
      }
    : {
        id: "foe_peer",
        name: "少林外院同阶",
        realmIdx: 0,
        sparScale: 1.03,
        weaponKind: "staff",
        char: { id: "foe_peer", name: "少林外院同阶", camp: "佛门正道" }
      };

  for (let i = 0; i < MATCHES; i++) {
    const match = CE.createMatch({
      left: leftCfg,
      right: rightCfg,
      field: FIELD,
      weather: { id: weatherId },
      aiLeft: true,
      aiRight: true,
      aiLeftProfile: "casual",
      aiRightProfile: "enemy"
    });
    let ticks = 0;
    while (!match.ended && ticks < 1600) {
      CE.step(match, 100);
      ticks++;
    }
    if (match.winner === "left") wins++;
  }
  return +(wins * 100 / MATCHES).toFixed(1);
}

for (const opp of ["peer", "boss"]) {
  console.log("\n--- Opponent: " + (opp === "peer" ? "同阶切磋 (target 60-85%)" : "首领战 (target >=60%)") + " ---");
  console.log("天气".padEnd(10) + BUILD_PROFILES.map(b => b.name.padEnd(12)).join("") + "均值");
  for (const wid of TEST_WEATHERS) {
    const vals = [];
    let sum = 0;
    for (const bp of BUILD_PROFILES) {
      const wr = runMatchSet(bp, opp, wid);
      vals.push(wr);
      sum += wr;
    }
    const avg = +(sum / BUILD_PROFILES.length).toFixed(1);
    console.log(
      GW.getDef(wid).name.padEnd(10) +
      vals.map(v => (v + "%").padEnd(12)).join("") +
      avg + "%"
    );
  }
}

// PART 3: Long-Distance Travel Time & Rations Across Weathers
console.log("\n=== PART 3: Long-Distance Travel Time & Rations by Weather ===");
const ROUTES = [
  { name: "少林寺 → 神都（中州官道）", baseShichen: 14 },
  { name: "玉门关 → 堪离城（瀚海沙道）", baseShichen: 36 },
  { name: "广陵 → 合川（江东水陆）", baseShichen: 26 },
  { name: "长乐 → 古纳河（北地远征）", baseShichen: 48 }
];

for (const route of ROUTES) {
  console.log("\n路线: " + route.name + "（晴朗基准 " + route.baseShichen + " 时辰）");
  const baseRations = Math.max(1, Math.ceil(route.baseShichen / 12));
  for (const wid of ["clear", "rain", "storm", "fog", "snow", "blizzard", "sandstorm", "scorching", "miasma"]) {
    const m = GW.getTravelModifiers(wid);
    const shichen = Math.max(1, Math.round(route.baseShichen * m.timeMul));
    const rations = Math.max(0, m.rationMul > 1 ? Math.round(baseRations * m.rationMul) : Math.floor(baseRations * m.rationMul + (m.rationMul >= 1 ? 0 : 0.49)));
    const dtPct = Math.round((shichen - route.baseShichen) * 100 / route.baseShichen);
    const drPct = Math.round((rations - baseRations) * 100 / baseRations);
    console.log(
      "  " + m.name.padEnd(8) +
      " 耗时 " + String(shichen).padStart(2) + "时辰(" + (dtPct >= 0 ? "+" : "") + dtPct + "%)" +
      " | 干粮 " + String(rations).padStart(2) + "份(" + (drPct >= 0 ? "+" : "") + drPct + "%)" +
      (m.hazardous ? " [难行]" : "")
    );
  }
}
