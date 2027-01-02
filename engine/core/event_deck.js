// @ts-check
/**
 * Generic conditional travel-event deck matcher, option evaluator, and cooldown drawer.
 * Domain-neutral: zero setting-specific proper nouns.
 * @module engine/core/event_deck
 */
import { createRng } from "./rng.js";

/**
 * @typedef {Object} EventConditions
 * @property {string[]} [regions]
 * @property {string[]} [excludeRegions]
 * @property {string[]} [terrains]
 * @property {string[]} [weathers]
 * @property {string[]} [excludeWeathers]
 * @property {string[]} [seasons]
 * @property {string[]} [periods]
 * @property {string[]} [routeTypes]
 * @property {string[]} [sects]
 * @property {string[]} [professions]
 * @property {string[]} [realms]
 * @property {string[]} [anyFlags]
 * @property {string[]} [allFlags]
 * @property {string[]} [notFlags]
 * @property {number} [minKarma]
 * @property {number} [maxKarma]
 * @property {number} [minBounty]
 * @property {number} [maxBounty]
 * @property {number} [minSilver]
 * @property {number} [maxSilver]
 * @property {number} [minCargoValue]
 * @property {number} [maxCargoValue]
 * @property {number} [minCargoQty]
 * @property {number} [minPartySize]
 * @property {number} [maxPartySize]
 * @property {number} [minRealmIndex]
 * @property {number} [maxRealmIndex]
 * @property {number} [minStoryStage]
 * @property {number} [maxStoryStage]
 * @property {number} [minReputation]
 * @property {number} [maxReputation]
 * @property {number} [minProfessionRank]
 * @property {number} [minSwornCount]
 * @property {boolean} [hasMaster]
 * @property {boolean} [hasCompanion]
 * @property {boolean} [hasCargo]
 * @property {boolean} [isWanted]
 * @property {boolean} [isNight]
 * @property {boolean} [isHazardousWeather]
 */

/**
 * @typedef {Object} TravelContext
 * @property {string} [region]
 * @property {string} [terrain]
 * @property {string} [weather]
 * @property {string} [season]
 * @property {string} [period]
 * @property {string} [routeType]
 * @property {string|null} [sect]
 * @property {Record<string, number>} [professions]
 * @property {string} [realm]
 * @property {number} [realmIndex]
 * @property {number} [storyStage]
 * @property {number} [karma]
 * @property {number} [bounty]
 * @property {number} [silver]
 * @property {number} [food]
 * @property {number} [cargoValue]
 * @property {number} [cargoQty]
 * @property {number} [partySize]
 * @property {number} [swornCount]
 * @property {boolean} [hasMaster]
 * @property {number} [reputation]
 * @property {boolean} [isNight]
 * @property {boolean} [isHazardousWeather]
 * @property {Record<string, any>} [flags]
 * @property {Record<string, number>} [attrs]
 * @property {number} [travelCount]
 */

/**
 * @typedef {Object} OptionRequirement
 * @property {number} [minSilver]
 * @property {number} [minFood]
 * @property {number} [minKarma]
 * @property {number} [maxKarma]
 * @property {string} [profession]
 * @property {number} [minRank]
 * @property {string} [sect]
 * @property {boolean} [hasSworn]
 * @property {boolean} [hasMaster]
 * @property {boolean} [hasCompanion]
 * @property {number} [minRealmIndex]
 * @property {string} [requiredFlag]
 * @property {string} [notFlag]
 * @property {string} [attr]
 * @property {number} [dc]
 */

/**
 * @typedef {Object} DeckEvent
 * @property {string} id
 * @property {string} title
 * @property {string} body
 * @property {number} [weight]
 * @property {number} [cooldown]
 * @property {EventConditions} [conditions]
 * @property {Array<Record<string, any>>} choices
 * @property {string} [chainId]
 * @property {number} [chainStep]
 * @property {string} [npcName]
 */

/**
 * Checks whether a value is included in an optional allow-list.
 * @param {string[]|undefined} list
 * @param {string|null|undefined} value
 * @returns {boolean}
 */
function inList(list, value) {
  if (!Array.isArray(list) || list.length === 0) return true;
  if (typeof value !== "string" || !value) return false;
  return list.includes(value);
}

/**
 * Checks whether a numeric value fits within optional [min, max] bounds.
 * @param {number|undefined} min
 * @param {number|undefined} max
 * @param {number} actual
 * @returns {boolean}
 */
function inRange(min, max, actual) {
  if (typeof min === "number" && actual < min) return false;
  if (typeof max === "number" && actual > max) return false;
  return true;
}

/**
 * Evaluates whether a deck event's conditions match the current travel context.
 * @param {EventConditions|undefined|null} cond
 * @param {TravelContext} ctx
 * @returns {boolean}
 */
export function matchesConditions(cond, ctx) {
  if (!cond || typeof cond !== "object") return true;
  const c = ctx || {};
  const flags = (c.flags && typeof c.flags === "object") ? c.flags : {};
  const profs = (c.professions && typeof c.professions === "object") ? c.professions : {};

  if (!inList(cond.regions, c.region)) return false;
  if (Array.isArray(cond.excludeRegions) && c.region && cond.excludeRegions.includes(c.region)) return false;
  if (!inList(cond.terrains, c.terrain)) return false;
  if (!inList(cond.weathers, c.weather)) return false;
  if (Array.isArray(cond.excludeWeathers) && c.weather && cond.excludeWeathers.includes(c.weather)) return false;
  if (!inList(cond.seasons, c.season)) return false;
  if (!inList(cond.periods, c.period)) return false;
  if (!inList(cond.routeTypes, c.routeType)) return false;
  if (!inList(cond.sects, c.sect)) return false;
  if (!inList(cond.realms, c.realm)) return false;

  if (Array.isArray(cond.professions) && cond.professions.length > 0) {
    const minR = typeof cond.minProfessionRank === "number" ? cond.minProfessionRank : 1;
    const matchedProf = cond.professions.some((pid) => Number(profs[pid] || 0) >= minR);
    if (!matchedProf) return false;
  } else if (typeof cond.minProfessionRank === "number") {
    const maxRank = Object.values(profs).reduce((m, v) => Math.max(m, Number(v) || 0), 0);
    if (maxRank < cond.minProfessionRank) return false;
  }

  if (Array.isArray(cond.allFlags) && cond.allFlags.length > 0) {
    if (!cond.allFlags.every((f) => !!flags[f])) return false;
  }
  if (Array.isArray(cond.anyFlags) && cond.anyFlags.length > 0) {
    if (!cond.anyFlags.some((f) => !!flags[f])) return false;
  }
  if (Array.isArray(cond.notFlags) && cond.notFlags.length > 0) {
    if (cond.notFlags.some((f) => !!flags[f])) return false;
  }

  if (!inRange(cond.minKarma, cond.maxKarma, Number(c.karma) || 0)) return false;
  if (!inRange(cond.minBounty, cond.maxBounty, Number(c.bounty) || 0)) return false;
  if (!inRange(cond.minSilver, cond.maxSilver, Number(c.silver) || 0)) return false;
  if (!inRange(cond.minCargoValue, cond.maxCargoValue, Number(c.cargoValue) || 0)) return false;
  if (typeof cond.minCargoQty === "number" && (Number(c.cargoQty) || 0) < cond.minCargoQty) return false;
  if (!inRange(cond.minPartySize, cond.maxPartySize, Number(c.partySize) || 1)) return false;
  if (!inRange(cond.minRealmIndex, cond.maxRealmIndex, Number(c.realmIndex) || 0)) return false;
  if (!inRange(cond.minStoryStage, cond.maxStoryStage, Number(c.storyStage) || 0)) return false;
  if (!inRange(cond.minReputation, cond.maxReputation, Number(c.reputation) || 0)) return false;
  if (typeof cond.minSwornCount === "number" && (Number(c.swornCount) || 0) < cond.minSwornCount) return false;

  if (typeof cond.hasMaster === "boolean" && Boolean(c.hasMaster) !== cond.hasMaster) return false;
  if (typeof cond.hasCompanion === "boolean" && (((Number(c.partySize) || 1) > 1) || Boolean(c.hasCompanion)) !== cond.hasCompanion) return false;
  if (typeof cond.hasCargo === "boolean" && (((Number(c.cargoQty) || 0) > 0) || Boolean(c.hasCargo)) !== cond.hasCargo) return false;
  if (typeof cond.isWanted === "boolean" && ((Number(c.bounty) || 0) > 0 || (Number(c.karma) || 0) >= 60) !== cond.isWanted) return false;
  if (typeof cond.isNight === "boolean" && Boolean(c.isNight) !== cond.isNight) return false;
  if (typeof cond.isHazardousWeather === "boolean" && Boolean(c.isHazardousWeather) !== cond.isHazardousWeather) return false;

  return true;
}

/**
 * Counts how specific a condition object is so situational events outrank generic fallbacks.
 * @param {EventConditions|undefined|null} cond
 * @returns {number}
 */
export function conditionSpecificity(cond) {
  if (!cond || typeof cond !== "object") return 0;
  let score = 0;
  if (Array.isArray(cond.allFlags) && cond.allFlags.length) score += 4;
  if (Array.isArray(cond.anyFlags) && cond.anyFlags.length) score += 3;
  if (Array.isArray(cond.professions) && cond.professions.length) score += 2;
  if (Array.isArray(cond.weathers) && cond.weathers.length) score += 1.5;
  if (Array.isArray(cond.sects) && cond.sects.length) score += 1.5;
  if (Array.isArray(cond.routeTypes) && cond.routeTypes.length) score += 1;
  if (Array.isArray(cond.regions) && cond.regions.length) score += 1;
  if (Array.isArray(cond.terrains) && cond.terrains.length) score += 0.8;
  if (typeof cond.minKarma === "number" || typeof cond.isWanted === "boolean") score += 1.5;
  if (typeof cond.hasCargo === "boolean" || typeof cond.minCargoValue === "number") score += 1.2;
  if (typeof cond.minSwornCount === "number" || typeof cond.hasMaster === "boolean" || typeof cond.hasCompanion === "boolean") score += 1.5;
  return score;
}

/**
 * Computes attribute check success probability in [0.15, 0.96].
 * @param {number} statValue
 * @param {number} dc
 * @returns {number}
 */
export function computeCheckChance(statValue, dc) {
  const diff = (Number(statValue) || 10) - (Number(dc) || 12);
  const raw = 0.62 + diff * 0.045;
  return Math.max(0.15, Math.min(0.96, Math.round(raw * 100) / 100));
}

/**
 * Evaluates whether an event choice's hard gates are met and calculates any attribute check chance.
 * @param {OptionRequirement|undefined|null} req
 * @param {TravelContext} ctx
 * @returns {{ available: boolean, hasCheck: boolean, chance: number, reason: string }}
 */
export function evaluateOptionRequirement(req, ctx) {
  if (!req || typeof req !== "object") {
    return { available: true, hasCheck: false, chance: 1, reason: "" };
  }
  const c = ctx || {};
  const flags = (c.flags && typeof c.flags === "object") ? c.flags : {};
  const profs = (c.professions && typeof c.professions === "object") ? c.professions : {};

  if (typeof req.minSilver === "number" && (Number(c.silver) || 0) < req.minSilver) {
    return { available: false, hasCheck: false, chance: 0, reason: "silver" };
  }
  if (typeof req.minFood === "number" && (Number(c.food) || 0) < req.minFood) {
    return { available: false, hasCheck: false, chance: 0, reason: "food" };
  }
  if (typeof req.minKarma === "number" && (Number(c.karma) || 0) < req.minKarma) {
    return { available: false, hasCheck: false, chance: 0, reason: "karma_low" };
  }
  if (typeof req.maxKarma === "number" && (Number(c.karma) || 0) > req.maxKarma) {
    return { available: false, hasCheck: false, chance: 0, reason: "karma_high" };
  }
  if (typeof req.profession === "string" && req.profession) {
    const minRank = typeof req.minRank === "number" ? req.minRank : 1;
    if (Number(profs[req.profession] || 0) < minRank) {
      return { available: false, hasCheck: false, chance: 0, reason: "profession" };
    }
  }
  if (typeof req.sect === "string" && req.sect && c.sect !== req.sect) {
    return { available: false, hasCheck: false, chance: 0, reason: "sect" };
  }
  if (req.hasSworn && (Number(c.swornCount) || 0) < 1) {
    return { available: false, hasCheck: false, chance: 0, reason: "sworn" };
  }
  if (req.hasMaster && !c.hasMaster) {
    return { available: false, hasCheck: false, chance: 0, reason: "master" };
  }
  if (req.hasCompanion && (Number(c.partySize) || 1) <= 1) {
    return { available: false, hasCheck: false, chance: 0, reason: "companion" };
  }
  if (typeof req.minRealmIndex === "number" && (Number(c.realmIndex) || 0) < req.minRealmIndex) {
    return { available: false, hasCheck: false, chance: 0, reason: "realm" };
  }
  if (typeof req.requiredFlag === "string" && req.requiredFlag && !flags[req.requiredFlag]) {
    return { available: false, hasCheck: false, chance: 0, reason: "flag" };
  }
  if (typeof req.notFlag === "string" && req.notFlag && flags[req.notFlag]) {
    return { available: false, hasCheck: false, chance: 0, reason: "not_flag" };
  }

  if (typeof req.attr === "string" && req.attr) {
    const attrs = (c.attrs && typeof c.attrs === "object") ? c.attrs : {};
    const val = Number(attrs[req.attr] ?? 10);
    const chance = computeCheckChance(val, Number(req.dc) || 12);
    return { available: true, hasCheck: true, chance, reason: "" };
  }

  return { available: true, hasCheck: false, chance: 1, reason: "" };
}

/**
 * Updates a cooldown map immutably for a drawn event.
 * @param {Record<string, number>|undefined|null} cooldownMap
 * @param {string} eventId
 * @param {number} currentStep
 * @param {number} [cooldownSteps=6]
 * @returns {Record<string, number>}
 */
export function applyCooldown(cooldownMap, eventId, currentStep, cooldownSteps = 6) {
  /** @type {Record<string, number>} */
  const next = Object.assign({}, cooldownMap || {});
  const step = Number.isFinite(Number(currentStep)) ? Math.floor(Number(currentStep)) : 0;
  const cd = Number.isFinite(Number(cooldownSteps)) ? Math.max(1, Math.floor(Number(cooldownSteps))) : 6;
  next[eventId] = step + cd;
  return next;
}

/**
 * Draws one weighted event from a deck matching context and cooldown constraints.
 * Chain follow-ups (events gated by allFlags/anyFlags) receive a strong priority multiplier.
 * @param {DeckEvent[]} deck
 * @param {TravelContext} ctx
 * @param {Record<string, number>|undefined|null} cooldownMap
 * @param {{ next?: () => number } | (() => number) | null} [rng]
 * @returns {{ event: DeckEvent | null, candidates: number, updatedCooldowns: Record<string, number> }}
 */
export function drawEvent(deck, ctx, cooldownMap, rng) {
  const list = Array.isArray(deck) ? deck : [];
  const cd = (cooldownMap && typeof cooldownMap === "object") ? cooldownMap : {};
  const step = Number.isFinite(Number(ctx && ctx.travelCount)) ? Math.floor(Number(ctx.travelCount)) : 0;
  const randFn = typeof rng === "function"
    ? rng
    : (rng && typeof rng.next === "function" ? rng.next.bind(rng) : createRng(Date.now() ^ step).next);

  /** @type {Array<{ ev: DeckEvent, weight: number }>} */
  const pool = [];
  for (const ev of list) {
    if (!ev || !ev.id) continue;
    const unlockAt = Number(cd[ev.id] || 0);
    if (unlockAt > step) continue;
    if (!matchesConditions(ev.conditions, ctx)) continue;
    const baseW = Number(ev.weight) > 0 ? Number(ev.weight) : 10;
    const spec = conditionSpecificity(ev.conditions);
    const isChainFollowup = Boolean(ev.conditions && ((ev.conditions.allFlags && ev.conditions.allFlags.length) || (ev.conditions.anyFlags && ev.conditions.anyFlags.length)));
    const mult = (1 + spec * 0.22) * (isChainFollowup ? 3.5 : 1);
    pool.push({ ev, weight: Math.max(0.1, baseW * mult) });
  }

  if (pool.length === 0) {
    return { event: null, candidates: 0, updatedCooldowns: Object.assign({}, cd) };
  }

  let total = 0;
  for (const item of pool) total += item.weight;
  let roll = randFn() * total;
  let picked = pool[pool.length - 1].ev;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) {
      picked = item.ev;
      break;
    }
  }

  const nextCd = applyCooldown(cd, picked.id, step, picked.cooldown || 6);
  return { event: picked, candidates: pool.length, updatedCooldowns: nextCd };
}
