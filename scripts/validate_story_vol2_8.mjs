#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const errors = [];
const warnings = [];

// 1. Load data & references
const storyData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_story_vol2_8.json"), "utf8"));
const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_timeline.json"), "utf8"));
const achievements = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_achievements.json"), "utf8"));
const graph = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_world_graph.json"), "utf8"));
const wikiRaw = JSON.parse(fs.readFileSync(path.join(ROOT, "data/character_wiki.json"), "utf8"));
const chars = Array.isArray(wikiRaw) ? wikiRaw : (wikiRaw.characters || Object.values(wikiRaw));
const npcSet = new Set(chars.map(c => c.name));

// Load WORLD_DATA
const wdSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "web/data.js"), "utf8"), wdSb);
const worldData = wdSb.window.WORLD_DATA;
const poiSet = new Set(worldData.pois.map(p => p.id));
const interiorMaps = worldData.interior_maps || {};

// BFS reachability from poi_shaolin in game_world_graph.json
const adj = new Map();
for (const rt of graph.routes || []) {
  if (!adj.has(rt.from)) adj.set(rt.from, []);
  if (!adj.has(rt.to)) adj.set(rt.to, []);
  adj.get(rt.from).push(rt.to);
  adj.get(rt.to).push(rt.from);
}
const reachable = new Set(["poi_shaolin"]);
const queue = ["poi_shaolin"];
while (queue.length) {
  const u = queue.shift();
  for (const v of adj.get(u) || []) {
    if (!reachable.has(v)) {
      reachable.add(v);
      queue.push(v);
    }
  }
}

// 2. Pure capability layer boundary checks on web/game/story_vol2_8.js
const capSrc = fs.readFileSync(path.join(ROOT, "web/game/story_vol2_8.js"), "utf8");
if (/\b(document|innerHTML|querySelector|createElement|HTMLElement|localStorage)\b/.test(capSrc)) {
  errors.push("CAPABILITY_VIOLATION: web/game/story_vol2_8.js references DOM/storage");
}
if (/Math\.random\s*\(/.test(capSrc)) {
  errors.push("CAPABILITY_VIOLATION: web/game/story_vol2_8.js uses Math.random()");
}
if (/\b(PIXI|gsap|Howl|Leaflet)\b/.test(capSrc)) {
  errors.push("CAPABILITY_VIOLATION: web/game/story_vol2_8.js references vendor");
}

// 3. Structural validation of all quests
const qMap = new Map();
for (const q of storyData.quests || []) {
  if (qMap.has(q.id)) errors.push("DUPLICATE_QUEST_ID: " + q.id);
  qMap.set(q.id, q);
}

for (const q of storyData.quests || []) {
  if (!poiSet.has(q.poiId)) errors.push("MISSING_POI: " + q.id + " -> " + q.poiId);
  const triggers = q.triggerPoiIds || [q.poiId];
  let anyReachable = false;
  for (const tp of triggers) {
    if (!poiSet.has(tp)) errors.push("MISSING_TRIGGER_POI: " + q.id + " -> " + tp);
    if (reachable.has(tp)) anyReachable = true;
  }
  if (!anyReachable) errors.push("UNREACHABLE_QUEST_POI: " + q.id + " (" + triggers.join(",") + ")");

  for (const n of q.keyNpcs || []) {
    if (!npcSet.has(n)) errors.push("MISSING_NPC: " + q.id + " -> " + n);
  }
  for (const pre of q.prereqQuestIds || []) {
    if (pre !== "m_shaolin_05" && !qMap.has(pre)) errors.push("BROKEN_PREREQ: " + q.id + " -> " + pre);
  }
  if (q.nextQuestId && !qMap.has(q.nextQuestId)) {
    errors.push("BROKEN_NEXT_QUEST: " + q.id + " -> " + q.nextQuestId);
  }
  if (Array.isArray(q.buildingIds) && q.buildingIds.length) {
    const validBlds = new Set();
    for (const tp of triggers) {
      for (const b of (interiorMaps[tp]?.buildings || [])) validBlds.add(b.id);
    }
    for (const bId of q.buildingIds) {
      if (!validBlds.has(bId)) errors.push("INVALID_BUILDING: " + q.id + " -> " + bId);
    }
  }
  if (!q.scenarioVariants?.reincarnator?.summary || !q.scenarioVariants?.mengqi?.summary) {
    errors.push("MISSING_SCENARIO_VARIANTS: " + q.id);
  }
  if (!Array.isArray(q.actions) || !q.actions.length) {
    errors.push("MISSING_ACTIONS: " + q.id);
  }
}

// Verify contiguous main chain from m_hanhai_01 -> m_vol8_03
let cur = qMap.get("m_hanhai_01");
const chain = [];
const visited = new Set();
while (cur) {
  if (visited.has(cur.id)) {
    errors.push("CYCLE_IN_MAIN_CHAIN: " + cur.id);
    break;
  }
  visited.add(cur.id);
  chain.push(cur.id);
  cur = cur.nextQuestId ? qMap.get(cur.nextQuestId) : null;
}
const mainQuests = storyData.quests.filter(q => q.category === "sect");
if (chain.length !== mainQuests.length) {
  errors.push("MAIN_CHAIN_LENGTH_MISMATCH: chain=" + chain.length + " vs sectQuests=" + mainQuests.length);
}
if (chain[chain.length - 1] !== "m_vol8_03") {
  errors.push("MAIN_CHAIN_END_MISMATCH: ends at " + chain[chain.length - 1]);
}

// Verify timeline & achievement quest alignment
for (const c of timeline.chapters || []) {
  if (c.stage >= 2 && !qMap.has(c.requiredQuestId)) {
    errors.push("TIMELINE_QUEST_MISSING: " + c.id + " -> " + c.requiredQuestId);
  }
}
const achList = Array.isArray(achievements) ? achievements : (achievements.achievements || []);
for (const a of achList) {
  if (a.condition?.type === "quest_done_any" && a.id === "ach_main_vol2") {
    if (!a.condition.ids.some(id => qMap.has(id))) {
      errors.push("ACHIEVEMENT_QUEST_MISSING: " + a.id);
    }
  }
}

// 4. Real combat engine win-rate simulation for each volume boss (Vol 2-8)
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
// 确定性随机源：战斗引擎优先读取 EngineCore.rng，绑定到本脚本固定种子序列，避免回退到 Date.now() 种子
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
if (ctx.GameWeather.setData) ctx.GameWeather.setData(weatherJson);
if (ctx.GameTalents.loadData) ctx.GameTalents.loadData(talentsJson); else if (ctx.GameTalents.setData) ctx.GameTalents.setData(talentsJson);

const gs = ctx.GameState;
const ce = ctx.GameCombatEngine;
gs.init();

// Validate all item rewards & P1-2 consequential choices across Vol 2-8
const allQuestIds = new Set(storyData.quests.map(q => q.id));
const seenConsequenceFlags = new Set();
const volConsequenceCounts = new Map();
for (const q of storyData.quests) {
  for (const it of q.itemRewards || []) {
    if (!ctx.GameItems.getItem(it.id)) {
      errors.push("UNKNOWN_ITEM_REWARD: " + q.id + " -> " + it.id);
    }
  }
  const consActions = (q.actions || []).filter(a => a && a.consequence && a.consequence.flag);
  if (consActions.length >= 2 && q.category === "sect") {
    volConsequenceCounts.set(q.volume, (volConsequenceCounts.get(q.volume) || 0) + 1);
  }
  for (const a of consActions) {
    const c = a.consequence;
    if (seenConsequenceFlags.has(c.flag)) errors.push("DUPLICATE_CONSEQUENCE_FLAG: " + c.flag);
    seenConsequenceFlags.add(c.flag);
    if (c.itemReward && c.itemReward.id && !ctx.GameItems.getItem(c.itemReward.id)) {
      errors.push("UNKNOWN_CONSEQUENCE_ITEM: " + q.id + "/" + c.flag + " -> " + c.itemReward.id);
    }
    if (c.nextQuestEffect && c.nextQuestEffect.targetQuestId && !allQuestIds.has(c.nextQuestEffect.targetQuestId)) {
      errors.push("UNKNOWN_CONSEQUENCE_TARGET: " + q.id + "/" + c.flag + " -> " + c.nextQuestEffect.targetQuestId);
    }
  }
}
for (let v = 2; v <= 8; v++) {
  if (!volConsequenceCounts.get(v)) {
    errors.push("MISSING_CONSEQUENTIAL_CHOICE_ACT_IN_VOL_" + v);
  }
}

const VOLUME_BOSS_IDS = [
  { vol: 2, questId: "m_hanhai_04", playerRealm: "开窍", stage: 2 },
  { vol: 3, questId: "m_vol3_04", playerRealm: "外景", stage: 3 },
  { vol: 4, questId: "m_vol4_04", playerRealm: "外景", stage: 4 },
  { vol: 5, questId: "m_vol5_04", playerRealm: "法身", stage: 5 },
  { vol: 6, questId: "m_vol6_03", playerRealm: "传说", stage: 6 },
  { vol: 7, questId: "m_vol7_03", playerRealm: "造化", stage: 7 },
  { vol: 8, questId: "m_vol8_02", playerRealm: "彼岸", stage: 7 }
];

const TRIALS = Number(process.env.TRIALS) || 80;

const BUILDS = [
  {
    id: "blade",
    label: "刀法",
    weapon: "刀",
    attrsOffset: { bili: 6, gengu: 0, shenfa: 2, zhenqi: 0, wuxing: 0, dingli: 0 },
    equipment: { weaponShort: "orig_river_blade", weaponMid: "orig_tide_sword", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "燃木刀法", cuipo2: "阿难破戒刀法", huti: "铁布衫", qingling: "如影随形腿", tiaoxi: "吐纳诀" },
    practice: { "燃木刀法": 60, "阿难破戒刀法": 45, "铁布衫": 35, "吐纳诀": 35 },
    traits: ["tr_iron_arm", "tr_reckless_chop"]
  },
  {
    id: "fist",
    label: "拳腿",
    weapon: "拳",
    attrsOffset: { bili: 2, gengu: 2, shenfa: 6, zhenqi: 4, wuxing: 2, dingli: 2 },
    equipment: { weaponShort: "orig_river_blade", weaponMid: "orig_tide_sword", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "罗汉拳", cuipo2: "大力金刚掌", huti: "金钟罩", qingling: "如影随形腿", tiaoxi: "吐纳诀" },
    practice: { "罗汉拳": 60, "大力金刚掌": 50, "金钟罩": 40, "如影随形腿": 45, "吐纳诀": 40 },
    traits: ["tr_swift_step", "tr_lucky_star"]
  },
  {
    id: "tank",
    label: "硬抗",
    weapon: "棍",
    attrsOffset: { bili: 4, gengu: 8, shenfa: 1, zhenqi: 6, wuxing: 1, dingli: 8 },
    equipment: { weaponShort: "orig_river_blade", weaponMid: "orig_tide_sword", armor: "orig_cotton_robe" },
    techniques: { cuipo1: "韦陀棍法", cuipo2: "伏魔杖法", huti: "金钟罩", qingling: "如影随形腿", tiaoxi: "易筋经" },
    practice: { "韦陀棍法": 55, "伏魔杖法": 45, "金钟罩": 65, "易筋经": 50 },
    traits: ["tr_iron_arm", "tr_stone_skin"]
  }
];

function runBuildTrial(playerRealm, bossSpec, build) {
  const realmIdx = ce.realmIndexOf(playerRealm);
  const bossRealmIdx = ce.realmIndexOf(bossSpec.realm || playerRealm);
  gs.initNewGame({ name: "试剑客", destinyTrait: "江湖散修", weapon: build.weapon, spawnPoiId: "poi_shaolin" });
  const state = gs.get();
  const attrBase = 58 + realmIdx * 8;
  state.realm = playerRealm;
  state.attrs = {
    gengu: attrBase + (build.attrsOffset.gengu || 0),
    bili: attrBase + (build.attrsOffset.bili || 0),
    shenfa: attrBase + (build.attrsOffset.shenfa || 0),
    zhenqi: attrBase + (build.attrsOffset.zhenqi || 0),
    wuxing: attrBase + (build.attrsOffset.wuxing || 0),
    dingli: attrBase + (build.attrsOffset.dingli || 0)
  };
  state.equipment = { ...state.equipment, ...build.equipment };
  state.equippedTechniques = { ...build.techniques };
  state.techniquePractice = { ...build.practice };
  state.inventory = [{ id: "orig_med_bruise", qty: 2 }, { id: "orig_med_qi", qty: 2 }];
  state.innateTraits = build.traits.slice();

  const left = ce.cfgFromGameState("left");
  left.realmIdx = realmIdx;
  left.outer = 100;
  left.inner = 100;
  left.parts = undefined;

  const right = {
    id: "boss_" + bossSpec.name,
    name: bossSpec.name,
    realm: bossSpec.realm,
    realmIdx: bossRealmIdx,
    weaponKind: bossSpec.weaponKind || "blade",
    boss: true,
    sparScale: Number(bossSpec.sparScale) || 1.35,
    bossMechanics: Array.isArray(bossSpec.mechanics) ? bossSpec.mechanics.slice() : []
  };
  const match = ce.createMatch({
    fieldId: bossSpec.fieldId || "default",
    left,
    right,
    weather: { id: "clear", name: weatherJson.weathers.clear.name },
    aiLeft: true,
    aiRight: true,
    aiLeftProfile: "casual",
    aiRightProfile: "enemy"
  });
  match.paused = false;
  let steps = 0;
  let mechTriggered = 0;
  while (!match.ended && steps < 2400) {
    const res = ce.step(match, 60);
    if (res && Array.isArray(res.events)) {
      for (const ev of res.events) {
        if (ev.type === "boss_mechanic") mechTriggered++;
      }
    }
    steps++;
  }
  return { won: match.winner === "left", mechTriggered };
}

console.log("=== Vol 2-8 Boss Win-Rate Simulation (3 Builds: 刀法/拳腿/硬抗, " + TRIALS + " trials/build/boss) ===");
const simResults = [];
for (const entry of VOLUME_BOSS_IDS) {
  const q = qMap.get(entry.questId);
  if (!q || !q.boss) {
    errors.push("MISSING_VOLUME_BOSS: " + entry.questId);
    continue;
  }
  const perBuild = {};
  let totalWins = 0;
  let totalRuns = 0;
  let totalMechs = 0;
  for (const b of BUILDS) {
    let wins = 0;
    for (let i = 0; i < TRIALS; i++) {
      const r = runBuildTrial(entry.playerRealm, q.boss, b);
      if (r.won) wins++;
      totalMechs += r.mechTriggered;
    }
    const rate = Math.round((wins / TRIALS) * 1000) / 10;
    perBuild[b.id] = { label: b.label, wins, trials: TRIALS, rate };
    totalWins += wins;
    totalRuns += TRIALS;
    if (rate < 60) {
      errors.push("BOSS_WINRATE_TOO_LOW: Vol " + entry.vol + " " + q.boss.name + " [" + b.label + "] = " + rate + "% (< 60%)");
    }
  }
  const avgRate = Math.round((totalWins / totalRuns) * 1000) / 10;
  if (avgRate > 90) {
    errors.push("BOSS_WINRATE_TOO_HIGH: Vol " + entry.vol + " " + q.boss.name + " avg=" + avgRate + "% (> 90%)");
  }
  if (!Array.isArray(q.boss.mechanics) || !q.boss.mechanics.length || totalMechs === 0) {
    errors.push("BOSS_NO_MECHANICS_TRIGGERED: Vol " + entry.vol + " " + q.boss.name);
  }
  simResults.push({ vol: entry.vol, name: q.boss.name, realm: q.boss.realm, sparScale: q.boss.sparScale, mechanics: q.boss.mechanics, perBuild, avgRate });
  console.log(
    "  Vol " + entry.vol + " | " + q.boss.name + " (" + q.boss.realm + ", scale=" + q.boss.sparScale + ", mech=" + (q.boss.mechanics || []).join("+") + ")" +
    " -> 刀法 " + perBuild.blade.rate + "% | 拳腿 " + perBuild.fist.rate + "% | 硬抗 " + perBuild.tank.rate + "% | 均 " + avgRate + "%"
  );
}

if (errors.length) {
  console.error("\n=== VOL 2-8 STORY VALIDATION FAILED (" + errors.length + " errors) ===");
  for (const e of errors) console.error("  [FAIL]", e);
  process.exit(1);
}
console.log("\n=== VOL 2-8 STORY VALIDATION PASSED (0 errors) ===");
