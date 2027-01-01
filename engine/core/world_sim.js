// @ts-check
/**
 * Generic daily NPC roaming and off-screen progression simulator.
 * Domain-neutral: content packs provide the node graph, actor pool, and tier ceiling.
 * @module engine/core/world_sim
 */

import { createRng } from "./rng.js";

/**
 * @typedef {Object} SimNode
 * @property {string} id
 * @property {string[]} [neighbors]
 * @property {string} [region]
 * @property {boolean} [safe]
 */

/**
 * @typedef {Object} SimActor
 * @property {string} id
 * @property {string} homeNodeId
 * @property {number} tier
 * @property {number} [maxTier]
 * @property {boolean} [locked] - Fixed high-tier or stationary actor excluded from roaming/growth.
 * @property {boolean} [mobile] - Defaults to true unless explicitly false.
 */

/**
 * @typedef {Object} WorldGraphInput
 * @property {SimNode[]} nodes
 * @property {SimActor[]} npcs
 */

/**
 * @typedef {Object} NpcRoamEntry
 * @property {string} nodeId
 * @property {number} tier
 * @property {number} exp
 * @property {number} lastDay
 * @property {boolean} pinned
 */

/**
 * @typedef {Object} RoamStepOptions
 * @property {number} [day]
 * @property {number} [moveChance]
 * @property {number} [trainChance]
 * @property {Record<string, string>} [convergeMap]
 */

/**
 * @typedef {Object} RoamStepResult
 * @property {number} day
 * @property {number} ceilingTier
 * @property {Array<{ id: string, from: string, to: string }>} moved
 * @property {Array<{ id: string, tier: number, exp: number }>} trained
 * @property {Array<{ id: string, to: string }>} converged
 * @property {Record<string, NpcRoamEntry>} npcRoam
 */

/**
 * Builds an adjacency lookup map for a world graph.
 * @param {SimNode[]} nodes
 * @returns {{ byId: Map<string, SimNode>, neighborsOf: Map<string, string[]> }}
 */
function buildAdjacency(nodes) {
  /** @type {Map<string, SimNode>} */
  const byId = new Map();
  /** @type {Map<string, Set<string>>} */
  const adj = new Map();
  /** @type {Map<string, string[]>} */
  const byRegion = new Map();

  for (const node of nodes || []) {
    if (!node || typeof node.id !== "string" || !node.id) continue;
    byId.set(node.id, node);
    adj.set(node.id, new Set());
    if (node.region) {
      const list = byRegion.get(node.region) || [];
      list.push(node.id);
      byRegion.set(node.region, list);
    }
  }

  for (const node of byId.values()) {
    const set = adj.get(node.id);
    if (!set) continue;
    for (const nb of node.neighbors || []) {
      if (byId.has(nb) && nb !== node.id) {
        set.add(nb);
        const rev = adj.get(nb);
        if (rev) rev.add(node.id);
      }
    }
  }

  /** @type {Map<string, string[]>} */
  const neighborsOf = new Map();
  for (const [id, set] of adj.entries()) {
    if (set.size > 0) {
      neighborsOf.set(id, Array.from(set).sort());
    } else {
      const node = byId.get(id);
      const regionPeers = node && node.region
        ? (byRegion.get(node.region) || []).filter((peer) => peer !== id).sort()
        : [];
      neighborsOf.set(id, regionPeers);
    }
  }

  return { byId, neighborsOf };
}

/**
 * Immediately converges specific actors to target nodes (e.g., on story stage transitions).
 * @param {Record<string, any>} state
 * @param {Record<string, string>} targetAssignments
 * @param {number} [day]
 * @returns {Array<{ id: string, to: string }>}
 */
export function convergeNpcs(state, targetAssignments, day) {
  if (!state || typeof state !== "object" || !targetAssignments || typeof targetAssignments !== "object") {
    return [];
  }
  if (!state.npcRoam || typeof state.npcRoam !== "object") {
    state.npcRoam = {};
  }
  const currentDay = Number.isFinite(Number(day)) ? Math.floor(Number(day)) : Math.max(1, Math.floor(Number(state.day) || 1));
  /** @type {Array<{ id: string, to: string }>} */
  const converged = [];
  for (const [actorId, targetNodeId] of Object.entries(targetAssignments)) {
    if (typeof targetNodeId !== "string" || !targetNodeId) continue;
    const prev = state.npcRoam[actorId];
    state.npcRoam[actorId] = {
      nodeId: targetNodeId,
      tier: prev && Number.isFinite(Number(prev.tier)) ? Math.floor(Number(prev.tier)) : 0,
      exp: prev && Number.isFinite(Number(prev.exp)) ? Math.floor(Number(prev.exp)) : 0,
      lastDay: currentDay,
      pinned: true,
    };
    converged.push({ id: actorId, to: targetNodeId });
  }
  return converged;
}

/**
 * Advances off-screen NPC roaming and sparring progression by one day.
 * Guarantees that non-locked NPCs never exceed ceilingTier.
 * @param {Record<string, any>} state
 * @param {WorldGraphInput} worldGraph
 * @param {number} ceilingTier
 * @param {import("./rng.js").SeededRng} [rng]
 * @param {RoamStepOptions} [options]
 * @returns {RoamStepResult}
 */
export function stepNpcRoaming(state, worldGraph, ceilingTier, rng, options = {}) {
  const safeCeiling = Math.max(0, Math.floor(Number(ceilingTier) || 0));
  const day = Number.isFinite(Number(options.day))
    ? Math.floor(Number(options.day))
    : Math.max(1, Math.floor(Number(state?.day) || 1));
  const moveChance = options.moveChance === undefined ? 0.35 : Math.max(0, Math.min(1, Number(options.moveChance)));
  const trainChance = options.trainChance === undefined ? 0.28 : Math.max(0, Math.min(1, Number(options.trainChance)));
  const prng = rng || createRng(day * 2654435761);

  const { byId, neighborsOf } = buildAdjacency((worldGraph && worldGraph.nodes) || []);
  const partySet = new Set(Array.isArray(state?.partyIds) ? state.partyIds : []);
  const convergeMap = options.convergeMap || (state && state.pinnedNpcs && typeof state.pinnedNpcs === "object" ? state.pinnedNpcs : {});

  /** @type {Record<string, NpcRoamEntry>} */
  const prevRoam = state && state.npcRoam && typeof state.npcRoam === "object" ? state.npcRoam : {};
  /** @type {Record<string, NpcRoamEntry>} */
  const nextRoam = {};
  for (const [k, v] of Object.entries(prevRoam)) {
    if (v && typeof v === "object") {
      nextRoam[k] = {
        nodeId: typeof v.nodeId === "string" ? v.nodeId : "",
        tier: Math.max(0, Math.floor(Number(v.tier) || 0)),
        exp: Math.max(0, Math.floor(Number(v.exp) || 0)),
        lastDay: Math.max(0, Math.floor(Number(v.lastDay) || 0)),
        pinned: Boolean(v.pinned),
      };
    }
  }

  /** @type {Array<{ id: string, from: string, to: string }>} */
  const moved = [];
  /** @type {Array<{ id: string, tier: number, exp: number }>} */
  const trained = [];
  /** @type {Array<{ id: string, to: string }>} */
  const converged = [];

  const actors = Array.isArray(worldGraph?.npcs) ? worldGraph.npcs : [];
  for (const actor of actors) {
    if (!actor || typeof actor.id !== "string" || !actor.id) continue;
    const baseTier = Math.max(0, Math.floor(Number(actor.tier) || 0));
    const maxAllowed = actor.locked
      ? baseTier
      : Math.min(safeCeiling, actor.maxTier !== undefined ? Math.max(0, Math.floor(Number(actor.maxTier))) : safeCeiling);

    const existing = nextRoam[actor.id];
    const startNode = existing && byId.has(existing.nodeId)
      ? existing.nodeId
      : (byId.has(actor.homeNodeId) ? actor.homeNodeId : (byId.keys().next().value || ""));
    const currentTier = actor.locked
      ? baseTier
      : Math.min(maxAllowed, existing ? existing.tier : Math.min(baseTier, maxAllowed));

    /** @type {NpcRoamEntry} */
    const entry = {
      nodeId: startNode,
      tier: currentTier,
      exp: existing ? existing.exp : 0,
      lastDay: day,
      pinned: false,
    };

    // Actors currently in the player's party follow the player rather than roaming independently.
    if (partySet.has(actor.id)) {
      if (typeof state?.currentPoiId === "string" && byId.has(state.currentPoiId)) {
        entry.nodeId = state.currentPoiId;
      }
      nextRoam[actor.id] = entry;
      continue;
    }

    // Story-driven convergence pins key actors to their required plot node.
    const pinnedTarget = convergeMap[actor.id];
    if (typeof pinnedTarget === "string" && byId.has(pinnedTarget)) {
      if (entry.nodeId !== pinnedTarget) {
        converged.push({ id: actor.id, to: pinnedTarget });
      }
      entry.nodeId = pinnedTarget;
      entry.pinned = true;
      nextRoam[actor.id] = entry;
      continue;
    }

    // Roaming step for mobile, non-locked actors.
    if (!actor.locked && actor.mobile !== false && entry.nodeId) {
      const neighbors = neighborsOf.get(entry.nodeId) || [];
      if (neighbors.length > 0 && prng.chance(moveChance)) {
        const dest = prng.pick(neighbors);
        if (dest && dest !== entry.nodeId) {
          moved.push({ id: actor.id, from: entry.nodeId, to: dest });
          entry.nodeId = dest;
        }
      }
    }

    // Off-screen training / sparring progression, strictly bounded by ceilingTier.
    if (!actor.locked && entry.tier < maxAllowed && prng.chance(trainChance)) {
      entry.exp += prng.int(15, 35);
      while (entry.exp >= 100 && entry.tier < maxAllowed) {
        entry.exp -= 100;
        entry.tier += 1;
      }
      if (entry.tier >= maxAllowed) {
        entry.exp = Math.min(entry.exp, 99);
      }
      trained.push({ id: actor.id, tier: entry.tier, exp: entry.exp });
    }

    nextRoam[actor.id] = entry;
  }

  if (state && typeof state === "object") {
    state.npcRoam = nextRoam;
  }

  return {
    day,
    ceilingTier: safeCeiling,
    moved,
    trained,
    converged,
    npcRoam: nextRoam,
  };
}
