/* =========================================================
 * 游戏版 NPC 每日自主游历适配层（接入 EngineCore.stepNpcRoaming）
 * - 通过 EngineCore.plugins 注册 "yishizhizun:npc-roam" 插件
 * - 响应 onDayPass：让不在队的江湖人物在相连据点间游历、切磋涨修为
 * - 严格遵守主线境界上限（GameStoryDirector storyStage -> ceilingTier）
 * - 响应 onQuestEvent：主线推进时将关键剧情人物收敛至下阶段目标据点
 * ========================================================= */
(function () {
  "use strict";

  var REALM_TIERS = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  var HIGH_LOCKED_REALMS = { "传说": true, "造化": true, "彼岸": true };
  var STAGE_CEILING = [0, 0, 1, 2, 2, 3, 4, 5];

  var cachedGraph = null;
  var pluginRegistered = false;

  function realmToTier(realm) {
    var idx = REALM_TIERS.indexOf(realm);
    return idx >= 0 ? idx : 0;
  }

  function ceilingForState(s) {
    var stage = 1;
    if (window.GameStoryDirector && typeof window.GameStoryDirector.getStoryStage === "function") {
      stage = window.GameStoryDirector.getStoryStage(s);
    } else if (s && Number.isFinite(Number(s.storyStage))) {
      stage = Math.floor(Number(s.storyStage));
    }
    var idx = Math.max(0, Math.min(STAGE_CEILING.length - 1, stage));
    return STAGE_CEILING[idx];
  }

  function buildWorldGraph() {
    if (cachedGraph) return cachedGraph;
    var wd = window.WORLD_DATA || {};
    var wiki = window.WIKI_DATA || {};
    var pois = Array.isArray(wd.pois) ? wd.pois : [];
    var routes = Array.isArray(wd.routes) ? wd.routes : [];
    var neighborMap = {};
    pois.forEach(function (p) {
      if (p && p.id) neighborMap[p.id] = {};
    });
    routes.forEach(function (r) {
      var a = r && (r.from || r.source || (Array.isArray(r.pois) ? r.pois[0] : null));
      var b = r && (r.to || r.target || (Array.isArray(r.pois) ? r.pois[1] : null));
      if (a && b && neighborMap[a] && neighborMap[b] && a !== b) {
        neighborMap[a][b] = true;
        neighborMap[b][a] = true;
      }
    });
    var nodes = pois.map(function (p) {
      return {
        id: p.id,
        region: p.region || p.region_id || "",
        neighbors: Object.keys(neighborMap[p.id] || {}),
        safe: p.zone_safety === "safe"
      };
    });
    var validNode = {};
    nodes.forEach(function (n) { validNode[n.id] = true; });
    var fallbackNode = validNode["poi_shaolin"] ? "poi_shaolin" : (nodes[0] ? nodes[0].id : "");

    var chars = Array.isArray(wiki.characters) ? wiki.characters : [];
    var npcs = [];
    for (var i = 0; i < chars.length && npcs.length < 48; i++) {
      var c = chars[i];
      if (!c || !c.id) continue;
      var home = (c.poi_id && validNode[c.poi_id]) ? c.poi_id : fallbackNode;
      if (!home) continue;
      var rName = c.realm || "蓄气";
      var locked = Boolean(HIGH_LOCKED_REALMS[rName]);
      var tier = realmToTier(rName);
      npcs.push({
        id: c.id,
        homeNodeId: home,
        tier: locked ? tier : Math.min(tier, 2),
        maxTier: locked ? tier : 5,
        locked: locked,
        mobile: !locked
      });
    }
    cachedGraph = { nodes: nodes, npcs: npcs };
    return cachedGraph;
  }

  function stepForDay(day, convergeMap) {
    if (!window.EngineCore || typeof window.EngineCore.stepNpcRoaming !== "function") return null;
    if (!window.GameState || typeof window.GameState.get !== "function") return null;
    var s = window.GameState.get();
    var graph = buildWorldGraph();
    if (!graph.nodes.length) return null;
    var ceiling = ceilingForState(s);
    var seed = "npc-roam:" + (s.scenarioId || "reincarnator") + ":" + String(day || 1);
    var rng = window.EngineCore.createRng(seed);
    var simState = {
      day: day || 1,
      currentPoiId: s.currentPoiId,
      partyIds: Array.isArray(s.partyIds) ? s.partyIds.slice() : [],
      npcRoam: s.npcRoam && typeof s.npcRoam === "object" ? JSON.parse(JSON.stringify(s.npcRoam)) : {}
    };
    var res = window.EngineCore.stepNpcRoaming(simState, graph, ceiling, rng, {
      day: day || 1,
      convergeMap: convergeMap || undefined
    });
    window.GameState.set({ npcRoam: res.npcRoam });
    return res;
  }

  function convergeForQuest(payload) {
    if (!payload || payload.type !== "completed") return;
    if (!window.EngineCore || typeof window.EngineCore.convergeNpcs !== "function") return;
    if (!window.GameState || typeof window.GameState.get !== "function") return;
    var quest = payload.quest;
    var targetPoi = quest && quest.nextPoiId ? quest.nextPoiId : (quest && quest.poiId ? quest.poiId : null);
    if (!targetPoi) return;
    var s = window.GameState.get();
    var simState = {
      day: (s.calendar && s.calendar.day) || 1,
      npcRoam: s.npcRoam && typeof s.npcRoam === "object" ? JSON.parse(JSON.stringify(s.npcRoam)) : {}
    };
    // 收敛核心主角团（若未在队中）到下阶段剧情据点
    var coreIds = ["char_001", "char_002", "char_003", "char_004"];
    var party = Array.isArray(s.partyIds) ? s.partyIds : [];
    var assignments = {};
    coreIds.forEach(function (id) {
      if (party.indexOf(id) < 0 && id !== s.protagonistId) assignments[id] = targetPoi;
    });
    if (Object.keys(assignments).length) {
      window.EngineCore.convergeNpcs(simState, assignments, simState.day);
      window.GameState.set({ npcRoam: simState.npcRoam });
    }
  }

  function registerPlugin() {
    if (pluginRegistered) return true;
    if (!window.EngineCore || !window.EngineCore.plugins) return false;
    if (window.EngineCore.plugins.has("yishizhizun:npc-roam")) {
      pluginRegistered = true;
      return true;
    }
    window.EngineCore.plugins.register({
      id: "yishizhizun:npc-roam",
      hooks: {
        onDayPass: function (ctx) {
          var nextDay = (ctx && ctx.nextDay) || 1;
          stepForDay(nextDay);
        },
        onQuestEvent: function (ctx) {
          convergeForQuest(ctx);
        }
      }
    });
    pluginRegistered = true;
    return true;
  }

  function getNpcNode(charId) {
    var s = window.GameState && window.GameState.get ? window.GameState.get() : null;
    var entry = s && s.npcRoam && s.npcRoam[charId];
    return entry ? entry.nodeId : null;
  }

  function getNpcsAt(poiId) {
    var s = window.GameState && window.GameState.get ? window.GameState.get() : null;
    var roam = (s && s.npcRoam) || {};
    return Object.keys(roam).filter(function (id) { return roam[id] && roam[id].nodeId === poiId; });
  }

  window.GameWorldRoam = {
    step: stepForDay,
    getNpcNode: getNpcNode,
    getNpcsAt: getNpcsAt,
    registerPlugin: registerPlugin,
    ceilingForState: ceilingForState
  };

  if (!registerPlugin() && typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("engine-core-ready", function () {
      registerPlugin();
    }, { once: true });
  }
})();
