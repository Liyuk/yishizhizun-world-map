(function () {
  "use strict";

  var engine = window.GameEventEngine;
  var FOOD_ID = engine.FOOD_ID;
  var JINCHUANG_ID = "medicine:普通疗伤丹药";
  var ANTIDOTE_ID = "medicine:解药（悲酥清风等）";
  var SWORD_ID = "wp_ex_068";
  var BLADE_ID = "wp_ex_069";
  var STAFF_ID = "wp_ex_074";

  var QUEST_BOSSES = {
    m_shaolin_01: { buildingId: "sl_cave", bossName: "邪派细作", hint: "后山禁地" },
    m_maoling_01: { buildingId: "ml_baigu", bossName: "邪修渡船主", hint: "白骨教暗宅" },
    m_shendu_01: { buildingId: "sd_antai", bossName: "东市密使", hint: "安泰楼" },
    m_hanhai_02: { poiId: "poi_luorihai", bossName: "赤沙马贼首领" },
    m_hanhai_03: { poiId: "poi_yuhai", buildingId: "yh_island", bossName: "魔门暗桩首领" },
    m_hanhai_04: { poiId: "poi_yuhai", buildingId: "yh_lvzhou", bossName: "黑沙教护法 · 沙罗陀" },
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
    var isHanhai = poi && (poi.region_id === "zone_hanhai" || poi.region_id === "zone_gezhou_hexi" || /瀚海|鱼海|玉门|落日海|金裟|贪汗|流沙|车裂|播密/.test(poi.name || ""));
    var band = safetyBand(safety || (poi && poi.zone_safety));
    if (isHanhai) {
      var hTable = [
        { id: "peace", w: 28 },
        { id: "hanhai_sandstorm", w: 20 },
        { id: "hanhai_caravan", w: 20 },
        { id: "hanhai_oasis", w: 16 },
        { id: "hanhai_raider", w: 16 }
      ];
      var hKind = weightedPick(hTable);
      var hPlace = (poi && poi.name) || "瀚海沙道";
      var hCat = {
        peace: { kind: "peace", title: "大漠安行", body: "风沙暂歇，驼铃悠远，你平安抵达「" + hPlace + "」。" },
        hanhai_sandstorm: { kind: "hanhai_sandstorm", title: "沙暴避风", body: "黄沙蔽日，黑风卷地而来！前往「" + hPlace + "」的沙道瞬间能见度不足三步。" },
        hanhai_caravan: { kind: "hanhai_caravan", title: "驼队护镖", body: "一支满载西域药材与香料的胡商驼队正结阵前行，领队抱拳邀你顺路护行一程。" },
        hanhai_oasis: { kind: "hanhai_oasis", title: "绿洲寻泉", body: "连绵沙丘之后忽现一片胡杨清泉，泉畔隐约立着半截残破古碑。" },
        hanhai_raider: { kind: "hanhai_raider", title: "马贼截道", body: "沙梁两侧蹄声如雷，一伙手持弯刀的瀚海马贼策马包抄而来，喝令留下银两与干粮！" }
      };
      var hEnc = hCat[hKind] || hCat.peace;
      hEnc.safety = band;
      hEnc.poiId = poi && poi.id;
      hEnc.poiName = hPlace;
      return hEnc;
    }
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

  const effect = (type, value) => ({ type, value });
  const say = value => effect("toast", value);
  const buy = (label, tag, silver, id) => ({
    label, tag, cost: { silver }, effects: [{ type: "addItem", id }, say("购得" + itemName(id))]
  });

  const roadChoices = {
    peace: [],
    bandit: [
      { label: "拔刀迎战", tag: "战斗", effects: [effect("startBattle", ({ poi }) => ({
        mode: "campaign", encounter: true, poiId: poi?.id, foeName: "截道山匪",
        rightId: pickFoeId(window.GameMap.resolveCanonResidents(poi), true),
        missionContext: { type: "road", kind: "bandit", poiId: poi?.id }
      }))] },
      { label: "破财消灾", tag: "银两", cost: ({ encounter }) => ({
        silver: encounter.safety === "危险" ? 18 : 10
      }), effects: [say("山匪收了银子，让开道路")] },
      { label: "且战且退", tag: "气血", effects: [
        effect("heal", { healOuter: -12, nonlethal: true }), say("且战且退，外伤加重")
      ] }
    ],
    merchant: [
      buy("购金创药（8 两）", "药铺", 8, JINCHUANG_ID),
      buy("购军中干粮（3 两）", "干粮", 3, FOOD_ID),
      { label: "拱手作别", tag: "离开" }
    ],
    cave: [
      { label: "入洞探查", tag: "机缘", effects: () => {
        if (Math.random() >= 0.55) return [
          effect("heal", { healOuter: -10, healInner: -8, nonlethal: true }), say("触动机关，内外伤齐至")
        ];
        const merit = 24 + Math.floor(Math.random() * 20);
        return [effect("merit", merit), say("残碑悟得一缕真意，善功 +" + merit)];
      } },
      { label: "绕道而行", tag: "离开" }
    ],
    hero: [
      { label: "抱拳切磋", tag: "演武", effects: [effect("startBattle", ({ poi }) => ({
        mode: "free", poiId: poi?.id, rightId: pickFoeId(window.GameMap.resolveCanonResidents(poi), false)
      }))] },
      { label: "问路讨教", tag: "情报", effects: [effect("merit", 12), say("豪侠指点前路，善功 +12")] }
    ],
    hanhai_sandstorm: [
      { label: "寻红砂岩洞避风（稳妥）", tag: "1 时辰", effects: [
        effect("advanceShichen", 1), say("躲入避风岩洞待风沙过去，安然无恙")
      ] },
      { label: "运起护体真气逆风强渡", tag: "历练", effects: [
        effect("heal", { healOuter: -8, nonlethal: true }), effect("merit", 22), say("顶风破沙强渡成功，筋骨与护体皆有精进，善功 +22")
      ] }
    ],
    hanhai_caravan: [
      { label: "顺路护送驼队一程", tag: "+36 两 · 干粮×2", effects: [
        { type: "silver", value: 36 }, { type: "addItem", id: FOOD_ID, qty: 2 },
        say("护送胡商驼队平安出沙谷，获酬银 36 两、干粮 ×2")
      ] },
      buy("市价补购军中干粮（3 两）", "干粮", 3, FOOD_ID),
      { label: "拱手互道珍重", tag: "离开" }
    ],
    hanhai_oasis: [
      { label: "畅饮清泉并灌满水囊干粮", tag: "回血 + 干粮×2", effects: [
        effect("heal", { healOuter: 35, healInner: 35 }), { type: "addItem", id: FOOD_ID, qty: 2 },
        say("清泉润肺，气血内息大复，顺手补齐干粮 ×2")
      ] },
      { label: "参悟泉畔瀚海残碑", tag: "+24 善功", effects: [
        effect("merit", 24), say("从残碑刻痕中悟得一缕大漠刀意，善功 +24")
      ] }
    ],
    hanhai_raider: [
      { label: "拔兵迎战瀚海马贼", tag: "实战", effects: [effect("startBattle", ({ poi }) => ({
        mode: "campaign", encounter: true, poiId: poi?.id, foeName: "瀚海马贼",
        right: { name: "瀚海马贼", realm: "蓄气", weaponKind: "blade", sparScale: 0.92 },
        missionContext: { type: "road", kind: "hanhai_raider", poiId: poi?.id }
      }))] },
      { label: "掷银脱身（16 两）", tag: "银两", cost: { silver: 16 }, effects: [say("抛下银两趁乱策马冲出包围")] },
      { label: "借沙丘地势甩开追兵", tag: "轻伤", effects: [
        effect("heal", { healOuter: -10, nonlethal: true }), say("借流沙坡甩开马贼，擦伤皮肉")
      ] }
    ]
  };

  Object.entries(roadChoices).forEach(([kind, choices]) => {
    const duration = kind === "cave" ? 2 : 1;
    engine.register({
      id: "road:" + kind, trigger: "road", choices,
      effects: kind === "peace" ? [say(({ encounter }) => encounter.body)] :
        [{ type: "advanceShichen", value: duration, reason: "encounter" }],
      dialog: kind === "peace" ? null : ({ encounter }) => ({
        badge: "路遇", title: encounter.title,
        body: "<p>" + esc(encounter.body) + "</p><p class='party-card-sub'>地界安危：" +
          esc(encounter.safety) + " · 耗时 " + window.GameCalendar.formatDuration(duration) + "</p>"
      })
    });
  });

  function presentRoadEncounter(encounter, poi, roadType) {
    if (!encounter) return;
    const context = { encounter, poi, roadType };
    const event = engine.evaluate(context, "road").find(entry => entry.id === "road:" + encounter.kind);
    if (event) engine.present(event.id, context);
    return encounter;
  }

  function classifyService(poi, bldg) {
    var s = state();
    var quest = s.activeQuest;
    var boss = quest && QUEST_BOSSES[quest.id];
    var name = ((bldg && bldg.name) || "") + " " + ((poi && poi.name) || "");
    var services = ((poi && poi.services) || []).join(" ");
    if (quest && quest.bossName && poi && quest.poiId === poi.id) {
      if (boss && bldg && bldg.id === boss.buildingId) return "quest_boss";
      if (/首领|总坛|暗宅|禁地|伏兵|细作|溶洞|祭坛/.test(name)) return "quest_boss";
    }
    if (poi?.has_interior && poi.category === "sect") return "explore";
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
        if (window.GameTrade && !window.GameTrade.checkFit(JINCHUANG_ID, 1)) return;
        if (!spendOrToast(8, "购金创药")) return;
        window.GameState.addItem(JINCHUANG_ID, 1);
        toast("购得「" + itemName(JINCHUANG_ID) + "」");
      }
    });
    choices.push({
      label: "购解毒散（10 两）",
      tag: "丹药",
      onClick: function () {
        if (window.GameTrade && !window.GameTrade.checkFit(ANTIDOTE_ID, 1)) return;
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
            if (window.GameTrade && !window.GameTrade.checkFit(FOOD_ID, 2)) return;
            if (!spendOrToast(3, "商行干粮")) return;
            window.GameState.addItem(FOOD_ID, 2);
            toast("购得干粮两份");
          }
        },
        {
          label: "购江湖制式长剑（36 两）",
          tag: "中兵",
          onClick: function () {
            if (window.GameTrade && !window.GameTrade.checkFit(SWORD_ID, 1)) return;
            if (!spendOrToast(36, "商行兵器")) return;
            window.GameState.addItem(SWORD_ID, 1);
            toast("购得江湖制式长剑");
          }
        },
        {
          label: "购江湖制式长刀（36 两）",
          tag: "短兵",
          onClick: function () {
            if (window.GameTrade && !window.GameTrade.checkFit(BLADE_ID, 1)) return;
            if (!spendOrToast(36, "商行兵器")) return;
            window.GameState.addItem(BLADE_ID, 1);
            toast("购得江湖制式长刀");
          }
        },
        {
          label: "购少林棍棒（32 两）",
          tag: "中兵",
          onClick: function () {
            if (window.GameTrade && !window.GameTrade.checkFit(STAFF_ID, 1)) return;
            if (!spendOrToast(32, "商行兵器")) return;
            window.GameState.addItem(STAFF_ID, 1);
            toast("购得少林棍棒");
          }
        }
      ]
    });
  }

  engine.register({
    id: "building:quest", trigger: "building",
    dialog: ({ poi, bldg, quest, bossName }) => ({
      badge: "敕令", title: bldg?.name || bossName,
      body: "<p>当前目标首领：<strong>" + esc(bossName) + "</strong></p><p>" +
        esc(quest.title) + " · " + esc(poi?.name) + "</p>"
    }),
    choices: [
      { label: "迎战强敌", tag: "战斗", effects: [effect("startBattle", ({ poi, bldg, quest, bossName }) => ({
        mode: "campaign", encounter: true, boss: true, poiId: poi.id, foeName: bossName,
        rightId: pickFoeId(window.GameMap.resolveCanonResidents(poi), true),
        missionContext: { type: "quest_boss", questId: quest.id, poiId: poi.id, buildingId: bldg?.id, bossName }
      }))] },
      { label: "再作准备", tag: "离开" }
    ]
  });

  engine.register({
    id: "building:explore", trigger: "building",
    dialog: ({ poi, bldg }) => ({
      badge: "城内", title: bldg?.name || poi?.name || "探查",
      body: "<p>" + esc(bldg?.desc || "城中一处可探之地。") + "</p>"
    }),
    choices: [
      { label: "打探情报", tag: "+善功", effects: [effect("merit", 28), say("探得一则江湖消息")] },
      { label: "休整调息", tag: "2 时辰", effects: [
        effect("heal", { healOuter: 18, healInner: 18 }), effect("advanceShichen", 2), say("稍作休整，气血回升")
      ] },
      { label: "切磋演武", tag: "战斗", effects: [effect("startBattle", ({ poi, bldg }) => ({
        mode: "free", poiId: poi?.id, rightId: pickFoeId(window.GameMap.resolveCanonResidents(poi), false)
      }))] }
    ]
  });

  function questBossModal(poi, bldg) {
    const quest = state().activeQuest;
    if (!quest || quest.poiId !== poi.id) return;
    engine.present("building:quest", { poi, bldg, quest, bossName: quest.bossName || QUEST_BOSSES[quest.id]?.bossName || "任务目标" });
  }

  function exploreModal(poi, bldg) {
    engine.present("building:explore", { poi, bldg });
  }

  function openServiceModal(serviceType, poi, bldg) {
    if (poi?.id !== state().currentPoiId) return;
    if (bldg) bldg = { ...bldg, desc: window.GameMap.cleanDescription(bldg.desc) };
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
