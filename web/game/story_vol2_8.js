// @ts-check
/* 卷二至卷八原著顺序主线与支线能力层（纯能力层：0 DOM、0 Vendor、零裸随机） */
(function () {
  "use strict";

  /**
   * @typedef {{ id: string, qty: number }} StoryItemReward
   * @typedef {{ name: string, realm: string, weaponKind: string, sparScale: number, fieldId?: string, isOriginal?: boolean }} StoryBossSpec
   * @typedef {{ summary: string, openingLine?: string, victoryLine?: string }} StoryScenarioText
   * @typedef {{ id: string, label: string, icon: string, tag: string, kind: "battle" | "complete", factionRep?: { id: string, delta: number, reason: string } }} StoryActionDef
   * @typedef {{
   *   id: string,
   *   volume: number,
   *   stage: number,
   *   act?: number,
   *   isVolumeFinal?: boolean,
   *   category: "sect" | "side",
   *   categoryLabel: string,
   *   chapter: string,
   *   title: string,
   *   prereqQuestIds?: string[],
   *   nextQuestId?: string | null,
   *   poiId: string,
   *   triggerPoiIds?: string[],
   *   buildingIds?: string[],
   *   worldName: string,
   *   difficulty: string,
   *   keyNpcs?: string[],
   *   desc: string,
   *   objective: string,
   *   guideText?: string,
   *   bossName?: string,
   *   meritReward?: number,
   *   silverReward?: number,
   *   itemRewards?: StoryItemReward[],
   *   isOriginal?: boolean,
   *   originalNote?: string,
   *   boss?: StoryBossSpec,
   *   scenarioVariants?: { reincarnator?: StoryScenarioText, mengqi?: StoryScenarioText },
   *   actions?: StoryActionDef[]
   * }} StoryQuestDef
   */

  /** @type {{ version: number, volumes: any[], canonRealmOverrides: Record<string, string[]>, quests: StoryQuestDef[] }} */
  var DATA = {
    version: 2,
    volumes: [],
    canonRealmOverrides: {},
    quests: []
  };

  /** @type {Map<string, StoryQuestDef>} */
  var QUEST_MAP = new Map();
  var LOADED = false;
  var READY_PROMISE = null;

  /**
   * 写入并索引卷二至卷八数据包
   * @param {any} raw
   */
  function setData(raw) {
    if (!raw || typeof raw !== "object") return false;
    DATA = {
      version: Number(raw.version) || 2,
      volumes: Array.isArray(raw.volumes) ? raw.volumes.slice() : [],
      canonRealmOverrides: raw.canonRealmOverrides && typeof raw.canonRealmOverrides === "object"
        ? { ...raw.canonRealmOverrides }
        : {},
      quests: Array.isArray(raw.quests) ? raw.quests.slice() : []
    };
    QUEST_MAP = new Map();
    for (var i = 0; i < DATA.quests.length; i++) {
      var q = DATA.quests[i];
      if (q && q.id) QUEST_MAP.set(q.id, q);
    }
    LOADED = DATA.quests.length > 0;
    return LOADED;
  }

  /**
   * 异步加载 data/game_story_vol2_8.json（兼容 dev 与 dist 路径替换）
   * @param {string} [url]
   * @returns {Promise<boolean>}
   */
  function load(url) {
    var target = url || "../data/game_story_vol2_8.json";
    if (typeof fetch !== "function") {
      READY_PROMISE = Promise.resolve(LOADED);
      return READY_PROMISE;
    }
    READY_PROMISE = fetch(target)
      .then(function (resp) {
        if (!resp || !resp.ok) return null;
        return resp.json();
      })
      .then(function (json) {
        if (json) {
          setData(json);
          var g = /** @type {any} */ (globalThis);
          if (g.GameState && typeof g.GameState.emit === "function") {
            g.GameState.emit("storyVol28Ready", { count: DATA.quests.length });
          }
        }
        return LOADED;
      })
      .catch(function () {
        return LOADED;
      });
    return READY_PROMISE;
  }

  /** @returns {boolean} */
  function isLoaded() {
    return LOADED;
  }

  /** @returns {StoryQuestDef[]} */
  function getQuests() {
    return DATA.quests.slice();
  }

  /**
   * @param {string} id
   * @returns {StoryQuestDef | null}
   */
  function getQuest(id) {
    return QUEST_MAP.get(id) || null;
  }

  /**
   * @param {number} vol
   */
  function getVolumeMeta(vol) {
    for (var i = 0; i < DATA.volumes.length; i++) {
      if (DATA.volumes[i].vol === vol) return DATA.volumes[i];
    }
    return null;
  }

  /** @returns {any[]} */
  function getVolumes() {
    return DATA.volumes.slice();
  }

  /** @returns {Record<string, string[]>} */
  function getCanonRealmOverrides() {
    return { ...DATA.canonRealmOverrides };
  }

  /**
   * 根据剧本（reincarnator / mengqi）获取任务专属文本
   * @param {StoryQuestDef | null} quest
   * @param {string} [scenarioId]
   * @returns {StoryScenarioText}
   */
  function getScenarioText(quest, scenarioId) {
    if (!quest) return { summary: "", openingLine: "", victoryLine: "" };
    var key = scenarioId === "mengqi" ? "mengqi" : "reincarnator";
    var variants = quest.scenarioVariants || {};
    var chosen = variants[key] || variants.reincarnator || variants.mengqi;
    if (chosen) {
      return {
        summary: chosen.summary || quest.desc || "",
        openingLine: chosen.openingLine || "",
        victoryLine: chosen.victoryLine || chosen.summary || ""
      };
    }
    return {
      summary: quest.desc || "",
      openingLine: "",
      victoryLine: quest.desc || ""
    };
  }

  /**
   * 获取任务引导文本
   * @param {string} questId
   * @param {string} [scenarioId]
   * @returns {string}
   */
  function getQuestGuide(questId, scenarioId) {
    var q = QUEST_MAP.get(questId);
    if (!q) return "";
    var base = q.guideText || ("前往" + (q.worldName || q.poiId) + "推进「" + q.title + "」。");
    if (scenarioId === "mengqi" && q.scenarioVariants && q.scenarioVariants.mengqi && q.scenarioVariants.mengqi.openingLine) {
      return base + "（孟奇视角：" + q.scenarioVariants.mengqi.openingLine + "）";
    }
    return base;
  }

  /**
   * 计算任务完成后需要写入的 storyFlags 补丁
   * @param {string} questId
   * @returns {Record<string, boolean>}
   */
  function getStageFlagsForCompletion(questId) {
    /** @type {Record<string, boolean>} */
    var flags = {};
    if (!questId) return flags;
    flags["mission:" + questId + ":done"] = true;
    if (questId === "m_hanhai_01") flags["hanhai:act1"] = true;
    if (questId === "m_hanhai_01b") flags["hanhai:act1b"] = true;
    if (questId === "m_hanhai_02") flags["hanhai:act2"] = true;
    if (questId === "m_hanhai_03") flags["hanhai:act3"] = true;
    if (questId === "m_hanhai_04") flags["hanhai:completed"] = true;
    var q = QUEST_MAP.get(questId);
    if (q && q.isVolumeFinal) {
      var meta = getVolumeMeta(q.volume);
      if (meta && meta.completionFlag) flags[meta.completionFlag] = true;
    }
    if (questId === "m_vol8_03") {
      flags["vol8:completed"] = true;
      flags["ending:yishizhizun"] = true;
    }
    return flags;
  }

  /**
   * 判断旧存档是否已经越过该卷或该主线节点（避免新增过渡幕反向骚扰旧档）
   * @param {StoryQuestDef} quest
   * @param {Record<string, any>} hist
   */
  function isSupersededByProgress(quest, hist) {
    if (!quest || quest.category !== "sect") return false;
    var meta = getVolumeMeta(quest.volume);
    if (meta && meta.finalQuestId && meta.finalQuestId !== quest.id && Object.prototype.hasOwnProperty.call(hist, meta.finalQuestId)) {
      return true;
    }
    if (quest.nextQuestId && Object.prototype.hasOwnProperty.call(hist, quest.nextQuestId)) {
      return true;
    }
    return false;
  }

  /**
   * 判断任务前置条件是否满足
   * @param {StoryQuestDef} quest
   * @param {Record<string, any>} hist
   * @param {any} state
   */
  function isPrereqMet(quest, hist, state) {
    if (!quest) return false;
    if (Object.prototype.hasOwnProperty.call(hist, quest.id)) return false;
    if (isSupersededByProgress(quest, hist)) return false;
    var prereqs = Array.isArray(quest.prereqQuestIds) ? quest.prereqQuestIds : [];
    for (var i = 0; i < prereqs.length; i++) {
      var reqId = prereqs[i];
      if (!Object.prototype.hasOwnProperty.call(hist, reqId)) {
        // 兼容旧存档：卷一少林出山后若处于 stage>=2 允许直接接卷二第一幕
        if (quest.id === "m_hanhai_01" && reqId === "m_shaolin_05" && (Number(state && state.storyStage) || 1) >= 2) {
          continue;
        }
        return false;
      }
    }
    return true;
  }

  /**
   * 数据驱动动作解释器：根据当前 POI、L2 建筑和游戏状态返回可执行的卷二至卷八任务动作规格
   * @param {{ poiId: string, buildingId?: string | null, state?: any, scenarioId?: string }} ctx
   */
  /**
   * 写入剧情选择的持久化后果（state.storyConsequences）并结算即时声望/银两/物品
   * @param {any} stateApi
   * @param {any} consequence
   * @param {string} questId
   */
  function applyChoiceConsequence(stateApi, consequence, questId) {
    if (!stateApi || !consequence || !consequence.flag) return null;
    var s = typeof stateApi.get === "function" ? stateApi.get() : stateApi;
    var prev = (s && s.storyConsequences && typeof s.storyConsequences === "object") ? s.storyConsequences : {};
    if (prev[consequence.flag]) return prev[consequence.flag];
    var entry = {
      flag: consequence.flag,
      questId: questId || "",
      label: consequence.label || "",
      nextQuestEffect: consequence.nextQuestEffect ? { ...consequence.nextQuestEffect } : null,
      endingTag: consequence.endingTag || null,
      endingTitle: consequence.endingTitle || null,
      endingNote: consequence.endingNote || null,
      at: Date.now()
    };
    var nextMap = { ...prev, [consequence.flag]: entry };
    if (typeof stateApi.set === "function") stateApi.set({ storyConsequences: nextMap });
    var silverDelta = Number(consequence.silverDelta) || 0;
    if (silverDelta < 0 && typeof stateApi.spendSilver === "function") {
      stateApi.spendSilver(Math.min(Number(s.silver) || 0, Math.abs(silverDelta)), consequence.label || "剧情抉择");
    } else if (silverDelta > 0 && typeof stateApi.addSilver === "function") {
      stateApi.addSilver(silverDelta, consequence.label || "剧情抉择");
    }
    var meritDelta = Number(consequence.meritDelta) || 0;
    if (meritDelta > 0 && typeof stateApi.addMerit === "function") {
      stateApi.addMerit(meritDelta, consequence.label || "剧情抉择");
    }
    if (consequence.factionRep && consequence.factionRep.id && typeof stateApi.addFactionRep === "function") {
      stateApi.addFactionRep(consequence.factionRep.id, consequence.factionRep.delta || 0, consequence.factionRep.reason || consequence.label || "剧情抉择");
    }
    if (consequence.itemReward && consequence.itemReward.id && typeof stateApi.addItem === "function") {
      stateApi.addItem(consequence.itemReward.id, consequence.itemReward.qty || 1, "剧情抉择馈赠", { preserve: true });
    }
    return entry;
  }

  /**
   * 汇总先前剧情选择对目标主线幕次（尤其是终幕首领战）的影响
   * @param {string} questId
   * @param {any} state
   */
  function getBossModifiersForQuest(questId, state) {
    var out = { bossScaleDelta: 0, playerBonusQi: 0, meritBonus: 0, silverBonus: 0, notes: [] };
    if (!questId || !state || !state.storyConsequences || typeof state.storyConsequences !== "object") return out;
    var keys = Object.keys(state.storyConsequences);
    for (var i = 0; i < keys.length; i++) {
      var entry = state.storyConsequences[keys[i]];
      var eff = entry && entry.nextQuestEffect;
      if (!eff || eff.targetQuestId !== questId) continue;
      out.bossScaleDelta += Number(eff.bossScaleDelta) || 0;
      out.playerBonusQi += Number(eff.playerBonusQi) || 0;
      out.meritBonus += Number(eff.meritBonus) || 0;
      out.silverBonus += Number(eff.silverBonus) || 0;
      if (eff.note) out.notes.push(eff.note);
    }
    out.bossScaleDelta = Math.max(-0.12, Math.min(0.10, Number(out.bossScaleDelta.toFixed(3))));
    return out;
  }

  /**
   * 根据卷八选择标记返回结局评语分支
   * @param {any} state
   */
  function getEndingSummaryBranch(state) {
    var cons = (state && state.storyConsequences && typeof state.storyConsequences === "object") ? state.storyConsequences : {};
    var keys = Object.keys(cons);
    for (var i = 0; i < keys.length; i++) {
      var entry = cons[keys[i]];
      if (entry && entry.endingTag) {
        return {
          tag: entry.endingTag,
          title: entry.endingTitle || "元始天尊 · 一世为尊",
          note: entry.endingNote || ""
        };
      }
    }
    return {
      tag: "default",
      title: "元始天尊 · 一世为尊",
      note: "诸果之因归于一念，你于紫霄彼岸证得一世之尊。"
    };
  }

  function getActionsForContext(ctx) {
    var out = [];
    if (!ctx || !ctx.poiId || !DATA.quests.length) return out;
    var state = ctx.state || {};
    var hist = state.missionHistory || {};
    var scenarioId = ctx.scenarioId || state.scenarioId || "reincarnator";
    var bId = ctx.buildingId || "";

    for (var i = 0; i < DATA.quests.length; i++) {
      var q = DATA.quests[i];
      if (!isPrereqMet(q, hist, state)) continue;
      var triggers = Array.isArray(q.triggerPoiIds) && q.triggerPoiIds.length ? q.triggerPoiIds : [q.poiId];
      if (triggers.indexOf(ctx.poiId) === -1) continue;

      // 若玩家处于 L2 内城指定建筑内，且该任务限定了本 POI 建筑锚点，则按锚点过滤；在 POI 顶层（无 bId）始终可见
      if (bId && Array.isArray(q.buildingIds) && q.buildingIds.length) {
        if (q.buildingIds.indexOf(bId) === -1) continue;
      }

      var sText = getScenarioText(q, scenarioId);
      var actions = Array.isArray(q.actions) ? q.actions : [];
      var mods = getBossModifiersForQuest(q.id, state);
      for (var j = 0; j < actions.length; j++) {
        var act = actions[j];
        var bossSpec = act.kind === "battle" && q.boss ? { ...q.boss } : null;
        if (bossSpec && mods.bossScaleDelta) {
          bossSpec.sparScale = Number(Math.max(0.55, (Number(bossSpec.sparScale) || 0.82) + mods.bossScaleDelta).toFixed(3));
        }
        out.push({
          questId: q.id,
          volume: q.volume,
          stage: q.stage,
          actionId: act.id,
          label: act.label,
          icon: act.icon || (act.kind === "battle" ? "sword" : "scroll"),
          tag: act.tag || q.difficulty,
          kind: act.kind,
          boss: bossSpec,
          bossModifiers: mods,
          consequence: act.consequence ? { ...act.consequence } : null,
          summary: sText.summary,
          openingLine: sText.openingLine,
          victoryLine: sText.victoryLine,
          factionRep: act.factionRep ? { ...act.factionRep } : null,
          returnPoiId: ctx.poiId,
          isOriginal: Boolean(q.isOriginal || (q.boss && q.boss.isOriginal))
        });
      }
    }
    return out;
  }

  /**
   * 获取指定原著 NPC 在指定剧情阶段（0-7）的境界覆盖
   * @param {string} npcName
   * @param {number} stage
   * @returns {string | null}
   */
  function getCanonNpcRealm(npcName, stage) {
    var arr = DATA.canonRealmOverrides[npcName];
    if (!Array.isArray(arr) || !arr.length) return null;
    var idx = Math.max(0, Math.min(arr.length - 1, Math.floor(Number(stage) || 0)));
    return arr[idx] || null;
  }

  // 启动时自动拉取数据
  load();

  var api = {
    load: load,
    setData: setData,
    isLoaded: isLoaded,
    get ready() { return READY_PROMISE || Promise.resolve(LOADED); },
    getQuests: getQuests,
    getQuest: getQuest,
    getVolumes: getVolumes,
    getVolumeMeta: getVolumeMeta,
    getCanonRealmOverrides: getCanonRealmOverrides,
    getCanonNpcRealm: getCanonNpcRealm,
    getScenarioText: getScenarioText,
    getQuestGuide: getQuestGuide,
    getStageFlagsForCompletion: getStageFlagsForCompletion,
    applyChoiceConsequence: applyChoiceConsequence,
    getBossModifiersForQuest: getBossModifiersForQuest,
    getEndingSummaryBranch: getEndingSummaryBranch,
    getActionsForContext: getActionsForContext
  };

  if (typeof globalThis !== "undefined") {
    /** @type {any} */ (globalThis).GameStoryVol28 = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
