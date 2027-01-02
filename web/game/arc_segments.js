/* 《一世之尊》1–5 卷限时段落统一状态机（中间能力层 capability）
 * 严禁触碰 DOM、Vendor 或表现层全局；所有界面渲染均由 web/game/arc_ui.js 订阅驱动。
 */
(function () {
  "use strict";

  var SOURCE = "../data/game_arc_segments.json";
  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];

  var db = null;
  var pluginRegistered = false;

  function clone(v) {
    return JSON.parse(JSON.stringify(v == null ? null : v));
  }

  function loadDb() {
    if (db) return db;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", SOURCE, false);
      xhr.send(null);
      if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.responseText)) {
        db = JSON.parse(xhr.responseText);
        return db;
      }
    } catch (err) {}
    db = { version: 1, maxCarryWuxingPerSegment: 2, maxCarryWuxingTotal: 8, segments: [] };
    return db;
  }

  function segments() {
    var data = loadDb();
    return Array.isArray(data.segments) ? data.segments : [];
  }

  function getSegmentById(id) {
    var list = segments();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0] || null;
  }

  function getSegmentByIndex(idx) {
    var list = segments();
    if (!list.length) return null;
    var safe = Math.max(0, Math.min(list.length - 1, Number(idx) || 0));
    return list[safe];
  }

  function currentDayOf(state) {
    if (window.GameCalendar && typeof window.GameCalendar.dayNumber === "function") {
      return window.GameCalendar.dayNumber(state && state.calendar);
    }
    return 1;
  }

  function realmIdxOf(realm) {
    var idx = REALM_ORDER.indexOf(String(realm || ""));
    return idx >= 0 ? idx : 0;
  }

  function uniquePush(arr, item) {
    if (!item) return arr;
    var list = Array.isArray(arr) ? arr.slice() : [];
    if (list.indexOf(item) < 0) list.push(item);
    return list;
  }

  function captureCheckpoint(state, segment) {
    if (!state) return null;
    return {
      segmentId: segment ? segment.id : "arc_1_1",
      capturedAtDay: currentDayOf(state),
      calendar: clone(state.calendar),
      currentPoiId: state.currentPoiId || (segment && segment.startPoiId) || "poi_shaolin",
      realm: state.realm || "蓄气",
      outerHp: state.outerHp,
      outerMax: state.outerMax,
      innerHp: state.innerHp,
      innerMax: state.innerMax,
      silver: Number(state.silver) || 0,
      merit: Number(state.merit) || 0,
      reputation: Number(state.reputation) || 0,
      inventory: clone(state.inventory || []),
      exploredPois: clone(state.exploredPois || ["poi_shaolin"]),
      attrs: clone(state.attrs || {})
    };
  }

  function buildInitialArc(state, segmentIndex) {
    var seg = getSegmentByIndex(segmentIndex || 0);
    var day = currentDayOf(state);
    var dur = seg ? Number(seg.durationDays) || 30 : 30;
    return {
      version: 1,
      currentSegmentId: seg ? seg.id : "arc_1_1",
      currentIndex: seg ? seg.index : 0,
      startDay: day,
      deadlineDay: day + dur,
      completedNodeIds: [],
      completedSegments: [],
      claimedOnceIds: [],
      seenDialogIds: [],
      unlockedManualCodex: [],
      retryCount: 0,
      segmentRetries: {},
      wuxingCarryBonus: 0,
      status: "active",
      pendingTransition: null,
      pendingFailure: null,
      endingSummary: null,
      checkpoint: captureCheckpoint(state, seg)
    };
  }

  function ensure(stateOverride) {
    var gs = window.GameState;
    var s = stateOverride || (gs && gs.get ? gs.get() : null);
    if (!s) return null;
    var list = segments();
    if (!list.length) return s.arc || null;
    if (s.arc && typeof s.arc === "object" && s.arc.currentSegmentId && getSegmentById(s.arc.currentSegmentId)) {
      var arc = s.arc;
      var patched = false;
      var next = clone(arc);
      if (!Array.isArray(next.completedNodeIds)) { next.completedNodeIds = []; patched = true; }
      if (!Array.isArray(next.completedSegments)) { next.completedSegments = []; patched = true; }
      if (!Array.isArray(next.claimedOnceIds)) { next.claimedOnceIds = []; patched = true; }
      if (!Array.isArray(next.seenDialogIds)) { next.seenDialogIds = []; patched = true; }
      if (!Array.isArray(next.unlockedManualCodex)) { next.unlockedManualCodex = []; patched = true; }
      if (!next.segmentRetries || typeof next.segmentRetries !== "object") { next.segmentRetries = {}; patched = true; }
      if (!next.checkpoint) {
        next.checkpoint = captureCheckpoint(s, getSegmentById(next.currentSegmentId));
        patched = true;
      }
      if (patched && !stateOverride && gs && gs.set) {
        gs.set({ arc: next });
        return next;
      }
      return patched ? next : arc;
    }
    var fresh = buildInitialArc(s, 0);
    if (!stateOverride && gs && gs.set) {
      gs.set({ arc: fresh });
    }
    return fresh;
  }

  function getStatus(stateOverride) {
    var gs = window.GameState;
    var s = stateOverride || (gs && gs.get ? gs.get() : null);
    if (!s) return null;
    var arc = ensure(s);
    var seg = getSegmentById(arc && arc.currentSegmentId);
    if (!arc || !seg) return null;
    var curDay = currentDayOf(s);
    var remainingDays = Math.max(0, Number(arc.deadlineDay) - curDay);
    var totalDays = Math.max(1, Number(seg.durationDays) || 30);
    var elapsedDays = Math.max(0, totalDays - remainingDays);
    var minNodes = (seg.gateBoss && Number(seg.gateBoss.minNodesRequired)) || 2;
    var completedCount = (arc.completedNodeIds || []).length;
    var canChallengeGate = arc.status === "active" && completedCount >= minNodes;
    var isExpired = arc.status === "active" && remainingDays <= 0;
    return {
      arc: arc,
      segment: seg,
      totalSegments: segments().length,
      currentDay: curDay,
      remainingDays: remainingDays,
      totalDays: totalDays,
      elapsedDays: elapsedDays,
      completedCount: completedCount,
      totalNodes: (seg.nodes || []).length,
      minNodesRequired: minNodes,
      canChallengeGate: canChallengeGate,
      isExpired: isExpired,
      isCompleted: arc.status === "completed"
    };
  }

  function applyRewards(state, arc, rewardKey, rewards, segTitle) {
    var gs = window.GameState;
    if (!rewards || !gs) return { granted: false, summary: "" };
    if (arc.claimedOnceIds.indexOf(rewardKey) >= 0) {
      return { granted: false, summary: "一次性机缘已领（重历不重复发放）" };
    }
    arc.claimedOnceIds = uniquePush(arc.claimedOnceIds, rewardKey);
    var parts = [];
    if (rewards.silver > 0 && gs.addSilver) {
      gs.addSilver(rewards.silver, segTitle || "主线段落机缘");
      parts.push("银两 +" + rewards.silver);
    }
    if (rewards.merit > 0 && gs.addMerit) {
      gs.addMerit(rewards.merit, segTitle || "主线段落机缘");
      parts.push("善功 +" + rewards.merit);
    }
    if (rewards.reputation > 0) {
      var curS = gs.get();
      gs.set({ reputation: (Number(curS.reputation) || 0) + Number(rewards.reputation) });
      parts.push("声望 +" + rewards.reputation);
    }
    if (rewards.manualName) {
      arc.unlockedManualCodex = uniquePush(arc.unlockedManualCodex, rewards.manualName);
      parts.push("收录图谱「" + rewards.manualName + "」");
    }
    if (rewards.realmPromote) {
      var nowS = gs.get();
      if (realmIdxOf(rewards.realmPromote) > realmIdxOf(nowS.realm)) {
        var newMaxHp = Math.max(Number(nowS.outerMax) || 120, 120 + realmIdxOf(rewards.realmPromote) * 80);
        var newMaxQi = Math.max(Number(nowS.innerMax) || 120, 120 + realmIdxOf(rewards.realmPromote) * 80);
        gs.set({
          realm: rewards.realmPromote,
          outerMax: newMaxHp,
          outerHp: newMaxHp,
          innerMax: newMaxQi,
          innerHp: newMaxQi
        });
        parts.push("境界突破至「" + rewards.realmPromote + "」");
        if (window.GameRankings && window.GameRankings.recordBreakthrough) {
          try { window.GameRankings.recordBreakthrough(rewards.realmPromote); } catch (e) {}
        }
      }
    }
    if (rewards.deedTitle && window.GameRankings && window.GameRankings.recordQuest) {
      try { window.GameRankings.recordQuest(rewards.deedTitle, rewards.smallWorld ? "smallWorld" : "quest"); } catch (e) {}
    }
    if (rewards.rankDeed && window.GameRankings && window.GameRankings.recordQuest) {
      try { window.GameRankings.recordQuest(rewards.rankDeed, "smallWorld"); } catch (e) {}
    }
    return { granted: true, summary: parts.join(" · ") };
  }

  function advanceNode(nodeId) {
    var gs = window.GameState;
    if (!gs) return { ok: false, reason: "no_state" };
    var s = gs.get();
    var arc = clone(ensure(s));
    if (!arc || arc.status !== "active") return { ok: false, reason: "segment_not_active" };
    var seg = getSegmentById(arc.currentSegmentId);
    if (!seg) return { ok: false, reason: "no_segment" };
    var node = null;
    for (var i = 0; i < seg.nodes.length; i++) {
      if (seg.nodes[i].id === nodeId) { node = seg.nodes[i]; break; }
    }
    if (!node) return { ok: false, reason: "node_not_found" };
    if (arc.completedNodeIds.indexOf(nodeId) >= 0) return { ok: false, reason: "already_completed" };

    var wasSeen = arc.seenDialogIds.indexOf(nodeId) >= 0;
    arc.seenDialogIds = uniquePush(arc.seenDialogIds, nodeId);
    arc.completedNodeIds = uniquePush(arc.completedNodeIds, nodeId);

    var rewardInfo = applyRewards(s, arc, "node:" + nodeId, node.rewards, seg.title + "·" + node.title);
    gs.set({ arc: arc });

    var dayCost = Math.max(1, Number(node.dayCost) || 1);
    if (gs.advanceTime) {
      gs.advanceTime(dayCost * 12, "arc_node:" + nodeId);
    }

    var afterStatus = getStatus();
    if (gs.emit) {
      gs.emit("arc:node_completed", { segment: seg, node: node, wasSeen: wasSeen, rewardInfo: rewardInfo, status: afterStatus });
    }
    return { ok: true, node: node, wasSeen: wasSeen, rewardInfo: rewardInfo, status: afterStatus };
  }

  function prepareGateBattleOpts() {
    var st = getStatus();
    if (!st || !st.segment || !st.segment.gateBoss) return null;
    var seg = st.segment;
    var boss = seg.gateBoss;
    return {
      mode: "campaign",
      boss: true,
      poiId: seg.startPoiId,
      foeName: boss.name,
      right: {
        name: boss.name,
        realm: boss.realm || seg.targetRealm || "蓄气",
        boss: true,
        weaponKind: boss.weaponKind || "blade",
        sparScale: 0.92
      },
      missionContext: {
        type: "arc_gate",
        segmentId: seg.id,
        segmentCode: seg.code,
        bossName: boss.name,
        title: boss.title
      }
    };
  }

  function buildRankSnapshot() {
    var bestRank = null;
    var bestBoard = null;
    if (window.GameRankings && typeof window.GameRankings.getView === "function") {
      try {
        var view = window.GameRankings.getView();
        var boards = (view && view.boards) || {};
        ["tian", "di", "ren"].forEach(function (bid) {
          var b = boards[bid];
          if (b && b.playerRank != null && bestRank == null) {
            bestRank = b.playerRank;
            bestBoard = b.name || (bid === "tian" ? "天榜" : bid === "di" ? "地榜" : "人榜");
          }
        });
      } catch (e) {}
    }
    return bestRank != null ? (bestBoard + " 第" + bestRank + "位") : "江湖新秀（未入正榜）";
  }

  function resolveGateResult(won, reason) {
    var gs = window.GameState;
    if (!gs) return null;
    var s = gs.get();
    var arc = clone(ensure(s));
    var seg = getSegmentById(arc && arc.currentSegmentId);
    if (!arc || !seg) return null;

    if (!won) {
      arc.status = "failed";
      arc.pendingFailure = {
        segmentId: seg.id,
        code: seg.code,
        volumeLabel: seg.volumeLabel,
        title: seg.title,
        bossName: seg.gateBoss ? seg.gateBoss.name : "段末强敌",
        reason: reason || "defeat",
        message: reason === "deadline"
          ? "本段期限已尽，你未能按期完成大考，江湖风云已变。"
          : (seg.gateBoss && seg.gateBoss.defeatText) || "段末硬关失利，此番功亏一篑。"
      };
      gs.set({ arc: arc });
      if (gs.emit) gs.emit("arc:failed", { arc: arc, segment: seg, failure: arc.pendingFailure });
      return { won: false, arc: arc, failure: arc.pendingFailure };
    }

    // 胜利过关
    var boss = seg.gateBoss || {};
    var rewardInfo = applyRewards(s, arc, "gate:" + seg.id, boss.rewards, seg.title + "·" + (boss.title || "段末硬关"));
    arc.completedSegments = uniquePush(arc.completedSegments, seg.id);
    var curS = gs.get();
    var rankLine = buildRankSnapshot();

    var nextSeg = getSegmentByIndex(seg.index + 1);
    var isFinal = !seg.timeSkipToNext || seg.index >= segments().length - 1;

    if (isFinal) {
      arc.status = "completed";
      arc.pendingTransition = null;
      arc.endingSummary = {
        title: "一世之尊 · 证道法身",
        sealText: "功德圆满",
        victoryText: boss.victoryText || "你于灵山之巅证得法身，走完五卷传奇。",
        realm: curS.realm || "法身",
        rankText: rankLine,
        manualCount: arc.unlockedManualCodex.length,
        manuals: arc.unlockedManualCodex.slice(0, 12),
        totalDays: currentDayOf(curS),
        retryCount: arc.retryCount || 0,
        completedCount: arc.completedSegments.length,
        totalSegments: segments().length,
        rewardSummary: rewardInfo.summary
      };
      gs.set({ arc: arc });
      if (gs.emit) gs.emit("arc:completed", { arc: arc, segment: seg, ending: arc.endingSummary });
      return { won: true, completed: true, arc: arc, ending: arc.endingSummary };
    }

    var skip = seg.timeSkipToNext;
    arc.status = "transition";
    arc.pendingTransition = {
      fromSegmentId: seg.id,
      fromCode: seg.code,
      fromTitle: seg.title,
      toSegmentId: nextSeg ? nextSeg.id : null,
      toCode: nextSeg ? nextSeg.code : "",
      toTitle: nextSeg ? nextSeg.title : "",
      toVolumeLabel: nextSeg ? nextSeg.volumeLabel : "",
      sealText: skip.sealText || "段毕",
      durationLabel: skip.durationLabel || "数月后",
      skipDays: Number(skip.skipDays) || 30,
      title: skip.title || "光阴流转",
      subtitle: skip.subtitle || "",
      narrative: skip.narrative || "",
      victoryText: boss.victoryText || "",
      rewardSummary: rewardInfo.summary,
      realm: curS.realm || seg.targetRealm,
      rankText: rankLine,
      nextStartPoiId: skip.nextStartPoiId || (nextSeg && nextSeg.startPoiId) || "poi_shaolin",
      nextStartPoiName: skip.nextStartPoiName || (nextSeg && nextSeg.startPoiName) || "莲台山·少林寺",
      countdownNotice: skip.countdownNotice || ""
    };
    gs.set({ arc: arc });
    if (gs.emit) gs.emit("arc:transition_ready", { arc: arc, segment: seg, transition: arc.pendingTransition });
    return { won: true, completed: false, arc: arc, transition: arc.pendingTransition };
  }

  function retryCurrentSegment() {
    var gs = window.GameState;
    if (!gs) return { ok: false };
    var s = gs.get();
    var arc = clone(ensure(s));
    var seg = getSegmentById(arc && arc.currentSegmentId);
    if (!arc || !seg) return { ok: false };
    var cp = arc.checkpoint || captureCheckpoint(s, seg);
    var data = loadDb();
    var perSegCap = Number(data.maxCarryWuxingPerSegment) || 2;
    var totalCap = Number(data.maxCarryWuxingTotal) || 8;
    var segPrevRetries = Number(arc.segmentRetries[seg.id]) || 0;
    var wuxingGain = 0;
    if (segPrevRetries < perSegCap && (arc.wuxingCarryBonus || 0) < totalCap) {
      wuxingGain = 1;
      arc.wuxingCarryBonus = (arc.wuxingCarryBonus || 0) + 1;
    }
    arc.retryCount = (arc.retryCount || 0) + 1;
    arc.segmentRetries[seg.id] = segPrevRetries + 1;

    var restoredAttrs = clone(cp.attrs || s.attrs || {});
    if (wuxingGain > 0) {
      restoredAttrs.wuxing = (Number(restoredAttrs.wuxing) || 60) + arc.wuxingCarryBonus;
    }

    var startDay = window.GameCalendar ? window.GameCalendar.dayNumber(cp.calendar) : (cp.capturedAtDay || 1);
    var dur = Number(seg.durationDays) || 30;
    arc.startDay = startDay;
    arc.deadlineDay = startDay + dur;
    arc.completedNodeIds = [];
    arc.status = "active";
    arc.pendingFailure = null;
    arc.pendingTransition = null;
    // 严格保留：seenDialogIds、unlockedManualCodex、claimedOnceIds、completedSegments、retryCount、wuxingCarryBonus

    gs.set({
      calendar: clone(cp.calendar),
      currentPoiId: cp.currentPoiId || seg.startPoiId,
      realm: cp.realm || s.realm,
      outerHp: cp.outerMax || cp.outerHp || s.outerMax,
      outerMax: cp.outerMax || s.outerMax,
      innerHp: cp.innerMax || cp.innerHp || s.innerMax,
      innerMax: cp.innerMax || s.innerMax,
      silver: Number(cp.silver) || 0,
      merit: Number(cp.merit) || 0,
      reputation: Number(cp.reputation) || 0,
      inventory: clone(cp.inventory || []),
      exploredPois: clone(cp.exploredPois || [seg.startPoiId]),
      attrs: restoredAttrs,
      arc: arc
    });

    if (gs.emit) {
      gs.emit("arc:retried", {
        segment: seg,
        arc: arc,
        wuxingGain: wuxingGain,
        preservedDialogs: arc.seenDialogIds.length,
        preservedManuals: arc.unlockedManualCodex.length
      });
    }
    return {
      ok: true,
      segment: seg,
      arc: arc,
      wuxingGain: wuxingGain
    };
  }

  function confirmTransition() {
    var gs = window.GameState;
    if (!gs) return { ok: false };
    var s = gs.get();
    var arc = clone(ensure(s));
    var tr = arc && arc.pendingTransition;
    if (!tr || !tr.toSegmentId) return { ok: false };
    var nextSeg = getSegmentById(tr.toSegmentId);
    if (!nextSeg) return { ok: false };

    // 推进跳时天数并传送到下一段起点（state.set 自动把 currentPoiId 加入 exploredPois 点亮起点）
    var skipDays = Math.max(1, Number(tr.skipDays) || 1);
    var nextPoi = tr.nextStartPoiId || nextSeg.startPoiId || "poi_shaolin";
    if (gs.advanceTime) {
      gs.advanceTime(skipDays * 12, "arc_timeskip:" + nextSeg.id, { currentPoiId: nextPoi });
    } else {
      gs.set({ currentPoiId: nextPoi });
    }

    var afterS = gs.get();
    var startDay = currentDayOf(afterS);
    var dur = Number(nextSeg.durationDays) || 30;
    arc.currentSegmentId = nextSeg.id;
    arc.currentIndex = nextSeg.index;
    arc.startDay = startDay;
    arc.deadlineDay = startDay + dur;
    arc.completedNodeIds = [];
    arc.status = "active";
    arc.pendingTransition = null;
    arc.pendingFailure = null;
    arc.checkpoint = captureCheckpoint(afterS, nextSeg);

    gs.set({ arc: arc });
    if (window.GameSave && typeof window.GameSave.saveNow === "function") {
      try { window.GameSave.saveNow(); } catch (e) {}
    }
    if (gs.emit) gs.emit("arc:segment_started", { segment: nextSeg, arc: arc, poiId: nextPoi });
    return { ok: true, segment: nextSeg, arc: arc, poiId: nextPoi };
  }

  function continueFreeRoam() {
    var gs = window.GameState;
    if (!gs) return;
    var arc = clone(ensure(gs.get()));
    if (!arc) return;
    arc.freeRoamAfterEnding = true;
    gs.set({ arc: arc });
    if (gs.emit) gs.emit("arc:free_roam", { arc: arc });
  }

  function triggerDeadlineIfExpired() {
    var gs = window.GameState;
    if (!gs) return false;
    var st = getStatus();
    if (!st || st.arc.status !== "active" || !st.isExpired) return false;
    if (gs.emit) {
      gs.emit("arc:deadline", { segment: st.segment, status: st });
    }
    return true;
  }

  function registerPlugin() {
    if (pluginRegistered) return true;
    if (!window.EngineCore || !window.EngineCore.plugins || !window.EngineCore.plugins.register) return false;
    window.EngineCore.plugins.register({
      id: "arc_segments",
      onDayPass: function () {
        var st = getStatus();
        if (st && st.arc && st.arc.status === "active" && st.isExpired) {
          triggerDeadlineIfExpired();
        }
      },
      onBattleEnd: function (evt) {
        if (!evt || !evt.missionContext || evt.missionContext.type !== "arc_gate") return;
        var won = evt.winner === "left" && evt.endReason !== "retreat";
        resolveGateResult(won, evt.endReason === "retreat" ? "retreat" : (won ? "victory" : "defeat"));
      }
    });
    pluginRegistered = true;
    return true;
  }

  window.GameArc = {
    getData: loadDb,
    getSegments: segments,
    getSegmentById: getSegmentById,
    getSegmentByIndex: getSegmentByIndex,
    ensure: ensure,
    getStatus: getStatus,
    advanceNode: advanceNode,
    prepareGateBattleOpts: prepareGateBattleOpts,
    resolveGateResult: resolveGateResult,
    retryCurrentSegment: retryCurrentSegment,
    confirmTransition: confirmTransition,
    continueFreeRoam: continueFreeRoam,
    triggerDeadlineIfExpired: triggerDeadlineIfExpired,
    registerPlugin: registerPlugin
  };

  if (!registerPlugin() && typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("engine-core-ready", function () { registerPlugin(); }, { once: true });
  }
})();
