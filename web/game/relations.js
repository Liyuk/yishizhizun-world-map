(function () {
  "use strict";

  // 江湖关系网与杀业悬赏（游戏专属模块）。数据：data/game_relations.json
  var CFG = {
    affinityTiers: [
      { id: "deadly", name: "死敌", min: -100 }, { id: "grudge", name: "仇怨", min: -69 },
      { id: "cold", name: "冷淡", min: -29 }, { id: "known", name: "相识", min: -9 },
      { id: "friendly", name: "友善", min: 20 }, { id: "close", name: "至交", min: 50 },
      { id: "life", name: "生死之交", min: 80 }
    ],
    rules: { giftCost: 8, giftGain: 8, sparGain: 6, askGain: 3, askPractice: 6, masterPracticeBonus: 4,
      swornMin: 70, swornMax: 3, partyMax: 4, grudgeAt: -30, masterMeritDiscount: 0.15, friendlyDiscount: 0.05, closeDiscount: 0.1 },
    blockedNames: ["孟奇", "苏孟", "真定", "天帝", "青帝", "元始天尊", "灵宝天尊", "道德天尊", "阿难", "魔佛阿难", "六道轮回之主",
      "无生老母", "金皇", "妖皇", "伏羲", "女娲", "菩提", "道尊", "佛祖", "阿弥陀佛", "如来", "接引", "准提", "西王母", "玉皇",
      "截教教主", "通天教主", "太上老君", "广成子", "南华", "魔皇", "天尊", "古佛"],
    socialArchetypes: ["tavern", "arena", "hall", "sacred_hall", "manor", "imperial_yamen"],
    karmaTiers: [{ at: 30, name: "恶名昭彰", bounty: 300 }, { at: 60, name: "六扇门通缉", bounty: 1200 }, { at: 90, name: "天下公敌", bounty: 5000 }],
    karmaSources: { duel: { name: "正邪决斗", delta: 0 }, counter: { name: "邪派伏击反杀", delta: 0 },
      innocent: { name: "滥杀无辜", delta: 15 }, yamen: { name: "强闯官府", delta: 20 }, rob: { name: "劫掠商旅", delta: 12 } },
    cleansing: { surrender: { karmaDrop: 20, silverPerKarma: 6 }, chant: { karmaDrop: 8 }, demonHunt: { karmaDrop: 10 } },
    orthodoxFactions: ["fac_shaolin", "fac_xijiange", "fac_zhenwu", "fac_yuxugong", "fac_huanhua", "fac_xuantian", "fac_dajin", "fac_liushanmen"],
    demonFactions: [
      { id: "fac_xueyijiao", name: "血衣教", alignment: "魔道", isGameOnly: true, initialRep: -15 },
      { id: "fac_xiuluosi", name: "修罗寺", alignment: "魔道", isGameOnly: true, initialRep: -15 },
      { id: "fac_sunvdao", name: "素女道", alignment: "魔道/旁门", isGameOnly: true, initialRep: -5 },
      { id: "fac_luojiao", name: "罗教", alignment: "神道/邪魔", isGameOnly: true, initialRep: -10 },
      { id: "fac_shengsiwuchang", name: "生死无常宗", alignment: "魔道", isGameOnly: true, initialRep: -10 },
      { id: "fac_mietianmen", name: "灭天门", alignment: "魔道", isGameOnly: true, initialRep: -15 }
    ],
    governmentPattern: "六扇门|府衙|县衙|衙门|政事堂|皇宫|官府",
    buddhistPattern: "寺|佛|禅|宝殿|舍利|功德池|白马",
    demonPoiPattern: "血衣|修罗|素女|罗教|灭天|生死无常|白骨|左道"
  };

  var gs = function () { return window.GameState; };
  var hud = function () { return window.GameHUD; };
  function toast(msg) { if (hud() && hud().toast) hud().toast(msg); }
  function esc(s) { return hud() && hud().escapeHtml ? hud().escapeHtml(String(s == null ? "" : s)) : String(s == null ? "" : s); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function day() { return Number(gs().get().day) || 1; }

  if (typeof fetch === "function") {
    fetch("../data/game_relations.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      Object.keys(d).forEach(function (k) { if (d[k] != null) CFG[k] = d[k]; });
    }).catch(function () {});
  }

  // ---------- 状态（向下兼容旧档：字段缺失时按默认补齐） ----------
  function S() {
    var s = gs().get();
    if (!s.relations || typeof s.relations !== "object" || Array.isArray(s.relations)) s.relations = {};
    if (s.karma == null || !isFinite(Number(s.karma))) s.karma = Number(s.sin) || 0;
    s.karma = clamp(Math.round(Number(s.karma) || 0), 0, 100);
    if (s.bounty == null || !isFinite(Number(s.bounty))) s.bounty = 0;
    var kt = karmaTier(s.karma);
    if (kt && !s.bounty) s.bounty = kt.bounty + Math.max(0, s.karma - kt.at) * 20;
    if (!kt) s.bounty = 0;
    if (s.bountyTier == null) s.bountyTier = kt ? kt.at : 0;
    if (!s.karmaLog || !Array.isArray(s.karmaLog)) s.karmaLog = [];
    var rep = s.factionRep || (s.factionRep = {});
    CFG.demonFactions.forEach(function (f) { if (rep[f.id] == null) rep[f.id] = f.initialRep || 0; });
    return s;
  }

  function tierOf(a) {
    var t = CFG.affinityTiers[0];
    CFG.affinityTiers.forEach(function (x) { if (a >= x.min) t = x; });
    return t;
  }

  function chars() { return (window.WIKI_DATA && window.WIKI_DATA.characters) || []; }
  function charById(id) { return chars().find(function (c) { return c.id === id; }) || null; }

  function rel(id, create) {
    var s = S();
    var r = s.relations[id];
    if (!r && create) {
      var c = charById(id) || {};
      r = s.relations[id] = { name: c.name || id, affinity: 0, bond: "none", lastInteractDay: 0, faction: c.faction || "", poiId: s.currentPoiId, log: [] };
    }
    if (r) {
      r.affinity = clamp(Math.round(Number(r.affinity) || 0), -100, 100);
      if (["none", "sworn", "master", "disciple"].indexOf(r.bond) < 0) r.bond = "none";
      if (!Array.isArray(r.log)) r.log = [];
    }
    return r || null;
  }

  function note(r, text) {
    r.lastInteractDay = day();
    r.log.unshift("第" + day() + "日 · " + text);
    r.log = r.log.slice(0, 5);
  }

  function commit() { gs().set({ relations: S().relations }); }

  // ---------- 境界与防 OOC ----------
  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  function realmIdxOf(text) {
    var n = String(text || "");
    if (/彼岸|古老者|道果/.test(n)) return 6;
    if (/造化/.test(n)) return 5;
    if (/传说|地仙/.test(n)) return 4;
    if (/法身/.test(n)) return 3;
    if (/外景|地榜/.test(n)) return 2;
    if (/开窍|人榜/.test(n)) return 1;
    if (/蓄气/.test(n)) return 0;
    return 1; // 江湖人物/未知按开窍同辈
  }
  function playerRealmIdx() { return gs().realmIndex ? gs().realmIndex(gs().get().realm) : 1; }

  function contactCheck(c) {
    if (!c) return { ok: false, reason: "查无此人" };
    if (CFG.blockedNames.indexOf(c.name) >= 0) return { ok: false, reason: "此等存在非你可攀附" };
    if (c.id === gs().get().protagonistId) return { ok: false, reason: "不可与自身结交" };
    if (c.world_type && c.world_type !== "主世界") return { ok: false, reason: "异界人物，缘悭一面" };
    var ri = realmIdxOf(c.realm);
    if (ri >= 4) return { ok: false, reason: c.name + "乃" + (REALM_ORDER[ri] || "高人") + "级数，岂会与你这般后辈把酒言欢" };
    if (ri > playerRealmIdx() + 2) return { ok: false, reason: c.name + "境界远高于你，暂难深交" };
    return { ok: true, realmIdx: ri };
  }

  // ---------- 好感变动与连坐 ----------
  function factionIdOf(text) {
    var t = String(text || "");
    var map = [["血衣", "fac_xueyijiao"], ["修罗", "fac_xiuluosi"], ["素女", "fac_sunvdao"], ["罗教", "fac_luojiao"],
      ["生死无常", "fac_shengsiwuchang"], ["灭天", "fac_mietianmen"], ["少林", "fac_shaolin"], ["洗剑", "fac_xijiange"],
      ["真武", "fac_zhenwu"], ["玉虚", "fac_yuxugong"], ["浣花", "fac_huanhua"], ["玄天", "fac_xuantian"], ["六扇门", "fac_liushanmen"]];
    for (var i = 0; i < map.length; i++) if (t.indexOf(map[i][0]) >= 0) return map[i][1];
    return null;
  }

  function changeAffinity(id, delta, why) {
    var r = rel(id, true);
    var before = r.affinity;
    r.affinity = clamp(before + delta, -100, 100);
    note(r, (why || "往来") + "（好感 " + (delta >= 0 ? "+" : "") + delta + "）");
    var grudge = CFG.rules.grudgeAt;
    if (before > grudge && r.affinity <= grudge) spillover(r);
    commit();
    return r;
  }

  function spillover(r) {
    var s = S();
    var facId = factionIdOf(r.faction);
    if (facId && gs().addFactionRep) gs().addFactionRep(facId, -5, "与" + r.name + "结仇");
    var hit = [];
    Object.keys(s.relations).forEach(function (k) {
      var o = s.relations[k];
      if (o !== r && r.faction && o.faction === r.faction) {
        o.affinity = clamp((Number(o.affinity) || 0) - 5, -100, 100);
        hit.push(o.name);
      }
    });
    toast("与" + r.name + "结下仇怨，其所属势力" + (hit.length ? "与同门 " + hit.join("、") : "") + "对你心生芥蒂");
  }

  // ---------- 互动 ----------
  function oncePerDay(r, key) { return r && r[key] === day(); }

  function gift(id) {
    var s = S();
    var r = rel(id, true);
    if (oncePerDay(r, "giftDay")) return { ok: false, message: "今日已向" + r.name + "赠过礼，改日再来" };
    if (!gs().spendSilver(CFG.rules.giftCost, "赠礼结交")) return { ok: false, message: "银两不足，备礼需 " + CFG.rules.giftCost + " 两" };
    r.giftDay = day();
    changeAffinity(id, CFG.rules.giftGain, "赠礼");
    gs().advanceTime(1, "赠礼结交");
    return { ok: true, message: "你备下一份薄礼赠予" + r.name + "，相谈甚欢 · 好感 +" + CFG.rules.giftGain + "（现 " + r.affinity + "）" };
  }

  function spar(id) {
    var r = rel(id, true);
    if (oncePerDay(r, "sparDay")) return { ok: false, message: "今日已与" + r.name + "切磋过" };
    r.sparDay = day();
    var bonus = r.affinity >= 50 ? 3 : 0;
    changeAffinity(id, CFG.rules.sparGain + bonus, "切磋结交");
    var pr = bumpPractice(3 + (r.affinity >= 20 ? 2 : 0));
    gs().advanceTime(1, "切磋结交");
    return { ok: true, message: "与" + r.name + "点到为止拆了数十招，惺惺相惜 · 好感 +" + (CFG.rules.sparGain + bonus) + (pr ? " · 「" + pr + "」略有精进" : "") };
  }

  function masterOf() {
    var s = S();
    var found = null;
    Object.keys(s.relations).forEach(function (k) { if (s.relations[k].bond === "master") found = k; });
    return found;
  }

  function bumpPractice(amount) {
    var s = gs().get();
    var eq = s.equippedTechniques || {};
    var entry = Object.keys(eq).map(function (k) { return eq[k]; }).filter(Boolean)[0];
    var list = gs().listPracticeTechniques ? gs().listPracticeTechniques() : [];
    if (!entry && list.length) entry = list[0].id || list[0].name;
    if (!entry) return "";
    var m = gs().getTechnique ? gs().getTechnique(entry) : null;
    var id = (m && m.id) || entry;
    var next = Object.assign({}, s.techniquePractice || {});
    if ((Number(next[id]) || 0) >= 100) return "";
    next[id] = Math.min(100, (Number(next[id]) || 0) + amount);
    gs().set({ techniquePractice: next });
    return (m && m.name) || id;
  }

  function ask(id) {
    var r = rel(id, true);
    if (oncePerDay(r, "askDay")) return { ok: false, message: "今日已向" + r.name + "请教过" };
    if (r.affinity < 0) return { ok: false, message: r.name + "与你不睦，不肯指点" };
    r.askDay = day();
    var master = masterOf();
    var amount = CFG.rules.askPractice + (master === id ? CFG.rules.masterPracticeBonus + 4 : master ? CFG.rules.masterPracticeBonus : 0) + (r.affinity >= 50 ? 3 : 0);
    var pr = bumpPractice(amount);
    changeAffinity(id, CFG.rules.askGain, "虚心请教");
    gs().advanceTime(1, "请教武学");
    return { ok: true, message: pr ? r.name + "为你拆解招式关窍，「" + pr + "」熟练度 +" + amount : r.name + "与你论道一番，可惜你尚无可精进的功法" };
  }

  function swornIds() {
    var s = S();
    return Object.keys(s.relations).filter(function (k) { return s.relations[k].bond === "sworn"; });
  }

  function swear(id) {
    var r = rel(id, true);
    if (r.bond === "sworn") return { ok: false, message: "你与" + r.name + "已是结义兄弟" };
    if (r.bond !== "none") return { ok: false, message: "师徒之间不便再叙结义" };
    if (r.affinity < CFG.rules.swornMin) return { ok: false, message: "好感需至 " + CFG.rules.swornMin + "（至交）方可结义，现 " + r.affinity };
    if (swornIds().length >= CFG.rules.swornMax) return { ok: false, message: "义兄弟姊妹至多 " + CFG.rules.swornMax + " 位" };
    r.bond = "sworn";
    note(r, "义结金兰");
    commit();
    return { ok: true, message: "你与" + r.name + "焚香义结金兰，从此祸福与共" };
  }

  function takeMaster(id) {
    var r = rel(id, true);
    var c = charById(id);
    if (r.bond === "master") return { ok: false, message: r.name + "已是你的师父" };
    if (r.bond === "sworn") return { ok: false, message: "义兄弟之间不便改称师徒" };
    var cur = masterOf();
    if (cur) return { ok: false, message: "你已拜" + (rel(cur).name) + "为师，不可再投他门" };
    if (c && realmIdxOf(c.realm) < playerRealmIdx()) return { ok: false, message: r.name + "境界不高于你，不便拜师" };
    if (r.affinity < 20) return { ok: false, message: "需与" + r.name + "好感至友善（20）方可拜师，现 " + r.affinity };
    r.bond = "master";
    note(r, "行拜师礼");
    commit();
    return { ok: true, message: "你向" + r.name + "行拜师礼，自此得师长指点：请教精进更快，突破善功减免 " + Math.round(CFG.rules.masterMeritDiscount * 100) + "%" };
  }

  function invite(id) {
    var s = S();
    var r = rel(id, false);
    if (!r || r.bond !== "sworn") return { ok: false, message: "唯有结义之人可免费邀其同行" };
    if (s.partyIds.indexOf(id) >= 0) return { ok: false, message: r.name + "已在队中" };
    if (s.partyIds.length >= CFG.rules.partyMax) return { ok: false, message: "小队已满 " + CFG.rules.partyMax + " 人，请先调整队伍" };
    if (!charById(id)) return { ok: false, message: "此人行踪不明" };
    var comps = Object.assign({}, s.companions || {});
    comps[id] = comps[id] || { equipment: {}, equippedTechniques: {} };
    gs().set({ partyIds: s.partyIds.concat(id), companions: comps });
    note(r, "应邀同行");
    commit();
    return { ok: true, message: r.name + "念及结义之情，欣然同行（小队 " + gs().get().partyIds.length + "/" + CFG.rules.partyMax + "）" };
  }

  function hearNews(id) {
    var r = rel(id, false);
    if (!r || r.affinity < 20) return { ok: false, message: "交情尚浅，对方不愿多言" };
    var rumors = ["六扇门近日在追查一桩江上劫案，各处渡口盘查甚严。", "血衣教探子频现南荒，正道诸派已暗中戒备。",
      "听说北边商路驼队遇袭，西域药材价格看涨。", "江湖传言有赏金猎人专寻恶名昭彰之辈。"];
    var text = rumors[(day() + id.length) % rumors.length];
    note(r, "告知江湖消息");
    commit();
    return { ok: true, message: r.name + "压低声音：" + text };
  }

  // ---------- 杀业与悬赏 ----------
  function karmaTier(k) {
    var t = null;
    CFG.karmaTiers.forEach(function (x) { if (k >= x.at) t = x; });
    return t;
  }

  function recalcBounty() {
    var s = S();
    var t = karmaTier(s.karma);
    var prev = s.bountyTier || 0;
    s.bounty = t ? t.bounty + Math.max(0, s.karma - t.at) * 20 : 0;
    s.bountyTier = t ? t.at : 0;
    if (t && t.at > prev) {
      CFG.orthodoxFactions.forEach(function (f) { if (gs().addFactionRep) gs().addFactionRep(f, t.at >= 90 ? -10 : -5, "杀业" + t.name); });
      toast("杀业深重，江湖人称你「" + t.name + "」，悬赏 " + s.bounty + " 两！正派声望下降");
    } else if (!t && prev) {
      toast("悬赏已撤，你身上的通缉告示被揭去了");
    }
  }

  function addKarma(kind, amount) {
    var s = S();
    var src = CFG.karmaSources[kind] || { name: kind, delta: Number(amount) || 0 };
    var delta = amount != null ? Number(amount) : src.delta;
    if (!delta) return { ok: true, karma: s.karma, message: src.name + "，不增杀业" };
    s.karma = clamp(s.karma + delta, 0, 100);
    s.sin = s.karma;
    s.karmaLog.unshift("第" + day() + "日 · " + src.name + " · 杀业 +" + delta);
    s.karmaLog = s.karmaLog.slice(0, 8);
    recalcBounty();
    gs().set({ karma: s.karma, bounty: s.bounty });
    return { ok: true, karma: s.karma, bounty: s.bounty, message: src.name + " · 杀业 +" + delta + "（现 " + s.karma + "）" };
  }

  function reduceKarma(amount, why) {
    var s = S();
    var before = s.karma;
    s.karma = clamp(s.karma - amount, 0, 100);
    s.sin = s.karma;
    s.karmaLog.unshift("第" + day() + "日 · " + why + " · 杀业 -" + (before - s.karma));
    s.karmaLog = s.karmaLog.slice(0, 8);
    recalcBounty();
    gs().set({ karma: s.karma, bounty: s.bounty });
    return before - s.karma;
  }

  function surrenderCost() {
    var s = S();
    return Math.max(20, Math.round(s.bounty * 0.5) + s.karma * CFG.cleansing.surrender.silverPerKarma);
  }

  function surrender() {
    var s = S();
    if (s.karma <= 0) return { ok: false, message: "你身上并无杀业，无须自首" };
    var cost = surrenderCost();
    if (!gs().spendSilver(cost, "六扇门罚银")) return { ok: false, message: "罚银不足，需 " + cost + " 两" };
    var drop = reduceKarma(CFG.cleansing.surrender.karmaDrop, "投案自首");
    if (gs().addFactionRep) gs().addFactionRep("fac_liushanmen", 3, "投案自首");
    gs().advanceTime(2, "投案自首");
    return { ok: true, message: "你缴纳罚银 " + cost + " 两投案自首，杀业 -" + drop + "（现 " + S().karma + "）" + (S().bounty ? "，悬赏仍余 " + S().bounty + " 两" : "") };
  }

  function chant() {
    var s = S();
    if (s.karma <= 0) return { ok: false, message: "心中无愧，无须忏悔" };
    if (s.chantDay === day()) return { ok: false, message: "今日已诵经忏悔，明日再来" };
    s.chantDay = day();
    var drop = reduceKarma(CFG.cleansing.chant.karmaDrop, "佛前诵经忏悔");
    gs().advanceTime(2, "诵经忏悔");
    return { ok: true, message: "你于佛前诵经忏悔，心魔稍减，杀业 -" + drop + "（现 " + S().karma + "）" };
  }

  function demonHunt() {
    var s = S();
    if (s.karma <= 0) return { ok: false, message: "你身上并无杀业" };
    if (s.huntDay === day()) return { ok: false, message: "今日已除魔一次，明日再来" };
    s.huntDay = day();
    pendingBattle = { kind: "demonHunt", poi: currentPoi(), winsBefore: Number(gs().get().combatWins) || 0 };
    startBattle("魔道凶徒", { type: "relations_hunt" });
    return { ok: true, message: "接下除魔悬赏" };
  }

  function blackMarketClear() {
    var s = S();
    if (s.karma <= 0 && !s.bounty) return { ok: false, message: "你身上干净，黑市也无从消灾" };
    var cost = Math.max(30, Math.round(s.bounty * 0.3) + s.karma * 3);
    if (!gs().spendSilver(cost, "黑市消灾")) return { ok: false, message: "黑市开价 " + cost + " 两，你银两不足" };
    var drop = reduceKarma(15, "黑市消灾");
    CFG.demonFactions.forEach(function (f) { if (gs().addFactionRep) gs().addFactionRep(f.id, 2, "黑市往来"); });
    return { ok: true, message: "黑市中人收了 " + cost + " 两，替你抹去些痕迹，杀业 -" + drop + "；魔道势力对你略有好感" };
  }

  // ---------- 地点判定 ----------
  function poiById(id) { return ((window.WORLD_DATA && window.WORLD_DATA.pois) || []).find(function (p) { return p.id === id; }) || null; }
  function currentPoi() { return poiById(gs().get().currentPoiId); }
  function poiText(poi) { return poi ? String(poi.name || "") + " " + String(poi.faction || "") : ""; }
  function isDemonPoi(poi) { return new RegExp(CFG.demonPoiPattern).test(poiText(poi)); }
  function isGovPoi(poi) {
    if (!poi) return false;
    if (/神都|六扇门/.test(poiText(poi))) return true;
    var im = window.WORLD_DATA && window.WORLD_DATA.interior_maps && window.WORLD_DATA.interior_maps[poi.id];
    return Boolean(im && (im.buildings || []).some(function (b) { return new RegExp(CFG.governmentPattern).test(b.name || ""); }));
  }
  function isOrthodoxPoi(poi) {
    if (!poi || isDemonPoi(poi)) return false;
    return /少林|洗剑|真武|玉虚|浣花|玄天|纯阳|金刚寺|神都|雪山/.test(poiText(poi)) || isGovPoi(poi);
  }

  // ---------- 战斗 ----------
  var pendingBattle = null;
  function startBattle(foeName, ctx) {
    if (window.GameRouter) window.GameRouter.go("battle", { mode: "campaign", foeName: foeName, missionContext: ctx });
  }

  function onBattleReturn() {
    var pb = pendingBattle;
    if (!pb) return;
    pendingBattle = null;
    var s = gs().get();
    var won = (Number(s.outerHp) || 0) > 0 && (Number(s.innerHp) || 0) > 0 && pb.winsBefore < (Number(s.combatWins) || 0);
    setTimeout(function () {
      if (pb.kind === "demonHunt") {
        if (won) {
          var drop = reduceKarma(CFG.cleansing.demonHunt.karmaDrop, "完成除魔悬赏");
          if (gs().addFactionRep) gs().addFactionRep("fac_liushanmen", 4, "除魔悬赏");
          toast("魔道凶徒伏诛，杀业 -" + drop + "，六扇门声望 +4");
        } else toast("除魔未果，且先养伤再来");
      } else if (pb.kind === "hunter" || pb.kind === "revenge") {
        if (won) toast(pb.kind === "hunter" ? "你击退了追缉之人，扬长而去（反杀追兵，不增杀业）" : "寻仇者被你击退，暂且退去（不增杀业）");
        else toast("你且战且退，身上又添新伤");
      } else if (pb.kind === "constable") {
        if (won) { addKarma("yamen", 5); toast("你打伤捕快突围而去，官府通缉更紧"); }
        else {
          var fine = Math.min(Number(gs().get().silver) || 0, Math.round(S().bounty * 0.25));
          if (fine > 0) gs().spendSilver(fine, "被捕罚银");
          toast("你被六扇门捕快拿下，罚银 " + fine + " 两后放出");
        }
      }
    }, 400);
  }

  // ---------- 建筑 NPC ----------
  function archetypeOf(poi, building) {
    try { return window.GameServices && window.GameServices.classifyL2Building ? window.GameServices.classifyL2Building(poi, building) : "general"; } catch (e) { return "general"; }
  }

  function npcsAt(poi, building) {
    var figs = Array.isArray(building && building.key_figures) ? building.key_figures : [];
    var out = [];
    figs.forEach(function (nm) {
      var c = chars().find(function (x) { return x.name === nm; });
      if (c && contactCheck(c).ok && !out.some(function (o) { return o.id === c.id; })) out.push(c);
    });
    if (!out.length && poi && poi.faction) {
      var f = String(poi.faction);
      chars().some(function (c) {
        if (c.faction && (c.faction.indexOf(f) >= 0 || f.indexOf(c.faction) >= 0) && contactCheck(c).ok) { out.push(c); return true; }
        return false;
      });
    }
    return out.slice(0, 2);
  }

  function buildingCtx(poi, building, serviceId) {
    var arch = building ? archetypeOf(poi, building) : "";
    var name = building ? String(building.name || "") : "";
    var social = building ? (CFG.socialArchetypes.indexOf(arch) >= 0 || /客栈|酒楼|茶楼|演武|大殿|殿/.test(name)) : false;
    if (serviceId && ["inn", "spar", "steward", "bounty"].indexOf(serviceId) >= 0) social = true;
    return {
      poi: poi, building: building, arch: arch, name: name, social: social,
      gov: arch === "imperial_yamen" || new RegExp(CFG.governmentPattern).test(name) || ["bounty"].indexOf(serviceId) >= 0,
      inn: arch === "tavern" || serviceId === "inn" || /客栈|酒楼/.test(name),
      buddhist: new RegExp(CFG.buddhistPattern).test(name + " " + poiText(poi)),
      demon: isDemonPoi(poi) || arch === "evil_lair"
    };
  }

  function relationChoices(ctx, reopen) {
    var list = [];
    var s = S();
    if (ctx.social && ctx.building) {
      npcsAt(ctx.poi, ctx.building).forEach(function (c) {
        var r = rel(c.id, false);
        var tier = r ? tierOf(r.affinity).name : "未结识";
        list.push({
          label: "结交 · " + c.name, icon: "party", tag: r ? tier + " · 好感 " + r.affinity : "未结识",
          onClick: function () { rel(c.id, true); commit(); openNpcMenu(c, ctx, reopen); }
        });
      });
    }
    if (ctx.inn && s.karma >= 30) {
      list.push({ label: "劫掠此间商旅", icon: "silver", tag: "杀业 +" + CFG.karmaSources.rob.delta, onClick: function () {
        gs().addSilver(30 + Math.round(Math.random() * 30), "劫掠商旅");
        var res = addKarma("rob");
        toast("你强取了商旅财物 · " + res.message);
        reopen();
      } });
    }
    if (ctx.gov) {
      if (s.karma > 0) list.push({ label: "投案自首 · 缴纳罚银", icon: "scroll", tag: "罚银 " + surrenderCost() + " 两 · 杀业 -" + CFG.cleansing.surrender.karmaDrop, onClick: function () {
        var res = surrender(); toast(res.message); reopen();
      } });
      list.push({ label: "强闯官府后衙", icon: "battle", tag: "杀业 +" + CFG.karmaSources.yamen.delta, onClick: function () {
        var res = addKarma("yamen"); toast("你强闯官府后衙，惊动差役 · " + res.message); reopen();
      } });
      if (s.karma > 0) list.push({ label: "揭榜除魔 · 缉拿魔道凶徒", icon: "battle", tag: "胜则杀业 -" + CFG.cleansing.demonHunt.karmaDrop, onClick: function () { demonHunt(); } });
    }
    if (ctx.buddhist && s.karma > 0) {
      list.push({ label: "佛前诵经忏悔", icon: "meditate", tag: "2 时辰 · 杀业 -" + CFG.cleansing.chant.karmaDrop, onClick: function () {
        var res = chant(); toast(res.message); reopen();
      } });
    }
    if (ctx.demon) {
      list.push({ label: "黑市消灾 · 托魔道路子抹去痕迹", icon: "silver", tag: "杀业 -15 · 魔道声望 +2", onClick: function () {
        var res = blackMarketClear(); toast(res.message); reopen();
      } });
      list.push({ label: "向黑市销赃（换取银两）", icon: "silver", tag: "魔道声望 +1", onClick: function () {
        gs().addSilver(20, "黑市销赃");
        CFG.demonFactions.forEach(function (f) { if (poiText(ctx.poi).indexOf(f.name) >= 0 && gs().addFactionRep) gs().addFactionRep(f.id, 1, "黑市销赃"); });
        toast("黑市牙人收下货物，递给你 20 两银子");
        reopen();
      } });
    }
    return list;
  }

  function openNpcMenu(c, ctx, reopen) {
    var r = rel(c.id, true);
    var tier = tierOf(r.affinity);
    var pct = Math.round((r.affinity + 100) / 2);
    var bondName = { sworn: "结义", master: "师父", disciple: "徒弟", none: "" }[r.bond];
    var body = '<div class="rel-npc-head"><strong>' + esc(c.name) + '</strong><span class="seal-tag">' + esc(c.faction || "江湖") + '</span><span class="seal-tag gold">' + esc(c.realm || "") + '</span>' +
      '<span class="seal-tag jade">' + esc(tier.name) + '</span>' + (bondName ? '<span class="rel-bond">' + bondName + '</span>' : "") + '</div>' +
      '<div class="rel-bar ' + (r.affinity < 0 ? "is-neg" : "") + '"><i style="width:' + pct + '%"></i><b style="left:50%"></b></div>' +
      '<p class="party-card-sub">好感 ' + r.affinity + ' / 100 · 银两 ' + (S().silver || 0) + ' 两' + (r.affinity >= 20 ? " · 交情不错，买卖或可便宜些" : "") + '</p>';
    var back = function () { openNpcMenu(c, ctx, reopen); };
    var act = function (fn) { return function () { var res = fn(c.id); toast(res.message); back(); }; };
    var choices = [
      { label: "赠礼结交（" + CFG.rules.giftCost + " 两）", icon: "silver", tag: "每日一次 · 好感 +" + CFG.rules.giftGain, disabled: r.giftDay === day(), onClick: act(gift) },
      { label: "切磋结交", icon: "battle", tag: "1 时辰 · 好感 +" + CFG.rules.sparGain, disabled: r.sparDay === day(), onClick: act(spar) },
      { label: r.bond === "master" ? "向师父请教" : "虚心请教", icon: "book", tag: "1 时辰 · 武学精进", disabled: r.askDay === day(), onClick: act(ask) }
    ];
    if (r.affinity >= 20) choices.push({ label: "打听江湖消息", icon: "scroll", tag: "友善以上", onClick: act(hearNews) });
    choices.push({ label: r.bond === "sworn" ? "已结义" : "义结金兰", icon: "party", tag: "好感 ≥ " + CFG.rules.swornMin + " · 至多 " + CFG.rules.swornMax + " 人",
      disabled: r.bond !== "none" || r.affinity < CFG.rules.swornMin, onClick: act(swear) });
    if (r.bond === "sworn") choices.push({ label: "邀" + c.name + "同行", icon: "party", tag: "免费 · 小队上限 " + CFG.rules.partyMax, onClick: act(invite) });
    var ck = contactCheck(c);
    var canMaster = ck.ok && realmIdxOf(c.realm) >= playerRealmIdx();
    choices.push({ label: r.bond === "master" ? "已拜为师" : "拜" + c.name + "为师", icon: "meditate", tag: "限 1 位主师父 · 好感 ≥ 20",
      disabled: !canMaster || r.bond !== "none" || Boolean(masterOf()), onClick: act(takeMaster) });
    choices.push({ label: "告辞", icon: "back", onClick: function () { reopen(); } });
    hud().openEventModal({ variant: "services", badge: "江湖人脉 · " + (ctx.name || ctx.poi.name), title: "与" + c.name + "往来",
      npc: { title: c.name, greeting: r.affinity <= -30 ? "哼，你还有脸来见我？" : r.affinity >= 50 ? "贤弟来了，快坐，今日咱们好好叙叙。" : "阁下有何见教？", icon: "user", portrait: c.portrait || "" },
      body: body, choices: choices });
  }

  // ---------- 官府盘查 ----------
  function openInspection(poi, proceed) {
    var s = S();
    var bribe = Math.max(20, Math.round(s.bounty * 0.2));
    hud().openEventModal({
      badge: "六扇门 · 盘查", title: poi.name + "城门盘查",
      npc: { title: "六扇门捕快", greeting: "站住！看你形貌，颇似海捕文书上那名要犯！", icon: "guard" },
      body: "<p>城门告示上画着你的形貌，悬赏 <strong>" + s.bounty + "</strong> 两。捕快按刀逼近。</p>",
      choices: [
        { label: "出示路引，低头混过去", icon: "scroll", tag: "身法判定", onClick: function () {
          var shenfa = Number((gs().get().attrs || {}).shenfa) || 0;
          if (Math.random() < clamp(0.35 + shenfa * 0.05, 0.35, 0.85)) { toast("你压低斗笠，趁人流混入城中"); proceed(); }
          else { toast("捕快认出了你，拔刀围了上来！"); fightConstable(poi); }
        } },
        { label: "塞给捕头 " + bribe + " 两", icon: "silver", tag: bribe + " 两", onClick: function () {
          if (!gs().spendSilver(bribe, "打点捕快")) { toast("银两不足"); return; }
          toast("捕头掂了掂银子，挥手放行"); proceed();
        } },
        { label: "拔刀拒捕", icon: "battle", tag: "战斗 · 胜则杀业 +5", onClick: function () { fightConstable(poi); } },
        { label: "转身离去，改道他处", icon: "back", onClick: function () { hud().closeEventModal(); } }
      ]
    });
  }
  function fightConstable(poi) {
    pendingBattle = { kind: "constable", poi: poi, winsBefore: Number(gs().get().combatWins) || 0 };
    startBattle("六扇门捕快", { type: "relations_constable", poiId: poi.id });
  }

  // ---------- 路途事件 ----------
  function roadEvent(poi, next) {
    var s = S();
    var tier = karmaTier(s.karma);
    var enemies = Object.keys(s.relations).filter(function (k) { return (Number(s.relations[k].affinity) || 0) <= CFG.rules.grudgeAt; });
    var roll = Math.random();
    if (tier && roll < (tier.at >= 90 ? 0.6 : tier.at >= 60 ? 0.45 : 0.3)) return openHunt(poi, tier.at >= 60 ? "六扇门名捕" : "赏金猎人", "hunter", next);
    if (enemies.length && roll < 0.35) return openHunt(poi, rel(enemies[0]).name + "的寻仇之人", "revenge", next, enemies[0]);
    return false;
  }

  function helpers(poi) {
    var s = S();
    return Object.keys(s.relations).filter(function (k) {
      var r = s.relations[k];
      return r.bond === "sworn" || (Number(r.affinity) || 0) >= 50;
    }).filter(function (k) {
      var r = s.relations[k];
      return s.partyIds.indexOf(k) >= 0 || r.poiId === (poi && poi.id) || r.bond === "sworn";
    });
  }

  function openHunt(poi, who, kind, next, enemyId) {
    var s = S();
    var bribe = Math.max(15, Math.round((s.bounty || 100) * 0.25));
    var choices = [
      { label: "迎战" + who, icon: "battle", tag: "反杀不增杀业", onClick: function () {
        pendingBattle = { kind: kind, poi: poi, winsBefore: Number(gs().get().combatWins) || 0 };
        startBattle(who, { type: "relations_" + kind, poiId: poi && poi.id });
      } },
      { label: "掷出 " + bribe + " 两脱身", icon: "silver", tag: bribe + " 两", onClick: function () {
        if (!gs().spendSilver(bribe, "贿赂脱身")) { toast("银两不足，只能一战"); return; }
        hud().closeEventModal(); toast("对方掂了掂银两，冷笑一声让开道路"); next && next();
      } },
      { label: "施展身法遁走", icon: "footwork", tag: "身法判定", onClick: function () {
        var shenfa = Number((gs().get().attrs || {}).shenfa) || 0;
        hud().closeEventModal();
        if (Math.random() < clamp(0.3 + shenfa * 0.06, 0.3, 0.85)) { toast("你纵身掠入林中，甩开了追兵"); }
        else {
          gs().applyHeal && gs().applyHeal({ healOuter: -12 });
          toast("逃遁时被暗器擦伤，气血 -12");
        }
        next && next();
      } }
    ];
    var help = helpers(poi);
    if (help.length && Math.random() < 0.6) {
      choices.unshift({ label: "请" + rel(help[0]).name + "援手解围", icon: "party", tag: "至交/结义援手", onClick: function () {
        hud().closeEventModal(); toast(rel(help[0]).name + "闻讯赶到，喝退了" + who); next && next();
      } });
    }
    hud().openEventModal({
      badge: kind === "hunter" ? "悬赏追缉" : "江湖寻仇", title: kind === "hunter" ? who + "拦路" : "仇家寻衅",
      body: "<p>" + (kind === "hunter" ? "道旁闪出" + who + "，手持海捕文书冷声道：「拿人钱财，替人消灾，跟我们走一趟吧！」" : esc(who) + "拦住去路：「我家主人与你有旧怨，今日便在此了结！」") + "</p>" +
        (s.bounty ? '<p class="party-card-sub">当前悬赏 ' + s.bounty + " 两 · 杀业 " + s.karma + "</p>" : ""),
      choices: choices
    });
    return true;
  }

  // ---------- 收益：打折 / 师父突破减免 / 结义助战 ----------
  function bestLocalAffinity() {
    var s = S();
    var best = 0;
    Object.keys(s.relations).forEach(function (k) {
      var r = s.relations[k];
      if (r.poiId === s.currentPoiId || s.partyIds.indexOf(k) >= 0) best = Math.max(best, Number(r.affinity) || 0);
    });
    return best;
  }
  function swornBonus() {
    var s = S();
    var n = swornIds().filter(function (k) { return s.partyIds.indexOf(k) >= 0; }).length;
    return Math.min(0.12, n * 0.04);
  }

  // ---------- 挂钩 ----------
  var buildingStack = null;
  function installHooks() {
    var H = window.GameHUD, SV = window.GameServices, EV = window.GameEvents, ST = window.GameState, RT = window.GameRouter;
    if (H && !H.__relationsHooked) {
      var origModal = H.openEventModal;
      H.openEventModal = function (cfg) {
        var ctx = buildingStack;
        if (ctx && cfg && Array.isArray(cfg.choices)) {
          cfg = Object.assign({}, cfg);
          var reopen = ctx.reopen;
          var extra = relationChoices(ctx, reopen);
          var choices = cfg.choices.slice();
          var s = S();
          if (ctx.inn && s.karma >= 60 && isOrthodoxPoi(ctx.poi)) {
            choices = choices.map(function (c) {
              return /歇|住|宿|客房|酒菜/.test(c.label || "") ? Object.assign({}, c, { disabled: true, tag: "通缉要犯 · 拒客" }) : c;
            });
            cfg.body = (cfg.body || "") + '<p class="rel-warn">掌柜瞥见墙上的海捕文书，冷着脸道：「小店不敢接待官府通缉之人。」</p>';
          } else if (s.karma >= 30) {
            cfg.body = (cfg.body || "") + '<p class="rel-warn">你如今' + karmaTier(s.karma).name + "，悬赏 " + s.bounty + " 两。</p>";
          }
          var idx = choices.length;
          if (idx && /返回|离开|告辞/.test(choices[idx - 1].label || "")) idx -= 1;
          choices.splice.apply(choices, [idx, 0].concat(extra));
          cfg.choices = choices;
        }
        return origModal.call(H, cfg);
      };
      H.__relationsHooked = true;
    }
    if (SV && !SV.__relationsHooked) {
      var ob = SV.openBuildingInteraction, os = SV.openService;
      SV.openBuildingInteraction = function (poi, building) {
        var prev = buildingStack;
        buildingStack = buildingCtx(poi, building, null);
        buildingStack.reopen = function () { SV.openBuildingInteraction(poi, building); };
        try { return ob.call(SV, poi, building); } finally { buildingStack = prev; }
      };
      SV.openService = function (poi, id) {
        var prev = buildingStack;
        buildingStack = buildingCtx(poi, null, id);
        buildingStack.name = "";
        buildingStack.reopen = function () { SV.openService(poi, id); };
        try { return os.call(SV, poi, id); } finally { buildingStack = prev; }
      };
      SV.__relationsHooked = true;
    }
    if (EV && !EV.__relationsHooked) {
      var pr = EV.presentRoadEncounter;
      EV.presentRoadEncounter = function (encounter, poi, roadType) {
        var self = this, args = arguments;
        if (roadEvent(poi, function () { pr.apply(self, args); })) return encounter;
        return pr.apply(self, args);
      };
      EV.__relationsHooked = true;
    }
    if (ST && !ST.__relationsHooked) {
      var gd = ST.getShopDiscount;
      if (gd) ST.getShopDiscount = function () {
        var d = gd.apply(ST, arguments);
        var best = bestLocalAffinity();
        if (best >= 50) d *= 1 - CFG.rules.closeDiscount; else if (best >= 20) d *= 1 - CFG.rules.friendlyDiscount;
        var s = S();
        if (s.karma >= 30 && isOrthodoxPoi(currentPoi())) d *= 1.15;
        return Math.max(0.5, Number(d.toFixed(2)));
      };
      var ab = ST.attemptBreakthrough;
      if (ab) ST.attemptBreakthrough = function () {
        var m = masterOf();
        if (!m) return ab.apply(ST, arguments);
        var gate = ST.breakthroughGate ? ST.breakthroughGate() : null;
        var before = Number(ST.get().merit) || 0;
        var res = ab.apply(ST, arguments);
        if (res && res.ok && gate && gate.cost) {
          var refund = Math.round((Number(gate.cost.merit) || 0) * CFG.rules.masterMeritDiscount);
          if (refund > 0) { ST.addMerit(refund, "师父指点减免突破消耗"); res.masterRefund = refund; toast("师父" + rel(m).name + "指点突破关窍，省下善功 " + refund); }
        }
        return res;
      };
      ST.__relationsHooked = true;
    }
    if (RT && !RT.__relationsHooked) {
      var go = RT.go;
      var inBattle = false;
      RT.go = function (scene, opts) {
        var s = gs().get();
        if (scene === "map" && opts && opts.poiId && opts.poiId !== s.currentPoiId && (opts.travel || opts.openDrawer)) {
          var poi = poiById(opts.poiId);
          if (poi && S().karma >= 60 && isGovPoi(poi) && !isDemonPoi(poi)) {
            var args = arguments, self = this;
            openInspection(poi, function () { go.apply(self, args); });
            return;
          }
        }
        var wasBattle = inBattle;
        var r = go.apply(this, arguments);
        if (scene === "battle") inBattle = true;
        else if (wasBattle) { inBattle = false; onBattleReturn(); }
        return r;
      };
      RT.__relationsHooked = true;
    }
    if (RT && !RT.__relationsEnterHooked) {
      // 进城（进入内城）时的官府盘查
      var MP = window.GameMap;
      if (MP && MP.enterL2) {
        var el = MP.enterL2;
        MP.enterL2 = function (poiId) {
          var id = poiId || gs().get().currentPoiId;
          var poi = poiById(id);
          var s = S();
          if (poi && s.karma >= 60 && isGovPoi(poi) && s.inspectedDay !== day() + ":" + id) {
            var args = arguments, self = this;
            s.inspectedDay = day() + ":" + id;
            openInspection(poi, function () { el.apply(self, args); });
            return;
          }
          return el.apply(this, arguments);
        };
      }
      RT.__relationsEnterHooked = true;
    }
  }

  // ---------- 卷轴「人脉」页签 ----------
  var tabOn = false;
  function mountTab() {
    var head = document.querySelector("#gameScroll .game-scroll-head");
    if (!head) return;
    var top = head.querySelector(".scroll-top-tabs");
    if (!top || top.querySelector('[data-tab="relations"]')) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.tab = "relations";
    btn.textContent = "人脉";
    top.append(btn);
    top.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-tab]");
      if (!b) return;
      tabOn = b.dataset.tab === "relations";
      if (tabOn) setTimeout(renderTab, 0);
    });
    head.addEventListener("click", function (e) {
      if (e.target.closest("[data-close-scroll]")) tabOn = false;
    });
    var inner = document.querySelector("#scene-codex .panel-tabs");
    if (inner && !inner.querySelector('[data-tab="relations"]')) {
      var b2 = btn.cloneNode(true);
      b2.className = "tab-chip";
      inner.append(b2);
      inner.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-tab]");
        if (!b) return;
        tabOn = b.dataset.tab === "relations";
        if (tabOn) setTimeout(renderTab, 0);
      });
    }
  }

  function renderTab() {
    if (!tabOn) return;
    mountTab();
    var content = document.querySelector("#scene-codex [data-content]");
    if (!content) return;
    var s = S();
    document.querySelectorAll("#gameScroll [data-tab]").forEach(function (b) {
      var on = b.dataset.tab === "relations";
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
    var title = document.getElementById("gameScrollTitle");
    if (title) title.textContent = "江湖人脉";
    var tier = karmaTier(s.karma);
    var ids = Object.keys(s.relations);
    var sworn = swornIds().length, master = masterOf();
    var html = '<div class="rel-panel">' +
      '<section class="rel-karma"><div class="rel-karma-row"><strong>杀业</strong><span class="rel-karma-num">' + s.karma + ' / 100</span>' +
      '<span class="seal-tag ' + (tier ? "crimson" : "jade") + '">' + (tier ? tier.name : "清白") + '</span>' +
      '<span class="rel-bounty">悬赏 ' + (s.bounty || 0) + ' 两</span></div>' +
      '<div class="rel-bar rel-karma-bar ' + (s.karma >= 30 ? "is-neg" : "") + '"><i style="width:' + s.karma + '%"></i>' +
      CFG.karmaTiers.map(function (t) { return '<b style="left:' + t.at + '%" title="' + t.name + '"></b>'; }).join("") + '</div>' +
      '<p class="rel-muted">梯度：30 恶名昭彰 · 60 六扇门通缉（官府地盘盘查） · 90 天下公敌。正邪决斗与反杀不涨杀业；滥杀、强闯官府、劫掠商旅会涨。可在官府自首、佛门诵经、揭榜除魔或走黑市消灾。</p>' +
      (s.karmaLog.length ? '<ul class="rel-log">' + s.karmaLog.slice(0, 4).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>" : "") +
      '</section>' +
      '<section class="rel-summary"><span>已结识 <strong>' + ids.length + '</strong> 人</span><span>结义 <strong>' + sworn + '</strong> / ' + CFG.rules.swornMax + '</span><span>师父 <strong>' + (master ? esc(rel(master).name) : "无") + '</strong></span>' +
      (swornBonus() ? '<span>结义同队助战 +' + Math.round(swornBonus() * 100) + '%</span>' : "") + '</section>';
    if (!ids.length) html += '<p class="rel-empty">尚未结识江湖人物。可在客栈、酒楼、演武场、门派殿堂与遇到的人物赠礼、切磋结交。</p>';
    html += '<div class="rel-grid">' + ids.map(function (id) {
      var r = rel(id);
      var t = tierOf(r.affinity);
      var pct = Math.round((r.affinity + 100) / 2);
      var bond = { sworn: "结义", master: "师父", disciple: "徒弟" }[r.bond];
      var c = charById(id);
      return '<article class="rel-card" data-rel-id="' + esc(id) + '">' +
        '<div class="rel-card-portrait">' + (c && c.portrait ? '<img src="' + esc(c.portrait) + '" alt="" loading="lazy">' : "") + '</div>' +
        '<div class="rel-card-main"><div class="rel-card-title"><strong>' + esc(r.name) + '</strong><span class="seal-tag ' + (r.affinity <= -30 ? "crimson" : "jade") + '">' + t.name + '</span>' +
        (bond ? '<span class="rel-bond">' + bond + '</span>' : "") + '</div>' +
        '<div class="rel-bar ' + (r.affinity < 0 ? "is-neg" : "") + '"><i style="width:' + pct + '%"></i><b style="left:50%"></b></div>' +
        '<div class="rel-muted">好感 ' + r.affinity + ' · ' + esc(r.faction || "江湖") + (r.lastInteractDay ? " · 最近互动 第" + r.lastInteractDay + "日" : "") + '</div>' +
        (r.log && r.log.length ? '<div class="rel-muted">' + esc(r.log[0]) + '</div>' : "") + '</div></article>';
    }).join("") + '</div>';
    html += '<section class="rel-demons"><h4>魔道势力声望（游戏专属）</h4><div class="rel-demon-list">' + CFG.demonFactions.map(function (f) {
      var v = Number((s.factionRep || {})[f.id]) || 0;
      return '<span class="rel-demon"><b>' + esc(f.name) + '</b><em>' + v + '</em></span>';
    }).join("") + '</div><p class="rel-muted">雪山派（大雪山）属持剑六派正道；九幽为独立界域，均不列入魔道。</p></section></div>';
    content.innerHTML = html;
    content.querySelectorAll(".rel-card-portrait img").forEach(function (img) { img.addEventListener("error", function () { img.remove(); }, { once: true }); });
  }

  function boot() {
    S();
    installHooks();
    mountTab();
    var scroll = document.getElementById("gameScroll");
    if (scroll) new MutationObserver(function () { mountTab(); if (tabOn && scroll.open) renderTab(); }).observe(scroll, { childList: true, subtree: false });
    gs().subscribe(function () { if (tabOn) setTimeout(renderTab, 0); });
  }

  window.GameRelations = {
    cfg: CFG, ensure: S, tierOf: tierOf, contactCheck: contactCheck, npcsAt: npcsAt,
    changeAffinity: changeAffinity, gift: gift, spar: spar, ask: ask, swear: swear, takeMaster: takeMaster, invite: invite,
    addKarma: addKarma, reduceKarma: reduceKarma, surrender: surrender, chant: chant, blackMarketClear: blackMarketClear,
    karmaTier: karmaTier, swornBonus: swornBonus, openTab: function () { tabOn = true; renderTab(); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); }, { once: true });
  else setTimeout(boot, 0);
})();
