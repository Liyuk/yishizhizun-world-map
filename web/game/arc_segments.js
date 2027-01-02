/* 《一世之尊》1–5 卷限时段落统一状态机（中间能力层 capability）
 * 严禁触碰 DOM、Vendor 或表现层全局；所有界面渲染均由 web/game/arc_ui.js 订阅驱动。
 */
(function () {
  "use strict";

  var SOURCE = "../data/game_arc_segments.json";
  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  var ATTR_LABELS = {
    gengu: "根骨", bili: "臂力", shenfa: "身法",
    zhenqi: "真气", wuxing: "悟性", dingli: "定力"
  };

  var BUILD_PRESETS = {
    blade: {
      key: "blade",
      label: "刚猛刀路",
      desc: "高臂力外功压制，以刀法催破抢攻",
      weapons: ["orig_river_blade"],
      armors: ["orig_reed_armor", "orig_cotton_robe"],
      cuipo1: ["mn_pojie_daofa", "orig_tech_reed_blade"],
      huti: ["mn_jinzhongzhao", "mn_tiebushan", "orig_tech_pine_guard"],
      qingling: ["mn_huanmo_shenfa", "orig_tech_bridge_step"],
      tiaoxi: ["orig_tech_lantern_breath"]
    },
    zen: {
      key: "zen",
      label: "禅门稳守",
      desc: "厚护体高根骨，借拳棍与身法稳步磨胜",
      weapons: ["orig_bell_staff", "orig_wood_staff", "orig_river_blade"],
      armors: ["orig_reed_armor", "orig_cotton_robe"],
      cuipo1: ["mn_luohan_quan", "orig_tech_stone_palm", "orig_tech_courtyard_staff"],
      huti: ["mn_jinzhang_quan", "mn_jinzhongzhao", "mn_tiebushan", "orig_tech_pine_guard"],
      qingling: ["mn_huanmo_shenfa", "orig_tech_bridge_step"],
      tiaoxi: ["orig_tech_lantern_breath"]
    }
  };

  var db = null;
  var pluginRegistered = false;

  function clone(v) {
    return JSON.parse(JSON.stringify(v == null ? null : v));
  }

  function emptyGateMods() {
    return { bossScaleDelta: 0, openingQi: 0, guardBonus: 0, notes: [] };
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
      equipment: clone(state.equipment || {}),
      equippedTechniques: clone(state.equippedTechniques || {}),
      exploredPois: clone(state.exploredPois || ["poi_shaolin"]),
      attrs: clone(state.attrs || {})
    };
  }

  function buildInitialArc(state, segmentIndex) {
    var seg = getSegmentByIndex(segmentIndex || 0);
    var day = currentDayOf(state);
    var dur = seg ? Number(seg.durationDays) || 30 : 30;
    return {
      version: 2,
      currentSegmentId: seg ? seg.id : "arc_1_1",
      currentIndex: seg ? seg.index : 0,
      startDay: day,
      deadlineDay: day + dur,
      completedNodeIds: [],
      nodeChoices: {},
      segmentGateMods: emptyGateMods(),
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
      if (!next.nodeChoices || typeof next.nodeChoices !== "object") { next.nodeChoices = {}; patched = true; }
      if (!next.segmentGateMods || typeof next.segmentGateMods !== "object") { next.segmentGateMods = emptyGateMods(); patched = true; }
      if (!Array.isArray(next.segmentGateMods.notes)) { next.segmentGateMods.notes = []; patched = true; }
      if (!Array.isArray(next.completedSegments)) { next.completedSegments = []; patched = true; }
      if (!Array.isArray(next.claimedOnceIds)) { next.claimedOnceIds = []; patched = true; }
      if (!Array.isArray(next.seenDialogIds)) { next.seenDialogIds = []; patched = true; }
      if (!Array.isArray(next.unlockedManualCodex)) { next.unlockedManualCodex = []; patched = true; }
      if (!next.segmentRetries || typeof next.segmentRetries !== "object") { next.segmentRetries = {}; patched = true; }
      if (!next.checkpoint) { next.checkpoint = captureCheckpoint(s, getSegmentById(next.currentSegmentId)); patched = true; }
      if (patched && !stateOverride && gs && gs.set) gs.set({ arc: next });
      return next;
    }
    var fresh = buildInitialArc(s, 0);
    if (!stateOverride && gs && gs.set) gs.set({ arc: fresh });
    return fresh;
  }

  function getStatus(stateOverride) {
    var gs = window.GameState;
    var s = stateOverride || (gs && gs.get ? gs.get() : null);
    if (!s) return null;
    var arc = ensure(stateOverride ? s : null);
    if (!arc) return null;
    var seg = getSegmentById(arc.currentSegmentId);
    if (!seg) return null;
    var today = currentDayOf(s);
    var totalDays = Number(seg.durationDays) || 30;
    var remaining = Math.max(0, (Number(arc.deadlineDay) || (today + totalDays)) - today);
    var elapsed = Math.max(0, today - (Number(arc.startDay) || today));
    var completedCount = 0;
    (seg.nodes || []).forEach(function (n) {
      if (arc.completedNodeIds.indexOf(n.id) >= 0) completedCount += 1;
    });
    var minReq = seg.gateBoss ? (Number(seg.gateBoss.minNodesRequired) || 1) : 1;
    return {
      arc: arc,
      segment: seg,
      totalSegments: segments().length,
      today: today,
      totalDays: totalDays,
      elapsedDays: elapsed,
      remainingDays: remaining,
      isExpired: arc.status === "active" && remaining <= 0,
      completedCount: completedCount,
      totalNodes: (seg.nodes || []).length,
      minNodesRequired: minReq,
      canChallengeGate: arc.status === "active" && completedCount >= minReq,
      canRushGate: arc.status === "active",
      isCompleted: arc.status === "completed"
    };
  }

  function getGatePrepInfo(stateOverride) {
    var st = getStatus(stateOverride);
    if (!st || !st.segment || !st.segment.gateBoss) return null;
    var boss = st.segment.gateBoss;
    var mods = (st.arc && st.arc.segmentGateMods) || emptyGateMods();
    var bossScale = 0.92;
    if (boss.baseScale != null) {
      var drop = Number(boss.prepDropPerNode) || 0.16;
      var raw = Number(boss.baseScale) - st.completedCount * drop + (Number(mods.bossScaleDelta) || 0);
      var minS = Number(boss.minScale) || 0.84;
      bossScale = Math.round(Math.max(minS, Math.min(2.6, raw)) * 100) / 100;
    }
    var readiness = "ready";
    var readinessLabel = "筹备初成 · 可战硬关";
    if (st.completedCount < st.minNodesRequired) {
      readiness = "danger";
      readinessLabel = "筹备不足 · 强冲极易翻车";
    } else if (st.completedCount >= st.totalNodes || bossScale <= 0.92) {
      readiness = "optimal";
      readinessLabel = "筹备万全 · 胜算稳固";
    }
    return {
      bossScale: bossScale,
      completedCount: st.completedCount,
      minNodesRequired: st.minNodesRequired,
      totalNodes: st.totalNodes,
      readiness: readiness,
      readinessLabel: readinessLabel,
      openingQi: Math.max(0, Number(mods.openingQi) || 0),
      guardBonus: Math.max(0, Number(mods.guardBonus) || 0),
      bossScaleDelta: Number(mods.bossScaleDelta) || 0,
      notes: Array.isArray(mods.notes) ? mods.notes.slice() : []
    };
  }

  function applyRewards(state, arc, claimKey, rewards, reason) {
    if (!rewards) return { granted: false, summary: "" };
    var gs = window.GameState;
    var itemsApi = window.GameItems;
    var parts = [];
    var alreadyClaimed = arc.claimedOnceIds.indexOf(claimKey) >= 0;

    // Tactical modifiers and HP changes always apply to the current run
    if (rewards.gateMod) {
      var gm = arc.segmentGateMods || emptyGateMods();
      if (rewards.gateMod.bossScaleDelta) gm.bossScaleDelta = Math.round(((Number(gm.bossScaleDelta) || 0) + Number(rewards.gateMod.bossScaleDelta)) * 100) / 100;
      if (rewards.gateMod.openingQi) gm.openingQi = (Number(gm.openingQi) || 0) + Number(rewards.gateMod.openingQi);
      if (rewards.gateMod.guardBonus) gm.guardBonus = (Number(gm.guardBonus) || 0) + Number(rewards.gateMod.guardBonus);
      if (rewards.gateMod.note) gm.notes = uniquePush(gm.notes, rewards.gateMod.note);
      arc.segmentGateMods = gm;
      if (rewards.gateMod.note) parts.push(rewards.gateMod.note);
    }
    if (rewards.healFull) {
      var curH = gs.get();
      gs.set({ outerHp: curH.outerMax || 100, innerHp: curH.innerMax || 100 });
      parts.push("气血内息全满");
    } else if (rewards.hpDelta) {
      var curD = gs.get();
      var nextHp = Math.max(15, Math.min(curD.outerMax || 100, (Number(curD.outerHp) || 100) + Number(rewards.hpDelta)));
      gs.set({ outerHp: nextHp });
      parts.push("气血 " + (rewards.hpDelta > 0 ? "+" : "") + rewards.hpDelta);
    }

    // Items / manuals: grant if not already claimed for this choice (prevents double-farming same choice, allows trying other build on retry)
    if (Array.isArray(rewards.itemIds) && rewards.itemIds.length && gs.addItem) {
      rewards.itemIds.forEach(function (entry) {
        if (!entry || !entry.id) return;
        var itemClaimKey = "item:" + claimKey + ":" + entry.id;
        if (arc.claimedOnceIds.indexOf(itemClaimKey) >= 0) return;
        var meta = itemsApi && itemsApi.getItem ? itemsApi.getItem(entry.id) : null;
        if (!meta) return;
        arc.claimedOnceIds = uniquePush(arc.claimedOnceIds, itemClaimKey);
        gs.addItem(entry.id, Number(entry.qty) || 1, reason || "主线机缘");
        parts.push("获得「" + meta.name + "」" + ((Number(entry.qty) || 1) > 1 ? ("×" + entry.qty) : ""));
        if (meta.category === "manual") {
          arc.unlockedManualCodex = uniquePush(arc.unlockedManualCodex, meta.name);
        }
      });
    }

    if (rewards.manualName) {
      arc.unlockedManualCodex = uniquePush(arc.unlockedManualCodex, rewards.manualName);
      if (parts.join(" ").indexOf(rewards.manualName) < 0) {
        parts.push("收录图谱「" + rewards.manualName + "」");
      }
    }

    if (alreadyClaimed) {
      return { granted: false, summary: parts.length ? ("已领过基础机缘 · " + parts.join(" · ")) : "已领过一次性机缘（保留图谱与进度）" };
    }

    arc.claimedOnceIds = uniquePush(arc.claimedOnceIds, claimKey);

    if (rewards.silver && gs.addSilver) {
      gs.addSilver(rewards.silver, reason || "主线段落机缘");
      parts.push("银两 +" + rewards.silver);
    }
    if (rewards.merit && gs.addMerit) {
      gs.addMerit(rewards.merit, reason || "主线段落机缘");
      parts.push("善功 +" + rewards.merit);
    }
    if (rewards.reputation) {
      var curS = gs.get();
      gs.set({ reputation: (Number(curS.reputation) || 0) + Number(rewards.reputation) });
      parts.push("声望 +" + rewards.reputation);
    }
    if (rewards.attrBonus && typeof rewards.attrBonus === "object") {
      var curA = gs.get();
      var nextAttrs = clone(curA.attrs || {});
      Object.keys(rewards.attrBonus).forEach(function (k) {
        var delta = Number(rewards.attrBonus[k]) || 0;
        if (!delta) return;
        nextAttrs[k] = (Number(nextAttrs[k]) || 50) + delta;
        parts.push((ATTR_LABELS[k] || k) + " +" + delta);
      });
      gs.set({ attrs: nextAttrs });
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

  function advanceNode(nodeId, choiceId) {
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

    var choice = null;
    if (Array.isArray(node.choices) && node.choices.length) {
      for (var c = 0; c < node.choices.length; c++) {
        if (node.choices[c].id === choiceId) { choice = node.choices[c]; break; }
      }
      if (!choice) choice = node.choices[0];
      arc.nodeChoices[nodeId] = choice.id;
    }

    var dialogKey = choice ? (nodeId + ":" + choice.id) : nodeId;
    var wasSeen = arc.seenDialogIds.indexOf(dialogKey) >= 0 || arc.seenDialogIds.indexOf(nodeId) >= 0;
    arc.seenDialogIds = uniquePush(arc.seenDialogIds, nodeId);
    if (choice) arc.seenDialogIds = uniquePush(arc.seenDialogIds, dialogKey);
    arc.completedNodeIds = uniquePush(arc.completedNodeIds, nodeId);

    var rewards = (choice && choice.rewards) || node.rewards || null;
    var rewardInfo = applyRewards(s, arc, "node:" + nodeId, rewards, seg.title + "·" + node.title);
    gs.set({ arc: arc });

    var dayCost = Math.max(1, Number((choice && choice.dayCost) || node.dayCost) || 1);
    if (gs.advanceTime) {
      gs.advanceTime(dayCost * 12, "arc_node:" + nodeId);
    }

    var afterStatus = getStatus();
    if (gs.emit) {
      gs.emit("arc:node_completed", { segment: seg, node: node, choice: choice, wasSeen: wasSeen, rewardInfo: rewardInfo, status: afterStatus });
    }
    return {
      ok: true,
      node: node,
      choice: choice,
      dialog: (choice && choice.dialog) || node.dialog || node.summary,
      wasSeen: wasSeen,
      rewardInfo: rewardInfo,
      status: afterStatus
    };
  }

  function hasOwnedItem(state, itemId) {
    if (!state || !itemId) return false;
    var inv = state.inventory || [];
    for (var i = 0; i < inv.length; i++) {
      if (inv[i] && (inv[i].id === itemId || String(inv[i].id).split("#")[0] === itemId) && (Number(inv[i].qty) || 0) > 0) {
        return inv[i].id;
      }
    }
    var eq = state.equipment || {};
    var eqVals = Object.values(eq);
    for (var j = 0; j < eqVals.length; j++) {
      if (eqVals[j] && (eqVals[j] === itemId || String(eqVals[j]).split("#")[0] === itemId)) return eqVals[j];
    }
    return null;
  }

  function applyBuildPreset(presetKey) {
    var gs = window.GameState;
    var itemsApi = window.GameItems;
    var preset = BUILD_PRESETS[presetKey];
    if (!gs || !preset) return { ok: false, reason: "invalid_preset" };
    var s = gs.get();
    var equippedNames = [];

    function pickOwned(list) {
      for (var i = 0; i < (list || []).length; i++) {
        var found = hasOwnedItem(s, list[i]);
        if (found) return found;
      }
      return null;
    }

    var wepId = pickOwned(preset.weapons);
    if (wepId && gs.equipItem) {
      var wepMeta = itemsApi && itemsApi.getItem ? itemsApi.getItem(wepId) : null;
      var wepSlot = (wepMeta && wepMeta.slot) || "weaponMid";
      gs.equipItem(wepSlot, wepId);
      equippedNames.push((wepMeta && wepMeta.name) || wepId);
    }

    var armId = pickOwned(preset.armors);
    if (armId && gs.equipItem) {
      var armMeta = itemsApi && itemsApi.getItem ? itemsApi.getItem(armId) : null;
      gs.equipItem("armor", armId);
      equippedNames.push((armMeta && armMeta.name) || armId);
    }

    ["cuipo1", "huti", "qingling", "tiaoxi"].forEach(function (slot) {
      var tid = pickOwned(preset[slot]);
      if (tid && gs.equipTechnique) {
        gs.equipTechnique(slot, tid);
        var tMeta = itemsApi && itemsApi.getItem ? itemsApi.getItem(tid) : null;
        equippedNames.push((tMeta && tMeta.name) || tid);
      }
    });

    if (gs.emit) gs.emit("arc:build_applied", { preset: presetKey, equippedNames: equippedNames });
    return {
      ok: true,
      preset: presetKey,
      label: preset.label,
      equippedNames: equippedNames
    };
  }

  function getBuildSummary(stateOverride) {
    var gs = window.GameState;
    var itemsApi = window.GameItems;
    var s = stateOverride || (gs && gs.get ? gs.get() : null);
    if (!s) return { weapon: "徒手", armor: "布衣", techniques: [] };
    function labelOf(id) {
      if (!id) return "";
      var meta = itemsApi && itemsApi.getItem ? itemsApi.getItem(id) : null;
      return (meta && meta.name) || String(id).replace(/^(manual:|orig_tech_|orig_)/, "");
    }
    var eq = s.equipment || {};
    var wep = labelOf(eq.weaponShort || eq.weaponMid || eq.weaponLong) || "徒手";
    var armor = labelOf(eq.armor) || "僧袍";
    var tech = s.equippedTechniques || {};
    var tNames = ["cuipo1", "huti", "qingling", "tiaoxi"].map(function (k) { return labelOf(tech[k]); }).filter(Boolean);
    return { weapon: wep, armor: armor, techniques: tNames };
  }


  function getActiveNodeForBuilding(poiId, buildingId) {
    var st = getStatus();
    if (!st || !st.segment || st.arc.status !== "active") return null;
    var nodes = st.segment.nodes || [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!n || st.arc.completedNodeIds.indexOf(n.id) >= 0) continue;
      if (n.anchorBuildingId === buildingId && (!n.poiId || n.poiId === poiId)) {
        return n;
      }
    }
    return null;
  }

  function setTrackedNode(nodeId) {
    var gs = window.GameState;
    if (!gs) return;
    var arc = clone(ensure());
    if (!arc) return;
    arc.trackedNodeId = nodeId || null;
    gs.set({ arc: arc });
  }

  function prepareGateBattleOpts() {
    var st = getStatus();
    if (!st || !st.segment || !st.segment.gateBoss) return null;
    var seg = st.segment;
    var boss = seg.gateBoss;
    var prep = getGatePrepInfo();
    var leftOpt = null;
    if (prep && (prep.openingQi > 0 || prep.guardBonus > 0)) {
      leftOpt = {};
      if (prep.openingQi > 0) leftOpt.qi = 48 + prep.openingQi;
      if (prep.guardBonus > 0 && window.GameState && window.GameState.getComputedStats) {
        var cs = window.GameState.getComputedStats();
        leftOpt.maxGuard = Math.round(((cs && cs.maxGuard) || 220) * 1.4 + prep.guardBonus);
      }
    }
    var opts = {
      mode: "campaign",
      boss: true,
      poiId: seg.startPoiId,
      fieldId: boss.battleFieldId || undefined,
      foeName: boss.name,
      right: {
        name: boss.name,
        realm: boss.realm || seg.targetRealm || "蓄气",
        boss: true,
        weaponKind: boss.weaponKind || "blade",
        sparScale: prep ? prep.bossScale : 0.92,
        maxOuter: (prep && prep.readiness !== "danger" && boss.preppedMaxOuter) ? boss.preppedMaxOuter : undefined,
        maxInner: (prep && prep.readiness !== "danger" && boss.preppedMaxInner) ? boss.preppedMaxInner : undefined
      },
      missionContext: {
        type: "arc_gate",
        segmentId: seg.id,
        segmentCode: seg.code,
        bossName: boss.name,
        title: boss.title
      }
    };
    if (leftOpt) opts.left = leftOpt;
    return opts;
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
    arc.nodeChoices = {};
    arc.segmentGateMods = emptyGateMods();
    arc.status = "active";
    arc.pendingFailure = null;
    arc.pendingTransition = null;

    var restorePatch = {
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
    };
    if (cp.equipment) restorePatch.equipment = clone(cp.equipment);
    if (cp.equippedTechniques) restorePatch.equippedTechniques = clone(cp.equippedTechniques);

    gs.set(restorePatch);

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

    var skipDays = Math.max(1, Number(tr.skipDays) || 1);
    var nextPoi = tr.nextStartPoiId || nextSeg.startPoiId || "poi_shaolin";
    if (gs.advanceTime) {
      gs.advanceTime(skipDays * 12, "arc_timeskip:" + nextSeg.id, { currentPoiId: nextPoi, activeL2Id: null });
    } else {
      gs.set({ currentPoiId: nextPoi, activeL2Id: null });
    }

    var afterS = gs.get();
    var startDay = currentDayOf(afterS);
    var dur = Number(nextSeg.durationDays) || 30;
    arc.currentSegmentId = nextSeg.id;
    arc.currentIndex = nextSeg.index;
    arc.startDay = startDay;
    arc.deadlineDay = startDay + dur;
    arc.completedNodeIds = [];
    arc.nodeChoices = {};
    arc.segmentGateMods = emptyGateMods();
    arc.status = "active";
    arc.pendingTransition = null;
    arc.pendingFailure = null;
    arc.checkpoint = captureCheckpoint(afterS, nextSeg);

    gs.set({ arc: arc });
    if (gs.emit) {
      gs.emit("arc:segment_started", { segment: nextSeg, arc: arc, skippedDays: skipDays });
    }
    return { ok: true, segment: nextSeg, arc: arc };
  }

  function continueFreeRoam() {
    var gs = window.GameState;
    if (!gs) return;
    var arc = clone(ensure());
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
    if (!window.EngineCore.plugins.has("arc_segments")) window.EngineCore.plugins.register({
      id: "arc_segments",
      hooks: {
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
    getGatePrepInfo: getGatePrepInfo,
    advanceNode: advanceNode,
    applyBuildPreset: applyBuildPreset,
    getBuildSummary: getBuildSummary,
    getActiveNodeForBuilding: getActiveNodeForBuilding,
    setTrackedNode: setTrackedNode,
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
