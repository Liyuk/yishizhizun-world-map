// @ts-check
/**
 * Generic 4-action quest state machine (deliver / procure / hunt / mediate).
 * Domain-neutral: content packs supply quest definitions and reward handlers.
 * @module engine/core/quest_engine
 */

/**
 * Supported generic quest action archetypes.
 * @typedef {"deliver" | "procure" | "hunt" | "mediate"} QuestActionType
 */

/**
 * Quest lifecycle status values.
 * @typedef {"active" | "completed" | "failed" | "abandoned"} QuestStatus
 */

/**
 * @typedef {Object} QuestDefinition
 * @property {string} id - Unique quest identifier.
 * @property {string} title - Display title.
 * @property {QuestActionType} action - One of the 4 supported quest archetypes.
 * @property {string} [targetId] - Target node, item, enemy, or actor id.
 * @property {number} [targetCount] - Required count (defaults to 1).
 * @property {boolean} [repeatable] - Whether the quest can be re-accepted after completion.
 * @property {Record<string, any>} [rewards] - Opaque reward descriptor interpreted by content layer.
 * @property {Record<string, any>} [meta] - Additional content-pack metadata.
 */

/**
 * @typedef {Object} QuestProgressEntry
 * @property {string} id
 * @property {QuestActionType} action
 * @property {QuestStatus} status
 * @property {number} progress
 * @property {number} targetCount
 * @property {number} acceptedDay
 * @property {number | null} resolvedDay
 */

/**
 * @typedef {Object} QuestTransitionResult
 * @property {boolean} ok
 * @property {string} [reason]
 * @property {QuestProgressEntry} [entry]
 * @property {Record<string, any>} [rewards]
 */

/**
 * @typedef {Object} QuestEngineSnapshot
 * @property {Record<string, QuestProgressEntry>} active
 * @property {string[]} completed
 * @property {string[]} failed
 */

/**
 * @typedef {Object} QuestEngineOptions
 * @property {import("./plugin_host.js").PluginHost} [pluginHost]
 * @property {QuestDefinition[]} [definitions]
 * @property {QuestEngineSnapshot} [snapshot]
 */

/** @type {readonly QuestActionType[]} */
export const QUEST_ACTIONS = Object.freeze(["deliver", "procure", "hunt", "mediate"]);

/** @type {ReadonlySet<string>} */
const ACTION_SET = new Set(QUEST_ACTIONS);

/**
 * Checks whether a value is one of the 4 supported quest action archetypes.
 * @param {unknown} value
 * @returns {value is QuestActionType}
 */
export function isQuestAction(value) {
  return typeof value === "string" && ACTION_SET.has(value);
}

/**
 * @param {number | undefined} n
 * @returns {number}
 */
function normalizeTargetCount(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 1) return 1;
  return Math.floor(v);
}

/**
 * Creates a deterministic 4-action quest engine instance.
 * @param {QuestEngineOptions} [options]
 */
export function createQuestEngine(options = {}) {
  const pluginHost = options.pluginHost || null;
  /** @type {Map<string, QuestDefinition>} */
  const defs = new Map();
  /** @type {Map<string, QuestProgressEntry>} */
  const active = new Map();
  /** @type {Set<string>} */
  const completed = new Set();
  /** @type {Set<string>} */
  const failed = new Set();

  /**
   * @param {string} type
   * @param {Record<string, any>} payload
   */
  function emitEvent(type, payload) {
    if (pluginHost) {
      pluginHost.runHook("onQuestEvent", { type, ...payload });
    }
  }

  /**
   * Registers a quest definition.
   * @param {QuestDefinition} def
   * @returns {QuestDefinition}
   */
  function register(def) {
    if (!def || typeof def.id !== "string" || !def.id.trim()) {
      throw new Error("Quest definition requires a non-empty string id");
    }
    if (!isQuestAction(def.action)) {
      throw new Error("Unsupported quest action: " + String(def.action));
    }
    /** @type {QuestDefinition} */
    const normalized = {
      id: def.id.trim(),
      title: typeof def.title === "string" ? def.title : def.id.trim(),
      action: def.action,
      targetId: typeof def.targetId === "string" ? def.targetId : undefined,
      targetCount: normalizeTargetCount(def.targetCount),
      repeatable: Boolean(def.repeatable),
      rewards: def.rewards ? JSON.parse(JSON.stringify(def.rewards)) : {},
      meta: def.meta ? JSON.parse(JSON.stringify(def.meta)) : {},
    };
    defs.set(normalized.id, normalized);
    return normalized;
  }

  /**
   * @param {string} id
   * @returns {QuestDefinition | null}
   */
  function getDefinition(id) {
    return defs.get(id) || null;
  }

  /**
   * Accepts a registered quest.
   * @param {string} questId
   * @param {number} [day]
   * @returns {QuestTransitionResult}
   */
  function accept(questId, day = 1) {
    const def = defs.get(questId);
    if (!def) return { ok: false, reason: "unknown_quest" };
    if (active.has(questId)) return { ok: false, reason: "already_active" };
    if (completed.has(questId) && !def.repeatable) {
      return { ok: false, reason: "already_completed" };
    }
    failed.delete(questId);
    /** @type {QuestProgressEntry} */
    const entry = {
      id: def.id,
      action: def.action,
      status: "active",
      progress: 0,
      targetCount: normalizeTargetCount(def.targetCount),
      acceptedDay: Number.isFinite(Number(day)) ? Math.floor(Number(day)) : 1,
      resolvedDay: null,
    };
    active.set(def.id, entry);
    emitEvent("accepted", { questId: def.id, action: def.action, entry: { ...entry } });
    return { ok: true, entry: { ...entry } };
  }

  /**
   * Records progress for an active quest according to its action archetype.
   * @param {string} questId
   * @param {{ delta?: number, targetId?: string, matched?: boolean }} [update]
   * @returns {QuestTransitionResult}
   */
  function recordProgress(questId, update = {}) {
    const entry = active.get(questId);
    if (!entry) return { ok: false, reason: "not_active" };
    const def = defs.get(questId);
    if (!def) return { ok: false, reason: "unknown_quest" };

    if (def.targetId && update.targetId && update.targetId !== def.targetId) {
      return { ok: false, reason: "target_mismatch", entry: { ...entry } };
    }

    if (def.action === "deliver" || def.action === "mediate") {
      if (update.matched === false) {
        return { ok: false, reason: "condition_unmet", entry: { ...entry } };
      }
      entry.progress = entry.targetCount;
    } else {
      const rawDelta = update.delta === undefined ? 1 : Number(update.delta);
      const delta = Number.isFinite(rawDelta) && rawDelta > 0 ? Math.floor(rawDelta) : 0;
      if (delta <= 0) return { ok: false, reason: "non_positive_delta", entry: { ...entry } };
      entry.progress = Math.min(entry.targetCount, entry.progress + delta);
    }

    emitEvent("progress", { questId: entry.id, action: entry.action, entry: { ...entry } });
    return { ok: true, entry: { ...entry } };
  }

  /**
   * Checks whether an active quest meets its completion condition.
   * @param {string} questId
   * @returns {boolean}
   */
  function isReadyToComplete(questId) {
    const entry = active.get(questId);
    return !!entry && entry.progress >= entry.targetCount;
  }

  /**
   * Completes an active quest if its objective is met (or when force=true).
   * @param {string} questId
   * @param {{ day?: number, force?: boolean }} [opts]
   * @returns {QuestTransitionResult}
   */
  function complete(questId, opts = {}) {
    const entry = active.get(questId);
    if (!entry) return { ok: false, reason: "not_active" };
    const def = defs.get(questId);
    if (!def) return { ok: false, reason: "unknown_quest" };
    if (!opts.force && entry.progress < entry.targetCount) {
      return { ok: false, reason: "objective_incomplete", entry: { ...entry } };
    }
    entry.progress = entry.targetCount;
    entry.status = "completed";
    entry.resolvedDay = Number.isFinite(Number(opts.day)) ? Math.floor(Number(opts.day)) : entry.acceptedDay;
    active.delete(questId);
    completed.add(questId);
    const rewards = def.rewards ? JSON.parse(JSON.stringify(def.rewards)) : {};
    emitEvent("completed", { questId, action: entry.action, entry: { ...entry }, rewards });
    return { ok: true, entry: { ...entry }, rewards };
  }

  /**
   * Marks an active quest as failed.
   * @param {string} questId
   * @param {{ day?: number, reason?: string }} [opts]
   * @returns {QuestTransitionResult}
   */
  function fail(questId, opts = {}) {
    const entry = active.get(questId);
    if (!entry) return { ok: false, reason: "not_active" };
    entry.status = "failed";
    entry.resolvedDay = Number.isFinite(Number(opts.day)) ? Math.floor(Number(opts.day)) : entry.acceptedDay;
    active.delete(questId);
    failed.add(questId);
    emitEvent("failed", { questId, action: entry.action, entry: { ...entry }, reason: opts.reason || "" });
    return { ok: true, entry: { ...entry } };
  }

  /**
   * Abandons an active quest without marking it completed or failed.
   * @param {string} questId
   * @returns {QuestTransitionResult}
   */
  function abandon(questId) {
    const entry = active.get(questId);
    if (!entry) return { ok: false, reason: "not_active" };
    entry.status = "abandoned";
    active.delete(questId);
    emitEvent("abandoned", { questId, action: entry.action, entry: { ...entry } });
    return { ok: true, entry: { ...entry } };
  }

  /** @returns {QuestProgressEntry[]} */
  function getActive() {
    return Array.from(active.values()).map((e) => ({ ...e }));
  }

  /** @returns {string[]} */
  function getCompleted() {
    return Array.from(completed);
  }

  /** @returns {string[]} */
  function getFailed() {
    return Array.from(failed);
  }

  /** @returns {QuestEngineSnapshot} */
  function serialize() {
    /** @type {Record<string, QuestProgressEntry>} */
    const activeObj = {};
    for (const [id, entry] of active.entries()) {
      activeObj[id] = { ...entry };
    }
    return {
      active: activeObj,
      completed: Array.from(completed),
      failed: Array.from(failed),
    };
  }

  /**
   * Restores active/completed/failed state from a serialized snapshot.
   * @param {QuestEngineSnapshot | null | undefined} snapshot
   */
  function hydrate(snapshot) {
    active.clear();
    completed.clear();
    failed.clear();
    if (!snapshot || typeof snapshot !== "object") return;
    if (Array.isArray(snapshot.completed)) {
      for (const id of snapshot.completed) {
        if (typeof id === "string" && id) completed.add(id);
      }
    }
    if (Array.isArray(snapshot.failed)) {
      for (const id of snapshot.failed) {
        if (typeof id === "string" && id && !completed.has(id)) failed.add(id);
      }
    }
    if (snapshot.active && typeof snapshot.active === "object") {
      for (const [id, raw] of Object.entries(snapshot.active)) {
        if (!raw || typeof raw !== "object" || !isQuestAction(raw.action)) continue;
        const targetCount = normalizeTargetCount(raw.targetCount);
        active.set(id, {
          id,
          action: raw.action,
          status: "active",
          progress: Math.max(0, Math.min(targetCount, Math.floor(Number(raw.progress) || 0))),
          targetCount,
          acceptedDay: Math.max(1, Math.floor(Number(raw.acceptedDay) || 1)),
          resolvedDay: null,
        });
      }
    }
  }

  if (Array.isArray(options.definitions)) {
    for (const def of options.definitions) register(def);
  }
  if (options.snapshot) {
    hydrate(options.snapshot);
  }

  return {
    register,
    getDefinition,
    accept,
    recordProgress,
    isReadyToComplete,
    complete,
    fail,
    abandon,
    getActive,
    getCompleted,
    getFailed,
    serialize,
    hydrate,
  };
}
