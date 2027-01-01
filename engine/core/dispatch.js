// @ts-check
/**
 * Generic deterministic mission dispatch calculator and resolver.
 * Domain-neutral: contains no game-specific proper nouns or external asset paths.
 * @module engine/core/dispatch
 */

import { createRng } from "./rng.js";

/**
 * @typedef {"great" | "success" | "fail" | "injured"} DispatchOutcome
 */

/**
 * @typedef {Object} DispatchUnit
 * @property {string} id
 * @property {string} [name]
 * @property {number} tier - Numeric progression tier (0..6).
 * @property {string[]} [tags] - Role, profession, or affinity tags.
 * @property {number} [power] - Optional numeric power rating.
 */

/**
 * @typedef {Object} DispatchTaskDef
 * @property {string} id
 * @property {string} [category]
 * @property {string} [title]
 * @property {number} durationDays
 * @property {number} recommendedTier
 * @property {number} [minUnits]
 * @property {number} [maxUnits]
 * @property {string[]} [preferredTags]
 * @property {number} [baseRate]
 * @property {number} [hazard]
 * @property {{ silver?: number, merit?: number, herbs?: number, materials?: number }} [rewards]
 */

/**
 * @typedef {Object} DispatchModifiers
 * @property {number} [facilityBonus] - Flat rate bonus from settlement upgrades (e.g. 0.08).
 * @property {number} [siteBonus] - Flat rate bonus from site perks.
 * @property {number} [professionBonus] - Flat rate bonus from player professions.
 * @property {number} [hazardPenalty] - Rate penalty from regional danger or weather.
 * @property {number} [rewardMultiplier] - Multiplier applied to silver/material rewards.
 */

/**
 * @typedef {Object} SuccessRateResult
 * @property {number} rate - Clamped probability in [0.12, 0.96].
 * @property {number} pct - Integer percentage 12..96.
 * @property {{ base: number, tierDelta: number, sizeBonus: number, tagBonus: number, extraBonus: number, hazardPenalty: number }} breakdown
 */

/**
 * @typedef {Object} ActiveDispatchRecord
 * @property {string} instanceId
 * @property {string} taskId
 * @property {string} category
 * @property {string} title
 * @property {string[]} unitIds
 * @property {number} startDay
 * @property {number} endDay
 * @property {number} rate
 * @property {DispatchTaskDef} [taskSnapshot]
 * @property {DispatchModifiers} [modifiers]
 */

/**
 * @typedef {Object} ResolvedDispatchResult
 * @property {DispatchOutcome} outcome
 * @property {number} rate
 * @property {number} roll
 * @property {number} rewardScale
 * @property {string[]} injuredIds
 * @property {{ silver: number, merit: number, herbs: number, materials: number }} rewards
 */

/**
 * Clamps a numeric value to [min, max].
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Calculates deterministic success probability for a squad assigned to a dispatch task.
 * @param {DispatchTaskDef} task
 * @param {DispatchUnit[]} squad
 * @param {DispatchModifiers} [modifiers]
 * @returns {SuccessRateResult}
 */
export function calculateSuccessRate(task, squad, modifiers = {}) {
  const units = Array.isArray(squad) ? squad.filter(Boolean) : [];
  if (!task || units.length === 0) {
    return {
      rate: 0.12,
      pct: 12,
      breakdown: { base: 0.12, tierDelta: 0, sizeBonus: 0, tagBonus: 0, extraBonus: 0, hazardPenalty: 0 },
    };
  }

  const base = Number.isFinite(Number(task.baseRate)) ? Number(task.baseRate) : 0.62;
  const recTier = Math.max(0, Number(task.recommendedTier) || 0);
  const avgTier = units.reduce((acc, u) => acc + Math.max(0, Number(u.tier) || 0), 0) / units.length;
  const tierDelta = clamp((avgTier - recTier) * 0.14, -0.32, 0.24);

  const maxSlots = Math.max(1, Math.min(3, Math.floor(Number(task.maxUnits) || 3)));
  const sizeBonus = clamp((Math.min(units.length, maxSlots) - 1) * 0.08, 0, 0.16);

  const prefTags = Array.isArray(task.preferredTags) ? task.preferredTags : [];
  let matchedTagCount = 0;
  if (prefTags.length > 0) {
    const tagSet = new Set();
    for (const u of units) {
      if (Array.isArray(u.tags)) {
        for (const t of u.tags) tagSet.add(t);
      }
    }
    for (const pt of prefTags) {
      if (tagSet.has(pt)) matchedTagCount += 1;
    }
  }
  const tagBonus = clamp(matchedTagCount * 0.06, 0, 0.14);

  const extraBonus =
    (Number(modifiers.facilityBonus) || 0) +
    (Number(modifiers.siteBonus) || 0) +
    (Number(modifiers.professionBonus) || 0);
  const hazardPenalty =
    Math.max(0, Number(task.hazard) || 0) +
    Math.max(0, Number(modifiers.hazardPenalty) || 0);

  const rate = clamp(base + tierDelta + sizeBonus + tagBonus + extraBonus - hazardPenalty, 0.12, 0.96);
  return {
    rate: Math.round(rate * 1000) / 1000,
    pct: Math.round(rate * 100),
    breakdown: {
      base: Math.round(base * 1000) / 1000,
      tierDelta: Math.round(tierDelta * 1000) / 1000,
      sizeBonus: Math.round(sizeBonus * 1000) / 1000,
      tagBonus: Math.round(tagBonus * 1000) / 1000,
      extraBonus: Math.round(extraBonus * 1000) / 1000,
      hazardPenalty: Math.round(hazardPenalty * 1000) / 1000,
    },
  };
}

/**
 * Resolves a completed dispatch task deterministically using the supplied RNG.
 * Supports 4 outcomes: great, success, fail, injured (no permanent death).
 * @param {DispatchTaskDef} task
 * @param {DispatchUnit[]} squad
 * @param {import("./rng.js").SeededRng | number} rngOrSeed
 * @param {DispatchModifiers} [modifiers]
 * @returns {ResolvedDispatchResult}
 */
export function resolveDispatch(task, squad, rngOrSeed, modifiers = {}) {
  const rng = typeof rngOrSeed === "number" ? createRng(rngOrSeed) : (rngOrSeed || createRng(1));
  const calc = calculateSuccessRate(task, squad, modifiers);
  const roll = rng.next();

  /** @type {DispatchOutcome} */
  let outcome = "success";
  let rewardScale = 1.0;
  /** @type {string[]} */
  const injuredIds = [];

  if (roll < calc.rate * 0.28) {
    outcome = "great";
    rewardScale = 1.35;
  } else if (roll < calc.rate) {
    outcome = "success";
    rewardScale = 1.0;
  } else if (roll < calc.rate + (1 - calc.rate) * 0.68) {
    outcome = "fail";
    rewardScale = 0.25;
  } else {
    outcome = "injured";
    rewardScale = 0.15;
    if (Array.isArray(squad) && squad.length > 0) {
      const idx = Math.floor(rng.next() * squad.length) % squad.length;
      const picked = squad[idx];
      if (picked && picked.id) injuredIds.push(picked.id);
    }
  }

  const mult = Number.isFinite(Number(modifiers.rewardMultiplier))
    ? Math.max(0.2, Number(modifiers.rewardMultiplier))
    : 1.0;
  const baseRew = (task && task.rewards) || {};
  const rewards = {
    silver: Math.max(0, Math.round((Number(baseRew.silver) || 0) * rewardScale * mult)),
    merit: Math.max(0, Math.round((Number(baseRew.merit) || 0) * rewardScale)),
    herbs: Math.max(0, Math.round((Number(baseRew.herbs) || 0) * rewardScale)),
    materials: Math.max(0, Math.round((Number(baseRew.materials) || 0) * rewardScale * mult)),
  };

  return {
    outcome,
    rate: calc.rate,
    roll: Math.round(roll * 10000) / 10000,
    rewardScale,
    injuredIds,
    rewards,
  };
}

/**
 * Selects an automatic dispatch assignment plan prioritizing highest success rate.
 * Pure & deterministic so both AI-managed mode and headless tests get predictable results.
 * @param {DispatchTaskDef[]} tasks
 * @param {DispatchUnit[]} idleUnits
 * @param {number} maxConcurrent
 * @param {number} currentActiveCount
 * @param {{ minRate?: number, getModifiers?: (task: DispatchTaskDef) => DispatchModifiers }} [opts]
 * @returns {Array<{ taskId: string, unitIds: string[], rate: number }>}
 */
export function pickAutoDispatchPlan(tasks, idleUnits, maxConcurrent, currentActiveCount, opts = {}) {
  const slotsLeft = Math.max(0, Math.floor(Number(maxConcurrent) || 0) - Math.floor(Number(currentActiveCount) || 0));
  if (slotsLeft <= 0 || !Array.isArray(tasks) || tasks.length === 0 || !Array.isArray(idleUnits) || idleUnits.length === 0) {
    return [];
  }

  const minRate = Number.isFinite(Number(opts.minRate)) ? Number(opts.minRate) : 0.60;
  const pool = idleUnits.slice().sort((a, b) => (Number(b.tier) || 0) - (Number(a.tier) || 0));
  const usedUnits = new Set();
  const usedTasks = new Set();
  /** @type {Array<{ taskId: string, unitIds: string[], rate: number }>} */
  const plan = [];

  for (let slot = 0; slot < slotsLeft; slot += 1) {
    const remainingUnits = pool.filter((u) => !usedUnits.has(u.id));
    if (remainingUnits.length === 0) break;

    /** @type {{ taskId: string, unitIds: string[], rate: number, score: number } | null} */
    let best = null;

    for (const task of tasks) {
      if (!task || !task.id || usedTasks.has(task.id)) continue;
      const mods = typeof opts.getModifiers === "function" ? opts.getModifiers(task) : {};
      const maxSize = Math.min(remainingUnits.length, Math.max(1, Math.min(3, Number(task.maxUnits) || 2)));
      const desiredSize = Math.min(maxSize, slotsLeft - slot > 1 && remainingUnits.length >= 2 ? Math.min(2, Math.floor(remainingUnits.length / (slotsLeft - slot)) || 1) : Math.min(2, maxSize));
      const squad = remainingUnits.slice(0, Math.max(1, desiredSize));
      const calc = calculateSuccessRate(task, squad, mods);
      if (calc.rate < minRate && best) continue;

      const rew = task.rewards || {};
      const dailyValue = ((Number(rew.silver) || 0) + (Number(rew.merit) || 0) * 1.4 + (Number(rew.materials) || 0) * 8) / Math.max(1, Number(task.durationDays) || 1);
      const score = calc.rate * 100 + Math.min(25, dailyValue * 0.25);

      if (!best || calc.rate > best.rate + 0.03 || (Math.abs(calc.rate - best.rate) <= 0.03 && score > best.score)) {
        best = {
          taskId: task.id,
          unitIds: squad.map((u) => u.id),
          rate: calc.rate,
          score,
        };
      }
    }

    if (!best) break;
    usedTasks.add(best.taskId);
    for (const uid of best.unitIds) usedUnits.add(uid);
    plan.push({ taskId: best.taskId, unitIds: best.unitIds, rate: best.rate });
  }

  return plan;
}

/**
 * Advances active dispatches up to currentDay and resolves any that have finished.
 * @param {ActiveDispatchRecord[]} activeList
 * @param {number} currentDay
 * @param {import("./rng.js").SeededRng} rng
 * @param {(record: ActiveDispatchRecord) => { task: DispatchTaskDef, squad: DispatchUnit[], modifiers?: DispatchModifiers }} resolveContext
 * @returns {{ remaining: ActiveDispatchRecord[], completed: Array<{ record: ActiveDispatchRecord, result: ResolvedDispatchResult }> }}
 */
export function stepDispatches(activeList, currentDay, rng, resolveContext) {
  /** @type {ActiveDispatchRecord[]} */
  const remaining = [];
  /** @type {Array<{ record: ActiveDispatchRecord, result: ResolvedDispatchResult }>} */
  const completed = [];

  for (const rec of activeList || []) {
    if (!rec) continue;
    if (Number(rec.endDay) <= Number(currentDay)) {
      const ctx = resolveContext(rec);
      const result = resolveDispatch(ctx.task, ctx.squad, rng, ctx.modifiers);
      completed.push({ record: rec, result });
    } else {
      remaining.push(rec);
    }
  }

  return { remaining, completed };
}
