// @ts-check
/**
 * Lightweight deterministic plugin host backed by a SignalBus.
 * @module engine/core/plugin_host
 */

import { createSignalBus } from "./signal_bus.js";

/**
 * Standard lifecycle hooks supported by the engine plugin host.
 * @typedef {"onTick" | "onDayPass" | "onTravel" | "onEnterPoi" | "onBattleStart" | "onBattleEnd" | "onQuestEvent" | "onTimeSkip"} StandardHookName
 */

/** @type {readonly StandardHookName[]} */
export const STANDARD_HOOKS = Object.freeze([
  "onTick",
  "onDayPass",
  "onTimeSkip",
  "onTravel",
  "onEnterPoi",
  "onBattleStart",
  "onBattleEnd",
  "onQuestEvent",
  "onTimeSkip",
]);

/**
 * @typedef {Partial<Record<StandardHookName, (ctx: any) => void>>} PluginHooks
 */

/**
 * @typedef {Object} EnginePlugin
 * @property {string} id - Unique plugin identifier.
 * @property {PluginHooks} [hooks] - Hook callbacks keyed by standard hook name.
 */

/**
 * @typedef {Object} PluginHost
 * @property {import("./signal_bus.js").SignalBus} bus
 * @property {(plugin: EnginePlugin) => () => void} register
 * @property {(pluginId: string) => boolean} unregister
 * @property {(hookName: StandardHookName, payload?: unknown) => import("./signal_bus.js").SignalEmitResult} runHook
 * @property {() => string[]} list
 * @property {(pluginId: string) => boolean} has
 */

/** @type {ReadonlySet<string>} */
const HOOK_SET = new Set(STANDARD_HOOKS);

/**
 * Maps a standard hook name to its SignalBus channel name.
 * @param {StandardHookName} hookName
 * @returns {string}
 */
export function hookSignalName(hookName) {
  return "hook:" + hookName;
}

/**
 * Creates a deterministic plugin host. Plugins execute in registration order
 * without dynamic loading or sandboxing overhead.
 * @param {import("./signal_bus.js").SignalBus} [bus]
 * @returns {PluginHost}
 */
export function createPluginHost(bus) {
  const signalBus = bus || createSignalBus();
  /** @type {Map<string, (() => void)[]>} */
  const registered = new Map();

  /**
   * @param {EnginePlugin} plugin
   * @returns {() => void}
   */
  function register(plugin) {
    if (!plugin || typeof plugin.id !== "string" || !plugin.id.trim()) {
      throw new Error("Plugin must provide a non-empty string id");
    }
    const id = plugin.id.trim();
    if (registered.has(id)) {
      throw new Error("Duplicate plugin id: " + id);
    }
    /** @type {(() => void)[]} */
    const unsubs = [];
    const hooks = plugin.hooks || {};
    for (const hookName of STANDARD_HOOKS) {
      const fn = hooks[hookName];
      if (typeof fn === "function") {
        unsubs.push(signalBus.on(hookSignalName(hookName), fn));
      }
    }
    registered.set(id, unsubs);
    return () => {
      unregister(id);
    };
  }

  /**
   * @param {string} pluginId
   * @returns {boolean}
   */
  function unregister(pluginId) {
    const unsubs = registered.get(pluginId);
    if (!unsubs) return false;
    for (const unsub of unsubs) {
      try {
        unsub();
      } catch (_) {
        // Ignore cleanup errors.
      }
    }
    registered.delete(pluginId);
    return true;
  }

  /**
   * @param {StandardHookName} hookName
   * @param {unknown} [payload]
   * @returns {import("./signal_bus.js").SignalEmitResult}
   */
  function runHook(hookName, payload) {
    if (!HOOK_SET.has(hookName)) {
      return { delivered: 0, errors: [] };
    }
    return signalBus.emit(hookSignalName(hookName), payload);
  }

  /** @returns {string[]} */
  function list() {
    return Array.from(registered.keys());
  }

  /**
   * @param {string} pluginId
   * @returns {boolean}
   */
  function has(pluginId) {
    return registered.has(pluginId);
  }

  return {
    bus: signalBus,
    register,
    unregister,
    runHook,
    list,
    has,
  };
}
