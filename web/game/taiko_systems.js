(function () {
  "use strict";
  var _r1FallbackSeed = (Date.now() ^ 0x5f3759df) >>> 0;
  function _rngNext() {
    if (typeof window !== "undefined" && window.EngineCore && window.EngineCore.rng) return window.EngineCore.rng.next();
    _r1FallbackSeed = (Math.imul(_r1FallbackSeed, 1664525) + 1013904223) >>> 0;
    return _r1FallbackSeed / 4294967296;
  }

  var PROF_DATA = null;
  var COMM_DATA = null;
  var CURIO_DATA = null;
  var LOAD_PROMISE = null;
  var CONFIRM_BETRAY = false;

  var REALM_TIERS = {
    "蓄气": 1, "下品": 1, "凡品": 1,
    "开窍": 2, "中品": 2, "上品": 2,
    "外景": 3, "宝兵": 3, "秘传": 3,
    "法身": 4, "绝学": 4, "神兵": 4,
    "传说": 5, "神功": 5,
    "造化": 6, "绝世": 6,
    "彼岸": 7
  };

  function gs() { return typeof window !== "undefined" ? window.GameState : null; }
  var ENGINE_QUEST_ADAPTER = null;
  function getEngineQuestAdapter() {
    if (ENGINE_QUEST_ADAPTER) return ENGINE_QUEST_ADAPTER;
    if (typeof window !== "undefined" && window.EngineCore && typeof window.EngineCore.createQuestEngine === "function") {
      ENGINE_QUEST_ADAPTER = window.EngineCore.createQuestEngine({
        pluginHost: window.EngineCore.plugins || undefined
      });
    }
    return ENGINE_QUEST_ADAPTER;
  }
  function syncBoardToEngineQuest(items) {
    var qe = getEngineQuestAdapter();
    if (!qe || !Array.isArray(items)) return;
    var isAction = window.EngineCore && window.EngineCore.isQuestAction;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it || !it.key) continue;
      var act = isAction && isAction(it.action) ? it.action : "deliver";
      try {
        qe.register({
          id: it.key,
          title: it.title || it.key,
          action: act,
          targetId: it.targetPoiId || it.itemId || it.foeName || it.key,
          targetCount: Number(it.qty) > 0 ? Math.floor(Number(it.qty)) : 1,
          repeatable: true,
          rewards: { silver: it.rewardSilver || 0, xp: it.rewardXp || 0 }
        });
      } catch (_e) {}
    }
  }
  function hud() { return typeof window !== "undefined" ? window.GameHUD : null; }
  function worldData() { return typeof window !== "undefined" ? (window.WORLD_DATA || window.MAP_DATA || null) : null; }
  function tradeApi() { return typeof window !== "undefined" ? window.GameTrade : null; }
  function esc(s) {
    if (hud() && hud().escapeHtml) return hud().escapeHtml(s);
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function toast(msg) {
    if (hud() && hud().toast && msg) hud().toast(msg);
  }
  function currentDay(s) {
    s = s || (gs() ? gs().get() : null) || {};
    if (typeof window !== "undefined" && window.GameCalendar && s.calendar) {
      return Math.max(1, Number(window.GameCalendar.dayNumber(s.calendar)) || 1);
    }
    return Math.max(1, Number(s.day) || 1);
  }

  function hashStr(str) {
    var h = 2166136261;
    str = String(str || "");
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function defaultTaikoState() {
    return {
      professions: {
        merchant: { unlocked: false, rank: 0, xp: 0, lastIntelDay: 0, intelNotes: [] },
        escort: { unlocked: false, rank: 0, xp: 0 },
        constable: { unlocked: false, rank: 0, xp: 0, lastStipendDay: 0 }
      },
      betrayedSects: {},
      pendingPursuit: null,
      activeCommissions: [],
      completedCommissions: {},
      commissionCount: 0,
      curios: {},
      curioFilter: "all",
      curioOwnedOnly: false,
      sectCampFilter: "all"
    };
  }

  function ensureTaikoState(st) {
    var stateApi = gs();
    var s = st || (stateApi ? stateApi.get() : null);
    if (!s) return defaultTaikoState();
    var cur = s.taiko && typeof s.taiko === "object" ? s.taiko : null;
    var def = defaultTaikoState();
    var merged = Object.assign({}, def, cur || {});
    merged.professions = {
      merchant: Object.assign({}, def.professions.merchant, (cur && cur.professions && cur.professions.merchant) || {}),
      escort: Object.assign({}, def.professions.escort, (cur && cur.professions && cur.professions.escort) || {}),
      constable: Object.assign({}, def.professions.constable, (cur && cur.professions && cur.professions.constable) || {})
    };
    if (!Array.isArray(merged.activeCommissions)) merged.activeCommissions = [];
    if (!merged.completedCommissions || typeof merged.completedCommissions !== "object") merged.completedCommissions = {};
    if (!merged.betrayedSects || typeof merged.betrayedSects !== "object") merged.betrayedSects = {};
    if (!merged.curios || typeof merged.curios !== "object") merged.curios = {};
    if (!st && stateApi && (!s.taiko || typeof s.taiko !== "object")) {
      stateApi.set({ taiko: merged });
    } else if (st) {
      st.taiko = merged;
    }
    return merged;
  }

  function saveTaiko(nextTaiko, extraPatch) {
    var stateApi = gs();
    if (!stateApi) return;
    var patch = Object.assign({ taiko: nextTaiko }, extraPatch || {});
    stateApi.set(patch);
  }

  function fetchJson(url) {
    if (typeof fetch !== "function") return Promise.resolve(null);
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status + " " + url);
      return r.json();
    });
  }

  function ensureLoaded() {
    if (PROF_DATA && COMM_DATA && CURIO_DATA) {
      return Promise.resolve({ professions: PROF_DATA, commissions: COMM_DATA, curios: CURIO_DATA });
    }
    if (LOAD_PROMISE) return LOAD_PROMISE;
    LOAD_PROMISE = Promise.all([
      fetchJson("../data/game_professions.json").catch(function (e) { console.warn("[GameTaiko] professions load failed:", e); return null; }),
      fetchJson("../data/game_commissions.json").catch(function (e) { console.warn("[GameTaiko] commissions load failed:", e); return null; }),
      fetchJson("../data/game_curios.json").catch(function (e) { console.warn("[GameTaiko] curios load failed:", e); return null; })
    ]).then(function (arr) {
      PROF_DATA = arr[0] || { sects: [], professions: [], betrayal: { repPenalty: 45, pursuitDurationDays: 10, cooldownDays: 7 } };
      COMM_DATA = arr[1] || { refreshDays: 3, maxActive: 3, pools: { profession: [], sect: [], town: [] }, foeNames: ["黑风悍匪"], fallbackProcureItems: [] };
      CURIO_DATA = arr[2] || { categories: [], milestones: [], items: [] };
      if (window.GameCodex && typeof window.GameCodex.render === "function") {
        try { window.GameCodex.render(); } catch (_) {}
      }
      return { professions: PROF_DATA, commissions: COMM_DATA, curios: CURIO_DATA };
    });
    return LOAD_PROMISE;
  }

  /* =========================================================================
   * T-32: SECTS (MUTUAL EXCLUSION, BETRAYAL, EXTERNAL MANUAL CAP)
   * ========================================================================= */

  function listSects(campFilter) {
    var list = (PROF_DATA && Array.isArray(PROF_DATA.sects)) ? PROF_DATA.sects : [];
    if (!campFilter || campFilter === "all") return list.slice();
    return list.filter(function (sec) { return sec.camp === campFilter; });
  }

  function getSectInfo(sectId) {
    var list = (PROF_DATA && Array.isArray(PROF_DATA.sects)) ? PROF_DATA.sects : [];
    var id = sectId || (gs() && gs().get().sectId) || "fac_shaolin";
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    if (id === "fac_sanxiu") {
      return { id: "fac_sanxiu", name: "江湖散修", shortName: "散修", camp: "neutral", campLabel: "无门无派", externalCap: "unrestricted", keywords: [], ranks: [{ name: "无名游侠", minContrib: 0, minRealm: "蓄气", discount: 1, perk: "外门武学无品阶上限" }] };
    }
    return list[0] || { id: id, name: "莲台山·少林寺", shortName: "少林寺", camp: "orthodox", campLabel: "正道佛门", externalCap: "waijing", keywords: ["少林"], ranks: [{ name: "弟子", minContrib: 0, minRealm: "蓄气", discount: 0.95, perk: "本门福利" }] };
  }

  function isAffiliatedSect(sectId) {
    return !!(sectId && sectId !== "fac_sanxiu");
  }

  function joinSect(targetSectId) {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var target = getSectInfo(targetSectId);
    if (!target || target.id !== targetSectId) {
      return { ok: false, message: "未找到该门派资料" };
    }
    if (targetSectId === "fac_sanxiu") {
      if (!isAffiliatedSect(s.sectId)) return { ok: false, message: "你本就是江湖散修" };
      return leaveSect("resign");
    }
    if (s.sectId === targetSectId) {
      return { ok: false, code: "ALREADY_MEMBER", message: "你已在「" + target.shortName + "」门下" };
    }
    if (isAffiliatedSect(s.sectId)) {
      var curSect = getSectInfo(s.sectId);
      var msg = "门派互斥：你当前归属「" + curSect.shortName + "」，不可同时加入「" + target.shortName + "」；须先执行「叛出师门 / 请辞下山」方可另投新门。";
      toast(msg);
      return { ok: false, code: "MUTUAL_EXCLUSION", message: msg };
    }
    var day = currentDay(s);
    var betrayedDay = Number(tk.betrayedSects[targetSectId]) || 0;
    var cooldown = (PROF_DATA && PROF_DATA.betrayal && PROF_DATA.betrayal.cooldownDays) || 7;
    if (betrayedDay && (day - betrayedDay) < cooldown) {
      var waitDays = cooldown - (day - betrayedDay);
      var cdMsg = "你曾叛出「" + target.shortName + "」，门中尚在戒备，需再过 " + waitDays + " 日方可重投。";
      toast(cdMsg);
      return { ok: false, code: "COOLDOWN", message: cdMsg };
    }
    var karma = Math.max(0, Number(s.karma) || 0);
    if (target.joinMaxKarma != null && karma > target.joinMaxKarma) {
      var kMsg = "「" + target.shortName + "」门规森严，要求杀业不超过 " + target.joinMaxKarma + "（当前杀业 " + karma + "）。";
      toast(kMsg);
      return { ok: false, code: "KARMA_HIGH", message: kMsg };
    }
    var rep = stateApi.getFactionRep ? stateApi.getFactionRep(targetSectId) : 0;
    if (target.joinMinRep != null && rep < target.joinMinRep) {
      var rMsg = "你在「" + target.shortName + "」声望不足（需 " + target.joinMinRep + "，当前 " + rep + "）。";
      toast(rMsg);
      return { ok: false, code: "REP_LOW", message: rMsg };
    }
    var nextRep = Object.assign({}, s.factionRep || {});
    nextRep[targetSectId] = Math.max(Number(nextRep[targetSectId]) || 0, 15);
    stateApi.set({
      sectId: targetSectId,
      sectRank: 0,
      sectContrib: 0,
      factionRep: nextRep
    });
    CONFIRM_BETRAY = false;
    var okMsg = "已拜入「" + target.name + "」，成为" + ((target.ranks && target.ranks[0] && target.ranks[0].name) || "入门弟子") + "。";
    toast(okMsg);
    return { ok: true, sectId: targetSectId, message: okMsg };
  }

  function leaveSect(mode) {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var s = stateApi.get();
    if (!isAffiliatedSect(s.sectId)) {
      return { ok: false, message: "你当前本是散修，并无所属门派" };
    }
    var oldSect = getSectInfo(s.sectId);
    var tk = ensureTaikoState(s);
    var day = currentDay(s);
    var cfg = (PROF_DATA && PROF_DATA.betrayal) || { repPenalty: 45, pursuitDurationDays: 10 };
    var repPenalty = Number(cfg.repPenalty) || 45;
    var nextRep = Object.assign({}, s.factionRep || {});
    nextRep[oldSect.id] = Math.max(-100, (Number(nextRep[oldSect.id]) || 0) - repPenalty);

    var nextBetrayed = Object.assign({}, tk.betrayedSects);
    nextBetrayed[oldSect.id] = day;

    var pursuit = {
      sectId: oldSect.id,
      sectName: oldSect.shortName,
      untilDay: day + (Number(cfg.pursuitDurationDays) || 10),
      triggered: false
    };

    var nextTaiko = Object.assign({}, tk, {
      betrayedSects: nextBetrayed,
      pendingPursuit: pursuit
    });

    CONFIRM_BETRAY = false;
    saveTaiko(nextTaiko, {
      sectId: "fac_sanxiu",
      sectRank: 0,
      sectContrib: 0,
      factionRep: nextRep
    });

    var label = mode === "resign" ? "请辞下山" : "叛出师门";
    var msg = "已" + label + "脱离「" + oldSect.shortName + "」：本门贡献清零、原门派好感 -" + repPenalty + "，并触发为期 " + (Number(cfg.pursuitDurationDays) || 10) + " 日的「清理门户」追杀警戒！现为江湖散修。";
    toast(msg);
    return { ok: true, oldSectId: oldSect.id, oldSectName: oldSect.shortName, repPenalty: repPenalty, pursuit: pursuit, message: msg };
  }

  function triggerSectPursuitBattle() {
    var stateApi = gs();
    if (!stateApi) return false;
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var pursuit = tk.pendingPursuit;
    if (!pursuit) return false;
    var foeName = pursuit.sectName + "清理门户执法弟子";
    if (window.GameRouter && typeof window.GameRouter.go === "function") {
      if (window.GameRouter.closeScroll) window.GameRouter.closeScroll();
      window.GameRouter.go("battle", {
        mode: "campaign",
        encounter: true,
        poiId: s.currentPoiId,
        foeName: foeName,
        right: { name: foeName, realm: s.realm || "开窍", weaponKind: "blade", sparScale: 1.05 },
        missionContext: {
          type: "taiko_sect_pursuit",
          sectId: pursuit.sectId,
          sectName: pursuit.sectName,
          poiId: s.currentPoiId
        }
      });
      return true;
    }
    return false;
  }

  function onPursuitBattleVictory(ctx) {
    var stateApi = gs();
    if (!stateApi) return;
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    saveTaiko(Object.assign({}, tk, { pendingPursuit: null }));
    toast("击退「" + ((ctx && ctx.sectName) || "原门派") + "」清理门户追兵，此后恩怨暂告一段落！");
  }

  function manualTierScore(tierText) {
    var txt = String(tierText || "");
    var keys = Object.keys(REALM_TIERS);
    for (var i = 0; i < keys.length; i++) {
      if (txt.indexOf(keys[i]) >= 0) return REALM_TIERS[keys[i]];
    }
    return 2;
  }

  function isNativeSectManual(manual, sectInfo) {
    if (!manual || !sectInfo || !Array.isArray(sectInfo.keywords) || !sectInfo.keywords.length) return false;
    var blob = [manual.name, manual.school, manual.origin, manual.faction, manual.desc, manual.title].filter(Boolean).join(" ");
    for (var i = 0; i < sectInfo.keywords.length; i++) {
      if (blob.indexOf(sectInfo.keywords[i]) >= 0) return true;
    }
    return false;
  }

  function checkExternalManualLimit(manualOrName, st) {
    var stateApi = gs();
    var s = st || (stateApi ? stateApi.get() : null) || {};
    var sectId = s.sectId || "fac_shaolin";
    if (!isAffiliatedSect(sectId)) {
      return { allowed: true, maxTierScore: 7, maxTierLabel: "无限制（散修）", reason: "" };
    }
    var sect = getSectInfo(sectId);
    var manual = null;
    if (manualOrName && typeof manualOrName === "object") {
      manual = manualOrName;
    } else if (manualOrName && window.GameItems) {
      var list = window.GameItems.listByCategory ? window.GameItems.listByCategory("manual") : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].name === manualOrName || list[i].id === manualOrName) { manual = list[i]; break; }
      }
    }
    var rank = Math.max(0, Math.floor(Number(s.sectRank) || 0));
    var maxScore = rank >= 2 ? 3 : 2;
    var maxLabel = maxScore >= 3 ? "外景" : "开窍/上品";
    if (!manual) {
      return { allowed: true, maxTierScore: maxScore, maxTierLabel: maxLabel, reason: "" };
    }
    if (isNativeSectManual(manual, sect)) {
      return { allowed: true, isNative: true, maxTierScore: 7, maxTierLabel: "本门无上限", reason: "" };
    }
    var score = manualTierScore(manual.tier || manual.realm || manual.grade);
    if (score > maxScore) {
      return {
        allowed: false,
        isNative: false,
        maxTierScore: maxScore,
        maxTierLabel: maxLabel,
        reason: "门规限制：身在「" + sect.shortName + "」期间，非本门武学最高仅可研习/运使至「" + maxLabel + "」品阶（当前功法「" + (manual.name || manualOrName) + "」超出上限，防多派神功叠满崩坏；提升门派阶位或转为散修可放宽）。"
      };
    }
    return { allowed: true, isNative: false, maxTierScore: maxScore, maxTierLabel: maxLabel, reason: "" };
  }

  /* =========================================================================
   * T-32: PROFESSIONS (MERCHANT, ESCORT, CONSTABLE — PARALLEL, NO SLOT CAP)
   * ========================================================================= */

  function listProfessionDefs() {
    return (PROF_DATA && Array.isArray(PROF_DATA.professions)) ? PROF_DATA.professions : [];
  }

  function getProfessionDef(profId) {
    var list = listProfessionDefs();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === profId) return list[i];
    }
    return null;
  }

  function checkProfessionGate(profDef, s) {
    s = s || (gs() ? gs().get() : null) || {};
    var karma = Math.max(0, Number(s.karma) || 0);
    var wanted = !!s.wanted;
    if (profDef.requireNotWanted && wanted) {
      return { ok: false, code: "WANTED_GATE", reason: "你当前身负官府通缉，六扇门外勤身份已暂停/无法任职。" };
    }
    if (profDef.karmaMax != null && karma > profDef.karmaMax) {
      return { ok: false, code: "KARMA_GATE", reason: "杀业过重（当前杀业 " + karma + " > 上限 " + profDef.karmaMax + "），无法担任或晋升捕快外勤。" };
    }
    return { ok: true, reason: "" };
  }

  function getProfessionRank(profId, st) {
    var s = st || (gs() ? gs().get() : null) || {};
    var tk = ensureTaikoState(s);
    var def = getProfessionDef(profId);
    var rec = (tk.professions && tk.professions[profId]) || { unlocked: false, rank: 0, xp: 0 };
    if (!def) {
      return { unlocked: false, active: false, rank: 0, title: "未入行", xp: 0, nextXp: 100, perks: null, suspended: false, suspendReason: "" };
    }
    var gate = checkProfessionGate(def, s);
    var rank = rec.unlocked ? Math.max(1, Math.min(5, Number(rec.rank) || 1)) : 0;
    var rankInfo = rank > 0 ? def.ranks[rank - 1] : null;
    var nextInfo = rank > 0 && rank < def.ranks.length ? def.ranks[rank] : null;
    var suspended = !!(rec.unlocked && !gate.ok);
    return {
      id: profId,
      name: def.name,
      unlocked: !!rec.unlocked,
      active: !!(rec.unlocked && gate.ok),
      suspended: suspended,
      suspendReason: gate.ok ? "" : gate.reason,
      rank: rank,
      title: rankInfo ? rankInfo.title : "未入行",
      xp: Math.max(0, Number(rec.xp) || 0),
      nextXp: nextInfo ? nextInfo.xpNeed : (rankInfo ? rankInfo.xpNeed : 100),
      nextTitle: nextInfo ? nextInfo.title : null,
      perks: rankInfo || null,
      def: def,
      rec: rec
    };
  }

  function unlockProfession(profId) {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var def = getProfessionDef(profId);
    if (!def) return { ok: false, message: "未知职业" };
    var rec = tk.professions[profId];
    if (rec && rec.unlocked) return { ok: false, message: "你已习得「" + def.name + "」" };

    var gate = checkProfessionGate(def, s);
    if (!gate.ok) {
      toast(gate.reason);
      return { ok: false, code: gate.code, message: gate.reason };
    }
    var cost = Number(def.unlockCostSilver) || 0;
    if ((Number(s.silver) || 0) < cost) {
      var noSilver = "银两不足（入行需 " + cost + " 两，当前 " + (Number(s.silver) || 0) + " 两）";
      toast(noSilver);
      return { ok: false, code: "NO_SILVER", message: noSilver };
    }
    if (cost > 0) stateApi.spendSilver(cost, "入行·" + def.name);
    if (def.unlockShichen && stateApi.advanceShichen) {
      stateApi.advanceShichen(def.unlockShichen, "入行·" + def.name);
    }
    var nextProfs = Object.assign({}, tk.professions);
    nextProfs[profId] = Object.assign({}, rec, { unlocked: true, rank: 1, xp: 0 });
    saveTaiko(Object.assign({}, tk, { professions: nextProfs }));
    var okMsg = "已入行「" + def.name + "」（1 阶 · " + def.ranks[0].title + "），特权即刻生效！";
    toast(okMsg);
    return { ok: true, rank: 1, title: def.ranks[0].title, message: okMsg };
  }

  function addProfessionXp(profId, amount, reason) {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var delta = Math.max(0, Math.round(Number(amount) || 0));
    if (!delta) return { ok: false, message: "无经验变化" };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var def = getProfessionDef(profId);
    if (!def) return { ok: false, message: "未知职业" };
    var rec = tk.professions[profId];
    if (!rec || !rec.unlocked) return { ok: false, code: "NOT_UNLOCKED", message: "尚未入行「" + def.name + "」" };

    var gate = checkProfessionGate(def, s);
    if (!gate.ok) {
      toast(gate.reason);
      return { ok: false, code: gate.code, message: gate.reason };
    }

    var newXp = (Number(rec.xp) || 0) + delta;
    var oldRank = Math.max(1, Number(rec.rank) || 1);
    var newRank = oldRank;
    for (var i = def.ranks.length - 1; i >= 0; i--) {
      if (newXp >= def.ranks[i].xpNeed) {
        newRank = def.ranks[i].rank;
        break;
      }
    }
    var nextProfs = Object.assign({}, tk.professions);
    nextProfs[profId] = Object.assign({}, rec, { xp: newXp, rank: newRank });
    saveTaiko(Object.assign({}, tk, { professions: nextProfs }));

    if (newRank > oldRank) {
      var title = def.ranks[newRank - 1].title;
      toast("职业晋升！「" + def.name + "」升至 " + newRank + " 阶 · " + title + "！");
    } else if (reason) {
      toast(def.name + "经验 +" + delta + "（" + reason + "）");
    }
    return { ok: true, xp: newXp, rank: newRank, promoted: newRank > oldRank, title: def.ranks[newRank - 1].title };
  }

  function getMerchantPriceMods() {
    var info = getProfessionRank("merchant");
    if (!info.active || !info.perks) return { buyMult: 1, sellMult: 1, rank: 0 };
    return {
      buyMult: Math.max(0.75, 1 - (Number(info.perks.buyDiscount) || 0)),
      sellMult: 1 + (Number(info.perks.sellBonus) || 0),
      rank: info.rank
    };
  }

  function claimDailyMerchantIntel() {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var info = getProfessionRank("merchant", s);
    if (!info.active) return { ok: false, message: "须先入行「行商」方可打探异城商情" };
    var day = currentDay(s);
    if ((Number(info.rec.lastIntelDay) || 0) >= day) {
      toast("今日已打探过异城商情，明日再来");
      return { ok: false, message: "今日已打探过异城商情" };
    }
    var count = (info.perks && info.perks.dailyIntel) || 1;
    var wd = worldData();
    var pois = ((wd && wd.pois) || []).filter(function (p) {
      return (p.category === "city" || p.category === "imperial_city" || p.category === "port") && p.id !== s.currentPoiId;
    });
    var notes = [];
    var tData = tradeApi() && tradeApi().getData ? tradeApi().getData() : null;
    var goods = (tData && tData.goods) || [];
    for (var i = 0; i < count && pois.length; i++) {
      var idx = hashStr(day + ":intel:" + i + ":" + s.currentPoiId) % pois.length;
      var p = pois[idx];
      var g = goods.length ? goods[hashStr(day + ":good:" + p.id) % goods.length] : null;
      notes.push(p.name + "：" + (g ? "「" + g.name + "」近日走俏，宜运货前往" : "市集客商云集，特产利厚"));
    }
    var nextProfs = Object.assign({}, tk.professions);
    nextProfs.merchant = Object.assign({}, info.rec, { lastIntelDay: day, intelNotes: notes });
    saveTaiko(Object.assign({}, tk, { professions: nextProfs }));
    addProfessionXp("merchant", 12, "打探商情");
    toast("商情已报：" + notes[0]);
    return { ok: true, notes: notes };
  }

  function claimDailyConstableStipend() {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var info = getProfessionRank("constable", s);
    if (!info.unlocked) return { ok: false, message: "尚未担任六扇门捕快外勤" };
    if (!info.active) {
      toast(info.suspendReason);
      return { ok: false, message: info.suspendReason };
    }
    var day = currentDay(s);
    if ((Number(info.rec.lastStipendDay) || 0) >= day) {
      toast("今日官府赏格已领，明日再来");
      return { ok: false, message: "今日官府赏格已领" };
    }
    var silver = (info.perks && info.perks.dailyStipend) || 15;
    stateApi.addSilver(silver, "六扇门官府赏格");
    if (info.rank >= 4) stateApi.addMerit(10, "六扇门神捕嘉奖");
    var nextProfs = Object.assign({}, tk.professions);
    nextProfs.constable = Object.assign({}, info.rec, { lastStipendDay: day });
    saveTaiko(Object.assign({}, tk, { professions: nextProfs }));
    addProfessionXp("constable", 10, "例行点卯");
    toast("已领六扇门官府赏格 " + silver + " 两！");
    return { ok: true, silver: silver };
  }

  function getRoadChoicesFor(kind, context) {
    var extra = [];
    var s = gs() ? gs().get() : {};
    var mInfo = getProfessionRank("merchant", s);
    var eInfo = getProfessionRank("escort", s);
    var cInfo = getProfessionRank("constable", s);

    if (kind === "bandit" || kind === "hanhai_raider" || kind === "sea_pirate" || kind === "steppe_rider") {
      if (mInfo.active) {
        var freePass = mInfo.rank >= 3;
        extra.push({
          label: freePass ? "【行商】亮大商号招牌通融（免银）" : "【行商】亮商号散财通融（8 两）",
          tag: "行商 " + mInfo.rank + " 阶",
          cost: freePass ? undefined : { silver: 8 },
          effects: function () {
            addProfessionXp("merchant", 18);
            return [{ type: "toast", value: freePass ? "亮出商队东家招牌，匪首不敢得罪大商行，拱手放行！（行商经验 +18）" : "亮明行商身份并略施小利，匪徒收银让路。（行商经验 +18）" }];
          }
        });
      }
      if (eInfo.active) {
        extra.push({
          label: "【镖师】亮镖旗威慑退敌",
          tag: "镖师 " + eInfo.rank + " 阶",
          effects: function () {
            addProfessionXp("escort", 20);
            return [{ type: "toast", value: eInfo.rank >= 3 ? "镖旗展开杀气凛然，山贼认出名号不敢造次，退入林中！（镖师经验 +20）" : "你摆开走镖架势稳住阵脚，顺利护着行囊脱身。（镖师经验 +20）" }];
          }
        });
      }
      if (cInfo.active) {
        extra.push({
          label: "【捕快】亮六扇门腰牌呵斥盘查",
          tag: "捕快 " + cInfo.rank + " 阶",
          effects: function () {
            addProfessionXp("constable", 22);
            return [{ type: "merit", value: 16 }, { type: "toast", value: "亮出六扇门铜牌，宵小慑于官府大捕不敢纠缠，狼狈遁走，善功 +16、捕快经验 +22！" }];
          }
        });
      }
    } else if (kind === "merchant" || kind === "hero") {
      if (cInfo.active) {
        extra.push({
          label: "【捕快】例行盘查路引与江湖消息",
          tag: "捕快 " + cInfo.rank + " 阶",
          effects: function () {
            addProfessionXp("constable", 16);
            return [{ type: "silver", value: 10 }, { type: "merit", value: 12 }, { type: "toast", value: "盘查无异并顺手套出贼匪行踪，获赏银 10 两、善功 +12、捕快经验 +16！" }];
          }
        });
      }
    }
    return extra;
  }

  /* =========================================================================
   * T-31: TOWN COMMISSION BOARD (3 PARALLEL POOLS x 4 CORE ACTIONS)
   * ========================================================================= */

  function isBoardEligiblePoi(poi) {
    if (!poi) return false;
    var cat = poi.category || "";
    return cat === "city" || cat === "imperial_city" || cat === "port" || cat === "sect" || cat === "clan";
  }

  function findNeighborPois(poiId) {
    var wd = worldData();
    if (!wd || !Array.isArray(wd.pois)) return [];
    var byId = {};
    wd.pois.forEach(function (p) { byId[p.id] = p; });
    var neighbors = [];
    var seen = {};
    seen[poiId] = true;
    (wd.routes || []).forEach(function (rt) {
      var otherId = rt.from === poiId ? rt.to : (rt.to === poiId ? rt.from : null);
      if (otherId && !seen[otherId] && byId[otherId] && byId[otherId].plane !== "samsara") {
        seen[otherId] = true;
        neighbors.push(byId[otherId]);
      }
    });
    if (!neighbors.length) {
      wd.pois.forEach(function (p) {
        if (!seen[p.id] && isBoardEligiblePoi(p) && neighbors.length < 5) {
          seen[p.id] = true;
          neighbors.push(p);
        }
      });
    }
    return neighbors;
  }

  function getPoiById(poiId) {
    var wd = worldData();
    if (!wd || !Array.isArray(wd.pois)) return null;
    for (var i = 0; i < wd.pois.length; i++) {
      if (wd.pois[i].id === poiId) return wd.pois[i];
    }
    return null;
  }

  function getBoardForPoi(poiId) {
    var s = gs() ? gs().get() : {};
    var day = currentDay(s);
    var refreshDays = (COMM_DATA && COMM_DATA.refreshDays) || 3;
    var cycle = Math.floor((day - 1) / refreshDays);
    var poi = getPoiById(poiId) || { id: poiId || "poi_shaolin", name: "当前城镇", category: "city" };
    var pools = (COMM_DATA && COMM_DATA.pools) || { profession: [], sect: [], town: [] };
    var allTemplates = [].concat(pools.profession || [], pools.sect || [], pools.town || []);
    if (!allTemplates.length) return { cycle: cycle, nextRefreshDay: (cycle + 1) * refreshDays + 1, items: [] };

    var neighbors = findNeighborPois(poi.id);
    var foeNames = (COMM_DATA && COMM_DATA.foeNames) || ["黑风悍匪"];
    var procureList = (COMM_DATA && COMM_DATA.fallbackProcureItems) || [{ id: "food:军中干粮", name: "军中干粮", qty: 2 }];

    // Guarantee 4 core actions represented when building 4 commissions (3-5 range)
    var actions = ["deliver", "procure", "hunt", "mediate"];
    var seedBase = hashStr(poi.id + ":cycle:" + cycle);
    var extraSlot = (seedBase % 2 === 0) ? 1 : 0; // 4 or 5 commissions
    var chosenTemplates = [];
    for (var a = 0; a < actions.length; a++) {
      var act = actions[a];
      var matching = allTemplates.filter(function (t) { return t.action === act; });
      if (matching.length) {
        chosenTemplates.push(matching[hashStr(poi.id + ":" + cycle + ":" + act) % matching.length]);
      }
    }
    if (extraSlot && allTemplates.length > 4) {
      var pickExtra = allTemplates[hashStr(poi.id + ":" + cycle + ":extra") % allTemplates.length];
      if (chosenTemplates.indexOf(pickExtra) < 0) chosenTemplates.push(pickExtra);
    }

    var boardItems = chosenTemplates.map(function (tpl, idx) {
      var h = hashStr(poi.id + ":" + cycle + ":" + tpl.id + ":" + idx);
      var targetPoi = neighbors.length ? neighbors[h % neighbors.length] : poi;
      var proc = procureList[h % procureList.length];
      var foe = foeNames[h % foeNames.length];
      var title = String(tpl.titleTpl || "")
        .replace(/{originPoi}/g, poi.name)
        .replace(/{targetPoi}/g, targetPoi.name)
        .replace(/{qty}/g, String(proc.qty || 2))
        .replace(/{itemName}/g, proc.name)
        .replace(/{foeName}/g, foe);
      var desc = String(tpl.descTpl || "")
        .replace(/{originPoi}/g, poi.name)
        .replace(/{targetPoi}/g, targetPoi.name)
        .replace(/{qty}/g, String(proc.qty || 2))
        .replace(/{itemName}/g, proc.name)
        .replace(/{foeName}/g, foe);

      return {
        key: poi.id + ":" + cycle + ":" + tpl.id + ":" + idx,
        templateId: tpl.id,
        pool: tpl.pool,
        professionId: tpl.professionId || null,
        action: tpl.action,
        originPoiId: poi.id,
        originPoiName: poi.name,
        targetPoiId: tpl.action === "deliver" ? targetPoi.id : poi.id,
        targetPoiName: tpl.action === "deliver" ? targetPoi.name : poi.name,
        itemId: tpl.action === "procure" ? proc.id : null,
        itemName: tpl.action === "procure" ? proc.name : null,
        qty: tpl.action === "procure" ? (proc.qty || 2) : 0,
        foeName: tpl.action === "hunt" ? foe : null,
        choices: tpl.choices || null,
        title: title,
        desc: desc,
        baseSilver: tpl.baseSilver || 40,
        baseMerit: tpl.baseMerit || 15,
        profXp: tpl.profXp || 30,
        sectContrib: tpl.sectContrib || 0,
        tier: tpl.tier || 1,
        cycle: cycle,
        isOriginal: true
      };
    });

    return {
      cycle: cycle,
      nextRefreshDay: (cycle + 1) * refreshDays + 1,
      poiName: poi.name,
      items: boardItems
    };
  }

  function actionLabel(action) {
    if (action === "deliver") return "跑腿押运";
    if (action === "procure") return "采买交付";
    if (action === "hunt") return "交手缉拿";
    if (action === "mediate") return "谈话抉择";
    return "城镇委托";
  }

  function poolLabel(pool) {
    if (pool === "profession") return "职业委托";
    if (pool === "sect") return "门派委托";
    return "城镇委托";
  }

  function getHeldItemQty(itemId) {
    var stateApi = gs();
    if (!stateApi || !itemId) return 0;
    var direct = Number(stateApi.getItemQty(itemId)) || 0;
    if (direct > 0) return direct;
    if (itemId.indexOf("trade_") === 0) {
      return Number(stateApi.getItemQty("trade:" + itemId)) || 0;
    }
    return 0;
  }

  function consumeProcureItem(itemId, qty) {
    var stateApi = gs();
    if (!stateApi || !itemId || !qty) return;
    if ((Number(stateApi.getItemQty(itemId)) || 0) >= qty) {
      stateApi.removeItem(itemId, qty);
    } else if (itemId.indexOf("trade_") === 0) {
      stateApi.removeItem("trade:" + itemId, qty);
    }
  }

  function acceptCommission(poiId, commKey) {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var maxActive = (COMM_DATA && COMM_DATA.maxActive) || 3;
    if (tk.activeCommissions.length >= maxActive) {
      var fullMsg = "同时最多接取 " + maxActive + " 条城镇委托，请先交差或放弃旧委托。";
      toast(fullMsg);
      return { ok: false, code: "MAX_ACTIVE", message: fullMsg };
    }
    if (tk.activeCommissions.some(function (c) { return c.key === commKey; })) {
      return { ok: false, message: "已接取该委托" };
    }
    if (tk.completedCommissions[commKey]) {
      return { ok: false, message: "本周期已完成该委托" };
    }
    var board = getBoardForPoi(poiId);
    var found = null;
    for (var i = 0; i < board.items.length; i++) {
      if (board.items[i].key === commKey) { found = board.items[i]; break; }
    }
    if (!found) return { ok: false, message: "委托已刷新或不存在" };

    var entry = Object.assign({}, found, {
      acceptedDay: currentDay(s),
      huntDefeated: false,
      mediated: false,
      mediateBonusSilver: 0,
      mediateBonusXp: 0
    });
    var qeAcc = getEngineQuestAdapter(); if (qeAcc) { try { qeAcc.accept(entry.key, entry.acceptedDay); } catch (_e) {} }
    var nextList = tk.activeCommissions.concat([entry]);
    saveTaiko(Object.assign({}, tk, { activeCommissions: nextList }));
    toast("已接取委托「" + entry.title + "」");
    return { ok: true, commission: entry };
  }

  function abandonCommission(commKey) {
    var stateApi = gs();
    if (!stateApi) return { ok: false };
    var tk = ensureTaikoState(stateApi.get());
    var qeAb = getEngineQuestAdapter(); if (qeAb) { try { qeAb.abandon(commKey); } catch (_e) {} }
    var nextList = tk.activeCommissions.filter(function (c) { return c.key !== commKey; });
    saveTaiko(Object.assign({}, tk, { activeCommissions: nextList }));
    toast("已放弃该城镇委托");
    return { ok: true };
  }

  function canCompleteCommission(comm, st) {
    var s = st || (gs() ? gs().get() : null) || {};
    if (!comm) return { ready: false, reason: "委托不存在" };
    if (comm.action === "deliver") {
      if (s.currentPoiId === comm.targetPoiId) return { ready: true, reason: "已抵达目标据点，可当场交付" };
      return { ready: false, reason: "须前往「" + comm.targetPoiName + "」交付" };
    }
    if (comm.action === "procure") {
      var have = getHeldItemQty(comm.itemId);
      if (have >= comm.qty) return { ready: true, reason: "已备齐「" + comm.itemName + "」×" + comm.qty };
      return { ready: false, reason: "还需「" + comm.itemName + "」(" + have + "/" + comm.qty + ")" };
    }
    if (comm.action === "hunt") {
      if (comm.huntDefeated) return { ready: true, reason: "已击败「" + comm.foeName + "」，可领赏交差" };
      return { ready: false, reason: "须击败目标「" + comm.foeName + "」" };
    }
    if (comm.action === "mediate") {
      if (comm.mediated) return { ready: true, reason: "已完成调解查案，可交差领赏" };
      return { ready: false, reason: "须先出面谈话抉择" };
    }
    return { ready: false, reason: "条件未满足" };
  }

  function startHuntBattle(commKey) {
    var stateApi = gs();
    if (!stateApi) return false;
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var comm = tk.activeCommissions.find(function (c) { return c.key === commKey; });
    if (!comm || comm.action !== "hunt") return false;
    if (window.GameRouter && typeof window.GameRouter.go === "function") {
      if (window.GameRouter.closeScroll) window.GameRouter.closeScroll();
      if (hud() && hud().closeEventModal) hud().closeEventModal();
      window.GameRouter.go("battle", {
        mode: "campaign",
        encounter: true,
        poiId: s.currentPoiId,
        foeName: comm.foeName,
        right: { name: comm.foeName, realm: "蓄气", weaponKind: "blade", sparScale: 0.85 },
        missionContext: {
          type: "taiko_commission_hunt",
          commKey: comm.key,
          foeName: comm.foeName,
          poiId: s.currentPoiId
        }
      });
      return true;
    }
    return false;
  }

  function onHuntBattleVictory(ctx) {
    if (!ctx || !ctx.commKey) return;
    var stateApi = gs();
    if (!stateApi) return;
    var tk = ensureTaikoState(stateApi.get());
    var nextList = tk.activeCommissions.map(function (c) {
      return c.key === ctx.commKey ? Object.assign({}, c, { huntDefeated: true }) : c;
    });
    saveTaiko(Object.assign({}, tk, { activeCommissions: nextList }));
    toast("缉拿目标「" + (ctx.foeName || "恶徒") + "」已伏法，可前往委托板或身份页交差领赏！");
  }

  function openMediateModal(commKey, onDone) {
    var stateApi = gs();
    if (!stateApi || !hud() || !hud().openEventModal) return false;
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var comm = tk.activeCommissions.find(function (c) { return c.key === commKey; });
    if (!comm || comm.action !== "mediate") return false;

    var rawChoices = Array.isArray(comm.choices) && comm.choices.length ? comm.choices : [
      { label: "晓以大义公断了结", alwaysSuccess: true, successText: "双方听从劝解，当场握手言和。", bonusSilver: 10, bonusXp: 10 }
    ];

    var choices = rawChoices.map(function (ch) {
      var tag = "稳妥";
      if (ch.check && ch.check.profession) {
        var pDef = getProfessionDef(ch.check.profession);
        tag = (pDef ? pDef.name : ch.check.profession) + "检定";
      }
      return {
        label: ch.label,
        tag: tag,
        onClick: function () {
          var passed = !!ch.alwaysSuccess;
          if (!passed && ch.check && ch.check.profession) {
            var pInfo = getProfessionRank(ch.check.profession);
            if (pInfo.active && pInfo.rank >= (ch.check.minRank || 1)) passed = true;
          }
          if (!passed && ch.fallbackAttr) {
            var stats = stateApi.getComputedStats ? stateApi.getComputedStats() : null;
            var val = (stats && stats.attrs && stats.attrs[ch.fallbackAttr]) || 10;
            if (val >= (ch.attrMin || 12)) passed = true;
          }
          var curTk = ensureTaikoState(stateApi.get());
          var nextList = curTk.activeCommissions.map(function (c) {
            if (c.key !== commKey) return c;
            return Object.assign({}, c, {
              mediated: true,
              mediateBonusSilver: passed ? (Number(ch.bonusSilver) || 0) : 0,
              mediateBonusXp: passed ? (Number(ch.bonusXp) || 0) : 0
            });
          });
          saveTaiko(Object.assign({}, curTk, { activeCommissions: nextList }));
          toast(passed ? ch.successText : (ch.failText || ch.successText));
          if (typeof onDone === "function") onDone();
        }
      };
    });

    hud().openEventModal({
      variant: "services",
      badge: "城镇委托 · 谈话抉择",
      title: comm.title,
      body: "<p>" + esc(comm.desc) + "</p><p class='taiko-sub'>请选择你的处置方式，对应职业阶位或属性达标可获得额外赏银与经验。</p>",
      choices: choices
    });
    return true;
  }

  function completeCommission(commKey) {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    var comm = tk.activeCommissions.find(function (c) { return c.key === commKey; });
    if (!comm) return { ok: false, message: "未找到该进行中的委托" };

    var check = canCompleteCommission(comm, s);
    if (!check.ready) {
      toast(check.reason);
      return { ok: false, message: check.reason };
    }

    if (comm.action === "procure") {
      consumeProcureItem(comm.itemId, comm.qty);
    }

    // Apply profession passive reward bonuses
    var silver = Number(comm.baseSilver) || 40;
    var merit = Number(comm.baseMerit) || 15;
    if (comm.mediateBonusSilver) silver += Number(comm.mediateBonusSilver);

    if (comm.action === "deliver") {
      var eInfo = getProfessionRank("escort", s);
      if (eInfo.active && eInfo.perks && eInfo.perks.deliverBonus) {
        silver = Math.round(silver * (1 + eInfo.perks.deliverBonus));
      }
    } else if (comm.action === "hunt") {
      var cInfo = getProfessionRank("constable", s);
      if (cInfo.active && cInfo.perks && cInfo.perks.huntBonus) {
        silver = Math.round(silver * (1 + cInfo.perks.huntBonus));
        merit = Math.round(merit * (1 + cInfo.perks.huntBonus));
      }
    } else if (comm.action === "procure") {
      var mInfo = getProfessionRank("merchant", s);
      if (mInfo.active && mInfo.rank >= 2) {
        silver = Math.round(silver * 1.1);
      }
    }

    stateApi.addSilver(silver, "城镇委托·" + comm.title);
    stateApi.addMerit(merit, "城镇委托·" + comm.title);
    if (comm.sectContrib && isAffiliatedSect(s.sectId) && stateApi.addSectContrib) {
      stateApi.addSectContrib(comm.sectContrib, "门派委托");
    }

    var profXp = (Number(comm.profXp) || 28) + (Number(comm.mediateBonusXp) || 0);
    if (comm.professionId) {
      addProfessionXp(comm.professionId, profXp);
    }

    var updatedTk = ensureTaikoState(stateApi.get());
    var nextActive = updatedTk.activeCommissions.filter(function (c) { return c.key !== commKey; });
    var nextDone = Object.assign({}, updatedTk.completedCommissions);
    nextDone[commKey] = currentDay(stateApi.get());
    var nextCount = (Number(updatedTk.commissionCount) || 0) + 1;
    saveTaiko(Object.assign({}, updatedTk, {
      activeCommissions: nextActive,
      completedCommissions: nextDone,
      commissionCount: nextCount
    }));

    // High-tier commission curio reward
    var grantedCurio = null;
    if (comm.tier >= 2 && (nextCount === 1 || nextCount % 2 === 0)) {
      var cRes = grantRandomCurioByChannel("commission", "高阶委托·" + comm.title);
      if (cRes && cRes.ok) grantedCurio = cRes.curio;
    }

    var rewardMsg = "委托交差！银两 +" + silver + "，善功 +" + merit + (comm.sectContrib && isAffiliatedSect(s.sectId) ? "，门派贡献 +" + comm.sectContrib : "") + (grantedCurio ? "，另获名物「" + grantedCurio.name + "」！" : "");
    toast(rewardMsg);
    return { ok: true, silver: silver, merit: merit, curio: grantedCurio, message: rewardMsg };
  }

  function openCommissionBoard(poiId, onBack) {
    ensureLoaded().then(function () {
      var stateApi = gs();
      if (!stateApi || !hud() || !hud().openEventModal) return;
      var s = stateApi.get();
      var tk = ensureTaikoState(s);
      var targetPoiId = poiId || s.currentPoiId;
      var board = getBoardForPoi(targetPoiId);
      var maxActive = (COMM_DATA && COMM_DATA.maxActive) || 3;

      var html = "<div class='taiko-wrap' data-taiko-board-root>";
      html += "<p class='taiko-sub'>每 3 日按日历刷新（下次刷新：第 " + board.nextRefreshDay + " 日）· 当前已接 <strong>" + tk.activeCommissions.length + "/" + maxActive + "</strong> 条委托</p>";

      if (tk.activeCommissions.length) {
        html += "<div class='taiko-board-list'>";
        tk.activeCommissions.forEach(function (c) {
          var stCheck = canCompleteCommission(c, s);
          html += "<div class='taiko-comm-row is-active'>";
          html += "<div class='taiko-comm-top'><strong>" + esc(c.title) + "</strong><span class='taiko-pill is-jade'>" + esc(actionLabel(c.action)) + " · 进行中</span></div>";
          html += "<p class='taiko-card-desc'>" + esc(c.desc) + "</p>";
          html += "<div class='taiko-comm-meta'><span>进度：" + esc(stCheck.reason) + "</span><span>赏银 " + c.baseSilver + " 两 · 善功 " + c.baseMerit + "</span></div>";
          html += "<div class='taiko-hero-actions'>";
          if (c.action === "mediate" && !c.mediated) {
            html += "<button type='button' class='taiko-btn is-primary' data-board-mediate='" + esc(c.key) + "'>出面调解 / 查案</button>";
          }
          if (c.action === "hunt" && !c.huntDefeated) {
            html += "<button type='button' class='taiko-btn is-primary' data-board-hunt='" + esc(c.key) + "'>前往迎战目标</button>";
          }
          if (stCheck.ready) {
            html += "<button type='button' class='taiko-btn is-jade' data-board-complete='" + esc(c.key) + "'>交差领赏</button>";
          }
          html += "<button type='button' class='taiko-btn is-danger' data-board-abandon='" + esc(c.key) + "'>放弃</button>";
          html += "</div></div>";
        });
        html += "</div>";
      }

      html += "<div class='taiko-board-list'>";
      board.items.forEach(function (item) {
        var isActive = tk.activeCommissions.some(function (c) { return c.key === item.key; });
        var isDone = !!tk.completedCommissions[item.key];
        html += "<div class='taiko-comm-row'>";
        html += "<div class='taiko-comm-top'><strong>" + esc(item.title) + "</strong>";
        html += "<div class='taiko-pills'><span class='taiko-pill is-gold'>" + esc(poolLabel(item.pool)) + "</span><span class='taiko-pill'>" + esc(actionLabel(item.action)) + "</span><span class='taiko-pill is-muted'>同人原创</span></div></div>";
        html += "<p class='taiko-card-desc'>" + esc(item.desc) + "</p>";
        html += "<div class='taiko-comm-meta'><span>赏银 " + item.baseSilver + " 两</span><span>善功 +" + item.baseMerit + "</span>" + (item.sectContrib ? "<span>门派贡献 +" + item.sectContrib + "</span>" : "") + "</div>";
        html += "<div class='taiko-hero-actions'>";
        if (isDone) {
          html += "<span class='taiko-pill is-jade'>本周期已完成</span>";
        } else if (isActive) {
          html += "<span class='taiko-pill is-jade'>已接取</span>";
        } else {
          html += "<button type='button' class='taiko-btn is-primary' data-board-accept='" + esc(item.key) + "'" + (tk.activeCommissions.length >= maxActive ? " disabled" : "") + ">接取委托</button>";
        }
        html += "</div></div>";
      });
      html += "</div></div>";

      var modalChoices = [];
      if (typeof onBack === "function") {
        modalChoices.push({ label: "返回据点", tag: "返回", onClick: onBack });
      }
      hud().openEventModal({
        variant: "services",
        badge: "城镇委托板 · " + (board.poiName || ""),
        title: (board.poiName || "城镇") + " · 悬赏委托板",
        body: html,
        choices: modalChoices
      });

      setTimeout(function () {
        var modal = document.getElementById("eventModal");
        var rootEl = modal && modal.querySelector("[data-taiko-board-root]");
        if (!rootEl) return;
        rootEl.addEventListener("click", function (ev) {
          var btn = ev.target.closest("button");
          if (!btn) return;
          if (btn.dataset.boardAccept) {
            acceptCommission(targetPoiId, btn.dataset.boardAccept);
            openCommissionBoard(targetPoiId, onBack);
          } else if (btn.dataset.boardAbandon) {
            abandonCommission(btn.dataset.boardAbandon);
            openCommissionBoard(targetPoiId, onBack);
          } else if (btn.dataset.boardComplete) {
            completeCommission(btn.dataset.boardComplete);
            openCommissionBoard(targetPoiId, onBack);
          } else if (btn.dataset.boardMediate) {
            openMediateModal(btn.dataset.boardMediate, function () { openCommissionBoard(targetPoiId, onBack); });
          } else if (btn.dataset.boardHunt) {
            startHuntBattle(btn.dataset.boardHunt);
          }
        });
      }, 0);
    });
  }

  /* =========================================================================
   * T-33: CURIOS COLLECTION (21 CURIOS + NON-INFLATIONARY MILESTONES)
   * ========================================================================= */

  function listCurios(categoryFilter, ownedOnly, st) {
    var s = st || (gs() ? gs().get() : null) || {};
    var tk = ensureTaikoState(s);
    var items = (CURIO_DATA && Array.isArray(CURIO_DATA.items)) ? CURIO_DATA.items : [];
    return items.map(function (it) {
      var rec = tk.curios[it.id] || null;
      return Object.assign({}, it, {
        owned: !!rec,
        obtainedDay: rec ? rec.obtainedDay : null,
        source: rec ? rec.source : ""
      });
    }).filter(function (it) {
      if (categoryFilter && categoryFilter !== "all" && it.category !== categoryFilter) return false;
      if (ownedOnly && !it.owned) return false;
      return true;
    });
  }

  function grantCurio(curioId, source) {
    var stateApi = gs();
    if (!stateApi) return { ok: false, message: "状态未就绪" };
    var items = (CURIO_DATA && Array.isArray(CURIO_DATA.items)) ? CURIO_DATA.items : [];
    var curio = items.find(function (it) { return it.id === curioId; });
    if (!curio) return { ok: false, message: "未知的名物编号：" + curioId };
    var s = stateApi.get();
    var tk = ensureTaikoState(s);
    if (tk.curios[curioId]) {
      return { ok: false, duplicate: true, curio: curio, message: "名物志已收录「" + curio.name + "」" };
    }
    var nextCurios = Object.assign({}, tk.curios);
    nextCurios[curioId] = { obtainedDay: currentDay(s), source: source || curio.channelLabel || "江湖所得" };
    saveTaiko(Object.assign({}, tk, { curios: nextCurios }));
    toast("名物入库！「" + curio.name + "」已收录入《名物志》");
    return { ok: true, curio: curio, total: Object.keys(nextCurios).length };
  }

  function grantRandomCurioByChannel(channel, source) {
    var stateApi = gs();
    if (!stateApi) return { ok: false };
    var tk = ensureTaikoState(stateApi.get());
    var items = (CURIO_DATA && Array.isArray(CURIO_DATA.items)) ? CURIO_DATA.items : [];
    var pool = items.filter(function (it) { return (!channel || it.channel === channel) && !tk.curios[it.id]; });
    if (!pool.length) return { ok: false, message: "该渠道名物已全部集齐" };
    var pick = pool[Math.floor(_rngNext() * pool.length)];
    return grantCurio(pick.id, source || pick.channelLabel);
  }

  function tryGrantCombatCurio(ctx) {
    if (!CURIO_DATA) return null;
    if (ctx && (ctx.type === "small_world_boss" || ctx.type === "quest_boss")) {
      return grantRandomCurioByChannel("combat", "强敌凯旋");
    }
    return null;
  }

  function getCurioMilestones(st) {
    var s = st || (gs() ? gs().get() : null) || {};
    var tk = ensureTaikoState(s);
    var ownedCount = Object.keys(tk.curios || {}).length;
    var milestones = (CURIO_DATA && Array.isArray(CURIO_DATA.milestones)) ? CURIO_DATA.milestones : [];
    return {
      ownedCount: ownedCount,
      totalCount: (CURIO_DATA && Array.isArray(CURIO_DATA.items)) ? CURIO_DATA.items.length : 21,
      milestones: milestones.map(function (m) {
        return Object.assign({}, m, { reached: ownedCount >= m.count });
      })
    };
  }

  function getCurioStatBonuses(st) {
    var info = getCurioMilestones(st);
    var flatAttrs = {};
    var flatStats = {};
    var attrKeys = { gengu: 1, bili: 1, shenfa: 1, zhenqi: 1, wuxing: 1, dingli: 1 };
    info.milestones.forEach(function (m) {
      if (!m.reached || !m.bonuses) return;
      Object.keys(m.bonuses).forEach(function (k) {
        var v = Number(m.bonuses[k]) || 0;
        if (attrKeys[k]) flatAttrs[k] = (flatAttrs[k] || 0) + v;
        else flatStats[k] = (flatStats[k] || 0) + v;
      });
    });
    return { flatAttrs: flatAttrs, flatStats: flatStats, ownedCount: info.ownedCount };
  }

  /* =========================================================================
   * UI RENDERERS FOR CODEX (#gameScroll): IDENTITY TAB & CURIOS TAB
   * ========================================================================= */

  function renderIdentityTab(container, s) {
    if (!container) return;
    if (!PROF_DATA) {
      container.innerHTML = "<div class='taiko-empty'>正在加载身份与职业典册...</div>";
      ensureLoaded().then(function () { renderIdentityTab(container, gs() ? gs().get() : s); });
      return;
    }
    var stateApi = gs();
    s = s || (stateApi ? stateApi.get() : {});
    var tk = ensureTaikoState(s);
    var curSect = getSectInfo(s.sectId);
    var rankInfo = stateApi && stateApi.getSectRankInfo ? stateApi.getSectRankInfo() : null;
    var rankIdx = Math.max(0, Math.min((curSect.ranks || [{}]).length - 1, Math.floor(Number(s.sectRank) || 0)));
    var sectRankObj = (curSect.ranks && curSect.ranks[rankIdx]) || { name: "弟子", perk: "" };
    var capCheck = checkExternalManualLimit(null, s);
    var karma = Math.max(0, Number(s.karma) || 0);

    var html = "<div class='taiko-wrap' data-taiko-identity-root>";

    // 1. Current Sect Hero Card
    html += "<section class='taiko-section'>";
    html += "<div class='taiko-section-head'><h4>门派身份 · 阵营互斥</h4>";
    html += "<div class='taiko-pills'>";
    html += "<span class='taiko-pill is-gold'>" + esc(curSect.campLabel) + "</span>";
    html += "<span class='taiko-pill is-jade'>外门武学上限：" + esc(capCheck.maxTierLabel) + "</span>";
    html += "<span class='taiko-pill" + (karma > 10 ? " is-crimson" : "") + "'>当前杀业：" + karma + (s.wanted ? " · 官府通缉" : "") + "</span>";
    html += "</div></div>";

    html += "<div class='taiko-hero'><div class='taiko-hero-main'>";
    html += "<div class='taiko-hero-title'><span>" + esc(curSect.name) + "</span><span class='taiko-pill is-gold'>" + esc(sectRankObj.name) + "</span>" + (isAffiliatedSect(curSect.id) ? "<span class='taiko-pill'>贡献 " + (Number(s.sectContrib) || 0) + "</span>" : "") + "</div>";
    html += "<p class='taiko-sub'>" + esc(curSect.summary || "") + "</p>";
    if (sectRankObj.perk) html += "<p class='taiko-sub'>阶位特权：" + esc(sectRankObj.perk) + "</p>";
    html += "</div><div class='taiko-hero-actions'>";
    if (isAffiliatedSect(curSect.id)) {
      if (rankInfo && rankInfo.next && rankInfo.canPromote) {
        html += "<button type='button' class='taiko-btn is-primary' data-taiko-promote>晋升 · " + esc(rankInfo.next.name) + "</button>";
      }
      html += "<button type='button' class='taiko-btn is-danger' data-taiko-betray-ask>叛出师门 / 请辞下山</button>";
    }
    if (tk.pendingPursuit) {
      html += "<button type='button' class='taiko-btn is-danger' data-taiko-pursuit-fight>迎战「" + esc(tk.pendingPursuit.sectName) + "」清理门户追兵</button>";
    }
    html += "</div></div>";

    if (CONFIRM_BETRAY && isAffiliatedSect(curSect.id)) {
      var bNotice = (PROF_DATA.betrayal && PROF_DATA.betrayal.notice) || "脱离门派将清空贡献并大幅降低原门派好感。";
      html += "<div class='taiko-confirm-bar'><span>" + esc(bNotice) + "</span>";
      html += "<div class='taiko-hero-actions'><button type='button' class='taiko-btn is-danger' data-taiko-betray-confirm>确认脱离师门</button>";
      html += "<button type='button' class='taiko-btn' data-taiko-betray-cancel>暂缓</button></div></div>";
    }
    html += "</section>";

    // 2. Professions Section (3 parallel professions)
    html += "<section class='taiko-section'>";
    html += "<div class='taiko-section-head'><h4>江湖职业（并列无槽位上限）</h4><span class='taiko-sub'>行商 · 镖师 · 捕快可同时兼修，以历练与杀业门槛约束</span></div>";
    html += "<div class='taiko-grid is-prof'>";
    listProfessionDefs().forEach(function (def) {
      var info = getProfessionRank(def.id, s);
      var gate = checkProfessionGate(def, s);
      var pct = info.unlocked ? (info.rank >= 5 ? 100 : Math.min(100, Math.round((info.xp / Math.max(1, info.nextXp)) * 100))) : 0;
      html += "<article class='taiko-card" + (info.active ? " is-current" : "") + (info.suspended || !gate.ok ? " is-warning" : "") + "' data-prof-card='" + esc(def.id) + "'>";
      html += "<div class='taiko-card-head'><span class='taiko-card-title'>" + esc(def.name) + "</span>";
      if (info.unlocked) {
        html += "<span class='taiko-pill " + (info.suspended ? "is-crimson" : "is-gold") + "'>" + info.rank + " 阶 · " + esc(info.title) + (info.suspended ? "（停权）" : "") + "</span>";
      } else {
        html += "<span class='taiko-pill is-muted'>未入行</span>";
      }
      html += "</div>";
      html += "<p class='taiko-card-desc'>" + esc(def.summary) + "</p>";
      if (def.gateHint) {
        html += "<div class='taiko-pills'><span class='taiko-pill " + (gate.ok ? "is-jade" : "is-crimson") + "'>" + esc(gate.ok ? def.gateHint : gate.reason) + "</span></div>";
      }
      if (info.unlocked) {
        html += "<div class='taiko-bar-wrap'><div class='taiko-bar-label'><span>历练经验 " + info.xp + (info.nextTitle ? "/" + info.nextXp : "（满阶）") + "</span><span>" + (info.nextTitle ? "下阶：" + esc(info.nextTitle) : "已达宗师") + "</span></div>";
        html += "<div class='taiko-bar'><i style='width:" + pct + "%'></i></div></div>";
        if (info.perks && info.perks.perk) {
          html += "<p class='taiko-sub'>当前特权：" + esc(info.perks.perk) + "</p>";
        }
        if (def.id === "merchant" && info.rec && Array.isArray(info.rec.intelNotes) && info.rec.intelNotes.length) {
          html += "<p class='taiko-sub'>今日商情：" + esc(info.rec.intelNotes.join("；")) + "</p>";
        }
      }
      html += "<div class='taiko-card-foot'>";
      if (!info.unlocked) {
        html += "<span class='taiko-sub'>入行费 " + def.unlockCostSilver + " 两 · 耗时 " + def.unlockShichen + " 时辰</span>";
        html += "<button type='button' class='taiko-btn is-primary' data-prof-unlock='" + esc(def.id) + "'" + (!gate.ok ? " disabled" : "") + ">入行「" + esc(def.name) + "」</button>";
      } else {
        if (def.id === "merchant") {
          html += "<button type='button' class='taiko-btn is-jade' data-prof-intel>每日打探商情</button>";
        } else if (def.id === "constable") {
          html += "<button type='button' class='taiko-btn is-jade' data-prof-stipend" + (!info.active ? " disabled" : "") + ">领取官府赏格</button>";
        } else {
          html += "<span class='taiko-sub'>走镖/押运自动生效</span>";
        }
      }
      html += "</div></article>";
    });
    html += "</div></section>";

    // 3. Active Commissions Quick Tracker
    html += "<section class='taiko-section'>";
    html += "<div class='taiko-section-head'><h4>进行中的城镇委托（" + tk.activeCommissions.length + "/3）</h4>";
    html += "<button type='button' class='taiko-btn is-primary' data-open-local-board>打开当前据点委托板</button></div>";
    if (!tk.activeCommissions.length) {
      html += "<div class='taiko-empty'>暂无进行中的城镇委托，可在城镇客栈、官府、门派堂口或点击上方按钮接取。</div>";
    } else {
      html += "<div class='taiko-board-list'>";
      tk.activeCommissions.forEach(function (c) {
        var stCheck = canCompleteCommission(c, s);
        html += "<div class='taiko-comm-row is-active'>";
        html += "<div class='taiko-comm-top'><strong>" + esc(c.title) + "</strong><span class='taiko-pill is-jade'>" + esc(actionLabel(c.action)) + "</span></div>";
        html += "<div class='taiko-comm-meta'><span>进度：" + esc(stCheck.reason) + "</span><span>赏银 " + c.baseSilver + " 两 · 善功 " + c.baseMerit + "</span></div>";
        html += "<div class='taiko-hero-actions'>";
        if (c.action === "mediate" && !c.mediated) html += "<button type='button' class='taiko-btn is-primary' data-id-mediate='" + esc(c.key) + "'>出面调解</button>";
        if (c.action === "hunt" && !c.huntDefeated) html += "<button type='button' class='taiko-btn is-primary' data-id-hunt='" + esc(c.key) + "'>迎战目标</button>";
        if (stCheck.ready) html += "<button type='button' class='taiko-btn is-jade' data-id-complete='" + esc(c.key) + "'>交差领赏</button>";
        html += "<button type='button' class='taiko-btn is-danger' data-id-abandon='" + esc(c.key) + "'>放弃</button>";
        html += "</div></div>";
      });
      html += "</div>";
    }
    html += "</section>";

    // 4. Sect Directory (Mutual Exclusion)
    var campFilter = tk.sectCampFilter || "all";
    var camps = [
      { id: "all", label: "全部门派" },
      { id: "orthodox", label: "正道宗门" },
      { id: "imperial", label: "皇朝官府" },
      { id: "demonic", label: "魔道门派" },
      { id: "neutral", label: "散修" }
    ];
    html += "<section class='taiko-section'>";
    html += "<div class='taiko-section-head'><h4>天下门派名录（互斥择一）</h4><div class='taiko-filter-bar'>";
    camps.forEach(function (c) {
      html += "<button type='button' class='tab-chip" + (campFilter === c.id ? " is-active" : "") + "' data-sect-camp='" + esc(c.id) + "'>" + esc(c.label) + "</button>";
    });
    html += "</div></div>";
    html += "<p class='taiko-sub'>注：雪山派属持剑六派正派；九幽为独立界域而非门派。已有门派时须先叛门/请辞成为散修，方可改投他派。</p>";
    html += "<div class='taiko-grid'>";
    listSects(campFilter).forEach(function (sec) {
      var isMine = s.sectId === sec.id;
      html += "<article class='taiko-card" + (isMine ? " is-current" : "") + "' data-sect-card='" + esc(sec.id) + "'>";
      html += "<div class='taiko-card-head'><span class='taiko-card-title'>" + esc(sec.name) + "</span><span class='taiko-pill" + (sec.camp === "demonic" ? " is-crimson" : " is-gold") + "'>" + esc(sec.campLabel) + "</span></div>";
      html += "<p class='taiko-card-desc'>" + esc(sec.summary) + "</p>";
      html += "<div class='taiko-card-foot'><span class='taiko-sub'>外门武学：" + (sec.externalCap === "unrestricted" ? "无上限" : "限外景") + "</span>";
      if (isMine) {
        html += "<span class='taiko-pill is-jade'>当前所属</span>";
      } else {
        html += "<button type='button' class='taiko-btn is-primary' data-sect-join='" + esc(sec.id) + "'>" + (sec.id === "fac_sanxiu" ? "转为散修" : "拜入此门") + "</button>";
      }
      html += "</div></article>";
    });
    html += "</div></section></div>";

    container.innerHTML = html;
    var rootEl = container.querySelector("[data-taiko-identity-root]");
    if (!rootEl) return;
    rootEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      if (btn.dataset.taikoPromote !== undefined && stateApi.promoteSectRank) {
        var pr = stateApi.promoteSectRank();
        if (pr && pr.message) toast(pr.message);
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.taikoBetrayAsk !== undefined) {
        CONFIRM_BETRAY = true;
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.taikoBetrayCancel !== undefined) {
        CONFIRM_BETRAY = false;
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.taikoBetrayConfirm !== undefined) {
        leaveSect("betray");
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.taikoPursuitFight !== undefined) {
        triggerSectPursuitBattle();
      } else if (btn.dataset.sectCamp) {
        var curTk = ensureTaikoState(stateApi.get());
        saveTaiko(Object.assign({}, curTk, { sectCampFilter: btn.dataset.sectCamp }));
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.sectJoin) {
        joinSect(btn.dataset.sectJoin);
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.profUnlock) {
        unlockProfession(btn.dataset.profUnlock);
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.profIntel !== undefined) {
        claimDailyMerchantIntel();
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.profStipend !== undefined) {
        claimDailyConstableStipend();
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.openLocalBoard !== undefined) {
        if (window.GameRouter && window.GameRouter.closeScroll) window.GameRouter.closeScroll();
        openCommissionBoard(stateApi.get().currentPoiId);
      } else if (btn.dataset.idMediate) {
        openMediateModal(btn.dataset.idMediate, function () { renderIdentityTab(container, stateApi.get()); });
      } else if (btn.dataset.idHunt) {
        startHuntBattle(btn.dataset.idHunt);
      } else if (btn.dataset.idComplete) {
        completeCommission(btn.dataset.idComplete);
        renderIdentityTab(container, stateApi.get());
      } else if (btn.dataset.idAbandon) {
        abandonCommission(btn.dataset.idAbandon);
        renderIdentityTab(container, stateApi.get());
      }
    });
  }

  function renderCuriosTab(container, s) {
    if (!container) return;
    if (!CURIO_DATA) {
      container.innerHTML = "<div class='taiko-empty'>正在展开《名物志》...</div>";
      ensureLoaded().then(function () { renderCuriosTab(container, gs() ? gs().get() : s); });
      return;
    }
    var stateApi = gs();
    s = s || (stateApi ? stateApi.get() : {});
    var tk = ensureTaikoState(s);
    var catFilter = tk.curioFilter || "all";
    var ownedOnly = !!tk.curioOwnedOnly;
    var ms = getCurioMilestones(s);
    var items = listCurios(catFilter, ownedOnly, s);

    var html = "<div class='taiko-wrap' data-taiko-curios-root>";

    // 1. Milestones Banner
    html += "<section class='taiko-section'>";
    html += "<div class='taiko-section-head'><h4>诸天名物志 · 鉴藏里程碑</h4><span class='taiko-pill is-gold'>已藏 " + ms.ownedCount + " / " + ms.totalCount + "</span></div>";
    html += "<p class='taiko-sub'>游历探索、高阶委托、黑市跑商与击败强敌皆有几率收录神兵残件、典籍拓本与奇珍名物；里程碑提供克制微幅加成，不破战力平衡。</p>";
    html += "<div class='taiko-milestone-row'>";
    ms.milestones.forEach(function (m) {
      html += "<div class='taiko-milestone" + (m.reached ? " is-reached" : "") + "'><strong>" + m.count + " 件 · " + esc(m.title) + (m.reached ? "（已达成）" : "") + "</strong><span>" + esc(m.desc) + "</span></div>";
    });
    html += "</div></section>";

    // 2. Filter Bar & Cards
    html += "<section class='taiko-section'>";
    html += "<div class='taiko-section-head'><div class='taiko-filter-bar'>";
    (CURIO_DATA.categories || []).forEach(function (cat) {
      html += "<button type='button' class='tab-chip" + (catFilter === cat.id ? " is-active" : "") + "' data-curio-cat='" + esc(cat.id) + "'>" + esc(cat.label) + "</button>";
    });
    html += "</div><button type='button' class='tab-chip" + (ownedOnly ? " is-active" : "") + "' data-curio-owned-toggle>" + (ownedOnly ? "正在仅看已藏" : "仅看已藏") + "</button></div>";

    if (!items.length) {
      html += "<div class='taiko-empty'>当前筛选下暂无名物记录。</div>";
    } else {
      html += "<div class='taiko-grid'>";
      items.forEach(function (it) {
        html += "<article class='taiko-card" + (it.owned ? " is-current" : " is-locked") + "' data-curio-card='" + esc(it.id) + "'>";
        html += "<div class='taiko-card-head'><span class='taiko-card-title'>" + esc(it.name) + "</span>";
        html += "<div class='taiko-pills'><span class='taiko-pill" + (it.rarity === "绝品" ? " is-gold" : "") + "'>" + esc(it.rarity) + "</span><span class='taiko-pill " + (it.owned ? "is-jade" : "is-muted") + "'>" + (it.owned ? "已收录" : "未收录") + "</span></div></div>";
        html += "<p class='taiko-card-desc'>" + esc(it.desc) + "</p>";
        html += "<div class='taiko-provenance'>" + esc(it.provenance) + "</div>";
        html += "<div class='taiko-card-foot'><span class='taiko-pill is-muted'>途径：" + esc(it.channelLabel) + "</span>";
        if (it.isOriginal) html += "<span class='taiko-pill is-muted'>同人原创</span>";
        if (it.owned && it.obtainedDay) html += "<span class='taiko-sub'>第 " + it.obtainedDay + " 日收录</span>";
        html += "</div></article>";
      });
      html += "</div>";
    }
    html += "</section></div>";

    container.innerHTML = html;
    var rootEl = container.querySelector("[data-taiko-curios-root]");
    if (!rootEl) return;
    rootEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      if (btn.dataset.curioCat) {
        var curTk = ensureTaikoState(stateApi.get());
        saveTaiko(Object.assign({}, curTk, { curioFilter: btn.dataset.curioCat }));
        renderCuriosTab(container, stateApi.get());
      } else if (btn.dataset.curioOwnedToggle !== undefined) {
        var curTk2 = ensureTaikoState(stateApi.get());
        saveTaiko(Object.assign({}, curTk2, { curioOwnedOnly: !curTk2.curioOwnedOnly }));
        renderCuriosTab(container, stateApi.get());
      }
    });
  }

  window.GameTaiko = {
    ensureLoaded: ensureLoaded,
    ensureTaikoState: ensureTaikoState,
    defaultTaikoState: defaultTaikoState,
    // T-32 Sects
    listSects: listSects,
    getSectInfo: getSectInfo,
    isAffiliatedSect: isAffiliatedSect,
    joinSect: joinSect,
    leaveSect: leaveSect,
    triggerSectPursuitBattle: triggerSectPursuitBattle,
    onPursuitBattleVictory: onPursuitBattleVictory,
    checkExternalManualLimit: checkExternalManualLimit,
    // T-32 Professions
    listProfessionDefs: listProfessionDefs,
    getProfessionDef: getProfessionDef,
    getProfessionRank: getProfessionRank,
    unlockProfession: unlockProfession,
    addProfessionXp: addProfessionXp,
    getMerchantPriceMods: getMerchantPriceMods,
    claimDailyMerchantIntel: claimDailyMerchantIntel,
    claimDailyConstableStipend: claimDailyConstableStipend,
    getRoadChoicesFor: getRoadChoicesFor,
    // T-31 Commissions
    isBoardEligiblePoi: isBoardEligiblePoi,
    getBoardForPoi: getBoardForPoi,
    acceptCommission: acceptCommission,
    abandonCommission: abandonCommission,
    canCompleteCommission: canCompleteCommission,
    startHuntBattle: startHuntBattle,
    onHuntBattleVictory: onHuntBattleVictory,
    openMediateModal: openMediateModal,
    completeCommission: completeCommission,
    openCommissionBoard: openCommissionBoard,
    // T-33 Curios
    listCurios: listCurios,
    grantCurio: grantCurio,
    grantRandomCurioByChannel: grantRandomCurioByChannel,
    tryGrantCombatCurio: tryGrantCombatCurio,
    getCurioMilestones: getCurioMilestones,
    getCurioStatBonuses: getCurioStatBonuses,
    // Renderers
    renderIdentityTab: renderIdentityTab,
    renderCuriosTab: renderCuriosTab
  };

  if (typeof window !== "undefined") {
    ensureLoaded();
  }
})();
