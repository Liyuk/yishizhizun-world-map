// @ts-check
/**
 * Versioned save-payload schema and sequential migration chain (v0 -> v1 -> v2 -> v3).
 * Ensures legacy saves and headless/web snapshots upgrade safely without dropping user progress.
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
 * Normalizes v3 extension containers (achievements, visibleFoes, relations, karma, bounty, npcRoam)
 * idempotently without overwriting existing user data.
 * @param {SavePayload} state
 * @returns {SavePayload}
 */
function normalizeV3Containers(state) {
  if (!isRecord(state.storyFlags)) state.storyFlags = {};
  if (!isRecord(state.missionHistory)) state.missionHistory = {};
  if (!Array.isArray(state.partyIds)) state.partyIds = [];
  if (!isRecord(state.companions)) state.companions = {};
  if (typeof state.scenarioId !== "string" || !state.scenarioId.trim()) state.scenarioId = "reincarnator";
  if (!Array.isArray(state.acceptedQuests)) {
    /** @type {Set<string>} */
    const accepted = new Set();
    if (isRecord(state.activeQuest) && typeof state.activeQuest.id === "string" && state.activeQuest.id) {
      accepted.add(state.activeQuest.id);
    }
    for (const key of Object.keys(state.storyFlags)) {
      const m = /^mission:([^:]+):accepted$/.exec(key);
      if (m && state.storyFlags[key]) accepted.add(m[1]);
    }
    for (const doneId of Object.keys(state.missionHistory)) {
      accepted.delete(doneId);
    }
    state.acceptedQuests = Array.from(accepted);
  }
  const rawStage = Number(state.storyStage);
  if (!Number.isFinite(rawStage) || rawStage < 0) state.storyStage = 0;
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
  if (!isRecord(state.relations)) {
    state.relations = {};
  }
  if (state.karma === null || state.karma === undefined || !Number.isFinite(Number(state.karma))) {
    const legacySin = Number(state.sin);
    state.karma = Number.isFinite(legacySin) ? legacySin : 0;
  }
  state.karma = Math.max(0, Math.min(100, Math.round(Number(state.karma) || 0)));
  const rawBounty = Number(state.bounty);
  state.bounty = Number.isFinite(rawBounty) && rawBounty > 0 ? Math.round(rawBounty) : 0;
  if (!isRecord(state.npcRoam)) {
    state.npcRoam = {};
  }
  if (!isRecord(state.sect)) {
    state.sect = {
      id: typeof state.sectId === "string" ? state.sectId : null,
      rank: Number.isFinite(Number(state.sectRank)) ? Math.max(0, Math.floor(Number(state.sectRank))) : 0,
      contrib: Number.isFinite(Number(state.sectContrib)) ? Math.max(0, Math.floor(Number(state.sectContrib))) : 0,
    };
  }
  if (!isRecord(state.professions)) {
    state.professions = {};
  }
  if (!isRecord(state.commissions)) {
    state.commissions = { active: [], completed: {}, count: 0 };
  } else {
    if (!Array.isArray(state.commissions.active)) state.commissions.active = [];
    if (!isRecord(state.commissions.completed)) state.commissions.completed = {};
    const rawCount = Number(state.commissions.count);
    state.commissions.count = Number.isFinite(rawCount) && rawCount >= 0 ? Math.floor(rawCount) : 0;
  }
  if (!isRecord(state.curios)) {
    state.curios = {};
  }
  if (!isRecord(state.travelFlags)) {
    state.travelFlags = {};
  }
  if (!isRecord(state.travelCooldowns)) {
    state.travelCooldowns = {};
  }
  const rawTravelCount = Number(state.travelCount);
  state.travelCount = Number.isFinite(rawTravelCount) && rawTravelCount >= 0 ? Math.floor(rawTravelCount) : 0;
  if (state.lastRouteType !== null && typeof state.lastRouteType !== "string") {
    state.lastRouteType = null;
  }
  if (!isRecord(state.town)) {
    state.town = {
      owned: false,
      siteId: null,
      name: "",
      level: 0,
      purchasedDay: 0,
      buildings: { training: 0, herbary: 0, smithy: 0, escort: 0, inn: 0, post: 0 },
      upgrades: {},
      vault: { silver: 0, merit: 0, herbs: 0, materials: 0, items: {} },
      residents: [],
      lastProcessedDay: 0,
      lastOfflineTs: 0,
      offlineEnabled: true,
      banditEvents: 0,
    };
  } else {
    state.town.owned = Boolean(state.town.owned);
    if (typeof state.town.siteId !== "string") state.town.siteId = null;
    if (typeof state.town.name !== "string") state.town.name = "";
    const rawLvl = Number(state.town.level);
    state.town.level = Number.isFinite(rawLvl) && rawLvl >= 0 ? Math.min(3, Math.floor(rawLvl)) : 0;
    const rawPDay = Number(state.town.purchasedDay);
    state.town.purchasedDay = Number.isFinite(rawPDay) && rawPDay >= 0 ? Math.floor(rawPDay) : 0;
    if (!isRecord(state.town.buildings)) state.town.buildings = {};
    for (const bKey of ["training", "herbary", "smithy", "escort", "inn", "post"]) {
      const lv = Number(state.town.buildings[bKey]);
      state.town.buildings[bKey] = Number.isFinite(lv) && lv >= 0 ? Math.min(3, Math.floor(lv)) : 0;
    }
    if (!isRecord(state.town.upgrades)) state.town.upgrades = {};
    if (!isRecord(state.town.vault)) state.town.vault = {};
    for (const vKey of ["silver", "merit", "herbs", "materials"]) {
      const v = Number(state.town.vault[vKey]);
      state.town.vault[vKey] = Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    }
    if (!isRecord(state.town.vault.items)) state.town.vault.items = {};
    if (!Array.isArray(state.town.residents)) state.town.residents = [];
    const rawLpd = Number(state.town.lastProcessedDay);
    state.town.lastProcessedDay = Number.isFinite(rawLpd) && rawLpd >= 0 ? Math.floor(rawLpd) : 0;
    const rawLts = Number(state.town.lastOfflineTs);
    state.town.lastOfflineTs = Number.isFinite(rawLts) && rawLts >= 0 ? Math.floor(rawLts) : 0;
    if (typeof state.town.offlineEnabled !== "boolean") state.town.offlineEnabled = true;
    const rawBandit = Number(state.town.banditEvents);
    state.town.banditEvents = Number.isFinite(rawBandit) && rawBandit >= 0 ? Math.floor(rawBandit) : 0;
  }
  if (!isRecord(state.dispatch)) {
    state.dispatch = {
      active: [],
      completed: [],
      history: [],
      autoManage: false,
      injuredUntil: {},
      seed: 1,
      totalCompleted: 0,
      totalSilver: 0,
      totalMerit: 0,
    };
  } else {
    if (!Array.isArray(state.dispatch.active)) state.dispatch.active = [];
    if (!Array.isArray(state.dispatch.completed)) state.dispatch.completed = [];
    if (!Array.isArray(state.dispatch.history)) state.dispatch.history = [];
    state.dispatch.autoManage = Boolean(state.dispatch.autoManage);
    if (!isRecord(state.dispatch.injuredUntil)) state.dispatch.injuredUntil = {};
    const rawSeed = Number(state.dispatch.seed);
    state.dispatch.seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 1;
    for (const k of ["totalCompleted", "totalSilver", "totalMerit"]) {
      const n = Number(state.dispatch[k]);
      state.dispatch[k] = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    }
  }
  if (isRecord(state.taiko)) {
    if (!isRecord(state.taiko.professions)) state.taiko.professions = {};
    if (!isRecord(state.taiko.betrayedSects)) state.taiko.betrayedSects = {};
    if (!Array.isArray(state.taiko.activeCommissions)) state.taiko.activeCommissions = [];
    if (!isRecord(state.taiko.completedCommissions)) state.taiko.completedCommissions = {};
    if (!isRecord(state.taiko.curios)) state.taiko.curios = {};
    const rawCommCount = Number(state.taiko.commissionCount);
    state.taiko.commissionCount = Number.isFinite(rawCommCount) && rawCommCount >= 0 ? Math.floor(rawCommCount) : 0;
  }
  if (!isRecord(state.timeline)) {
    const cal = isRecord(state.calendar) ? state.calendar : null;
    const yr = cal && Number.isFinite(Number(cal.year)) ? Math.max(1, Math.floor(Number(cal.year))) : 1;
    const mo = cal && Number.isFinite(Number(cal.month)) ? Math.max(1, Math.min(12, Math.floor(Number(cal.month)))) : 1;
    const dy = cal && Number.isFinite(Number(cal.day)) ? Math.max(1, Math.min(30, Math.floor(Number(cal.day)))) : 1;
    const curDay = (yr - 1) * 360 + (mo - 1) * 30 + dy;
    const stg = Number.isFinite(Number(state.storyStage)) ? Math.max(0, Math.floor(Number(state.storyStage))) : 0;
    const inferredChapter = stg <= 1 ? 0 : Math.min(7, stg - 1);
    const prepByChapter = [90, 90, 100, 105, 120, 120, 120, 90];
    const prepDays = prepByChapter[inferredChapter] || 90;
    state.timeline = {
      chapterIndex: inferredChapter,
      chapterStartDay: curDay,
      deadlineDay: curDay + prepDays,
      nextNormalEventDay: curDay + 30,
      deathEventsDone: {},
      deathWarningsShown: {},
      chapterResults: {},
      skippedTotalDays: 0,
      activeDeathMission: null,
      lastCheckedDay: curDay
    };
  } else {
    const tl = state.timeline;
    const ci = Number(tl.chapterIndex);
    tl.chapterIndex = Number.isFinite(ci) && ci >= 0 ? Math.min(7, Math.floor(ci)) : 0;
    const cs = Number(tl.chapterStartDay);
    tl.chapterStartDay = Number.isFinite(cs) && cs >= 1 ? Math.floor(cs) : 1;
    const dl = Number(tl.deadlineDay);
    tl.deadlineDay = Number.isFinite(dl) && dl >= tl.chapterStartDay ? Math.floor(dl) : tl.chapterStartDay + 90;
    const nn = Number(tl.nextNormalEventDay);
    tl.nextNormalEventDay = Number.isFinite(nn) && nn >= 1 ? Math.floor(nn) : tl.chapterStartDay + 30;
    if (!isRecord(tl.deathEventsDone)) tl.deathEventsDone = {};
    if (!isRecord(tl.deathWarningsShown)) tl.deathWarningsShown = {};
    if (!isRecord(tl.chapterResults)) tl.chapterResults = {};
    const sk = Number(tl.skippedTotalDays);
    tl.skippedTotalDays = Number.isFinite(sk) && sk >= 0 ? Math.floor(sk) : 0;
    if (tl.activeDeathMission !== null && !isRecord(tl.activeDeathMission)) tl.activeDeathMission = null;
    const lc = Number(tl.lastCheckedDay);
    tl.lastCheckedDay = Number.isFinite(lc) && lc >= 1 ? Math.floor(lc) : tl.chapterStartDay;
  }
  return state;
}

/**
 * v2 -> v3: Backfill achievements, visibleFoes, relations, karma, bounty, and npcRoam containers.
 * @param {SavePayload} state
 * @returns {SavePayload}
 */
function migrateV2ToV3(state) {
  normalizeV3Containers(state);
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
  normalizeV3Containers(cloned);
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
