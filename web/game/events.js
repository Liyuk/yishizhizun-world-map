(function () {
  "use strict";

  var FOOD_ID = "food:军中干粮";
  var JINCHUANG_ID = "medicine:普通疗伤丹药";
  var ANTIDOTE_ID = "medicine:解药（悲酥清风等）";
  var SWORD_ID = "wp_ex_068";
  var BLADE_ID = "wp_ex_069";
  var STAFF_ID = "wp_ex_074";

  var QUEST_BOSSES = {
    m_shaolin_01: { buildingId: "sl_cave", bossName: "邪派细作", hint: "后山禁地" },
    m_maoling_01: { buildingId: "ml_baigu", bossName: "邪修渡船主", hint: "白骨教暗宅" },
    m_shendu_01: { buildingId: "sd_antai", bossName: "东市密使", hint: "安泰楼" },
    m_changle_01: { buildingId: "cl_feiyan", bossName: "飞雁湖伏兵", hint: "飞雁湖水榭" }
  };

  var PART_LABEL = { head: "头", chest: "胸", belly: "腹", hand: "手", foot: "脚" };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function state() {
    return window.GameState ? window.GameState.get() : {};
  }

  function items() {
    return window.GameItems || null;
  }

  function itemName(id) {
    var api = items();
    var it = api && api.getItem ? api.getItem(id) : null;
    return (it && it.name) || id;
  }

  function findCharByName(name) {
    var list = (window.WIKI_DATA && window.WIKI_DATA.characters) || [];
    var i;
    for (i = 0; i < list.length; i++) {
      var c = list[i];
      if (c && (c.name === name || (Array.isArray(c.aliases) && c.aliases.indexOf(name) >= 0))) return c;
    }
    return null;
  }

  function pickFoeId(names, preferBoss) {
    var s = state();
    var list = Array.isArray(names) ? names : [];
    var i;
    var ch;
    if (preferBoss) {
      for (i = 0; i < list.length; i++) {
        ch = findCharByName(list[i]);
        if (ch && ch.id !== s.protagonistId && /邪|魔|教|匪|韩广|真慧/.test(ch.name + (ch.camp || ""))) return ch.id;
      }
    }
    for (i = 0; i < list.length; i++) {
      ch = findCharByName(list[i]);
      if (ch && ch.id !== s.protagonistId) return ch.id;
    }
    var fallback = ((window.WIKI_DATA && window.WIKI_DATA.characters) || []).find(function (c) {
      return c && c.portrait && c.id !== s.protagonistId;
    });
    return fallback ? fallback.id : s.protagonistId;
  }

  function safetyBand(safety) {
    var t = String(safety || "");
    if (/险|危|争夺/.test(t)) return "危险";
    if (/中立|一般/.test(t)) return "一般";
    if (/安全/.test(t)) return "安全";
    return "一般";
  }

  function weightedPick(rows) {
    var total = rows.reduce(function (s, r) { return s + r.w; }, 0);
    var r = Math.random() * total;
    var i;
    for (i = 0; i < rows.length; i++) {
      r -= rows[i].w;
      if (r <= 0) return rows[i].id;
    }
    return rows[rows.length - 1].id;
  }

  function rollRoadEncounter(poi, safety) {
    var band = safetyBand(safety || (poi && poi.zone_safety));
    var table;
    if (band === "安全") {
      table = [
        { id: "peace", w: 70 },
        { id: "merchant", w: 12 },
        { id: "hero", w: 10 },
        { id: "cave", w: 5 },
        { id: "bandit", w: 3 }
      ];
    } else if (band === "危险") {
      table = [
        { id: "peace", w: 20 },
        { id: "bandit", w: 35 },
        { id: "cave", w: 15 },
        { id: "hero", w: 15 },
        { id: "merchant", w: 15 }
      ];
    } else {
      table = [
        { id: "peace", w: 45 },
        { id: "merchant", w: 15 },
        { id: "hero", w: 15 },
        { id: "cave", w: 10 },
        { id: "bandit", w: 15 }
      ];
    }
    var kind = weightedPick(table);
    var place = (poi && poi.name) || "官道";
    var catalog = {
      peace: {
        kind: "peace",
        title: "平安抵达",
        body: "一路无事，风尘仆仆抵达「" + place + "」。"
      },
      bandit: {
        kind: "bandit",
        title: "山匪截道",
        body: "林莽间杀出一伙山匪，拦住前往「" + place + "」的去路，要你留下买路银。"
      },
      merchant: {
        kind: "merchant",
        title: "行脚药商",
        body: "道旁一位行脚药商歇脚，愿以银两换金创药与干粮。"
      },
      cave: {
        kind: "cave",
        title: "前人洞府",
        body: "山壁裂开一处前人洞府，残碑上似有功法痕迹，亦可能藏着机关。"
      },
      hero: {
        kind: "hero",
        title: "江湖豪侠",
        body: "一位江湖豪侠抱拳拦路，愿与你切磋几手，或指点前方路况。"
      }
    };
    var enc = catalog[kind] || catalog.peace;
    enc.safety = band;
    enc.poiId = poi && poi.id;
    enc.poiName = place;
    return enc;
  }

  function openModal(opts) {
    if (window.GameHUD && window.GameHUD.openEventModal) window.GameHUD.openEventModal(opts);
  }

  function presentSamsara(onDecline) {
    openModal({
      variant: "samsara",
      badge: "轮回召令",
      title: "六道传音骤响",
      body: '<div class="samsara-omen">' + window.GameIcons.svg("samsara") +
        '<p>六道低鸣直入识海。眼前浮起一道金色光柱，长阶尽头隐约可见轮回广场。</p></div>',
      onDismiss: onDecline,
      choices: [
        { icon: "portal", label: "应召步入六道光柱", onClick: function () { window.GameRouter.go("hub"); } },
        { icon: "map", label: "暂且压下感应，继续游历", onClick: onDecline }
      ]
    });
  }

  function passTime(shichen, reason, next) {
    var result = window.GameState.advanceTime(shichen, reason);
    if (result.samsaraTrigger) presentSamsara(next);
    else if (next) next();
  }

  function spendOrToast(cost, reason) {
    if (!window.GameState) return false;
    if ((Number(state().silver) || 0) < cost) {
      toast("银两不足，需 " + cost + " 两");
      return false;
    }
    return window.GameState.spendSilver(cost, reason);
  }

  function goBattle(opts) {
    window.GameHUD.closeEventModal();
    if (window.GameRouter && window.GameRouter.go) window.GameRouter.go("battle", opts || {});
  }

  function startCampaignFight(cfg) {
    var s = state();
    var rightId = cfg.rightId || pickFoeId(cfg.figures, true);
    goBattle({
      mode: "campaign",
      leftId: s.protagonistId,
      rightId: rightId,
      encounter: true,
      missionContext: cfg.missionContext || null,
      boss: !!cfg.boss,
      foeName: cfg.foeName || ""
    });
  }

  function presentRoadEncounter(enc, poi) {
    if (!enc || enc.kind === "peace") {
      toast(enc && enc.body ? enc.body : "平安抵达");
      return enc;
    }
    var choices = [];
    if (enc.kind === "bandit") {
      choices = [
        {
          label: "拔刀迎战",
          tag: "战斗",
          onClick: function () {
            startCampaignFight({
              figures: (poi && poi.key_figures) || [],
              foeName: "截道山匪",
              missionContext: { type: "road", kind: "bandit", poiId: poi && poi.id }
            });
          }
        },
        {
          label: "破财消灾",
          tag: "银两",
          onClick: function () {
            var cost = enc.safety === "危险" ? 18 : 10;
            if (!spendOrToast(cost, "山匪买路")) return;
            toast("交出 " + cost + " 两银子，山匪让开道路");
          }
        },
        {
          label: "且战且退",
          tag: "气血",
          onClick: function () {
            if (!window.GameState) return;
            var s = state();
            window.GameState.set({ outerHp: Math.max(1, (s.outerHp || 100) - 12) });
            toast("且战且退，外伤加重");
          }
        }
      ];
    } else if (enc.kind === "merchant") {
      choices = [
        {
          label: "购金创药（8 两）",
          tag: "药铺",
          onClick: function () {
            if (!spendOrToast(8, "行脚药商")) return;
            window.GameState.addItem(JINCHUANG_ID, 1);
            toast("购得金创药一瓶");
          }
        },
        {
          label: "购军中干粮（3 两）",
          tag: "干粮",
          onClick: function () {
            if (!spendOrToast(3, "行脚药商")) return;
            window.GameState.addItem(FOOD_ID, 1);
            toast("购得军中干粮一份");
          }
        },
        { label: "拱手作别", tag: "离开", onClick: function () {} }
      ];
    } else if (enc.kind === "cave") {
      choices = [
        {
          label: "入洞探查",
          tag: "机缘",
          onClick: function () {
            if (Math.random() < 0.55) {
              var merit = 24 + Math.floor(Math.random() * 20);
              window.GameState.addMerit(merit, "前人洞府");
              if (window.GameFX) window.GameFX.play("merit", { delta: merit, text: "洞府机缘" });
              toast("残碑悟得一缕真意，善功 +" + merit);
            } else {
              var s = state();
              window.GameState.set({
                outerHp: Math.max(1, (s.outerHp || 100) - 10),
                innerHp: Math.max(1, (s.innerHp || 100) - 8)
              });
              toast("触动机关，内外伤齐至");
            }
          }
        },
        { label: "绕道而行", tag: "离开", onClick: function () {} }
      ];
    } else if (enc.kind === "hero") {
      choices = [
        {
          label: "抱拳切磋",
          tag: "演武",
          onClick: function () {
            var s = state();
            goBattle({
              mode: "free",
              leftId: s.protagonistId,
              rightId: pickFoeId((poi && poi.key_figures) || [], false),
              encounter: false
            });
          }
        },
        {
          label: "问路讨教",
          tag: "情报",
          onClick: function () {
            window.GameState.addMerit(12, "江湖豪侠指路");
            toast("豪侠指点前路，善功 +12");
          }
        }
      ];
    }
    var duration = enc.kind === "cave" ? 2 : 1;
    passTime(duration, "encounter", function () {
      openModal({
        badge: "路遇",
        title: enc.title,
        body: "<p>" + esc(enc.body) + "</p><p class='party-card-sub'>地界安危：" + esc(enc.safety) +
          " · 耗时 " + window.GameCalendar.formatDuration(duration) + "</p>",
        choices: choices
      });
    });
    return enc;
  }

  function classifyService(poi, bldg) {
    var s = state();
    var quest = s.activeQuest;
    var boss = quest && QUEST_BOSSES[quest.id];
    var name = ((bldg && bldg.name) || "") + " " + ((poi && poi.name) || "");
    var services = ((poi && poi.services) || []).join(" ");
    if (quest && poi && quest.poiId === poi.id) {
      if (boss && bldg && bldg.id === boss.buildingId) return "quest_boss";
      if (/首领|总坛|暗宅|禁地|伏兵|细作|溶洞|祭坛/.test(name)) return "quest_boss";
    }
    if (/客栈|驿馆|酒楼|春风楼|英雄楼|安泰楼|天香楼|不仁楼|宿园|会馆/.test(name) || (/客栈/.test(services) && /楼|馆|栈/.test(name))) {
      return "inn";
    }
    if (/药王|药铺|药堂|医馆|郎中/.test(name) || (/杂货药铺/.test(services) && /药/.test(name))) return "pharmacy";
    if (/商行|商会|黑市|拍卖|杂货|总栈|坊市|当铺/.test(name) || (/商行拍卖/.test(services) && /商|栈|市/.test(name))) {
      return "market";
    }
    return "explore";
  }

  function innModal(poi, bldg) {
    var title = (bldg && bldg.name) || ((poi && poi.name) || "客栈");
    openModal({
      badge: "客栈",
      title: title,
      body: "<p>" + esc((bldg && bldg.desc) || "店家招呼入座，可过夜歇脚、点菜补气，或向跑堂打探线索。") + "</p>",
      choices: [
        {
          label: "过夜歇脚（12 两）",
          tag: "6 时辰",
          onClick: function () {
            if (!spendOrToast(12, "客栈过夜")) return;
            var s = state();
            window.GameState.set({ outerHp: s.outerMax, innerHp: s.innerMax });
            passTime(6, "rest");
            toast("歇足六时辰，气血与真气已复");
          }
        },
        {
          label: "点菜肴（6 两）",
          tag: "回气血",
          onClick: function () {
            if (!spendOrToast(6, "客栈菜肴")) return;
            var s = state();
            window.GameState.set({
              outerHp: Math.min(s.outerMax || 100, (s.outerHp || 0) + 28),
              innerHp: Math.min(s.innerMax || 100, (s.innerHp || 0) + 16)
            });
            toast("酒菜下肚，气血稍复");
          }
        },
        {
          label: "打探线索（4 两）",
          tag: "情报",
          onClick: function () {
            if (!spendOrToast(4, "客栈打探")) return;
            var quest = state().activeQuest;
            window.GameState.addMerit(10, "客栈打探");
            toast(quest ? "跑堂低声道：敕令目标或在「" + (quest.poiName || quest.poiId) + "」。" : "听得几句江湖闲话，善功 +10");
          }
        }
      ]
    });
  }

  function currentParts() {
    var s = state();
    if (s.parts) return s.parts;
    if (s.battle && s.battle.left && s.battle.left.parts) return s.battle.left.parts;
    return { head: 0, chest: 0, belly: 0, hand: 0, foot: 0 };
  }

  function pharmacyModal(poi, bldg) {
    var title = (bldg && bldg.name) || "药铺";
    var parts = currentParts();
    var hurt = Object.keys(PART_LABEL).filter(function (k) { return (parts[k] || 0) > 0; });
    var body = "<p>" + esc((bldg && bldg.desc) || "药香浮动，可按部位疗伤，亦可购金创药与解毒散。") + "</p>";
    if (hurt.length) {
      body += "<p class='party-card-sub'>当前伤处：" + hurt.map(function (k) {
        return PART_LABEL[k] + parts[k];
      }).join(" · ") + "</p>";
    } else {
      body += "<p class='party-card-sub'>五部位暂无积伤。</p>";
    }
    var choices = hurt.map(function (part) {
      var cost = 8 + (parts[part] || 0) * 4;
      return {
        label: "疗" + PART_LABEL[part] + "伤（" + cost + " 两）",
        tag: "部位",
        onClick: function () {
          if (!spendOrToast(cost, "药铺疗伤")) return;
          var next = Object.assign({}, currentParts());
          next[part] = 0;
          var s = state();
          var battle = s.battle ? JSON.parse(JSON.stringify(s.battle)) : null;
          if (battle && battle.left) {
            battle.left.parts = Object.assign({}, battle.left.parts || {}, next);
          }
          window.GameState.set({
            parts: next,
            battle: battle || s.battle,
            outerHp: Math.min(s.outerMax || 100, (s.outerHp || 0) + 10)
          });
          toast(PART_LABEL[part] + "部伤势已敷药包扎");
        }
      };
    });
    choices.push({
      label: "购金创药（8 两）",
      tag: "丹药",
      onClick: function () {
        if (!spendOrToast(8, "购金创药")) return;
        window.GameState.addItem(JINCHUANG_ID, 1);
        toast("购得「" + itemName(JINCHUANG_ID) + "」");
      }
    });
    choices.push({
      label: "购解毒散（10 两）",
      tag: "丹药",
      onClick: function () {
        if (!spendOrToast(10, "购解毒散")) return;
        window.GameState.addItem(ANTIDOTE_ID, 1);
        toast("购得解毒散");
      }
    });
    openModal({
      badge: "药铺",
      title: title,
      body: body,
      choices: choices
    });
  }

  function marketModal(poi, bldg) {
    var title = (bldg && bldg.name) || "商行";
    openModal({
      badge: /黑市/.test(title) ? "黑市" : "商行",
      title: title,
      body: "<p>" + esc((bldg && bldg.desc) || "柜上摆着干粮与制式兵器，皆以银两交易。") + "</p>",
      choices: [
        {
          label: "购军中干粮（3 两）",
          tag: "干粮",
          onClick: function () {
            if (!spendOrToast(3, "商行干粮")) return;
            window.GameState.addItem(FOOD_ID, 2);
            toast("购得干粮两份");
          }
        },
        {
          label: "购江湖制式长剑（36 两）",
          tag: "中兵",
          onClick: function () {
            if (!spendOrToast(36, "商行兵器")) return;
            window.GameState.addItem(SWORD_ID, 1);
            toast("购得江湖制式长剑");
          }
        },
        {
          label: "购江湖制式长刀（36 两）",
          tag: "短兵",
          onClick: function () {
            if (!spendOrToast(36, "商行兵器")) return;
            window.GameState.addItem(BLADE_ID, 1);
            toast("购得江湖制式长刀");
          }
        },
        {
          label: "购少林棍棒（32 两）",
          tag: "中兵",
          onClick: function () {
            if (!spendOrToast(32, "商行兵器")) return;
            window.GameState.addItem(STAFF_ID, 1);
            toast("购得少林棍棒");
          }
        }
      ]
    });
  }

  function questBossModal(poi, bldg) {
    var s = state();
    var quest = s.activeQuest;
    var meta = (quest && QUEST_BOSSES[quest.id]) || {};
    var bossName = meta.bossName || "任务目标";
    openModal({
      badge: "敕令",
      title: (bldg && bldg.name) || bossName,
      body: "<p>此地正是六道敕令所指。当前目标首领：<strong>" + esc(bossName) + "</strong>。</p><p class='party-card-sub'>" +
        esc((quest && quest.title) || "") + " · " + esc((poi && poi.name) || "") + "</p>",
      choices: [
        {
          label: "发起太吾首领战",
          tag: "战斗",
          onClick: function () {
            startCampaignFight({
              figures: ((bldg && bldg.key_figures) || []).concat((poi && poi.key_figures) || []),
              boss: true,
              foeName: bossName,
              missionContext: {
                type: "quest_boss",
                questId: quest && quest.id,
                poiId: poi && poi.id,
                buildingId: bldg && bldg.id,
                bossName: bossName
              }
            });
          }
        },
        { label: "再作准备", tag: "离开", onClick: function () {} }
      ]
    });
  }

  function exploreModal(poi, bldg) {
    var figs = (bldg && bldg.key_figures && bldg.key_figures.length) ? bldg.key_figures : ((poi && poi.key_figures) || []);
    openModal({
      badge: "城内",
      title: (bldg && bldg.name) || ((poi && poi.name) || "探查"),
      body: "<p>" + esc((bldg && bldg.desc) || "城中一处可探之地。") + "</p>",
      choices: [
        {
          label: "打探情报",
          tag: "+善功",
          onClick: function () {
            window.GameState.addMerit(28, "打探情报");
            toast("探得一则江湖消息");
          }
        },
        {
          label: "休整调息",
          tag: "2 时辰",
          onClick: function () {
            var s = state();
            window.GameState.set({
              outerHp: Math.min(s.outerMax || 100, (s.outerHp || 0) + 18),
              innerHp: Math.min(s.innerMax || 100, (s.innerHp || 0) + 18)
            });
            if (window.GameFX) window.GameFX.play("guard", { text: "调息" });
            passTime(2, "meditation");
            toast("稍作休整，气血回升");
          }
        },
        {
          label: "切磋演武",
          tag: "战斗",
          onClick: function () {
            var s = state();
            goBattle({
              mode: "free",
              leftId: s.protagonistId,
              rightId: pickFoeId(figs, false)
            });
          }
        }
      ]
    });
  }

  function openServiceModal(serviceType, poi, bldg) {
    var type = serviceType || classifyService(poi, bldg);
    if (type === "inn") return innModal(poi, bldg);
    if (type === "pharmacy") return pharmacyModal(poi, bldg);
    if (type === "market") return marketModal(poi, bldg);
    if (type === "quest_boss") return questBossModal(poi, bldg);
    return exploreModal(poi, bldg);
  }

  window.GameEvents = {
    QUEST_BOSSES: QUEST_BOSSES,
    FOOD_ID: FOOD_ID,
    rollRoadEncounter: rollRoadEncounter,
    presentRoadEncounter: presentRoadEncounter,
    presentSamsara: presentSamsara,
    openServiceModal: openServiceModal,
    classifyService: classifyService,
    safetyBand: safetyBand,
    pickFoeId: pickFoeId
  };
})();
