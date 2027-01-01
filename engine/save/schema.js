// @ts-check
/**
 * Versioned save-payload schema and sequential migration chain (v0 -> v1 -> v2 -> v3).
 * Ensures legacy saves upgrade safely without dropping user progress.
 * @module engine/save/schema
 */

/** Current save-slot schema version. */
export const CURRENT_SAVE_SCHEMA_VERSION = 3;

/**
 * @typedef {Record<string, any>} SavePayload
 */

/**
 * Checks whether a value is a plain JSON-like object.
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Creates a safe deep clone of JSON-serializable data.
 * @template T
 * @param {T} value
 * @returns {T}
 */
function safeClone(value) {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  return JSON.parse(JSON.stringify(value));
}

/**
 * Reads the normalized schema version from a save payload (0 when missing).
 * @param {unknown} payload
 * @returns {number}
 */
export function getSaveSchemaVersion(payload) {
  if (!isRecord(payload)) return 0;
  const raw = Number(payload.schemaVersion);
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.floor(raw);
}

/**
 * v0 -> v1: Establish base core containers without clobbering legacy values.
 * @param {SavePayload} state
 * @returns {SavePayload}
 */
function migrateV0ToV1(state) {
  if (!isRecord(state.storyFlags)) state.storyFlags = {};
  if (!isRecord(state.missionHistory)) state.missionHistory = {};
  if (!Array.isArray(state.partyIds)) state.partyIds = [];
  if (!isRecord(state.companions)) state.companions = {};
  state.schemaVersion = 1;
  return state;
}

/**
 * v1 -> v2: Backfill scenarioId, acceptedQuests, and storyStage.
 * @param {SavePayload} state
 * @returns {SavePayload}
 */
function migrateV1ToV2(state) {
  if (typeof state.scenarioId !== "string" || !state.scenarioId.trim()) {
    state.scenarioId = "reincarnator";
  }
  /** @type {Set<string>} */
  const accepted = new Set(
    Array.isArray(state.acceptedQuests)
      ? state.acceptedQuests.filter((id) => typeof id === "string" && id.length > 0)
      : []
  );
  if (isRecord(state.activeQuest) && typeof state.activeQuest.id === "string" && state.activeQuest.id) {
    accepted.add(state.activeQuest.id);
  }
  if (isRecord(state.storyFlags)) {
    for (const key of Object.keys(state.storyFlags)) {
      const m = /^mission:([^:]+):accepted$/.exec(key);
      if (m && state.storyFlags[key]) accepted.add(m[1]);
    }
  }
  if (isRecord(state.missionHistory)) {
    for (const doneId of Object.keys(state.missionHistory)) {
      accepted.delete(doneId);
    }
  }
  state.acceptedQuests = Array.from(accepted);
  const rawStage = Number(state.storyStage);
  state.storyStage = Number.isFinite(rawStage) && rawStage >= 0 ? Math.floor(rawStage) : 0;
  state.schemaVersion = 2;
  return state;
}

/**
 * v2 -> v3: Backfill achievements and visibleFoes state containers.
 * @param {SavePayload} state
 * @returns {SavePayload}
 */
function migrateV2ToV3(state) {
  if (!isRecord(state.achievements)) {
    state.achievements = { unlocked: {}, stats: {}, activeTitle: null };
  } else {
    if (!isRecord(state.achievements.unlocked)) state.achievements.unlocked = {};
    if (!isRecord(state.achievements.stats)) state.achievements.stats = {};
    if (state.achievements.activeTitle !== null && typeof state.achievements.activeTitle !== "string") {
      state.achievements.activeTitle = null;
    }
  }
  if (!isRecord(state.visibleFoes)) {
    state.visibleFoes = {};
  }
  state.schemaVersion = 3;
  return state;
}

/** @type {ReadonlyArray<(state: SavePayload) => SavePayload>} */
const MIGRATION_STEPS = [migrateV0ToV1, migrateV1ToV2, migrateV2ToV3];

/**
 * Migrates a single save state object sequentially up to CURRENT_SAVE_SCHEMA_VERSION.
 * Always preserves existing fields and returns a cloned object.
 * @param {unknown} payload
 * @returns {SavePayload}
 */
export function migrateSavePayload(payload) {
  if (!isRecord(payload)) {
    return migrateSavePayload({});
  }
  if (isRecord(payload.slots)) {
    return migrateSaveBundle(payload);
  }
  const cloned = safeClone(payload);
  let version = getSaveSchemaVersion(cloned);
  if (version > CURRENT_SAVE_SCHEMA_VERSION) {
    return cloned;
  }
  while (version < CURRENT_SAVE_SCHEMA_VERSION) {
    const step = MIGRATION_STEPS[version];
    if (!step) break;
    step(cloned);
    version += 1;
  }
  cloned.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
  return cloned;
}

/**
 * Migrates a multi-slot save bundle and every occupied slot inside it.
 * @param {unknown} bundle
 * @returns {SavePayload}
 */
export function migrateSaveBundle(bundle) {
  if (!isRecord(bundle)) {
    return { schemaVersion: CURRENT_SAVE_SCHEMA_VERSION, slots: {} };
  }
  const cloned = safeClone(bundle);
  if (isRecord(cloned.slots)) {
    for (const slotId of Object.keys(cloned.slots)) {
      const entry = cloned.slots[slotId];
      if (isRecord(entry) && isRecord(entry.state)) {
        entry.state = migrateSavePayload(entry.state);
        entry.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
      }
    }
  }
  cloned.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
  return cloned;
}
