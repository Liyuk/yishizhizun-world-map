(function () {
  "use strict";

  /* 六扇门《天地人榜》：纯逻辑能力层，不触碰 DOM 与表现层全局。
   * 状态写入 state.rankings，旧存档在首次读取时自动补齐并刊发第 1 期。 */

  var SOURCE = "../data/game_rankings.json";
  var BOARD_IDS = ["ren", "di", "tian"];
  var BOARD_NAMES = { ren: "人榜", di: "地榜", tian: "天榜" };
  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];

  var FALLBACK = {
    cycleDays: 30,
    gazettePrice: 5,
    maxDeeds: 30,
    entries: { ren: [], di: [], tian: [] },
    scoring: {
      realmBase: { "蓄气": 30, "开窍": 46, "外景": 48, "法身": 64, "传说": 74, "造化": 82, "彼岸": 90 },
      deedCap: 40, deedDecay: 0.92, liushanmenRepDiv: 4, liushanmenRepCap: 8,
      storyStageWeight: 2, storyStageCap: 10, questWeight: 1, questCap: 8,
      deedPoints: { victoryBase: 3, perFoeRealm: 2, bossBonus: 6, sparBonus: -1, breakthrough: 10, quest: 6, smallWorld: 8, min: 1 }
    },
    comments: {}
  };

  var db = null;
  var pluginRegistered = false;
  var breakthroughBound = false;
  var pendingNotices = [];

  function loadDb() {
    if (db) return db;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", SOURCE, false);
      xhr.send(null);
      if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.responseText)) {
        db = JSON.parse(xhr.responseText);
      }
    } catch (err) {
      db = null;
    }
    if (!db || !db.entries) db = FALLBACK;
    return db;
  }

  function gs() { return window.GameState; }

  function clone(v) { return JSON.parse(JSON.stringify(v == null ? null : v)); }

  function num(v, d) {
    var n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  function currentDay(s) {
    s = s || gs().get();
    if (window.GameCalendar && s.calendar) return Math.max(1, num(window.GameCalendar.dayNumber(s.calendar), 1));
    return Math.max(1, num(s.day, 1));
  }

  function dateLabel(cal) {
    var C = window.GameCalendar;
    if (!C || !cal) return "";
    var c = C.normalize(cal);
    var md = C.formatShort(c).split(" · ")[0];
    return C.formatYear(c.year) + "·" + md;
  }

  function poiName(id) {
    var pois = (window.WORLD_DATA && window.WORLD_DATA.pois) || [];
    for (var i = 0; i < pois.length; i++) if (pois[i].id === id) return pois[i].name;
    return "";
  }

  function realmIndex(realm) {
    var i = REALM_ORDER.indexOf(String(realm || ""));
    return i < 0 ? 0 : i;
  }

  function boardForRealm(realm) {
    var idx = realmIndex(realm);
    if (idx <= 1) return "ren";
    if (idx === 2) return "di";
    return "tian";
  }

  function blankState(day) {
    return {
      edition: 0,
      lastPublishDay: day,
      publishedHistory: [],
      deeds: [],
      lastRankByBoard: {},
      boughtEdition: 0,
      hasUnreadNotice: false,
      published: null,
      seq: 0
    };
  }

  function normalize(raw, day) {
    var r = blankState(day);
    if (!raw || typeof raw !== "object") return r;
    r.edition = Math.max(0, Math.floor(num(raw.edition, 0)));
    r.lastPublishDay = Math.max(1, Math.floor(num(raw.lastPublishDay, day)));
    r.publishedHistory = Array.isArray(raw.publishedHistory) ? raw.publishedHistory.slice(-8) : [];
    r.deeds = Array.isArray(raw.deeds) ? raw.deeds.filter(function (d) { return d && typeof d === "object"; }).slice(-(loadDb().maxDeeds || 30)) : [];
    r.lastRankByBoard = raw.lastRankByBoard && typeof raw.lastRankByBoard === "object" ? Object.assign({}, raw.lastRankByBoard) : {};
    r.boughtEdition = Math.max(0, Math.floor(num(raw.boughtEdition, 0)));
    r.hasUnreadNotice = Boolean(raw.hasUnreadNotice);
    r.published = raw.published && typeof raw.published === "object" && raw.published.boards ? raw.published : null;
    r.seq = Math.max(0, Math.floor(num(raw.seq, r.deeds.length)));
    return r;
  }

  /* 读取并确保状态完整；若跨过发榜日则补刊。返回 rankings 状态副本。 */
  function ensure() {
    var s = gs().get();
    var day = currentDay(s);
    var r = normalize(s.rankings, day);
    var changed = !s.rankings || JSON.stringify(s.rankings) !== JSON.stringify(r);
    if (r.edition < 1 || !r.published) {
      r.edition = 1;
      r.lastPublishDay = Math.min(day, r.lastPublishDay || day);
      if (!s.rankings) r.lastPublishDay = day;
      r.published = buildEdition(s, r, 1, r.lastPublishDay, {});
      r.publishedHistory = [summaryOf(r.published)];
      changed = true;
    }
    var cycle = loadDb().cycleDays || 30;
    var guard = 0;
    var beforePending = pendingNotices.length;
    while (day - r.lastPublishDay >= cycle && guard < 200) {
      publishNext(s, r, r.lastPublishDay + cycle);
      guard++;
      changed = true;
    }
    if (guard > 1 && pendingNotices.length > beforePending + 1) {
      pendingNotices.splice(beforePending, pendingNotices.length - beforePending, "光阴流转，六扇门《天地人榜》已更新至第 " + r.edition + " 期，可赴衙署或客栈阅榜。");
    }
    if (changed) gs().set({ rankings: r });
    return r;
  }

  function deedScore(r) {
    var sc = loadDb().scoring || FALLBACK.scoring;
    var decay = num(sc.deedDecay, 0.92);
    var deeds = r.deeds || [];
    var total = 0;
    for (var i = 0; i < deeds.length; i++) {
      var age = deeds.length - 1 - i;
      total += Math.max(0, num(deeds[i].points, 0)) * Math.pow(decay, age);
    }
    return Math.min(num(sc.deedCap, 40), total);
  }

  function playerScore(s, r) {
    var sc = loadDb().scoring || FALLBACK.scoring;
    var base = num((sc.realmBase || {})[s.realm || "蓄气"], 30);
    var rep = 0;
    if (gs().getFactionRep) rep = num(gs().getFactionRep("fac_liushanmen"), 0);
    else rep = num(s.factionRep && s.factionRep.fac_liushanmen, 0);
    var repPart = Math.max(0, Math.min(num(sc.liushanmenRepCap, 8), rep / num(sc.liushanmenRepDiv, 4)));
    var story = Math.min(num(sc.storyStageCap, 10), Math.max(0, num(s.storyStage, 1) - 1) * num(sc.storyStageWeight, 2));
    var quests = Math.min(num(sc.questCap, 8), Math.max(0, num(s.questStats && s.questStats.completed, 0)) * num(sc.questWeight, 1));
    var deeds = deedScore(r);
    var total = base + deeds + repPart + story + quests;
    return {
      total: Math.round(total * 10) / 10,
      parts: { realm: base, deeds: Math.round(deeds * 10) / 10, reputation: Math.round(repPart * 10) / 10, story: story, quests: quests }
    };
  }

  function playerFaction(s) {
    var id = s.sectId || "";
    var facs = (window.WORLD_DATA && window.WORLD_DATA.factions) || [];
    for (var i = 0; i < facs.length; i++) if (facs[i].id === id) return facs[i].name;
    return "江湖散人";
  }

  function playerName(s) {
    var n = String(s.name || "").trim();
    if (n) return n;
    var pid = s.protagonistId;
    var chars = (window.WORLD_DATA && window.WORLD_DATA.characters) || [];
    for (var i = 0; i < chars.length; i++) if (chars[i].id === pid && chars[i].name) return chars[i].name;
    return "无名侠士";
  }

  function fill(tpl, vars) {
    return String(tpl || "").replace(/\{(\w+)\}/g, function (_, k) { return vars[k] == null ? "" : String(vars[k]); });
  }

  function recentDeedText(r, sinceDay) {
    var deeds = (r.deeds || []).filter(function (d) { return sinceDay == null || num(d.day, 0) >= sinceDay; });
    if (!deeds.length) deeds = r.deeds || [];
    if (!deeds.length) return "";
    var best = deeds[0];
    deeds.forEach(function (d) { if (num(d.points, 0) >= num(best.points, 0)) best = d; });
    return best.text || "";
  }

  function movementLabel(prev, rank) {
    if (rank == null) return "未入榜";
    if (prev == null) return "新登";
    if (prev === rank) return "持平";
    return prev > rank ? "升 " + (prev - rank) : "降 " + (rank - prev);
  }

  function buildEdition(s, r, edition, day, prevRanks) {
    var data = loadDb();
    var board = boardForRealm(s.realm);
    var score = playerScore(s, r);
    var boards = {};
    var playerRank = null;
    BOARD_IDS.forEach(function (bid) {
      var rows = ((data.entries && data.entries[bid]) || []).map(function (e) {
        return { name: e.name, faction: e.faction, realm: e.realm, title: e.title || "", score: num(e.score, 0), comment: e.comment || "", player: false };
      });
      if (bid === board) {
        var lowest = rows.length ? rows[rows.length - 1].score : 0;
        rows.forEach(function (row) { if (row.score < lowest) lowest = row.score; });
        if (score.total >= lowest) {
          rows.push({
            name: playerName(s), faction: playerFaction(s), realm: s.realm || "蓄气",
            title: "江湖新秀", score: score.total, comment: "", player: true
          });
        }
      }
      rows.sort(function (a, b) { return b.score - a.score || (a.player ? 1 : 0) - (b.player ? 1 : 0); });
      rows.forEach(function (row, i) {
        row.rank = i + 1;
        if (row.player) playerRank = row.rank;
      });
      boards[bid] = rows;
    });

    var prevSame = prevRanks && prevRanks.board === board ? prevRanks.rank : null;
    var movement = movementLabel(prevSame, playerRank);
    var cm = data.comments || {};
    var deedText = recentDeedText(r, r.lastPublishDay);
    var deedLine = deedText ? fill(cm.deedLead || "录档所见：{deed}。", { deed: deedText }) : (cm.noDeed || "");
    var entries = (data.entries && data.entries[board]) || [];
    var lowestScore = entries.length ? num(entries[entries.length - 1].score, 0) : 0;
    var gap = Math.max(0, Math.round((lowestScore - score.total) * 10) / 10);
    var vars = { board: BOARD_NAMES[board], rank: playerRank, delta: prevSame != null && playerRank != null ? Math.abs(prevSame - playerRank) : 0, deed: deedLine, gap: gap };
    var comment;
    if (playerRank == null) comment = fill(cm.unlisted || "尚未入榜，距{board}末席尚差 {gap} 分。", vars);
    else if (prevSame == null) comment = fill(cm.debut || "新登{board}第{rank}位。{deed}", vars);
    else if (playerRank < prevSame) comment = fill(cm.rise || "", vars);
    else if (playerRank > prevSame) comment = fill(cm.fall || "", vars);
    else comment = fill(cm.hold || "", vars);

    if (playerRank != null) {
      boards[board].forEach(function (row) {
        if (row.player) row.comment = "六扇门密档：" + movement + "。";
      });
    }

    return {
      edition: edition,
      day: day,
      dateLabel: dateLabelForDay(s, day),
      boards: boards,
      player: {
        name: playerName(s),
        board: board,
        boardName: BOARD_NAMES[board],
        rank: playerRank,
        prevRank: prevSame,
        movement: movement,
        score: score.total,
        parts: score.parts,
        gap: playerRank == null ? gap : 0,
        comment: comment
      }
    };
  }

  function dateLabelForDay(s, day) {
    var C = window.GameCalendar;
    if (!C) return "第 " + day + " 日";
    var now = currentDay(s);
    var total = C.toTotalShichen(C.normalize(s.calendar)) + (day - now) * 12;
    return dateLabel(C.fromTotalShichen(Math.max(0, total)));
  }

  function summaryOf(pub) {
    var p = pub.player || {};
    return {
      edition: pub.edition,
      day: pub.day,
      dateLabel: pub.dateLabel,
      board: p.board,
      rank: p.rank,
      movement: p.movement,
      score: p.score
    };
  }

  function publishNext(s, r, day) {
    var prevPlayer = r.published && r.published.player ? r.published.player : null;
    var prevRanks = {};
    if (prevPlayer) {
      prevRanks = { board: prevPlayer.board, rank: prevPlayer.rank };
      r.lastRankByBoard = {};
      r.lastRankByBoard[prevPlayer.board] = prevPlayer.rank;
    }
    r.edition += 1;
    r.lastPublishDay = day;
    r.published = buildEdition(s, r, r.edition, day, prevRanks);
    r.publishedHistory = (r.publishedHistory || []).concat([summaryOf(r.published)]).slice(-8);
    r.hasUnreadNotice = true;
    pendingNotices.push("六扇门第 " + r.edition + " 期《天地人榜》已刊发，可赴六扇门衙署免费查阅，或在客栈购阅邸报。");
  }

  function pushDeed(deed) {
    var r = ensure();
    var s = gs().get();
    var max = loadDb().maxDeeds || 30;
    r.seq = (r.seq || 0) + 1;
    var day = currentDay(s);
    var entry = {
      id: r.seq,
      day: day,
      date: dateLabel(s.calendar),
      type: deed.type,
      subject: deed.subject || "",
      place: deed.place || "",
      points: Math.round(num(deed.points, 1) * 10) / 10,
      text: deed.text
    };
    r.deeds = (r.deeds || []).concat([entry]).slice(-max);
    gs().set({ rankings: r });
    if (gs().emit) gs().emit("rankings", { type: "deed", deed: entry });
    return entry;
  }

  function recordVictory(ctx) {
    ctx = ctx || {};
    if (ctx.winner !== "left") return null;
    if (ctx.endReason === "retreat" || ctx.endReason === "draw") return null;
    var s = gs().get();
    var right = ctx.right || {};
    var mc = ctx.missionContext || {};
    var foe = String(right.name || mc.bossName || mc.foeName || "无名对手");
    var foeIdx = num(right.realmIdx, realmIndex(s.realm));
    var boss = Boolean(right.boss || mc.boss || mc.type === "quest_boss" || mc.type === "small_world_boss" || mc.bossName);
    var spar = ctx.mode === "free" || mc.type === "sect_spar";
    var dp = (loadDb().scoring || FALLBACK.scoring).deedPoints || FALLBACK.scoring.deedPoints;
    var pts = num(dp.victoryBase, 3) + Math.max(0, foeIdx) * num(dp.perFoeRealm, 2) + (boss ? num(dp.bossBonus, 6) : 0) + (spar ? num(dp.sparBonus, -1) : 0);
    pts = Math.max(num(dp.min, 1), pts);
    var place = poiName(mc.poiId || s.currentPoiId) || "江湖";
    var verb = spar ? "切磋胜" : (boss ? "力挫" : "败");
    var date = dateLabel(s.calendar);
    var text = date + " " + verb + foe + "于" + place;
    return pushDeed({ type: spar ? "spar" : (boss ? "boss" : "victory"), subject: foe, place: place, points: pts, text: text });
  }

  function recordBreakthrough(ev) {
    ev = ev || {};
    var s = gs().get();
    var dp = (loadDb().scoring || FALLBACK.scoring).deedPoints || FALLBACK.scoring.deedPoints;
    var to = ev.to || s.realm;
    var place = poiName(s.currentPoiId) || "江湖";
    return pushDeed({ type: "breakthrough", subject: to, place: place, points: num(dp.breakthrough, 10), text: dateLabel(s.calendar) + " 于" + place + "破境，踏入「" + to + "」" });
  }

  function recordQuest(ctx) {
    ctx = ctx || {};
    if (ctx.type !== "completed") return null;
    var s = gs().get();
    var q = ctx.quest || {};
    var title = String(q.title || q.name || ctx.questId || "一桩大事");
    var dp = (loadDb().scoring || FALLBACK.scoring).deedPoints || FALLBACK.scoring.deedPoints;
    var small = Boolean(ctx.isSmallWorld);
    var place = poiName(q.poiId || s.currentPoiId) || "江湖";
    var text = dateLabel(s.calendar) + (small ? " 了结六道轮回「" : " 了结「") + title + "」于" + place;
    return pushDeed({ type: small ? "small_world" : "quest", subject: title, place: place, points: small ? num(dp.smallWorld, 8) : num(dp.quest, 6), text: text });
  }

  function takeNotices() {
    var out = pendingNotices.slice();
    pendingNotices = [];
    return out;
  }

  function daysUntilNext() {
    var r = ensure();
    var cycle = loadDb().cycleDays || 30;
    return Math.max(0, r.lastPublishDay + cycle - currentDay());
  }

  function getView() {
    var r = ensure();
    var s = gs().get();
    var pub = r.published;
    return {
      edition: r.edition,
      dateLabel: pub.dateLabel,
      daysUntilNext: daysUntilNext(),
      cycleDays: loadDb().cycleDays || 30,
      boards: clone(pub.boards),
      player: clone(pub.player),
      deeds: clone((r.deeds || []).slice(-8).reverse()),
      deedCount: (r.deeds || []).length,
      boughtEdition: r.boughtEdition,
      boughtCurrent: r.boughtEdition >= r.edition,
      price: loadDb().gazettePrice || 5,
      hasUnreadNotice: r.hasUnreadNotice,
      history: clone(r.publishedHistory),
      silver: num(s.silver, 0),
      currentBoard: boardForRealm(s.realm)
    };
  }

  function markRead() {
    var r = ensure();
    if (r.hasUnreadNotice) {
      r.hasUnreadNotice = false;
      gs().set({ rankings: r });
    }
  }

  /* 客栈购阅：当期已购则免费重阅。 */
  function buyGazette() {
    var r = ensure();
    var s = gs().get();
    if (r.boughtEdition >= r.edition) {
      markRead();
      return { ok: true, charged: 0, edition: r.edition, reread: true };
    }
    var price = loadDb().gazettePrice || 5;
    if (num(s.silver, 0) < price) return { ok: false, message: "银两不足，购阅邸报需 " + price + " 两" };
    if (!gs().spendSilver(price, "购阅《天地人榜》邸报")) return { ok: false, message: "银两不足，购阅邸报需 " + price + " 两" };
    r = normalize(gs().get().rankings, currentDay());
    r.boughtEdition = r.edition;
    r.hasUnreadNotice = false;
    gs().set({ rankings: r });
    return { ok: true, charged: price, edition: r.edition, reread: false };
  }

  function gazetteLabel() {
    var r = ensure();
    if (r.boughtEdition >= r.edition) return { label: "重阅第 " + r.edition + " 期《天地人榜》邸报", tag: "已购 · 免费" };
    return { label: "购阅最新《天地人榜》邸报（" + (loadDb().gazettePrice || 5) + " 银两）", tag: r.hasUnreadNotice ? "新刊" : "邸报" };
  }

  function registerPlugin() {
    if (pluginRegistered) return true;
    if (!window.EngineCore || !window.EngineCore.plugins) return false;
    if (!window.EngineCore.plugins.has("yishizhizun:rankings")) {
      window.EngineCore.plugins.register({
        id: "yishizhizun:rankings",
        hooks: {
          onDayPass: function () {
            if (!window.GameState) return;
            ensure();
          },
          onBattleEnd: function (ctx) {
            if (!window.GameState) return;
            try { recordVictory(ctx); } catch (err) { /* 录档失败不影响战斗结算 */ }
          },
          onQuestEvent: function (ctx) {
            if (!window.GameState) return;
            try { recordQuest(ctx); } catch (err) { /* 录档失败不影响任务结算 */ }
          }
        }
      });
    }
    pluginRegistered = true;
    return true;
  }

  function bindBreakthrough() {
    if (breakthroughBound || !window.GameState || !window.GameState.on) return;
    breakthroughBound = true;
    window.GameState.on("breakthrough", function (ev) {
      try { recordBreakthrough(ev); } catch (err) { /* 忽略 */ }
    });
  }

  window.GameRankings = {
    ensure: ensure,
    getView: getView,
    buyGazette: buyGazette,
    gazetteLabel: gazetteLabel,
    markRead: markRead,
    takeNotices: takeNotices,
    recordVictory: recordVictory,
    recordBreakthrough: recordBreakthrough,
    recordQuest: recordQuest,
    boardForRealm: boardForRealm,
    daysUntilNext: daysUntilNext,
    registerPlugin: registerPlugin,
    data: loadDb
  };

  if (!registerPlugin() && typeof window.addEventListener === "function") {
    window.addEventListener("engine-core-ready", function () { registerPlugin(); }, { once: true });
  }
  bindBreakthrough();
  if (!breakthroughBound && typeof window.addEventListener === "function") {
    window.addEventListener("DOMContentLoaded", bindBreakthrough, { once: true });
  }
})();
