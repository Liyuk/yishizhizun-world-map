// @ts-check
/**
 * Generic zero-build game engine entrypoint (M1/M2 core, quest engine, world sim, dispatch & save schema).
 * Domain-neutral: content packs inject all setting-specific data and rules.
 * @module engine
 */

import { createRng, normalizeSeed } from "./core/rng.js";
import { createSignalBus } from "./core/signal_bus.js";
import { createPluginHost, STANDARD_HOOKS, hookSignalName } from "./core/plugin_host.js";
import { createQuestEngine, QUEST_ACTIONS, isQuestAction } from "./core/quest_engine.js";
import { stepNpcRoaming, convergeNpcs } from "./core/world_sim.js";
import { matchesConditions, conditionSpecificity, computeCheckChance, evaluateOptionRequirement, applyCooldown, drawEvent } from "./core/event_deck.js";
import {
  calculateSuccessRate,
  resolveDispatch,
  pickAutoDispatchPlan,
  stepDispatches,
} from "./core/dispatch.js";
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  getSaveSchemaVersion,
  migrateSavePayload,
  migrateSaveBundle,
} from "./save/schema.js";

/**
 * Generic scene identifiers supported by the engine shell.
 * @typedef {"title" | "map" | "interior" | "battle" | "samsara"} SceneId
 */

/** Engine public API version declared by content-pack manifests. */
export const ENGINE_API_VERSION = 1;

/**
 * Checks whether a string is a supported engine scene identifier.
 * @param {string} name
 * @returns {name is SceneId}
 */
export function isSceneId(name) {
  return name === "title" || name === "map" || name === "interior" || name === "battle" || name === "samsara";
}

export {
  createRng,
  normalizeSeed,
  createSignalBus,
  createPluginHost,
  STANDARD_HOOKS,
  hookSignalName,
  createQuestEngine,
  QUEST_ACTIONS,
  isQuestAction,
  stepNpcRoaming,
  convergeNpcs,
  matchesConditions,
  conditionSpecificity,
  computeCheckChance,
  evaluateOptionRequirement,
  applyCooldown,
  drawEvent,
  calculateSuccessRate,
  resolveDispatch,
  pickAutoDispatchPlan,
  stepDispatches,
  CURRENT_SAVE_SCHEMA_VERSION,
  getSaveSchemaVersion,
  migrateSavePayload,
  migrateSaveBundle,
};

const defaultBus = createSignalBus();
const defaultRng = createRng((Date.now() ^ 0x9e3779b9) >>> 0);
const defaultPlugins = createPluginHost(defaultBus);

/** Shared browser/headless engine facade. */
export const EngineCore = Object.freeze({
  ENGINE_API_VERSION,
  isSceneId,
  createRng,
  normalizeSeed,
  createSignalBus,
  createPluginHost,
  STANDARD_HOOKS,
  hookSignalName,
  createQuestEngine,
  QUEST_ACTIONS,
  isQuestAction,
  stepNpcRoaming,
  convergeNpcs,
  matchesConditions,
  conditionSpecificity,
  computeCheckChance,
  evaluateOptionRequirement,
  applyCooldown,
  drawEvent,
  calculateSuccessRate,
  resolveDispatch,
  pickAutoDispatchPlan,
  stepDispatches,
  dispatch: Object.freeze({
    calculateSuccessRate,
    resolveDispatch,
    pickAutoDispatchPlan,
    stepDispatches,
  }),
  CURRENT_SAVE_SCHEMA_VERSION,
  getSaveSchemaVersion,
  migrateSavePayload,
  migrateSaveBundle,
  bus: defaultBus,
  plugins: defaultPlugins,
  rng: defaultRng,
});

if (typeof globalThis !== "undefined") {
  /** @type {any} */ (globalThis).EngineCore = EngineCore;
  /** @type {any} */ (globalThis).__ENGINE_CORE_READY__ = true;
  if (typeof globalThis.dispatchEvent === "function" && typeof CustomEvent === "function") {
    globalThis.dispatchEvent(new CustomEvent("engine-core-ready", { detail: EngineCore }));
  }
}
