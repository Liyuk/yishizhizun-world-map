(function () {
  "use strict";
  var _r1FallbackSeed = (Date.now() ^ 0x5f3759df) >>> 0;
  function _rngNext() {
    if (typeof window !== "undefined" && window.EngineCore && window.EngineCore.rng) return window.EngineCore.rng.next();
    _r1FallbackSeed = (Math.imul(_r1FallbackSeed, 1664525) + 1013904223) >>> 0;
    return _r1FallbackSeed / 4294967296;
  }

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
    m_changle_01: { buildingId: "cl_feiyan", bossName: "飞雁湖伏兵", hint: "飞雁湖水榭" },
    m_vol3_02: { poiId: "poi_xijiange", bossName: "洗剑阁执剑长老", hint: "试剑演武台" },
    m_vol3_03: { poiId: "poi_changle", bossName: "罗教外景密使", hint: "北周长乐/陪京" },
    m_vol3_04: { poiId: "poi_xueshan", bossName: "雪山魔宗护法 · 巴图尔", hint: "大雪山九古墓" },
    m_vol4_01: { poiId: "poi_wangchaoshi", bossName: "东海悍寇头目", hint: "望潮石/东海剑庄" },
    m_vol4_02: { poiId: "poi_haiyan", bossName: "海眼妖圣残卫", hint: "东海海眼妖皇殿" },
    m_vol4_03: { poiId: "poi_xueyijiao", bossName: "血衣教宗师 · 血手罗刹", hint: "荒荡山血衣教" },
    m_vol4_04: { poiId: "poi_zhenwu", bossName: "神话黑衣宗师", hint: "华洲真武派" },
    m_vol5_02: { poiId: "poi_jingangsi", bossName: "金刚寺密宗法王", hint: "金顶法王殿" },
    m_vol5_03: { poiId: "poi_lingshan_ruin", bossName: "阿难魔念化身", hint: "西极灵山遗迹" },
    m_vol5_04: { poiId: "poi_yuxugong", bossName: "魔佛阿难 · 因果投影", hint: "昆仑玄冰灵池" },
    m_vol6_02: { poiId: "poi_mw_hub", bossName: "宙光截道使", hint: "彼岸星海总枢" },
    m_vol6_03: { poiId: "poi_changle", bossName: "妖圣魔尊联手化身", hint: "长乐封天台" },
    m_vol7_01: { poiId: "poi_u_xuehai", bossName: "九幽血海魔尊", hint: "九幽血海" },
    m_vol7_02: { poiId: "poi_u_redmt", bossName: "白莲无生法相", hint: "赤色山脉/真空家乡" },
    m_vol7_03: { poiId: "poi_h_nantianmen", bossName: "太古天庭劫煞", hint: "南天门残骸/瑶池" },
    m_vol8_02: { poiId: "poi_u_origin", bossName: "魔佛阿难 · 终局法身", hint: "生死原点/建木" }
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
    var r = _rngNext() * total;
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
    var reg = (poi && poi.region_id) || "";
    var placeName = (poi && poi.name) || "前路";
    if (reg === "underworld_jiuyou" || reg === "sw_jiuyou_mochao") {
      var uKind = weightedPick([{ id: "peace", w: 44 }, { id: "jiuyou_miasma", w: 35 }, { id: "jiuyou_demon", w: 21 }]);
      var uCat = {
        peace: { kind: "peace", title: "幽冥潜行", body: "你收敛生人气息，悄然穿过血雾煞气，抵达「" + placeName + "」。" },
        jiuyou_miasma: { kind: "jiuyou_miasma", title: "九幽煞潮", body: "赤黑煞气如潮涌来，侵蚀心神与真气，须以护体功法或灵丹抵御。" },
        jiuyou_demon: { kind: "jiuyou_demon", title: "九幽巡魔", body: "数尊浑身缠绕黑火的九幽巡魔察觉生人气息，嘶吼着扑杀而来！" }
      };
      var uEnc = Object.assign({}, uCat[uKind] || uCat.peace, { safety: band, poiId: poi && poi.id, poiName: placeName });
      return uEnc;
    }
    if (reg === "heaven_nine_layers" || reg === "sw_xiyou_tianting") {
      var tKind = weightedPick([{ id: "peace", w: 48 }, { id: "heaven_relic", w: 35 }, { id: "heaven_thunder", w: 17 }]);
      var tCat = {
        peace: { kind: "peace", title: "云海残墟", body: "踏过崩塌的仙阶云海，古天庭威压犹存，你安然抵达「" + placeName + "」。" },
        heaven_relic: { kind: "heaven_relic", title: "太古残碑", body: "断壁云海间浮现半截刻满先天道纹的天庭残碑，观之隐有悟道契机。" },
        heaven_thunder: { kind: "heaven_thunder", title: "天庭劫雷", body: "残破阵禁骤然引动紫霄劫雷，一道太古天兵残影持戟拦路！" }
      };
      return Object.assign({}, tCat[tKind] || tCat.peace, { safety: band, poiId: poi && poi.id, poiName: placeName });
    }
    if (reg === "multiverse_samsara" || reg === "multiverse_earth" || reg === "multiverse_worlds" || reg === "multiverse_dungeons") {
      return { kind: "peace", title: "诸天渡界", body: "光柱流转、时空瞬息变换，你稳稳落足于「" + placeName + "」。", safety: "安全", poiId: poi && poi.id, poiName: placeName };
    }
    if (reg === "zone_east_sea") {
      var eKind = weightedPick([{ id: "peace", w: 62 }, { id: "sea_pirate", w: 14 }, { id: "sea_mist", w: 30 }]);
      var eCat = {
        peace: { kind: "peace", title: "海风顺航", body: "沧海碧波万里，舟船乘风破浪抵达「" + placeName + "」。" },
        sea_pirate: { kind: "sea_pirate", title: "东海悍寇", body: "几艘挂着黑帆的快船自礁石后包抄而来，东海悍寇呼喝着要截船夺宝！" },
        sea_mist: { kind: "sea_mist", title: "仙山海雾", body: "海面忽起灵雾，隐约有海外古修遗留的阵纹浮沉，可借机静心调息。" }
      };
      return Object.assign({}, eCat[eKind] || eCat.peace, { safety: band, poiId: poi && poi.id, poiName: placeName });
    }
    if (reg === "zone_steppe") {
      var stKind = weightedPick([{ id: "peace", w: 62 }, { id: "steppe_rider", w: 15 }, { id: "hanhai_caravan", w: 28 }]);
      var stCat = {
        peace: { kind: "peace", title: "苍茫牧道", body: "风吹草低，远天孤鹰盘旋，你顺畅抵达「" + placeName + "」。" },
        steppe_rider: { kind: "steppe_rider", title: "草原狼骑", body: "草坡后驰出一队弯弓持刀的草原狼骑，喝问来者何人！" },
        hanhai_caravan: { kind: "hanhai_caravan", title: "塞外商队", body: "一支往来北周与金帐的塞外商队邀你顺路护行，愿付赏银。" }
      };
      return Object.assign({}, stCat[stKind] || stCat.peace, { safety: band, poiId: poi && poi.id, poiName: placeName });
    }
    if (reg === "zone_south_wildlands") {
      var swKind = weightedPick([{ id: "peace", w: 62 }, { id: "south_miasma", w: 22 }, { id: "south_cultist", w: 20 }]);
      var swCat = {
        peace: { kind: "peace", title: "十万山径", body: "古藤遮天、猿啼空谷，你沿山民秘径抵达「" + placeName + "」。" },
        south_miasma: { kind: "south_miasma", title: "南荒毒瘴", body: "山谷升起五彩毒瘴，须运转真气护住心脉方能穿行。" },
        south_cultist: { kind: "south_cultist", title: "血衣探子", body: "密林中闪出数名身披血衣的魔道探子，二话不说便出手拦截！" }
      };
      return Object.assign({}, swCat[swKind] || swCat.peace, { safety: band, poiId: poi && poi.id, poiName: placeName });
    }
    if (isHanhai) {
      var hTable = [
        { id: "peace", w: 33 },
        { id: "hanhai_sandstorm", w: 20 },
        { id: "hanhai_caravan", w: 20 },
        { id: "hanhai_oasis", w: 16 },
        { id: "hanhai_raider", w: 11 }
      ];
      var hKind = weightedPick(window.GameWeather ? window.GameWeather.adjustEncounterTable(hTable, null, poi) : hTable);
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
        { id: "peace", w: 31 },
        { id: "bandit", w: 24 },
        { id: "cave", w: 15 },
        { id: "hero", w: 15 },
        { id: "merchant", w: 15 }
      ];
    } else {
      table = [
        { id: "peace", w: 50 },
        { id: "merchant", w: 15 },
        { id: "hero", w: 15 },
        { id: "cave", w: 10 },
        { id: "bandit", w: 10 }
      ];
    }
    var kind = weightedPick(window.GameWeather ? window.GameWeather.adjustEncounterTable(table, null, poi) : table);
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
    jiuyou_miasma: [
      { label: "运转护体真气硬抗煞潮（得善功感悟）", tag: "善功 +35", effects: [effect("merit", 35), say("以护体真气震散九幽煞潮，心境反有所进，善功 +35")] },
      { label: "借地形绕开煞眼", tag: "安全通行", effects: [effect("advanceShichen", 1), say("绕行避开九幽煞眼，耗费 1 时辰安然通过")] }
    ],
    jiuyou_demon: [
      { label: "正面斩杀九幽巡魔", tag: "实战", effects: [effect("startBattle", ({ poi }) => ({
        mode: "campaign", encounter: true, poiId: poi?.id, foeName: "九幽巡魔",
        right: { name: "九幽巡魔", realm: state().realm || "造化", weaponKind: "blade", sparScale: 0.88 },
        missionContext: { type: "road", kind: "jiuyou_demon", poiId: poi?.id }
      }))] },
      { label: "收敛气息隐遁脱身", tag: "身法避战", effects: [effect("advanceShichen", 1), say("你隐去生人气息，甩开了九幽巡魔")] }
    ],
    heaven_relic: [
      { label: "静心参悟太古残碑道纹", tag: "善功 +45 · 回内息", effects: [effect("merit", 45), effect("heal", 30), say("参悟残碑先天道纹，内息流转圆融，善功 +45")] },
      { label: "敬而远之继续前行", tag: "平安通过", effects: [say("收摄心神，继续踏云前行")] }
    ],
    heaven_thunder: [
      { label: "迎战太古天兵残影", tag: "实战", effects: [effect("startBattle", ({ poi }) => ({
        mode: "campaign", encounter: true, poiId: poi?.id, foeName: "太古天兵残影",
        right: { name: "太古天兵残影", realm: state().realm || "造化", weaponKind: "staff", sparScale: 0.88 },
        missionContext: { type: "road", kind: "heaven_thunder", poiId: poi?.id }
      }))] },
      { label: "借云海阵隙避开雷区", tag: "1 时辰", effects: [effect("advanceShichen", 1), say("顺阵隙避开劫雷，安然通行")] }
    ],
    sea_pirate: [
      { label: "仗剑击溃东海悍寇", tag: "实战", effects: [effect("startBattle", ({ poi }) => ({
        mode: "campaign", encounter: true, poiId: poi?.id, foeName: "东海悍寇",
        right: { name: "东海悍寇", realm: state().realm || "外景", weaponKind: "blade", sparScale: 0.88 },
        missionContext: { type: "road", kind: "sea_pirate", poiId: poi?.id }
      }))] },
      { label: "扬帆借海风甩开快船", tag: "1 时辰", effects: [effect("advanceShichen", 1), say("借东海季风甩开了黑帆快船")] }
    ],
    sea_mist: [
      { label: "于灵雾中打坐吐纳", tag: "回血内息 +35", effects: [effect("heal", 35), effect("merit", 18), say("借东海灵雾调息，气血内息大畅，善功 +18")] },
      { label: "稳舵驶离雾区", tag: "平安", effects: [say("辨明海星方位，顺利驶出迷雾")] }
    ],
    steppe_rider: [
      { label: "迎战挑衅的草原狼骑", tag: "实战", effects: [effect("startBattle", ({ poi }) => ({
        mode: "campaign", encounter: true, poiId: poi?.id, foeName: "草原狼骑首领",
        right: { name: "草原狼骑首领", realm: state().realm || "外景", weaponKind: "blade", sparScale: 0.88 },
        missionContext: { type: "road", kind: "steppe_rider", poiId: poi?.id }
      }))] },
      { label: "出示北周通商文牒错身而过", tag: "避战", effects: [effect("advanceShichen", 1), say("双方各自戒备，错身而去")] }
    ],
    south_miasma: [
      { label: "运功逼散毒瘴并采摘山药", tag: "银两 +24 · 善功 +15", effects: [effect("silver", 24), effect("merit", 15), say("以真气逼散毒瘴，顺手采得几株南荒灵草折银 24 两")] },
      { label: "绕行高坡避开瘴谷", tag: "1 时辰", effects: [effect("advanceShichen", 1), say("沿山脊绕开毒瘴谷地，安然通过")] }
    ],
    south_cultist: [
      { label: "斩除血衣教魔道探子", tag: "实战", effects: [effect("startBattle", ({ poi }) => ({
        mode: "campaign", encounter: true, poiId: poi?.id, foeName: "血衣教探子",
        right: { name: "血衣教探子", realm: state().realm || "外景", weaponKind: "sword", sparScale: 0.88 },
        missionContext: { type: "road", kind: "south_cultist", poiId: poi?.id }
      }))] },
      { label: "借古林密藤隐匿行迹", tag: "避战", effects: [effect("advanceShichen", 1), say("借密林地形脱身，未与血衣教纠缠")] }
    ],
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
        if (_rngNext() >= 0.55) return [
          effect("heal", { healOuter: -10, healInner: -8, nonlethal: true }), say("触动机关，内外伤齐至")
        ];
        const merit = 24 + Math.floor(_rngNext() * 20);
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
      id: "road:" + kind, trigger: "road", choices: (ctx) => choices.concat(window.GameTaiko && window.GameTaiko.getRoadChoicesFor ? window.GameTaiko.getRoadChoicesFor(kind, ctx) : []), 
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
    if (window.GameRelations && window.GameRelations.interceptRoadEncounter && window.GameRelations.interceptRoadEncounter(poi, () => _presentRoadEncounterCore(encounter, poi, roadType))) {
      return encounter;
    }
    return _presentRoadEncounterCore(encounter, poi, roadType);
  }
  function _presentRoadEncounterCore(encounter, poi, roadType) {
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
      ].concat(window.GameServices && window.GameServices.regionMapChoice
        ? window.GameServices.regionMapChoice(poi, function () { innModal(poi, bldg); }, false)
        : []).concat(window.GameRankingsUI && window.GameRankingsUI.gazetteChoice
        ? window.GameRankingsUI.gazetteChoice(function () { innModal(poi, bldg); })
        : [])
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
