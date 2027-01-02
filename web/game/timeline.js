/* 主线章节时间轴、光阴流转与六道固定倒计时（同人原创玩法层，零修改舆图百科） */
(function () {
  "use strict";

  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];

  var DEFAULT_DATA = {"version":1,"isOriginal":true,"normalSamsaraIntervalDays":30,"normalDeclineMeritPenalty":30,"deathWarningDays":[15,7,1],"karmaDecayPer90Days":5,"chapters":[{"index":0,"id":"ch_vol1_shaolin","stage":1,"volumeLabel":"卷一 · 少年侠气","nodeTitle":"莲台出山 · 蓄气圆满","prepDays":90,"requiredQuestId":"m_shaolin_05","recommendedRealmIdx":0,"recommendedRealmLabel":"蓄气圆满（开脉四窍以上）","recommendedAcupoints":4,"targetDesc":"完成少林主线「蓄气圆满 · 拜别下山」（m_shaolin_05），或在期限前打通至少四处经脉窍穴。","normalSamsaraPool":["sw_snow_temple","sw_sword_tomb"],"deathMissions":[{"id":"dm_vol1_01","dayOffset":60,"smallWorldId":"sw_snow_temple","title":"六道死亡任务 · 雪山古刹血劫","bonusMerit":420,"failPenalty":{"hpRatio":0.45,"meritLoss":80,"silverLoss":60}}],"onMet":{"merit":320,"silver":150,"summary":"你按期夯实少林根基，从容辞别莲台山，携初代小队踏入真实界风云。"},"onDegraded":{"merit":120,"silver":50,"hpRatio":0.72,"reputationLoss":5,"summary":"大限已至，你根基尚欠火候，只能仓促下山应劫。虽侥幸脱身，仍受了些许内伤，所得机缘亦不及圆满。"},"timeSkipToNext":{"skipDays":450,"durationLabel":"一载三月后","title":"光阴流转 · 西风渐起","subtitle":"距瀚海古碑大劫尚余九十日","narrative":"少林一别转瞬一载有余。你在中原历练奔波，江湖传闻西域瀚海魔门暗动，距玉门关外风云大起还有三个月筹备之期。"}},{"index":1,"id":"ch_vol2_hanhai","stage":2,"volumeLabel":"卷二 · 平沙茫茫黄入天","nodeTitle":"瀚海古碑 · 沙罗陀决战","prepDays":90,"requiredQuestId":"m_hanhai_04","recommendedRealmIdx":1,"recommendedRealmLabel":"开窍境","recommendedAcupoints":7,"targetDesc":"踏破开窍境并完成瀚海主线「瀚海古碑 · 开窍破关」（m_hanhai_04）。","normalSamsaraPool":["sw_hanhai_ruin","sw_goose_mist"],"deathMissions":[{"id":"dm_vol2_01","dayOffset":55,"smallWorldId":"sw_hanhai_ruin","title":"六道死亡任务 · 大漠血月魔坟","bonusMerit":650,"failPenalty":{"hpRatio":0.45,"meritLoss":140,"silverLoss":120}}],"onMet":{"merit":580,"silver":260,"summary":"你力挫黑沙教护法沙罗陀，威震西域瀚海，顺势开启中原人榜之路。"},"onDegraded":{"merit":220,"silver":90,"hpRatio":0.68,"reputationLoss":8,"summary":"瀚海风沙骤起，你修为未及预期，借旁人掩护勉强突围。虽保住性命，却损了些声望与真元。"},"timeSkipToNext":{"skipDays":900,"durationLabel":"两载半后","title":"光阴流转 · 神都风雷","subtitle":"距神都人榜与大雪山秘局尚余百日","narrative":"瀚海余波散尽，两载半寒暑匆匆而过。神都人榜风云再起，各方天骄齐聚大晋中枢，距北周与大雪山大变只余百日。"}},{"index":2,"id":"ch_vol3_shendu","stage":3,"volumeLabel":"卷三 · 满堂花醉三千客","nodeTitle":"大雪山秘 · 仙迹元皇","prepDays":100,"requiredQuestId":"m_vol3_04","recommendedRealmIdx":2,"recommendedRealmLabel":"外景境","recommendedAcupoints":10,"targetDesc":"晋入外景境并完成卷三主线「大雪山秘 · 仙迹元皇」（m_vol3_04）。","normalSamsaraPool":["sw_zhenwu_tomb","sw_goose_mist"],"deathMissions":[{"id":"dm_vol3_01","dayOffset":45,"smallWorldId":"sw_asura_ruin","title":"六道死亡任务 · 阿修罗血海镇魔","bonusMerit":1200,"failPenalty":{"hpRatio":0.4,"meritLoss":260,"silverLoss":200}},{"id":"dm_vol3_02","dayOffset":85,"smallWorldId":"sw_zhenwu_tomb","title":"六道死亡任务 · 真武疑冢异变","bonusMerit":1400,"failPenalty":{"hpRatio":0.4,"meritLoss":300,"silverLoss":240}}],"onMet":{"merit":1100,"silver":420,"summary":"你扬名神都人榜，力破大雪山魔宗暗局，得仙迹引子，声威震动天下。"},"onDegraded":{"merit":420,"silver":160,"hpRatio":0.65,"reputationLoss":10,"summary":"北周与大雪山风波爆发，你勉力周旋保住局势，却未能独占先机，元气受损。"},"timeSkipToNext":{"skipDays":1800,"durationLabel":"五载后","title":"光阴流转 · 东海潮鸣","subtitle":"距东海海眼与十万大山劫变尚余百零五日","narrative":"神都扬名之后五载如梭。东海仙山开启，南荒血衣教暗潮汹涌，距绝刀遗迹出世尚余百零五日。"}},{"index":3,"id":"ch_vol4_donghai","stage":4,"volumeLabel":"卷四 · 二十年纵横间","nodeTitle":"绝刀遗迹 · 半步破关","prepDays":105,"requiredQuestId":"m_vol4_04","recommendedRealmIdx":2,"recommendedRealmLabel":"外景圆满 / 半步法身","recommendedAcupoints":10,"targetDesc":"稳固外景圆满并完成卷四主线「绝刀遗迹 · 半步破关」（m_vol4_04）。","normalSamsaraPool":["sw_juedao_ruins","sw_asura_ruin"],"deathMissions":[{"id":"dm_vol4_01","dayOffset":65,"smallWorldId":"sw_juedao_ruins","title":"六道死亡任务 · 霸王绝刀残意","bonusMerit":2000,"failPenalty":{"hpRatio":0.4,"meritLoss":400,"silverLoss":320}}],"onMet":{"merit":1800,"silver":680,"summary":"你纵横东海与十万大山，感应绝刀残韵，破开宗师死局，法身之路已然在望。"},"onDegraded":{"merit":650,"silver":240,"hpRatio":0.62,"reputationLoss":12,"summary":"绝刀遗迹启闭之际你力有未逮，勉强冲出重围，虽未陨落却错失诸多上古遗泽。"},"timeSkipToNext":{"skipDays":3600,"durationLabel":"十载后","title":"光阴流转 · 十年一梦","subtitle":"昆仑玉虚重开 · 距西极灵山大劫尚余百二十日","narrative":"十载春秋弹指而过，昔日青衫少年已成一方巨擘。昆仑玉虚宫道统重开，西极灵山因果暗涌，距法身大劫还有四月。"}},{"index":4,"id":"ch_vol5_kunlun","stage":5,"volumeLabel":"卷五 · 人有病，天知否？","nodeTitle":"诸果之因 · 法身圆满","prepDays":120,"requiredQuestId":"m_vol5_04","recommendedRealmIdx":3,"recommendedRealmLabel":"法身境","recommendedAcupoints":10,"targetDesc":"证就法身并完成卷五主线「诸果之因 · 法身圆满」（m_vol5_04）。","normalSamsaraPool":["sw_lingshan_trial","sw_juedao_ruins"],"deathMissions":[{"id":"dm_vol5_01","dayOffset":55,"smallWorldId":"sw_lingshan_trial","title":"六道死亡任务 · 西游残境凌云渡","bonusMerit":3500,"failPenalty":{"hpRatio":0.38,"meritLoss":650,"silverLoss":500}},{"id":"dm_vol5_02","dayOffset":100,"smallWorldId":"sw_asura_ruin","title":"六道死亡任务 · 魔佛血海投影","bonusMerit":4000,"failPenalty":{"hpRatio":0.38,"meritLoss":750,"silverLoss":600}}],"onMet":{"merit":3600,"silver":1100,"summary":"你重开玉虚道统，逆斩魔佛因果投影，稳固法身根基，名列真实界顶尖大能。"},"onDegraded":{"merit":1200,"silver":400,"hpRatio":0.6,"reputationLoss":15,"summary":"灵山因果反噬汹涌，你勉力撑过法身劫数，道基微损，尚需时日调养。"},"timeSkipToNext":{"skipDays":2880,"durationLabel":"八载后","title":"光阴流转 · 诸界投影","subtitle":"距封神残阵与传说登极尚余百二十日","narrative":"八载潜修，法身渐趋圆满。诸天投影交错，传说境界之门已在眼前，距诸界唯一大劫尚余百二十日。"}},{"index":5,"id":"ch_vol6_legend","stage":6,"volumeLabel":"卷六 · 诸界唯一","nodeTitle":"诸界唯一 · 传说登极","prepDays":120,"requiredQuestId":"m_vol6_03","recommendedRealmIdx":4,"recommendedRealmLabel":"传说境","recommendedAcupoints":10,"targetDesc":"晋入传说境并完成卷六主线「诸界唯一 · 传说登极」（m_vol6_03）。","normalSamsaraPool":["sw_fengshen_fragment","sw_lingshan_trial"],"deathMissions":[{"id":"dm_vol6_01","dayOffset":70,"smallWorldId":"sw_fengshen_fragment","title":"六道死亡任务 · 封神宙光诛仙阵","bonusMerit":6500,"failPenalty":{"hpRatio":0.35,"meritLoss":1200,"silverLoss":800}}],"onMet":{"merit":7200,"silver":1800,"summary":"你收束他我投影，登临诸界唯一传说境，威压万界。"},"onDegraded":{"merit":2400,"silver":650,"hpRatio":0.58,"reputationLoss":15,"summary":"诸界投影震荡，你勉强稳住真灵未曾溃散，虽踏入下一纪元却失了几分先手。"},"timeSkipToNext":{"skipDays":4320,"durationLabel":"十二载后","title":"光阴流转 · 苦海潮生","subtitle":"真空家乡异动 · 距造化大劫尚余百二十日","narrative":"十二载悠悠而逝，真实界天地灵机剧变。真空家乡暗潮涌动，苦海彼岸的终局序幕已然拉开，距大劫尚余百二十日。"}},{"index":6,"id":"ch_vol7_zaohua","stage":7,"volumeLabel":"卷七 · 造化苦海","nodeTitle":"真空家乡 · 造化破局","prepDays":120,"requiredQuestId":"m_vol7_03","recommendedRealmIdx":5,"recommendedRealmLabel":"造化境","recommendedAcupoints":10,"targetDesc":"证道造化并完成卷七主线「真空家乡 · 造化破局」（m_vol7_03）。","normalSamsaraPool":["sw_zhenkong_trial","sw_fengshen_fragment"],"deathMissions":[{"id":"dm_vol7_01","dayOffset":70,"smallWorldId":"sw_zhenkong_trial","title":"六道死亡任务 · 真空六魂幡","bonusMerit":12000,"failPenalty":{"hpRatio":0.35,"meritLoss":2200,"silverLoss":1200}}],"onMet":{"merit":14000,"silver":3200,"summary":"你踏破真空家乡大阵，执掌造化权柄，直面纪元末劫。"},"onDegraded":{"merit":4500,"silver":1100,"hpRatio":0.55,"reputationLoss":18,"summary":"真空大阵反扑凶险，你以重伤为代价勉强破局，踉跄迈向最终纪元。"},"timeSkipToNext":{"skipDays":5400,"durationLabel":"十五载后","title":"光阴流转 · 末劫将临","subtitle":"距清微止虚彼岸之争尚余九十日","narrative":"十五载宙光如梦。纪元终结之兆笼罩诸天万界，清微止虚之道近在咫尺，距末劫终局只余九十日。"}},{"index":7,"id":"ch_vol8_bian","stage":7,"volumeLabel":"卷八 · 一世之尊","nodeTitle":"清微止虚 · 彼岸成道","prepDays":90,"requiredQuestId":"m_vol8_03","recommendedRealmIdx":6,"recommendedRealmLabel":"彼岸境","recommendedAcupoints":10,"targetDesc":"踏足彼岸并完成卷八终局主线「清微止虚 · 彼岸成道」（m_vol8_03）。","normalSamsaraPool":["sw_zhixu_endgame","sw_zhenkong_trial"],"deathMissions":[{"id":"dm_vol8_01","dayOffset":55,"smallWorldId":"sw_zhixu_endgame","title":"六道死亡任务 · 清微止虚彼岸演法","bonusMerit":20000,"failPenalty":{"hpRatio":0.35,"meritLoss":3500,"silverLoss":2000}}],"onMet":{"merit":30000,"silver":6000,"summary":"你超脱苦海，登临彼岸，成就一世之尊。此后诸天万界任你自由游历。"},"onDegraded":{"merit":10000,"silver":2000,"hpRatio":0.6,"reputationLoss":10,"summary":"末劫终局风云激荡，你虽未能独占彼岸先机，仍护住了真实界火种，得以继续游历诸天。"},"timeSkipToNext":null}]};
  var DATA = DEFAULT_DATA;
  var pluginRegistered = false;
  var modalOpen = false;
  var warnBannerTimer = null;

  function fetchTimelineConfig() {
    if (typeof fetch !== "function") return;
    fetch("../data/game_timeline.json")
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .then(function (json) {
        if (json && Array.isArray(json.chapters) && json.chapters.length) {
          DATA = json;
          if (window.GameHUD && window.GameHUD.render) window.GameHUD.render();
        }
      })
      .catch(function () {});
  }

  function gs() {
    return window.GameState;
  }

  function calApi() {
    return window.GameCalendar;
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function currentDayOf(s) {
    var cal = (s && s.calendar) || { year: 1, month: 1, day: 1, shichen: 0 };
    if (calApi() && calApi().dayNumber) return calApi().dayNumber(cal);
    var yr = Math.max(1, Math.floor(Number(cal.year) || 1));
    var mo = Math.max(1, Math.min(12, Math.floor(Number(cal.month) || 1)));
    var dy = Math.max(1, Math.min(30, Math.floor(Number(cal.day) || 1)));
    return (yr - 1) * 360 + (mo - 1) * 30 + dy;
  }

  function realmIndexOf(realmStr) {
    var text = String(realmStr || "");
    for (var i = REALM_ORDER.length - 1; i >= 0; i--) {
      if (text.indexOf(REALM_ORDER[i]) !== -1) return i;
    }
    return 0;
  }

  function getChapter(index) {
    var list = (DATA && DATA.chapters) || [];
    var idx = Math.max(0, Math.min(list.length - 1, Math.floor(Number(index) || 0)));
    return list[idx] || list[0];
  }

  function inferChapterIndex(s) {
    var stage = 0;
    if (window.GameStoryDirector && window.GameStoryDirector.getStoryStage) {
      stage = Number(window.GameStoryDirector.getStoryStage(s)) || 0;
    } else {
      stage = Number(s && s.storyStage) || 0;
    }
    if (stage <= 1) return 0;
    var hist = (s && s.missionHistory) || {};
    if (hist.m_vol7_03) return 7;
    return Math.min(7, stage - 1);
  }

  function ensureTimeline(stateOverride) {
    var api = gs();
    var s = stateOverride || (api && api.get ? api.get() : null);
    if (!s) return null;
    var curDay = currentDayOf(s);
    var tl = s.timeline;
    var changed = false;
    if (!tl || typeof tl !== "object" || Array.isArray(tl)) {
      var ci = inferChapterIndex(s);
      var ch = getChapter(ci);
      var interval = Number(DATA.normalSamsaraIntervalDays) || 30;
      tl = {
        chapterIndex: ci,
        chapterStartDay: curDay,
        deadlineDay: curDay + (ch ? ch.prepDays : 90),
        nextNormalEventDay: curDay + interval,
        deathEventsDone: {},
        deathWarningsShown: {},
        chapterResults: {},
        skippedTotalDays: 0,
        activeDeathMission: null,
        lastCheckedDay: curDay
      };
      changed = true;
    } else {
      tl = Object.assign({}, tl);
      if (!Number.isFinite(Number(tl.chapterIndex))) { tl.chapterIndex = inferChapterIndex(s); changed = true; }
      tl.chapterIndex = Math.max(0, Math.min(7, Math.floor(Number(tl.chapterIndex))));
      if (!Number.isFinite(Number(tl.chapterStartDay)) || tl.chapterStartDay < 1) { tl.chapterStartDay = curDay; changed = true; }
      var chCur = getChapter(tl.chapterIndex);
      if (!Number.isFinite(Number(tl.deadlineDay)) || tl.deadlineDay < tl.chapterStartDay) {
        tl.deadlineDay = tl.chapterStartDay + (chCur ? chCur.prepDays : 90);
        changed = true;
      }
      if (!Number.isFinite(Number(tl.nextNormalEventDay)) || tl.nextNormalEventDay < 1) {
        tl.nextNormalEventDay = curDay + (Number(DATA.normalSamsaraIntervalDays) || 30);
        changed = true;
      }
      if (!tl.deathEventsDone || typeof tl.deathEventsDone !== "object") { tl.deathEventsDone = {}; changed = true; }
      if (!tl.deathWarningsShown || typeof tl.deathWarningsShown !== "object") { tl.deathWarningsShown = {}; changed = true; }
      if (!tl.chapterResults || typeof tl.chapterResults !== "object") { tl.chapterResults = {}; changed = true; }
      if (!Number.isFinite(Number(tl.skippedTotalDays))) { tl.skippedTotalDays = 0; changed = true; }
      if (tl.activeDeathMission === undefined) { tl.activeDeathMission = null; changed = true; }
      if (!Number.isFinite(Number(tl.lastCheckedDay))) { tl.lastCheckedDay = curDay; changed = true; }
    }
    if (changed && !stateOverride && api && api.set) {
      api.set({ timeline: tl });
    }
    return tl;
  }

  function isChapterMet(s, ch) {
    if (!s || !ch) return false;
    var hist = s.missionHistory || {};
    if (ch.requiredQuestId) {
      if (hist[ch.requiredQuestId]) return true;
      if (ch.index === 0) {
        var acuCount = Array.isArray(s.acupoints) ? s.acupoints.length : 0;
        var shaolinDone = ["m_shaolin_00", "m_shaolin_01", "m_shaolin_02", "m_shaolin_03", "m_shaolin_04"].filter(function (id) {
          return !!hist[id];
        }).length;
        return (acuCount >= 6 && shaolinDone >= 4);
      }
      return false;
    }
    var rIdx = realmIndexOf(s.realm);
    return rIdx >= (ch.recommendedRealmIdx || 1);
  }

  function getNextDeathMission(tl, ch, curDay) {
    var list = (ch && Array.isArray(ch.deathMissions)) ? ch.deathMissions : [];
    var done = (tl && tl.deathEventsDone) || {};
    var best = null;
    for (var i = 0; i < list.length; i++) {
      var dm = list[i];
      if (!dm || done[dm.id]) continue;
      var triggerDay = tl.chapterStartDay + (Number(dm.dayOffset) || 60);
      var daysLeft = triggerDay - curDay;
      if (!best || triggerDay < best.triggerDay) {
        best = Object.assign({}, dm, { triggerDay: triggerDay, daysLeft: daysLeft });
      }
    }
    return best;
  }

  function getStatus(stateOverride) {
    var api = gs();
    var s = stateOverride || (api && api.get ? api.get() : null);
    if (!s) return null;
    var tl = ensureTimeline(s);
    if (!tl) return null;
    var curDay = currentDayOf(s);
    var ch = getChapter(tl.chapterIndex);
    var chapterResolved = !!(tl.chapterResults && tl.chapterResults[ch.id]);
    var mainDaysLeft = Math.max(0, tl.deadlineDay - curDay);
    var normalDaysLeft = Math.max(0, tl.nextNormalEventDay - curDay);
    var nextDeath = getNextDeathMission(tl, ch, curDay);
    var deathDaysLeft = nextDeath ? Math.max(0, nextDeath.daysLeft) : null;
    var nextSamsaraIsDeath = !!(nextDeath && deathDaysLeft !== null && deathDaysLeft <= normalDaysLeft);
    var nextSamsaraDays = nextSamsaraIsDeath ? deathDaysLeft : normalDaysLeft;
    var met = isChapterMet(s, ch);
    var elapsed = Math.max(0, curDay - tl.chapterStartDay);
    var prepDays = Math.max(1, ch.prepDays || 90);
    var timePct = Math.min(100, Math.round((elapsed / prepDays) * 100));
    return {
      currentDay: curDay,
      timeline: tl,
      chapter: ch,
      chapterResolved: chapterResolved,
      mainDaysLeft: mainDaysLeft,
      normalDaysLeft: normalDaysLeft,
      nextDeath: nextDeath,
      deathDaysLeft: deathDaysLeft,
      nextSamsaraIsDeath: nextSamsaraIsDeath,
      nextSamsaraDays: nextSamsaraDays,
      isMet: met,
      timePct: timePct
    };
  }

  function renderHudStrip(s) {
    var st = getStatus(s);
    if (!st) return "";
    var mainCls = "hud-tl-chip";
    if (!st.chapterResolved) {
      if (st.mainDaysLeft <= 5) mainCls += " is-urgent";
      else if (st.mainDaysLeft <= 15) mainCls += " is-warn";
    }
    var samCls = "hud-tl-chip";
    var samLabel = "六道降临";
    if (st.nextSamsaraIsDeath) {
      samLabel = "六道死亡";
      if (st.nextSamsaraDays <= 15) samCls += " is-death-warn";
      else samCls += " is-warn";
    } else if (st.nextSamsaraDays <= 5) {
      samCls += " is-warn";
    }
    var mainText = st.chapterResolved && !st.chapter.timeSkipToNext
      ? "终章已成"
      : ("主线节点 · <span class=\"tl-num\">" + st.mainDaysLeft + "</span>天");
    var samText = samLabel + " · <span class=\"tl-num\">" + st.nextSamsaraDays + "</span>天";
    return (
      '<div class="hud-timeline-bar" data-timeline-hud="1">' +
        '<button type="button" class="' + mainCls + '" data-act="timeline" title="' + esc(st.chapter.volumeLabel + " · " + st.chapter.nodeTitle) + '">' +
          '<i class="tl-dot" aria-hidden="true"></i><span>' + mainText + "</span>" +
        "</button>" +
        '<button type="button" class="' + samCls + '" data-act="timeline" title="' + esc(st.nextSamsaraIsDeath && st.nextDeath ? st.nextDeath.title : "六道轮回固定降临倒计时") + '">' +
          '<i class="tl-dot" aria-hidden="true"></i><span>' + samText + "</span>" +
        "</button>" +
      "</div>"
    );
  }

  function renderLongTermCard(s) {
    var st = getStatus(s);
    if (!st) return null;
    var ch = st.chapter;
    var card = document.createElement("article");
    card.className = "tl-codex-card";
    var badgeCls = "tl-codex-badge" + (st.isMet ? " is-met" : (st.mainDaysLeft <= 15 ? " is-urgent" : ""));
    var badgeText = st.chapterResolved ? "节点已结" : (st.isMet ? "已达标 · 可入节点" : ("余 " + st.mainDaysLeft + " 日"));
    var deathLine = st.nextDeath
      ? (st.nextDeath.title + "（" + Math.max(0, st.nextDeath.daysLeft) + " 日后）")
      : "本章死亡任务已了结";
    card.innerHTML =
      '<div class="tl-codex-head">' +
        '<h4 class="tl-codex-title">' + esc(ch.volumeLabel + " · " + ch.nodeTitle) + "</h4>" +
        '<span class="' + badgeCls + '">' + esc(badgeText) + "</span>" +
      "</div>" +
      '<div class="tl-codex-meta">' +
        "<span>推荐境界：" + esc(ch.recommendedRealmLabel) + "</span>" +
        "<span>普通六道：" + st.normalDaysLeft + " 日后</span>" +
        "<span>" + esc(deathLine) + "</span>" +
      "</div>" +
      '<div class="tl-codex-bar"><div class="tl-codex-bar-fill' + (st.mainDaysLeft <= 15 && !st.isMet ? " is-urgent" : "") + '" style="width:' + st.timePct + '%"></div></div>' +
      '<p class="tl-codex-desc">' + esc(plainDesc(ch.targetDesc)) + "（期限前未达标将以「勉强应对」推进，不会卡死。）</p>";
    return card;
  }

  function removeOverlay() {
    var old = document.getElementById("tl-modal-overlay");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    modalOpen = false;
  }

  function plainDesc(text) {
    return String(text == null ? "" : text).replace(/[（(]\s*m_[a-z0-9_]+\s*[)）]/g, "");
  }

  function showWarningBanner(tag, text) {
    if (typeof document === "undefined") return;
    var old = document.getElementById("tl-warn-banner");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (warnBannerTimer) clearTimeout(warnBannerTimer);
    var el = document.createElement("div");
    el.id = "tl-warn-banner";
    el.className = "tl-warn-banner";
    el.setAttribute("role", "alert");
    el.innerHTML =
      '<span class="tl-warn-banner-tag">' + esc(tag) + "</span>" +
      '<div class="tl-warn-banner-body">' + esc(text) + "</div>" +
      '<button type="button" class="tl-warn-banner-close">知晓</button>';
    el.querySelector(".tl-warn-banner-close").addEventListener("click", function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    document.body.appendChild(el);
    warnBannerTimer = setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 6800);
  }

  function openModal(opts) {
    if (typeof document === "undefined") return;
    removeOverlay();
    modalOpen = true;
    var ov = document.createElement("div");
    ov.id = "tl-modal-overlay";
    ov.className = "tl-overlay";
    var card = document.createElement("div");
    card.className = "tl-card" + (opts.isDeath ? " is-death" : "");
    var html =
      '<div class="tl-card-kicker">' + esc(opts.kicker || "光阴卷") + "</div>" +
      '<h3 class="tl-card-title">' + esc(opts.title || "") + "</h3>" +
      (opts.subtitle ? '<p class="tl-card-subtitle">' + esc(opts.subtitle) + "</p>" : "") +
      (opts.bodyHtml || "") +
      '<div class="tl-actions"></div>';
    card.innerHTML = html;
    var actWrap = card.querySelector(".tl-actions");
    (opts.actions || []).forEach(function (act) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tl-btn" + (act.cls ? " " + act.cls : "");
      btn.textContent = act.label;
      if (act.id) btn.dataset.tlAct = act.id;
      btn.addEventListener("click", function () {
        if (!act.keepOpen) removeOverlay();
        if (typeof act.onClick === "function") act.onClick();
      });
      actWrap.appendChild(btn);
    });
    ov.appendChild(card);
    if (!opts.locked) {
      ov.addEventListener("click", function (ev) {
        if (ev.target === ov) removeOverlay();
      });
    }
    document.body.appendChild(ov);
  }

  function openOverviewModal() {
    var st = getStatus();
    if (!st) return;
    var ch = st.chapter;
    var curDate = calApi() && calApi().format ? calApi().format(gs().get().calendar) : ("第 " + st.currentDay + " 日");
    var nextDeathText = st.nextDeath
      ? (st.nextDeath.title + " · 余 " + Math.max(0, st.nextDeath.daysLeft) + " 日")
      : "本章死亡任务已全部完成";
    var bodyHtml =
      '<div class="tl-date-span"><span>当前时日：<strong>' + esc(curDate) + '</strong></span><span>已历跳跃：<strong>' + (st.timeline.skippedTotalDays || 0) + " 日</strong></span></div>" +
      '<div class="tl-schedule-grid">' +
        '<div class="tl-schedule-box"><h5>主线大节点期限</h5><p>' + esc(ch.nodeTitle) + "（余 " + st.mainDaysLeft + " 日）</p></div>" +
        '<div class="tl-schedule-box"><h5>达标状态</h5><p>' + (st.isMet ? "已达标（可顺利入局）" : ("未达标 · 推荐 " + esc(ch.recommendedRealmLabel))) + "</p></div>" +
        '<div class="tl-schedule-box"><h5>普通六道降临</h5><p>余 ' + st.normalDaysLeft + " 日（可接可拒，拒则扣 " + (DATA.normalDeclineMeritPenalty || 30) + " 善功）</p></div>" +
        '<div class="tl-schedule-box"><h5>六道死亡任务</h5><p>' + esc(nextDeathText) + "</p></div>" +
      "</div>" +
      '<p class="tl-narrative">' + esc(plainDesc(ch.targetDesc)) + "</p>";
    openModal({
      kicker: ch.volumeLabel + " · 光阴日程",
      title: ch.nodeTitle,
      subtitle: "筹备期 " + ch.prepDays + " 日 · 期限前提升修为可获圆满奖励，未达标亦可勉强应对不卡关",
      bodyHtml: bodyHtml,
      actions: [{ id: "close", label: "合上光阴卷", cls: "is-primary" }]
    });
  }

  function applyTimeSkip(skipDays, nextChapterIndex) {
    var api = gs();
    if (!api) return null;
    var s = api.get();
    var tl = ensureTimeline(s);
    var fromDay = currentDayOf(s);
    var fromCal = calApi() ? calApi().normalize(s.calendar) : s.calendar;
    var nextCal = calApi() ? calApi().advance(fromCal, skipDays * 12) : s.calendar;
    var toDay = calApi() ? calApi().dayNumber(nextCal) : (fromDay + skipDays);
    var nextCh = getChapter(nextChapterIndex);
    var prevChapterIndex = tl.chapterIndex;

    // 1. Karma decay over time
    var karmaDecay = Math.floor(skipDays / 90) * (Number(DATA.karmaDecayPer90Days) || 5);
    var prevKarma = Math.max(0, Number(s.karma) || 0);
    var nextKarma = Math.max(0, prevKarma - karmaDecay);
    var nextBounty = nextKarma < 30 ? 0 : (Number(s.bounty) || 0);

    // 2. Companions offline growth & recovery
    var nextCompanions = Object.assign({}, s.companions || {});
    Object.keys(nextCompanions).forEach(function (cid) {
      var c = nextCompanions[cid];
      if (!c || typeof c !== "object") return;
      var updated = Object.assign({}, c);
      if (Number.isFinite(Number(updated.maxHp))) updated.hp = Number(updated.maxHp);
      if (Number.isFinite(Number(updated.maxQi))) updated.qi = Number(updated.maxQi);
      updated.exp = (Number(updated.exp) || 0) + Math.min(800, Math.round(skipDays * 0.4));
      nextCompanions[cid] = updated;
    });

    // 3. Weather reset for new season/year
    var nextWeather = s.weather;
    if (window.GameWeather && window.GameWeather.advance) {
      var wxRegion = window.GameWeather.regionOfPoi ? window.GameWeather.regionOfPoi(s.currentPoiId) : "zhongyuan";
      nextWeather = window.GameWeather.advance(s.weather, skipDays * 12, wxRegion, nextCal);
    }

    // 4. Advance timeline container to next chapter
    var interval = Number(DATA.normalSamsaraIntervalDays) || 30;
    var nextTl = Object.assign({}, tl, {
      chapterIndex: nextCh.index,
      chapterStartDay: toDay,
      deadlineDay: toDay + nextCh.prepDays,
      nextNormalEventDay: toDay + interval,
      activeDeathMission: null,
      skippedTotalDays: (Number(tl.skippedTotalDays) || 0) + skipDays,
      lastCheckedDay: toDay
    });

    var nextStage = Math.max(Number(s.storyStage) || 0, Number(nextCh.stage) || 1);
    var curChObj = getChapter(tl.chapterIndex); var prevRes = curChObj && tl.chapterResults && tl.chapterResults[curChObj.id];
    var wasDegraded = prevRes && prevRes.outcome === "degraded";
    var maxHpVal = Number(s.maxHp) || 100;
    var maxQiVal = Number(s.maxQi) || 100;
    var capRatioHp = wasDegraded ? 0.72 : 0.85;
    var capRatioQi = wasDegraded ? 0.70 : 0.85;
    var restedHp = wasDegraded
      ? Math.min(Math.round(maxHpVal * capRatioHp), Math.max(Number(s.hp) || 1, Math.round(maxHpVal * 0.65)))
      : Math.max(Number(s.hp) || 1, Math.round(maxHpVal * capRatioHp));
    var restedQi = wasDegraded
      ? Math.min(Math.round(maxQiVal * capRatioQi), Math.max(Number(s.qi) || 1, Math.round(maxQiVal * 0.65)))
      : Math.max(Number(s.qi) || 1, Math.round(maxQiVal * capRatioQi));
    var restedOuter = wasDegraded ? Math.min(72, Math.max(Number(s.outerHp) || 65, 65)) : Math.max(Number(s.outerHp) || 85, 85);
    var restedInner = wasDegraded ? Math.min(70, Math.max(Number(s.innerHp) || 65, 65)) : Math.max(Number(s.innerHp) || 85, 85);
    api.set({
      calendar: nextCal,
      weather: nextWeather,
      storyStage: nextStage,
      karma: nextKarma,
      bounty: nextBounty,
      companions: nextCompanions,
      hp: restedHp,
      qi: restedQi,
      outerHp: restedOuter,
      innerHp: restedInner,
      timeline: nextTl
    });

    // 5. Market price reset & NPC roaming/realm sync
    if (window.GameTrade && window.GameTrade.decayMarketIfNeeded) {
      try { window.GameTrade.decayMarketIfNeeded(); } catch (_) {}
    }
    var npcStepped = 0;
    if (window.GameWorldRoam && typeof window.GameWorldRoam.step === "function") {
      try {
        var rRes = window.GameWorldRoam.step(toDay);
        if (rRes && Number.isFinite(Number(rRes.moved))) npcStepped = Number(rRes.moved);
      } catch (_) {}
    }

    // 6. Dispatch generic engine hook onTimeSkip (for town/dispatch or future plugins)
    var hookPayload = {
      days: skipDays,
      fromDay: fromDay,
      toDay: toDay,
      fromChapterIndex: prevChapterIndex,
      toChapterIndex: nextCh.index,
      state: api.get()
    };
    var hookDelivered = 0;
    if (window.EngineCore && window.EngineCore.plugins) {
      var res = window.EngineCore.plugins.runHook("onTimeSkip", hookPayload);
      hookDelivered = res ? res.delivered : 0;
    }
    // Optional direct bridge if state.town exists and GameTown is not registered as a plugin
    var curState = api.get();
    if (curState && curState.town && window.GameTown && typeof window.GameTown.onTimeSkip === "function") {
      if (!window.EngineCore || !window.EngineCore.plugins || !window.EngineCore.plugins.has("game-town")) {
        try { window.GameTown.onTimeSkip(skipDays, hookPayload); } catch (_) {}
      }
    }

    if (window.GameHUD && window.GameHUD.render) window.GameHUD.render();
    return {
      fromDay: fromDay,
      toDay: toDay,
      skipDays: skipDays,
      nextChapter: nextCh,
      karmaDecay: prevKarma - nextKarma,
      npcStepped: npcStepped,
      hookDelivered: hookDelivered
    };
  }

  function triggerChapterResolution(reason) {
    var api = gs();
    if (!api) return null;
    var s = api.get();
    var tl = ensureTimeline(s);
    var ch = getChapter(tl.chapterIndex);
    if (tl.chapterResults && tl.chapterResults[ch.id]) return null;

    var curDay = currentDayOf(s);
    var met = reason === "quest_completed" || isChapterMet(s, ch);
    var outcome = met ? "met" : "degraded";
    var cfg = met ? ch.onMet : ch.onDegraded;

    var meritGrant = met ? (Number(cfg.merit) || 0) : 0;
    var silverGrant = met ? (Number(cfg.silver) || 0) : 0;
    var repLoss = met ? 0 : Math.max(0, Number(cfg.reputationLoss) || 10);
    var nextMerit = Math.max(0, (Number(s.merit) || 0) + meritGrant);
    var nextSilver = Math.max(0, (Number(s.silver) || 0) + silverGrant);
    var nextRep = Math.max(-100, (Number(s.reputation) || 0) - repLoss);
    var nextFactionRep = Object.assign({}, s.factionRep || {});
    var nextHp = Number(s.hp) || 100;
    var nextOuterHp = Number(s.outerHp) || 100;
    var nextInnerHp = Number(s.innerHp) || 100;
    var nextCompanions = Object.assign({}, s.companions || {});
    var nextFlags = Object.assign({}, s.storyFlags || {});
    var nextStage = Number(s.storyStage) || 1;
    var ratio = Number(cfg.hpRatio) || 0.7;

    if (!met) {
      nextHp = Math.max(1, Math.round((Number(s.maxHp) || nextHp) * ratio));
      nextOuterHp = Math.max(25, Math.round(100 * ratio));
      nextInnerHp = Math.max(25, Math.round(100 * Math.max(0.55, ratio - 0.04)));
      if (repLoss > 0) {
        var sectKey = s.sectId || "fac_shaolin";
        nextFactionRep[sectKey] = (Number(nextFactionRep[sectKey]) || 0) - repLoss;
        if (nextFactionRep.fac_dajin != null && sectKey !== "fac_dajin") {
          nextFactionRep.fac_dajin = (Number(nextFactionRep.fac_dajin) || 0) - Math.ceil(repLoss * 0.5);
        }
      }
      (s.partyIds || []).forEach(function (cid) {
        if (nextCompanions[cid]) {
          var c = Object.assign({}, nextCompanions[cid]);
          c.hp = Math.max(1, Math.round((Number(c.maxHp) || Number(c.hp) || 100) * Math.max(0.5, ratio)));
          nextCompanions[cid] = c;
        }
      });
      nextFlags["timeline:degraded:" + ch.id] = true;
    } else {
      nextFlags["timeline:met:" + ch.id] = true;
    }
    if (ch.index === 0) nextFlags["vol1:completed"] = true;
    else if (ch.index === 1) nextFlags["hanhai:completed"] = true;
    else if (ch.index <= 5) nextFlags["vol" + (ch.index + 1) + ":completed"] = true;
    if (ch.timeSkipToNext) {
      var nextChPreview = getChapter(ch.index + 1);
      nextStage = Math.max(nextStage, nextChPreview.stage);
    }

    var nextResults = Object.assign({}, tl.chapterResults || {});
    nextResults[ch.id] = {
      outcome: outcome,
      resolvedDay: curDay,
      realmIdx: realmIndexOf(s.realm),
      meritGranted: meritGrant,
      silverGranted: silverGrant,
      reputationLoss: repLoss
    };
    var nextTl = Object.assign({}, tl, { chapterResults: nextResults, lastCheckedDay: curDay });

    api.set({
      merit: nextMerit,
      silver: nextSilver,
      reputation: nextRep,
      factionRep: nextFactionRep,
      hp: nextHp,
      outerHp: nextOuterHp,
      innerHp: nextInnerHp,
      companions: nextCompanions,
      storyFlags: nextFlags,
      storyStage: nextStage,
      timeline: nextTl
    });

    var skipCfg = ch.timeSkipToNext;
    var fromLabel = calApi() && calApi().format ? calApi().format(s.calendar) : ("第 " + curDay + " 日");
    var toCalPreview = (skipCfg && calApi()) ? calApi().advance(s.calendar, skipCfg.skipDays * 12) : null;
    var toLabel = (toCalPreview && calApi().format) ? calApi().format(toCalPreview) : "";
    var karmaEst = skipCfg ? Math.min(Number(s.karma) || 0, Math.floor(skipCfg.skipDays / 90) * (Number(DATA.karmaDecayPer90Days) || 5)) : 0;

    var summaryLines = [
      met
        ? ("圆满入局奖励：善功 +" + meritGrant + "，银两 +" + silverGrant)
        : ("大限未竟 · 勉强应劫：取消圆满赏格（善功 +0，银两 +0），江湖声望 -" + repLoss + "，气血折损至 " + Math.round(ratio * 100) + "% 并留有应劫内伤")
    ];
    if (skipCfg) {
      summaryLines.push("江湖游历：原著群侠修为按新阶段上限同步推进");
      summaryLines.push("世事更迭：各地物价与四时天色已重新流转");
      summaryLines.push("同伴历练：在队与结识队友休整回复并略有精进");
      if (karmaEst > 0) summaryLines.push("岁月冲淡：杀业自然衰减 " + karmaEst + " 点");
      if (s.town) summaryLines.push("领地与派遣：已触发离线跨期结算");
    }

    var bodyHtml =
      (skipCfg
        ? '<div class="tl-date-span"><span>' + esc(fromLabel) + " → <strong>" + esc(toLabel) + "</strong></span><span>" + esc(skipCfg.durationLabel) + "</span></div>"
        : "") +
      '<p class="tl-narrative">' + esc(cfg.summary) + (skipCfg ? " " + esc(skipCfg.narrative) : "") + "</p>" +
      '<ul class="tl-summary-list">' + summaryLines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>";

    openModal({
      kicker: ch.volumeLabel + " · " + (met ? "节点圆满" : "大限降级应对"),
      title: skipCfg ? skipCfg.title : ("终章落定 · " + ch.nodeTitle),
      subtitle: skipCfg ? skipCfg.subtitle : "你已走完八卷主线时间轴，此后可继续自由游历真实界与诸天小世界",
      bodyHtml: bodyHtml,
      locked: !!skipCfg,
      actions: [
        {
          id: skipCfg ? "confirm_timeskip" : "close_endgame",
          label: skipCfg ? ("光阴流转 · 踏入" + getChapter(ch.index + 1).volumeLabel.split(" · ")[0]) : "继续游历江湖",
          cls: "is-primary",
          onClick: function () {
            if (skipCfg) {
              applyTimeSkip(skipCfg.skipDays, ch.index + 1);
              if (window.GameHUD && window.GameHUD.toast) {
                window.GameHUD.toast("光阴流转：" + skipCfg.durationLabel + "，" + skipCfg.subtitle);
              }
            }
          }
        }
      ]
    });

    return { outcome: outcome, chapter: ch, hasTimeSkip: !!skipCfg };
  }

  function triggerDeathMission(dm) {
    var api = gs();
    if (!api || !dm) return;
    var s = api.get();
    var tl = ensureTimeline(s);
    var nextTl = Object.assign({}, tl, {
      activeDeathMission: {
        id: dm.id,
        smallWorldId: dm.smallWorldId,
        title: dm.title,
        bonusMerit: Number(dm.bonusMerit) || 500,
        failPenalty: dm.failPenalty || { hpRatio: 0.45, meritLoss: 100, silverLoss: 80 }
      }
    });
    api.set({ timeline: nextTl });

    openModal({
      kicker: "六道轮回 · 死亡任务强制降临",
      title: dm.title,
      subtitle: "光柱已落，无从回避。通关额外赏赐善功 +" + (dm.bonusMerit || 500) + "，败北将重伤折损。",
      isDeath: true,
      locked: true,
      bodyHtml:
        '<p class="tl-narrative">宏大冰冷的六道之音在心海响起：死亡敕令期限已至，所有轮回者即刻传送入界。唯有正面破敌，方能携大额善功归返真实界。</p>',
      actions: [
        {
          id: "enter_death_mission",
          label: "应召入界",
          cls: "is-death",
          onClick: function () {
            if (window.GameMissions && window.GameMissions.openSmallWorld) {
              window.GameMissions.openSmallWorld(dm.smallWorldId);
            } else if (window.GameHUD && window.GameHUD.toast) {
              window.GameHUD.toast("已应召进入：" + dm.title);
            }
          }
        }
      ]
    });
  }

  function triggerNormalSamsara(ch, curDay) {
    var api = gs();
    if (!api || !ch) return;
    var s = api.get();
    var tl = ensureTimeline(s);
    var pool = Array.isArray(ch.normalSamsaraPool) && ch.normalSamsaraPool.length
      ? ch.normalSamsaraPool
      : ["sw_snow_temple"];
    var pickIdx = Math.floor(curDay / (Number(DATA.normalSamsaraIntervalDays) || 30)) % pool.length;
    var swId = pool[pickIdx];
    var swMeta = null;
    if (window.GameMissions && window.GameMissions.list) {
      swMeta = window.GameMissions.list().find(function (m) { return m.id === swId; }) || null;
    }
    var swTitle = (swMeta && swMeta.title) || "诸天小世界试炼";
    var penalty = Number(DATA.normalDeclineMeritPenalty) || 30;
    var interval = Number(DATA.normalSamsaraIntervalDays) || 30;

    // Advance nextNormalEventDay immediately so it does not re-trigger on same day
    var nextTl = Object.assign({}, tl, { nextNormalEventDay: curDay + interval });
    api.set({ timeline: nextTl });

    openModal({
      kicker: "六道轮回 · 定期敕令降临",
      title: swTitle,
      subtitle: "每 " + interval + " 日固定降临一次，可自由抉择是否应召",
      bodyHtml:
        '<p class="tl-narrative">六道轮回之主洒下接引光柱：本次常规试炼目标为「' + esc(swTitle) + '」。你可以即刻入界赚取善功，亦可暂且婉拒（扣除 ' + penalty + " 善功，专注真实界筹备）。</p>",
      actions: [
        {
          id: "decline_normal_samsara",
          label: "暂且婉拒（善功 -" + penalty + "）",
          cls: "is-ghost",
          onClick: function () {
            var cur = api.get();
            api.set({ merit: Math.max(0, (Number(cur.merit) || 0) - penalty) });
            if (window.GameHUD && window.GameHUD.toast) {
              window.GameHUD.toast("已婉拒本次六道敕令，扣除 " + penalty + " 善功。");
            }
          }
        },
        {
          id: "accept_normal_samsara",
          label: "应召入界",
          cls: "is-primary",
          onClick: function () {
            if (window.GameMissions && window.GameMissions.openSmallWorld) {
              window.GameMissions.openSmallWorld(swId);
            }
          }
        }
      ]
    });
  }

  function resolveDeathMissionFailure(dm) {
    var api = gs();
    if (!api) return;
    var s = api.get();
    var tl = ensureTimeline(s);
    var active = dm || tl.activeDeathMission;
    if (!active) return;
    var pen = active.failPenalty || { hpRatio: 0.45, meritLoss: 100, silverLoss: 80 };
    var nextDone = Object.assign({}, tl.deathEventsDone || {});
    nextDone[active.id] = "failed";
    var nextTl = Object.assign({}, tl, { deathEventsDone: nextDone, activeDeathMission: null });
    api.set({
      hp: Math.max(1, Math.round((Number(s.maxHp) || 100) * (Number(pen.hpRatio) || 0.45))),
      merit: Math.max(0, (Number(s.merit) || 0) - (Number(pen.meritLoss) || 100)),
      silver: Math.max(0, (Number(s.silver) || 0) - (Number(pen.silverLoss) || 80)),
      timeline: nextTl
    });
    if (window.GameHUD && window.GameHUD.toast) {
      window.GameHUD.toast("死亡任务受挫：重伤而归，折损善功 " + (pen.meritLoss || 100) + "、银两 " + (pen.silverLoss || 80) + "。");
    }
  }

  function handleDayPass(payload) {
    if (window.GameArc) return;
    var api = gs();
    if (!api) return;
    var s = api.get();
    var tl = ensureTimeline(s);
    if (!tl) return;
    var curDay = (payload && Number(payload.nextDay)) || currentDayOf(s);
    var ch = getChapter(tl.chapterIndex);

    // 1. Check death mission warnings (15 / 7 / 1 days ahead)
    var nextDeath = getNextDeathMission(tl, ch, curDay);
    if (nextDeath) {
      var warnThresholds = Array.isArray(DATA.deathWarningDays) ? DATA.deathWarningDays : [15, 7, 1];
      var warnings = Object.assign({}, tl.deathWarningsShown || {});
      var warnChanged = false;
      var latestWarn = null;
      for (var i = 0; i < warnThresholds.length; i++) {
        var th = warnThresholds[i];
        var key = nextDeath.id + ":" + th;
        if (nextDeath.daysLeft > 0 && nextDeath.daysLeft <= th && !warnings[key]) {
          warnings[key] = true;
          warnChanged = true;
          latestWarn = nextDeath.daysLeft;
        }
      }
      if (warnChanged) {
        tl = Object.assign({}, tl, { deathWarningsShown: warnings, lastCheckedDay: curDay });
        api.set({ timeline: tl });
        if (latestWarn !== null) {
          var msg = "「" + nextDeath.title + "」将于 " + latestWarn + " 日后强制降临，请速备丹药与阵容！";
          showWarningBanner("死亡任务预警", msg);
          if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
        }
      }

      // 2. Death mission forced summon when due
      if (nextDeath.daysLeft <= 0 && !modalOpen) {
        tl = Object.assign({}, tl, { lastCheckedDay: curDay });
        api.set({ timeline: tl });
        triggerDeathMission(nextDeath);
        return;
      }
    }

    // 3. Chapter deadline check
    if (curDay >= tl.deadlineDay && !(tl.chapterResults && tl.chapterResults[ch.id]) && !modalOpen) {
      triggerChapterResolution("deadline");
      return;
    }

    // 4. Regular 30-day Samsara event
    if (curDay >= tl.nextNormalEventDay && !modalOpen) {
      triggerNormalSamsara(ch, curDay);
      return;
    }

    if (tl.lastCheckedDay !== curDay) {
      api.set({ timeline: Object.assign({}, tl, { lastCheckedDay: curDay }) });
    }
  }

  function handleQuestEvent(payload) {
    if (!payload || payload.type !== "completed") return;
    var api = gs();
    if (!api) return;
    var s = api.get();
    var tl = ensureTimeline(s);
    if (!tl) return;
    var qid = payload.questId;

    // 1. Death mission cleared
    if (tl.activeDeathMission && tl.activeDeathMission.smallWorldId === qid) {
      var dm = tl.activeDeathMission;
      var nextDone = Object.assign({}, tl.deathEventsDone || {});
      nextDone[dm.id] = "cleared";
      var nextTl = Object.assign({}, tl, { deathEventsDone: nextDone, activeDeathMission: null });
      api.set({
        merit: (Number(s.merit) || 0) + (Number(dm.bonusMerit) || 500),
        timeline: nextTl
      });
      if (window.GameHUD && window.GameHUD.toast) {
        window.GameHUD.toast("死亡任务凯旋！额外获得六道赏赐善功 +" + (dm.bonusMerit || 500) + "。");
      }
      return;
    }

    // 2. Current chapter key main quest completed -> trigger chapter resolution & time skip!
    var ch = getChapter(tl.chapterIndex);
    if (ch && ch.requiredQuestId === qid && !(tl.chapterResults && tl.chapterResults[ch.id])) {
      setTimeout(function () {
        triggerChapterResolution("quest_completed");
      }, 60);
    }
  }

  function handleBattleEnd(payload) {
    if (!payload || payload.victory !== false) return;
    var api = gs();
    if (!api) return;
    var tl = ensureTimeline(api.get());
    if (tl && tl.activeDeathMission) {
      resolveDeathMissionFailure(tl.activeDeathMission);
    }
  }

  function registerPlugin() {
    if (pluginRegistered) return true;
    if (!window.EngineCore || !window.EngineCore.plugins) return false;
    try {
      window.EngineCore.plugins.register({
        id: "game-timeline",
        hooks: {
          onDayPass: handleDayPass,
          onQuestEvent: handleQuestEvent,
          onBattleEnd: handleBattleEnd
        }
      });
      pluginRegistered = true;
      return true;
    } catch (_) {
      pluginRegistered = true;
      return true;
    }
  }

  window.GameTimeline = {
    getData: function () { return DATA; },
    getChapter: getChapter,
    ensureTimeline: ensureTimeline,
    getStatus: getStatus,
    isChapterMet: isChapterMet,
    renderHudStrip: renderHudStrip,
    renderLongTermCard: renderLongTermCard,
    openOverviewModal: openOverviewModal,
    handleDayPass: handleDayPass,
    handleQuestEvent: handleQuestEvent,
    triggerChapterResolution: triggerChapterResolution,
    applyTimeSkip: applyTimeSkip,
    applyTimeSkip: applyTimeSkip,
    resolveDeathMissionFailure: resolveDeathMissionFailure,
    registerPlugin: registerPlugin
  };

  fetchTimelineConfig();
  if (!registerPlugin()) {
    document.addEventListener("DOMContentLoaded", function () {
      if (!registerPlugin()) setTimeout(registerPlugin, 0);
    }, { once: true });
  }
})();
