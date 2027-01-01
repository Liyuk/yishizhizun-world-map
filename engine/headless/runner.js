/// <reference path="./node_builtins.d.ts" />
// @ts-check
/**
 * Pure Node ESM headless game runner (M3).
 * Runs the core loop (travel, events, quests, trade, equip, cultivate, battle, save/load)
 * without any browser DOM/Leaflet/Pixi dependency, sharing the exact same save schema.
 * @module engine/headless/runner
 */

import fs from "node:fs";
import path from "node:path";
import { createRng } from "../core/rng.js";
import { createSignalBus } from "../core/signal_bus.js";
import { createPluginHost } from "../core/plugin_host.js";
import { createQuestEngine } from "../core/quest_engine.js";
import { stepNpcRoaming } from "../core/world_sim.js";
import { calculateSuccessRate, pickAutoDispatchPlan, stepDispatches } from "../core/dispatch.js";
import { CURRENT_SAVE_SCHEMA_VERSION, migrateSavePayload } from "../save/schema.js";

/**
 * @typedef {Object} HeadlessNode
 * @property {string} id
 * @property {string} name
 * @property {string} [region]
 * @property {string[]} [neighbors]
 * @property {number} [danger]
 */

/**
 * @typedef {Object} HeadlessGood
 * @property {string} id
 * @property {string} name
 * @property {number} basePrice
 */

/**
 * @typedef {Object} HeadlessEventOption
 * @property {string} label
 * @property {number} [silverDelta]
 * @property {number} [meritDelta]
 * @property {number} [karmaDelta]
 * @property {number} [hpDelta]
 */

/**
 * @typedef {Object} HeadlessEvent
 * @property {string} id
 * @property {string} title
 * @property {HeadlessEventOption[]} options
 */

/**
 * @typedef {Object} HeadlessContentPack
 * @property {HeadlessNode[]} nodes
 * @property {HeadlessGood[]} goods
 * @property {import("../core/world_sim.js").SimActor[]} npcs
 * @property {import("../core/quest_engine.js").QuestDefinition[]} quests
 * @property {HeadlessEvent[]} events
 * @property {string} defaultStartNodeId
 * @property {string} defaultScenarioId
 * @property {Record<string, any> | null} [townConfig]
 * @property {Record<string, any> | null} [dispatchConfig]
 */

/**
 * @typedef {Object} HeadlessSessionOptions
 * @property {string} [contentDir]
 * @property {Partial<HeadlessContentPack>} [contentPack]
 * @property {number | string} [seed]
 * @property {string} [scenarioId]
 * @property {Record<string, any>} [initialState]
 * @property {import("../core/plugin_host.js").EnginePlugin[]} [plugins]
 */

/**
 * Safely reads a JSON file if it exists.
 * @param {string} filePath
 * @returns {any | null}
 */
function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (_) {
    return null;
  }
}

/**
 * Loads a domain-neutral content pack from a directory on disk.
 * Automatically recognizes standard graph, trade, and scenario JSON files when present.
 * @param {string} contentDir
 * @returns {HeadlessContentPack}
 */
export function loadContentPack(contentDir) {
  const dir = path.resolve(contentDir);
  /** @type {HeadlessNode[]} */
  const nodes = [];
  /** @type {Map<string, Set<string>>} */
  const neighborMap = new Map();

  const graphFile = readJsonIfExists(path.join(dir, "game_world_graph.json"))
    || readJsonIfExists(path.join(dir, "world_graph.json"));
  if (graphFile && Array.isArray(graphFile.nodes || graphFile.pois)) {
    const rawNodes = graphFile.nodes || graphFile.pois;
    for (const raw of rawNodes) {
      if (!raw || typeof raw.id !== "string") continue;
      nodes.push({
        id: raw.id,
        name: typeof raw.name === "string" ? raw.name : raw.id,
        region: typeof raw.region === "string" ? raw.region : (typeof raw.region_id === "string" ? raw.region_id : ""),
        neighbors: Array.isArray(raw.neighbors) ? raw.neighbors.filter((/** @type {unknown} */ x) => typeof x === "string") : [],
        danger: Number.isFinite(Number(raw.danger)) ? Number(raw.danger) : 1,
      });
      neighborMap.set(raw.id, new Set(Array.isArray(raw.neighbors) ? raw.neighbors : []));
    }
    const rawEdges = Array.isArray(graphFile.edges) ? graphFile.edges : (Array.isArray(graphFile.routes) ? graphFile.routes : []);
    for (const edge of rawEdges) {
      const a = edge && (edge.from || edge.source || (Array.isArray(edge.nodes) ? edge.nodes[0] : null));
      const b = edge && (edge.to || edge.target || (Array.isArray(edge.nodes) ? edge.nodes[1] : null));
      if (typeof a === "string" && typeof b === "string" && neighborMap.has(a) && neighborMap.has(b) && a !== b) {
        neighborMap.get(a)?.add(b);
        neighborMap.get(b)?.add(a);
      }
    }
    for (const node of nodes) {
      node.neighbors = Array.from(neighborMap.get(node.id) || []).sort();
    }
  }

  if (nodes.length === 0) {
    nodes.push(
      { id: "node_alpha", name: "Alpha Outpost", region: "central", neighbors: ["node_beta"], danger: 1 },
      { id: "node_beta", name: "Beta Crossing", region: "central", neighbors: ["node_alpha", "node_gamma"], danger: 2 },
      { id: "node_gamma", name: "Gamma Citadel", region: "north", neighbors: ["node_beta"], danger: 3 }
    );
  }

  /** @type {HeadlessGood[]} */
  const goods = [];
  const tradeFile = readJsonIfExists(path.join(dir, "game_trade.json"))
    || readJsonIfExists(path.join(dir, "trade.json"));
  const rawGoods = tradeFile && (Array.isArray(tradeFile.goods) ? tradeFile.goods : (Array.isArray(tradeFile.items) ? tradeFile.items : []));
  if (Array.isArray(rawGoods)) {
    for (const g of rawGoods) {
      if (!g || typeof g.id !== "string") continue;
      const price = Number(g.basePrice ?? g.base ?? g.price ?? 20);
      goods.push({
        id: g.id,
        name: typeof g.name === "string" ? g.name : g.id,
        basePrice: Number.isFinite(price) && price > 0 ? Math.round(price) : 20,
      });
    }
  }
  if (goods.length === 0) {
    goods.push(
      { id: "good_tea", name: "Mountain Tea", basePrice: 18 },
      { id: "good_silk", name: "Woven Silk", basePrice: 42 },
      { id: "good_herb", name: "Vital Herb", basePrice: 26 }
    );
  }

  const scenarioFile = readJsonIfExists(path.join(dir, "game_scenarios.json"))
    || readJsonIfExists(path.join(dir, "scenarios.json"));
  const defaultScenarioId = (scenarioFile && typeof scenarioFile.defaultScenarioId === "string")
    ? scenarioFile.defaultScenarioId
    : "reincarnator";
  const firstScenario = scenarioFile && Array.isArray(scenarioFile.scenarios) ? scenarioFile.scenarios[0] : null;
  const candidateStart = firstScenario && typeof firstScenario.defaultSpawnPoiId === "string"
    ? firstScenario.defaultSpawnPoiId
    : nodes[0].id;
  const defaultStartNodeId = nodes.some((n) => n.id === candidateStart) ? candidateStart : nodes[0].id;

  /** @type {import("../core/world_sim.js").SimActor[]} */
  const npcs = [
    { id: "actor_wanderer_1", homeNodeId: nodes[0].id, tier: 0, maxTier: 4, mobile: true },
    { id: "actor_wanderer_2", homeNodeId: nodes[Math.min(1, nodes.length - 1)].id, tier: 1, maxTier: 5, mobile: true },
  ];

  /** @type {import("../core/quest_engine.js").QuestDefinition[]} */
  const quests = [
    {
      id: "q_deliver_parcel",
      title: "Deliver Sealed Parcel",
      action: "deliver",
      targetId: nodes[Math.min(1, nodes.length - 1)].id,
      targetCount: 1,
      rewards: { silver: 35, merit: 20 },
    },
    {
      id: "q_procure_supply",
      title: "Procure Trade Supply",
      action: "procure",
      targetId: goods[0].id,
      targetCount: 2,
      rewards: { silver: 50, merit: 25 },
    },
    {
      id: "q_hunt_raiders",
      title: "Clear Road Raiders",
      action: "hunt",
      targetId: "foe_bandit",
      targetCount: 1,
      rewards: { silver: 60, merit: 40 },
    },
    {
      id: "q_mediate_dispute",
      title: "Mediate Guild Dispute",
      action: "mediate",
      targetId: defaultStartNodeId,
      targetCount: 1,
      rewards: { silver: 40, merit: 30 },
    },
  ];

  /** @type {HeadlessEvent[]} */
  const events = [
    {
      id: "ev_roadside_merchant",
      title: "Roadside Encounter",
      options: [
        { label: "Aid the traveler", meritDelta: 10, silverDelta: -5 },
        { label: "Exchange news and move on", silverDelta: 5 },
      ],
    },
  ];

  const townConfig = readJsonIfExists(path.join(dir, "game_town.json"));
  const dispatchConfig = readJsonIfExists(path.join(dir, "game_dispatch.json"));
  return {
    nodes,
    goods,
    npcs,
    quests,
    events,
    defaultStartNodeId,
    defaultScenarioId,
    townConfig,
    dispatchConfig,
  };
}

/**
 * Creates a pure-Node headless simulation session.
 * @param {HeadlessSessionOptions} [options]
 */
export function createSession(options = {}) {
  const basePack = options.contentDir
    ? loadContentPack(options.contentDir)
    : loadContentPack(".");

  /** @type {HeadlessContentPack} */
  const pack = {
    nodes: options.contentPack?.nodes || basePack.nodes,
    goods: options.contentPack?.goods || basePack.goods,
    npcs: options.contentPack?.npcs || basePack.npcs,
    quests: options.contentPack?.quests || basePack.quests,
    events: options.contentPack?.events || basePack.events,
    defaultStartNodeId: options.contentPack?.defaultStartNodeId || basePack.defaultStartNodeId,
    defaultScenarioId: options.contentPack?.defaultScenarioId || basePack.defaultScenarioId,
    townConfig: options.contentPack?.townConfig !== undefined ? options.contentPack.townConfig : basePack.townConfig,
    dispatchConfig: options.contentPack?.dispatchConfig !== undefined ? options.contentPack.dispatchConfig : basePack.dispatchConfig,
  };

  const nodeById = new Map(pack.nodes.map((n) => [n.id, n]));
  const goodById = new Map(pack.goods.map((g) => [g.id, g]));

  const rng = createRng(options.seed !== undefined ? options.seed : 20270101);
  const bus = createSignalBus();
  const plugins = createPluginHost(bus);
  for (const plugin of options.plugins || []) {
    plugins.register(plugin);
  }

  const questEngine = createQuestEngine({
    pluginHost: plugins,
    definitions: pack.quests,
  });

  /** @returns {Record<string, any>} */
  function createDefaultState() {
    const base = {
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      scenarioId: options.scenarioId || pack.defaultScenarioId,
      name: "Wanderer",
      currentPoiId: pack.defaultStartNodeId,
      day: 1,
      calendar: { year: 1, month: 1, day: 1, shichen: 3 },
      silver: 120,
      merit: 50,
      outerHp: 100,
      innerHp: 100,
      storyStage: 1,
      combatWins: 0,
      partyIds: [],
      companions: {},
      inventory: [
        { id: "weapon:iron_blade", qty: 1, slot: "weapon" },
        { id: "armor:cloth_robe", qty: 1, slot: "armor" },
      ],
      equipment: { weapon: null, armor: null, accessory: null },
      tradeCargo: {},
      arts: { basic_stance: 1 },
      relations: {},
      karma: 0,
      bounty: 0,
      npcRoam: {},
      acceptedQuests: [],
      missionHistory: {},
      storyFlags: {},
      achievements: { unlocked: {}, stats: {}, activeTitle: null },
      visibleFoes: {},
      questEngine: questEngine.serialize(),
    };
    return migrateSavePayload(Object.assign(base, options.initialState || {}));
  }

  /** @type {Record<string, any>} */
  let state = createDefaultState();
  if (state.questEngine) {
    questEngine.hydrate(state.questEngine);
  }

  /** @type {HeadlessEvent | null} */
  let pendingEvent = pack.events[0] || null;

  /** @returns {number} */
  function currentDay() {
    return Math.max(1, Math.floor(Number(state.day) || 1));
  }

  /** @returns {number} */
  function tierCeiling() {
    const stage = Math.max(0, Math.floor(Number(state.storyStage) || 0));
    return Math.min(6, Math.max(1, stage));
  }


  /** @returns {Record<string, any>} */
  function getTownConfig() {
    if (pack.townConfig && Array.isArray(pack.townConfig.sites)) return pack.townConfig;
    return {
      unlock: { requireVol1: false, minSilver: 280 },
      townLevels: [
        { level: 1, title: "Outpost", minTotalBuildingLv: 0, maxDispatches: 1, vaultScale: 1.0 },
        { level: 2, title: "Town", minTotalBuildingLv: 7, maxDispatches: 2, vaultScale: 1.5 },
        { level: 3, title: "Stronghold", minTotalBuildingLv: 13, maxDispatches: 3, vaultScale: 2.2 },
      ],
      vaultCaps: { silver: 420, merit: 240, herbs: 12, materials: 12 },
      sites: [
        { id: "site_road", poiId: "town_road", name: "Road Post", defaultPlayerName: "Road Post", price: 320, perks: { tradeRewardBonus: 0.2, vaultCapBonus: 0.2 } },
      ],
      buildings: [
        { id: "training", name: "Training Hall", levels: [{ level: 1, silver: 120, materials: 0, days: 1, rateBonus: 0.02 }, { level: 2, silver: 240, materials: 4, days: 2, rateBonus: 0.04 }, { level: 3, silver: 420, materials: 8, days: 3, rateBonus: 0.07 }] },
        { id: "herbary", name: "Herbary", levels: [{ level: 1, silver: 110, materials: 0, days: 1, dailyHerbs: 1 }, { level: 2, silver: 220, materials: 3, days: 2, dailyHerbs: 2 }, { level: 3, silver: 380, materials: 6, days: 3, dailyHerbs: 3 }] },
        { id: "smithy", name: "Smithy", levels: [{ level: 1, silver: 120, materials: 0, days: 1, dailyMaterials: 1, dailySilver: 1 }, { level: 2, silver: 240, materials: 3, days: 2, dailyMaterials: 2, dailySilver: 2 }, { level: 3, silver: 400, materials: 7, days: 3, dailyMaterials: 3, dailySilver: 3 }] },
        { id: "escort", name: "Escort Bureau", levels: [{ level: 1, silver: 140, materials: 0, days: 1, tradeRateBonus: 0.04, tradeRewardBonus: 0.1, dailySilver: 1 }, { level: 2, silver: 280, materials: 4, days: 2, tradeRateBonus: 0.08, tradeRewardBonus: 0.2, dailySilver: 2 }, { level: 3, silver: 460, materials: 8, days: 3, tradeRateBonus: 0.12, tradeRewardBonus: 0.3, dailySilver: 3 }] },
        { id: "inn", name: "Guest Inn", levels: [{ level: 1, silver: 100, materials: 0, days: 1, maxResidents: 2, dailySilver: 0 }, { level: 2, silver: 220, materials: 3, days: 2, maxResidents: 4, dailySilver: 1 }, { level: 3, silver: 380, materials: 6, days: 3, maxResidents: 6, dailySilver: 2 }] },
        { id: "post", name: "Courier Post", levels: [{ level: 1, silver: 90, materials: 0, days: 1, remoteAccess: true, vaultCapBonus: 0.1 }, { level: 2, silver: 210, materials: 3, days: 2, remoteAccess: true, vaultCapBonus: 0.3, speedBonusDays: 1 }, { level: 3, silver: 360, materials: 6, days: 3, remoteAccess: true, vaultCapBonus: 0.6, speedBonusDays: 1 }] },
      ],
    };
  }

  /** @returns {Record<string, any>} */
  function getDispatchConfig() {
    if (pack.dispatchConfig && Array.isArray(pack.dispatchConfig.tasks)) return pack.dispatchConfig;
    return {
      config: { maxSquadSize: 3, injuryDays: 3, autoMinRate: 0.6 },
      tasks: [
        { id: "disp_patrol", category: "commission", title: "Road Patrol", durationDays: 2, recommendedTier: 0, minUnits: 1, maxUnits: 2, preferredTags: ["escort"], baseRate: 0.72, hazard: 0.03, rewards: { silver: 10, merit: 4, herbs: 0, materials: 1 } },
        { id: "disp_explore", category: "explore", title: "Valley Survey", durationDays: 3, recommendedTier: 0, minUnits: 1, maxUnits: 2, preferredTags: ["scholar"], baseRate: 0.70, hazard: 0.03, rewards: { silver: 8, merit: 4, herbs: 1, materials: 1 } },
      ],
    };
  }

  /** @returns {{ level: number, title: string, maxDispatches: number, vaultScale: number }} */
  function computeTownLevelRow() {
    const cfg = getTownConfig();
    const blds = (state.town && state.town.buildings) || {};
    const totalLv = Object.values(blds).reduce((a, b) => a + (Number(b) || 0), 0);
    let row = cfg.townLevels[0];
    for (const r of cfg.townLevels) {
      if (totalLv >= r.minTotalBuildingLv) row = r;
    }
    if (state.town && state.town.owned) state.town.level = row.level;
    return row;
  }

  /** @returns {{ silver: number, merit: number, herbs: number, materials: number }} */
  function computeVaultCaps() {
    const cfg = getTownConfig();
    const row = computeTownLevelRow();
    const site = (cfg.sites || []).find((/** @type {any} */ s) => s.id === state.town.siteId);
    const postLv = Number(state.town.buildings.post) || 0;
    const postDef = (cfg.buildings || []).find((/** @type {any} */ b) => b.id === "post");
    const postBonus = postLv > 0 && postDef && postDef.levels[postLv - 1] ? (Number(postDef.levels[postLv - 1].vaultCapBonus) || 0) : 0;
    const mult = row.vaultScale * (1 + (site && site.perks ? Number(site.perks.vaultCapBonus) || 0 : 0) + postBonus);
    return {
      silver: Math.round((cfg.vaultCaps.silver || 420) * mult),
      merit: Math.round((cfg.vaultCaps.merit || 240) * mult),
      herbs: Math.round((cfg.vaultCaps.herbs || 12) * mult),
      materials: Math.round((cfg.vaultCaps.materials || 12) * mult),
    };
  }

  /** @returns {Array<{ id: string, name: string, tier: number, tags: string[], busy: boolean, injuredUntilDay: number, available: boolean }>} */
  function listDispatchUnits() {
    const day = currentDay();
    const busySet = new Set();
    for (const a of (state.dispatch && state.dispatch.active) || []) {
      for (const uid of a.unitIds || []) busySet.add(uid);
    }
    const injuredMap = (state.dispatch && state.dispatch.injuredUntil) || {};
    /** @type {Map<string, { id: string, name: string, tier: number, tags: string[] }>} */
    const pool = new Map();
    const residents = (state.town && Array.isArray(state.town.residents)) ? state.town.residents : [];
    for (const rid of residents) {
      const npc = /** @type {any} */ (pack.npcs.find((n) => n.id === rid));
      pool.set(rid, {
        id: rid,
        name: npc && typeof npc.name === "string" ? npc.name : rid,
        tier: Math.min(tierCeiling(), npc ? Math.max(0, Number(npc.baseTier ?? npc.tier) || 0) : 0),
        tags: ["martial", "escort"],
      });
    }
    if (state.town && state.town.owned && pool.size < 2) {
      const defaults = [
        { id: "retainer_guard", name: "Town Guard", tier: Math.min(tierCeiling(), 1), tags: ["martial", "escort", "constable"] },
        { id: "retainer_steward", name: "Town Steward", tier: Math.min(tierCeiling(), 1), tags: ["merchant", "scholar", "herbal"] },
      ];
      for (const d of defaults) {
        if (!pool.has(d.id)) pool.set(d.id, d);
      }
    }
    return Array.from(pool.values()).map((u) => ({
      id: u.id,
      name: u.name,
      tier: u.tier,
      tags: u.tags,
      busy: busySet.has(u.id),
      injuredUntilDay: Number(injuredMap[u.id]) || 0,
      available: !busySet.has(u.id) && (Number(injuredMap[u.id]) || 0) <= day,
    }));
  }

  /** @param {Record<string, any>} task */
  function dispatchModifiersFor(task) {
    const cfg = getTownConfig();
    const blds = state.town.buildings || {};
    const site = (cfg.sites || []).find((/** @type {any} */ s) => s.id === state.town.siteId);
    const findLv = (/** @type {string} */ bid) => {
      const lv = Number(blds[bid]) || 0;
      const def = (cfg.buildings || []).find((/** @type {any} */ b) => b.id === bid);
      return lv > 0 && def && def.levels[lv - 1] ? def.levels[lv - 1] : null;
    };
    const trainL = findLv("training");
    const escortL = findLv("escort");
    let facilityBonus = trainL ? (Number(trainL.rateBonus) || 0) : 0;
    let siteBonus = 0;
    let rewardMultiplier = 1.0;
    if (task.category === "trade" || task.category === "commission") {
      if (escortL) {
        facilityBonus += Number(escortL.tradeRateBonus) || 0;
        rewardMultiplier += Number(escortL.tradeRewardBonus) || 0;
      }
    }
    if (site && site.perks) {
      if (task.category === "trade") rewardMultiplier += Number(site.perks.tradeRewardBonus) || 0;
      if (task.category === "samsara") siteBonus += Number(site.perks.samsaraRateBonus) || 0;
      if (task.category === "explore") rewardMultiplier += Number(site.perks.exploreRewardBonus) || 0;
    }
    return { facilityBonus, siteBonus, rewardMultiplier };
  }

  /** Advances town upgrades, daily production (capped), and active dispatches for one day. */
  function stepTownAndDispatchOneDay() {
    if (!state.town || !state.town.owned) return;
    const day = currentDay();
    const cfg = getTownConfig();
    const dispCfg = getDispatchConfig();
    const caps = computeVaultCaps();

    for (const bid of Object.keys(state.town.upgrades || {})) {
      const up = state.town.upgrades[bid];
      if (up && Number(up.completeDay) <= day) {
        state.town.buildings[bid] = Math.min(3, Number(up.targetLevel) || ((Number(state.town.buildings[bid]) || 0) + 1));
        delete state.town.upgrades[bid];
      }
    }
    computeTownLevelRow();

    const findLv = (/** @type {string} */ bid) => {
      const lv = Number(state.town.buildings[bid]) || 0;
      const def = (cfg.buildings || []).find((/** @type {any} */ b) => b.id === bid);
      return lv > 0 && def && def.levels[lv - 1] ? def.levels[lv - 1] : null;
    };
    const smithL = findLv("smithy");
    const escortL = findLv("escort");
    const innL = findLv("inn");
    const herbL = findLv("herbary");

    const addSilver = (smithL ? Number(smithL.dailySilver) || 0 : 0) + (escortL ? Number(escortL.dailySilver) || 0 : 0) + (innL ? Number(innL.dailySilver) || 0 : 0);
    const addHerbs = herbL ? Number(herbL.dailyHerbs) || 0 : 0;
    const addMats = smithL ? Number(smithL.dailyMaterials) || 0 : 0;

    state.town.vault.silver = Math.min(caps.silver, (Number(state.town.vault.silver) || 0) + addSilver);
    state.town.vault.herbs = Math.min(caps.herbs, (Number(state.town.vault.herbs) || 0) + addHerbs);
    state.town.vault.materials = Math.min(caps.materials, (Number(state.town.vault.materials) || 0) + addMats);
    state.town.lastProcessedDay = day;

    const units = listDispatchUnits();
    const stepped = stepDispatches(state.dispatch.active || [], day, rng.fork("disp:" + day), (rec) => {
      const task = (dispCfg.tasks || []).find((/** @type {any} */ t) => t.id === rec.taskId) || rec.taskSnapshot || dispCfg.tasks[0];
      const squad = (rec.unitIds || []).map((uid) => units.find((u) => u.id === uid) || { id: uid, tier: 0, tags: [] });
      return { task, squad, modifiers: dispatchModifiersFor(task) };
    });
    state.dispatch.active = stepped.remaining;
    for (const done of stepped.completed) {
      const entry = {
        instanceId: done.record.instanceId,
        taskId: done.record.taskId,
        title: done.record.title,
        category: done.record.category,
        completedDay: day,
        outcome: done.result.outcome,
        rewards: done.result.rewards,
        injuredIds: done.result.injuredIds,
      };
      state.dispatch.completed.push(entry);
      state.dispatch.history.unshift(entry);
      if (state.dispatch.history.length > 30) state.dispatch.history.length = 30;
      for (const injId of done.result.injuredIds || []) {
        state.dispatch.injuredUntil[injId] = day + (Number(dispCfg.config && dispCfg.config.injuryDays) || 3);
      }
    }

    if (state.dispatch.autoManage) {
      dispatchCollect();
      const row = computeTownLevelRow();
      const availTasks = (dispCfg.tasks || []).filter((/** @type {any} */ t) => !t.requireBuilding || (Number(state.town.buildings[t.requireBuilding]) || 0) >= 1);
      const idle = listDispatchUnits().filter((u) => !u.busy && u.injuredUntilDay <= day);
      const plan = pickAutoDispatchPlan(availTasks, idle, row.maxDispatches, state.dispatch.active.length, {
        minRate: Number(dispCfg.config && dispCfg.config.autoMinRate) || 0.6,
        getModifiers: dispatchModifiersFor,
      });
      for (const p of plan) {
        dispatchSend(p.taskId, p.unitIds);
      }
    }
  }

  /** Returns full town status, unlock eligibility, candidate sites, buildings, and vault caps. */
  function townStatus() {
    const cfg = getTownConfig();
    const row = computeTownLevelRow();
    const caps = computeVaultCaps();
    return {
      ok: true,
      owned: Boolean(state.town.owned),
      town: JSON.parse(JSON.stringify(state.town)),
      townLevelRow: row,
      vaultCaps: caps,
      silver: Number(state.silver) || 0,
      merit: Number(state.merit) || 0,
      day: currentDay(),
      sites: (cfg.sites || []).map((/** @type {any} */ s) => ({
        id: s.id,
        name: s.name,
        price: s.price,
        pros: s.pros || "",
        cons: s.cons || "",
      })),
      buildings: (cfg.buildings || []).map((/** @type {any} */ b) => {
        const lv = Number(state.town.buildings[b.id]) || 0;
        const nextDef = lv < 3 ? b.levels[lv] : null;
        return {
          id: b.id,
          name: b.name,
          level: lv,
          upgrading: Boolean(state.town.upgrades && state.town.upgrades[b.id]),
          nextCost: nextDef ? { silver: nextDef.silver, materials: nextDef.materials, days: nextDef.days } : null,
        };
      }),
    };
  }

  /**
   * Purchases a town site or upgrades a town building with full validation.
   * @param {{ action?: "buy" | "upgrade" | "toggle_auto", siteId?: string, name?: string, buildingId?: string, autoManage?: boolean }} [params]
   */
  function townUpgrade(params = {}) {
    const cfg = getTownConfig();
    const action = params.action || (params.siteId && !state.town.owned ? "buy" : "upgrade");

    if (action === "toggle_auto") {
      state.dispatch.autoManage = typeof params.autoManage === "boolean" ? params.autoManage : !state.dispatch.autoManage;
      return { ok: true, autoManage: state.dispatch.autoManage };
    }

    if (action === "buy") {
      if (state.town.owned) return { ok: false, reason: "already_owned" };
      const site = (cfg.sites || []).find((/** @type {any} */ s) => s.id === params.siteId) || cfg.sites[0];
      if (!site) return { ok: false, reason: "unknown_site" };
      const price = Number(site.price) || 280;
      if ((Number(state.silver) || 0) < price) {
        return { ok: false, reason: "insufficient_silver", required: price, silver: Number(state.silver) || 0 };
      }
      state.silver -= price;
      state.town.owned = true;
      state.town.siteId = site.id;
      state.town.name = (typeof params.name === "string" && params.name.trim()) ? params.name.trim().slice(0, 16) : (site.defaultPlayerName || site.name);
      state.town.level = 1;
      state.town.purchasedDay = currentDay();
      state.town.lastProcessedDay = currentDay();
      state.town.buildings.post = Math.max(1, Number(state.town.buildings.post) || 0);
      computeTownLevelRow();
      return { ok: true, action: "buy", siteId: site.id, name: state.town.name, silver: state.silver, town: JSON.parse(JSON.stringify(state.town)) };
    }

    if (!state.town.owned) return { ok: false, reason: "town_not_owned" };
    const bid = typeof params.buildingId === "string" ? params.buildingId : "";
    const bDef = (cfg.buildings || []).find((/** @type {any} */ b) => b.id === bid);
    if (!bid || !bDef) return { ok: false, reason: "unknown_building" };
    const curLv = Number(state.town.buildings[bid]) || 0;
    if (curLv >= 3) return { ok: false, reason: "max_level" };
    if (state.town.upgrades && state.town.upgrades[bid]) return { ok: false, reason: "already_upgrading" };
    const nextDef = bDef.levels[curLv];
    const silverCost = Number(nextDef.silver) || 0;
    const matCost = Number(nextDef.materials) || 0;
    if ((Number(state.silver) || 0) < silverCost) {
      return { ok: false, reason: "insufficient_silver", required: silverCost, silver: Number(state.silver) || 0 };
    }
    if ((Number(state.town.vault.materials) || 0) < matCost) {
      return { ok: false, reason: "insufficient_materials", required: matCost, materials: Number(state.town.vault.materials) || 0 };
    }
    state.silver -= silverCost;
    state.town.vault.materials -= matCost;
    const daysNeeded = Math.max(1, Number(nextDef.days) || 1);
    state.town.upgrades[bid] = {
      targetLevel: curLv + 1,
      startDay: currentDay(),
      completeDay: currentDay() + daysNeeded,
    };
    return {
      ok: true,
      action: "upgrade",
      buildingId: bid,
      targetLevel: curLv + 1,
      completeDay: currentDay() + daysNeeded,
      silver: state.silver,
    };
  }

  /** Lists available dispatch tasks, units, active queue, and completed queue. */
  function dispatchList() {
    const dispCfg = getDispatchConfig();
    const row = computeTownLevelRow();
    const units = listDispatchUnits();
    const tasks = (dispCfg.tasks || []).map((/** @type {any} */ t) => {
      const locked = Boolean(t.requireBuilding && (Number(state.town.buildings[t.requireBuilding]) || 0) < 1);
      return {
        id: t.id,
        category: t.category,
        title: t.title,
        durationDays: t.durationDays,
        recommendedTier: t.recommendedTier,
        minUnits: t.minUnits || 1,
        maxUnits: t.maxUnits || 3,
        rewards: t.rewards,
        locked,
      };
    });
    return {
      ok: true,
      owned: Boolean(state.town.owned),
      maxConcurrent: state.town.owned ? row.maxDispatches : 0,
      autoManage: Boolean(state.dispatch.autoManage),
      day: currentDay(),
      tasks,
      units,
      active: JSON.parse(JSON.stringify(state.dispatch.active || [])),
      completed: JSON.parse(JSON.stringify(state.dispatch.completed || [])),
    };
  }

  /**
   * Sends a squad of 1-3 units on a dispatch task.
   * @param {string} taskId
   * @param {string[]} unitIds
   */
  function dispatchSend(taskId, unitIds) {
    if (!state.town.owned) return { ok: false, reason: "town_not_owned" };
    const dispCfg = getDispatchConfig();
    const task = (dispCfg.tasks || []).find((/** @type {any} */ t) => t.id === taskId);
    if (!task) return { ok: false, reason: "unknown_task" };
    if (task.requireBuilding && (Number(state.town.buildings[task.requireBuilding]) || 0) < 1) {
      return { ok: false, reason: "building_required", buildingId: task.requireBuilding };
    }
    const row = computeTownLevelRow();
    if ((state.dispatch.active || []).length >= row.maxDispatches) {
      return { ok: false, reason: "slots_full", maxConcurrent: row.maxDispatches };
    }
    const ids = Array.isArray(unitIds) ? Array.from(new Set(unitIds.filter((id) => typeof id === "string" && id))) : [];
    const minU = Math.max(1, Number(task.minUnits) || 1);
    const maxU = Math.min(3, Math.max(minU, Number(task.maxUnits) || 3));
    if (ids.length < minU || ids.length > maxU) {
      return { ok: false, reason: "invalid_squad_size", minUnits: minU, maxUnits: maxU };
    }
    const units = listDispatchUnits();
    const squad = [];
    for (const uid of ids) {
      const u = units.find((x) => x.id === uid);
      if (!u) return { ok: false, reason: "unknown_unit", unitId: uid };
      if (!u.available) return { ok: false, reason: "unit_unavailable", unitId: uid };
      squad.push(u);
    }
    const mods = dispatchModifiersFor(task);
    const calc = calculateSuccessRate(task, squad, mods);
    const postLv = Number(state.town.buildings.post) || 0;
    const dur = postLv >= 2 && Number(task.durationDays) >= 4 ? Number(task.durationDays) - 1 : Number(task.durationDays);
    const rec = {
      instanceId: "disp_" + currentDay() + "_" + (state.dispatch.totalCompleted + state.dispatch.active.length + 1),
      taskId: task.id,
      category: task.category,
      title: task.title,
      unitIds: ids,
      startDay: currentDay(),
      endDay: currentDay() + Math.max(1, dur),
      rate: calc.rate,
    };
    state.dispatch.active.push(rec);
    return { ok: true, record: rec, ratePct: calc.pct };
  }

  /** Collects all completed dispatch rewards and town vault production. */
  function dispatchCollect() {
    if (!state.town.owned) return { ok: false, reason: "town_not_owned" };
    let silver = Number(state.town.vault.silver) || 0;
    let merit = Number(state.town.vault.merit) || 0;
    let herbs = Number(state.town.vault.herbs) || 0;
    const materialsKept = Number(state.town.vault.materials) || 0;
    let completedCount = 0;

    state.town.vault.silver = 0;
    state.town.vault.merit = 0;
    state.town.vault.herbs = 0;

    const done = state.dispatch.completed || [];
    for (const entry of done) {
      completedCount += 1;
      const r = entry.rewards || {};
      silver += Number(r.silver) || 0;
      merit += Number(r.merit) || 0;
      herbs += Number(r.herbs) || 0;
      state.town.vault.materials = (Number(state.town.vault.materials) || 0) + (Number(r.materials) || 0);
    }
    state.dispatch.completed = [];
    state.dispatch.totalCompleted = (Number(state.dispatch.totalCompleted) || 0) + completedCount;
    state.dispatch.totalSilver = (Number(state.dispatch.totalSilver) || 0) + silver;
    state.dispatch.totalMerit = (Number(state.dispatch.totalMerit) || 0) + merit;

    state.silver = (Number(state.silver) || 0) + silver;
    state.merit = (Number(state.merit) || 0) + merit;
    return {
      ok: true,
      collected: { silver, merit, herbs, materialsInVault: state.town.vault.materials, materialsAdded: state.town.vault.materials - materialsKept, completedCount },
      silver: state.silver,
      merit: state.merit,
    };
  }
  /**
   * Advances the simulation clock by N days and triggers onDayPass + NPC roaming.
   * @param {number} [days]
   */
  function advanceDay(days = 1) {
    const delta = Math.max(1, Math.floor(Number(days) || 1));
    const prevDay = currentDay();
    for (let i = 0; i < delta; i++) {
      state.day = currentDay() + 1;
      if (state.calendar && typeof state.calendar === "object") {
        state.calendar.day = (Number(state.calendar.day) || 1) + 1;
      }
      stepNpcRoaming(
        state,
        { nodes: pack.nodes, npcs: pack.npcs },
        tierCeiling(),
        rng.fork("roam:" + state.day),
        { day: state.day }
      );
      stepTownAndDispatchOneDay();
      plugins.runHook("onDayPass", { prevDay: state.day - 1, nextDay: state.day, deltaDays: 1, state });
    }
    return { ok: true, prevDay, nextDay: state.day, deltaDays: delta };
  }

  /** @returns {Record<string, any>} */
  function getState() {
    state.questEngine = questEngine.serialize();
    state.acceptedQuests = questEngine.getActive().map((q) => q.id);
    return JSON.parse(JSON.stringify(state));
  }

  /** Lists available actions from the current node. */
  function listActions() {
    const node = nodeById.get(state.currentPoiId) || pack.nodes[0];
    const neighbors = node && Array.isArray(node.neighbors) && node.neighbors.length > 0
      ? node.neighbors.slice()
      : pack.nodes.filter((n) => n.id !== node.id).slice(0, 4).map((n) => n.id);
    return {
      nodeId: node.id,
      nodeName: node.name,
      neighbors,
      pendingEvent: pendingEvent ? { id: pendingEvent.id, title: pendingEvent.title, options: pendingEvent.options.map((o) => o.label) } : null,
      activeQuests: questEngine.getActive(),
      availableQuests: pack.quests
        .filter((q) => !questEngine.getActive().some((a) => a.id === q.id) && (q.repeatable || !questEngine.getCompleted().includes(q.id)))
        .map((q) => ({ id: q.id, title: q.title, action: q.action })),
      tradeGoods: pack.goods.map((g) => ({
        id: g.id,
        name: g.name,
        price: getPrice(g.id, node.id),
        owned: Number(state.tradeCargo[g.id]) || 0,
      })),
      sparringTargets: ["foe_bandit", "foe_disciple"],
      canCultivate: true,
    };
  }

  /**
   * Computes a deterministic node-specific market price for a trade good.
   * @param {string} goodId
   * @param {string} nodeId
   * @returns {number}
   */
  function getPrice(goodId, nodeId) {
    const good = goodById.get(goodId);
    if (!good) return 0;
    const localRng = createRng(goodId + "@" + nodeId + ":" + Math.floor(currentDay() / 5));
    const factor = 0.8 + localRng.next() * 0.45;
    return Math.max(1, Math.round(good.basePrice * factor));
  }

  /**
   * Travels to a destination node.
   * @param {string} targetId
   */
  function travel(targetId) {
    const dest = nodeById.get(targetId);
    if (!dest) return { ok: false, reason: "unknown_node" };
    const from = state.currentPoiId;
    if (from === targetId) return { ok: false, reason: "already_there" };
    state.currentPoiId = targetId;
    advanceDay(1);
    plugins.runHook("onTravel", { fromPoiId: from, toPoiId: targetId, daysElapsed: 1, state });
    plugins.runHook("onEnterPoi", { poiId: targetId, mode: "headless", state });
    // Auto-progress matching deliver quests upon arrival.
    for (const activeQ of questEngine.getActive()) {
      const def = questEngine.getDefinition(activeQ.id);
      if (def && def.action === "deliver" && def.targetId === targetId) {
        questEngine.recordProgress(activeQ.id, { targetId, matched: true });
      }
    }
    pendingEvent = pack.events.length ? pack.events[rng.int(0, pack.events.length - 1)] : null;
    return { ok: true, from, to: targetId, day: currentDay() };
  }

  /**
   * Resolves the current pending event by choosing an option index.
   * @param {number} optionIdx
   */
  function chooseEvent(optionIdx) {
    if (!pendingEvent) return { ok: false, reason: "no_pending_event" };
    const idx = Math.floor(Number(optionIdx));
    const opt = pendingEvent.options[idx];
    if (!opt) return { ok: false, reason: "invalid_option" };
    if (opt.silverDelta) state.silver = Math.max(0, (Number(state.silver) || 0) + opt.silverDelta);
    if (opt.meritDelta) state.merit = Math.max(0, (Number(state.merit) || 0) + opt.meritDelta);
    if (opt.karmaDelta) state.karma = Math.max(0, Math.min(100, (Number(state.karma) || 0) + opt.karmaDelta));
    if (opt.hpDelta) state.outerHp = Math.max(1, Math.min(100, (Number(state.outerHp) || 100) + opt.hpDelta));
    const resolved = pendingEvent;
    pendingEvent = null;
    return { ok: true, eventId: resolved.id, choice: opt.label, silver: state.silver, merit: state.merit };
  }

  /**
   * Executes a quest lifecycle action.
   * @param {"accept" | "progress" | "complete" | "fail" | "abandon" | "list"} action
   * @param {string} [questId]
   * @param {Record<string, any>} [payload]
   */
  function quest(action, questId, payload = {}) {
    if (action === "list") {
      return { ok: true, active: questEngine.getActive(), completed: questEngine.getCompleted(), failed: questEngine.getFailed() };
    }
    if (!questId) return { ok: false, reason: "missing_quest_id" };
    if (action === "accept") {
      const res = questEngine.accept(questId, currentDay());
      state.questEngine = questEngine.serialize();
      state.acceptedQuests = questEngine.getActive().map((q) => q.id);
      return res;
    }
    if (action === "progress") {
      const res = questEngine.recordProgress(questId, payload);
      state.questEngine = questEngine.serialize();
      return res;
    }
    if (action === "complete") {
      const res = questEngine.complete(questId, { day: currentDay(), force: Boolean(payload.force) });
      if (res.ok && res.rewards) {
        if (res.rewards.silver) state.silver = (Number(state.silver) || 0) + Number(res.rewards.silver);
        if (res.rewards.merit) state.merit = (Number(state.merit) || 0) + Number(res.rewards.merit);
        state.missionHistory[questId] = { completedDay: currentDay() };
      }
      state.questEngine = questEngine.serialize();
      state.acceptedQuests = questEngine.getActive().map((q) => q.id);
      return res;
    }
    if (action === "fail") {
      const res = questEngine.fail(questId, { day: currentDay(), reason: payload.reason });
      state.questEngine = questEngine.serialize();
      state.acceptedQuests = questEngine.getActive().map((q) => q.id);
      return res;
    }
    if (action === "abandon") {
      const res = questEngine.abandon(questId);
      state.questEngine = questEngine.serialize();
      state.acceptedQuests = questEngine.getActive().map((q) => q.id);
      return res;
    }
    return { ok: false, reason: "unsupported_action" };
  }

  /**
   * Buys or sells a trade good at the current node.
   * @param {"buy" | "sell"} action
   * @param {string} itemId
   * @param {number} [qty]
   */
  function trade(action, itemId, qty = 1) {
    const count = Math.floor(Number(qty));
    if (!Number.isFinite(count) || count <= 0) return { ok: false, reason: "invalid_qty" };
    if (!goodById.has(itemId)) return { ok: false, reason: "unknown_good" };
    const unitPrice = getPrice(itemId, state.currentPoiId);
    const total = unitPrice * count;

    if (action === "buy") {
      if ((Number(state.silver) || 0) < total) return { ok: false, reason: "insufficient_silver", required: total };
      state.silver -= total;
      state.tradeCargo[itemId] = (Number(state.tradeCargo[itemId]) || 0) + count;
      for (const activeQ of questEngine.getActive()) {
        const def = questEngine.getDefinition(activeQ.id);
        if (def && def.action === "procure" && def.targetId === itemId) {
          questEngine.recordProgress(activeQ.id, { targetId: itemId, delta: count });
        }
      }
      return { ok: true, action, itemId, qty: count, unitPrice, total, silver: state.silver, owned: state.tradeCargo[itemId] };
    }
    if (action === "sell") {
      const owned = Number(state.tradeCargo[itemId]) || 0;
      if (owned < count) return { ok: false, reason: "insufficient_stock", owned };
      state.tradeCargo[itemId] = owned - count;
      if (state.tradeCargo[itemId] === 0) delete state.tradeCargo[itemId];
      state.silver += total;
      return { ok: true, action, itemId, qty: count, unitPrice, total, silver: state.silver, owned: owned - count };
    }
    return { ok: false, reason: "invalid_trade_action" };
  }

  /**
   * Equips an item currently held in inventory.
   * @param {string} itemId
   */
  function equip(itemId) {
    if (!Array.isArray(state.inventory)) state.inventory = [];
    const entry = state.inventory.find((/** @type {any} */ it) => it && it.id === itemId && (Number(it.qty) || 1) > 0);
    if (!entry) return { ok: false, reason: "item_not_owned" };
    const slot = typeof entry.slot === "string"
      ? entry.slot
      : (itemId.startsWith("armor:") ? "armor" : (itemId.startsWith("accessory:") ? "accessory" : "weapon"));
    if (!state.equipment || typeof state.equipment !== "object") state.equipment = {};
    state.equipment[slot] = itemId;
    return { ok: true, slot, itemId };
  }

  /**
   * Cultivates a martial/skill art, increasing its level and advancing 1 day.
   * @param {string} artId
   */
  function cultivate(artId) {
    if (typeof artId !== "string" || !artId.trim()) return { ok: false, reason: "invalid_art" };
    if (!state.arts || typeof state.arts !== "object") state.arts = {};
    const prev = Math.max(0, Math.floor(Number(state.arts[artId]) || 0));
    state.arts[artId] = prev + 1;
    state.innerHp = Math.min(100, (Number(state.innerHp) || 100) + 10);
    advanceDay(1);
    return { ok: true, artId, level: state.arts[artId], day: currentDay() };
  }

  /**
   * Runs a deterministic simulated combat encounter.
   * @param {string} targetId
   * @param {{ difficulty?: number, spar?: boolean }} [opts]
   */
  function battle(targetId, opts = {}) {
    const difficulty = Math.max(1, Number(opts.difficulty) || 1);
    const artPower = Object.values(state.arts || {}).reduce((acc, lv) => acc + Math.max(0, Number(lv) || 0) * 6, 0);
    const equipBonus = (state.equipment?.weapon ? 12 : 0) + (state.equipment?.armor ? 8 : 0);
    const swornCount = Object.values(state.relations || {}).filter(
      (r) => r && r.bond === "sworn" && Array.isArray(state.partyIds) && state.partyIds.includes(r.id)
    ).length;
    const swornMul = 1 + Math.min(0.12, swornCount * 0.04);

    let playerHp = Math.max(10, Math.round((Number(state.outerHp) || 100) * swornMul));
    let foeHp = Math.round(55 * difficulty);
    const playerAtk = Math.round((16 + artPower + equipBonus) * swornMul);
    const foeAtk = Math.round(11 * difficulty);

    plugins.runHook("onBattleStart", { targetId, opts, state });
    let rounds = 0;
    while (playerHp > 0 && foeHp > 0 && rounds < 30) {
      rounds += 1;
      foeHp -= Math.max(1, Math.round(playerAtk * rng.float(0.85, 1.15)));
      if (foeHp <= 0) break;
      playerHp -= Math.max(1, Math.round(foeAtk * rng.float(0.8, 1.1)));
    }
    const winner = foeHp <= 0 ? "left" : "right";
    const loot = winner === "left" ? { silver: opts.spar ? 0 : 18 * difficulty, merit: opts.spar ? 5 : 20 * difficulty } : { silver: 0, merit: 0 };
    if (winner === "left") {
      state.combatWins = (Number(state.combatWins) || 0) + 1;
      state.silver = (Number(state.silver) || 0) + loot.silver;
      state.merit = (Number(state.merit) || 0) + loot.merit;
      for (const activeQ of questEngine.getActive()) {
        const def = questEngine.getDefinition(activeQ.id);
        if (def && def.action === "hunt" && (!def.targetId || def.targetId === targetId)) {
          questEngine.recordProgress(activeQ.id, { targetId, delta: 1 });
        }
      }
    }
    if (!opts.spar) {
      state.outerHp = Math.max(1, Math.min(100, playerHp));
    }
    plugins.runHook("onBattleEnd", { targetId, winner, rounds, loot, state });
    return { ok: true, targetId, winner, rounds, loot, outerHp: state.outerHp };
  }

  /**
   * Exports a schema-v3 save snapshot fully interoperable with the web client.
   * @returns {Record<string, any>}
   */
  function save() {
    state.questEngine = questEngine.serialize();
    state.acceptedQuests = questEngine.getActive().map((q) => q.id);
    return migrateSavePayload(state);
  }

  /**
   * Loads a save snapshot (from either headless or web client) via schema migration.
   * @param {unknown} snapshot
   * @returns {Record<string, any>}
   */
  function load(snapshot) {
    state = migrateSavePayload(snapshot);
    if (state.questEngine) {
      questEngine.hydrate(state.questEngine);
    }
    return getState();
  }

  return {
    bus,
    plugins,
    questEngine,
    getState,
    listActions,
    travel,
    chooseEvent,
    quest,
    trade,
    equip,
    cultivate,
    battle,
    advanceDay,
    townStatus,
    townUpgrade,
    dispatchList,
    dispatchSend,
    dispatchCollect,
    save,
    load,
  };
}
