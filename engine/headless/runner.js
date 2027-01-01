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

  return {
    nodes,
    goods,
    npcs,
    quests,
    events,
    defaultStartNodeId,
    defaultScenarioId,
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
    save,
    load,
  };
}
