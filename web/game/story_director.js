/* Auto-synced with data/game_scenarios.json */
(function () {
  "use strict";

  var DATA = {
  "version": 1,
  "defaultScenarioId": "reincarnator",
  "maxPartySize": 4,
  "scenarios": [
    {
      "id": "reincarnator",
      "title": "轮回者 · 自由入世",
      "badge": "默认剧本",
      "subtitle": "自定名姓 · 抽取四枚先天命格 · 初入少林后可结伴共闯江湖",
      "desc": "以六道同队轮回者身份落足真实界，可自由择定名姓、立绘、启程据点与四枚先天命格，随主线推进结识孟奇、江芷微、阮玉书、齐正言等人并肩历练。",
      "locked": false,
      "defaultSpawnPoiId": "poi_shaolin",
      "defaultTimelineMode": "main_shaolin"
    },
    {
      "id": "mengqi",
      "title": "孟奇剧本 · 原著主线",
      "badge": "原著第一视角",
      "subtitle": "锁定真定（孟奇） · 少林出身 · 原著代表命格",
      "desc": "以少林杂役「真定（孟奇）」第一视角开局，锁定少林寺启程、戒刀根基与原著代表命格（禅武合一、刀骨天成、六道眷顾、玲珑心窍），循少林出山、西赴瀚海、神都人榜一路踏向诸天彼岸。",
      "locked": true,
      "protagonistId": "char_001",
      "name": "真定",
      "origin": "shaolin",
      "originLabel": "少林杂役 · 真定",
      "weapon": "刀",
      "portrait": "../assets/v6_bespoke/portraits/char_001.webp",
      "spawnPoiId": "poi_shaolin",
      "timelineMode": "main_shaolin",
      "attrs": {
        "gengu": 64,
        "bili": 62,
        "shenfa": 60,
        "zhenqi": 60,
        "wuxing": 72,
        "dingli": 66
      },
      "innateTraits": [
        "tr_shaolin_zen",
        "tr_blade_bone",
        "tr_samsara_blessed",
        "tr_exquisite_heart"
      ],
      "destinyTrait": "禅武合一",
      "starterNote": "已锁定原著主角「真定（孟奇）」：少林出身 · 戒刀 · 四枚原著代表命格。"
    }
  ],
  "storyStages": [
    {
      "stage": 0,
      "code": "prologue",
      "label": "初入江湖",
      "capRealm": "蓄气",
      "triggerDesc": "尚未开启卷一主线"
    },
    {
      "stage": 1,
      "code": "vol1_shaolin",
      "label": "卷一 · 少林初起",
      "capRealm": "蓄气",
      "triggerDesc": "进行少林出山主线（未通少林卷前锁蓄气）"
    },
    {
      "stage": 2,
      "code": "vol2_hanhai",
      "label": "卷二 · 西出瀚海",
      "capRealm": "开窍",
      "triggerDesc": "完成「蓄气圆满 · 拜别下山」（m_shaolin_05）"
    },
    {
      "stage": 3,
      "code": "vol3_shendu",
      "label": "卷三 · 神都人榜",
      "capRealm": "外景",
      "triggerDesc": "完成「瀚海古碑 · 沙罗陀决战」（m_hanhai_04）"
    },
    {
      "stage": 4,
      "code": "vol4_donghai",
      "label": "卷四 · 东海十万山",
      "capRealm": "外景",
      "triggerDesc": "完成「大雪山秘 · 仙迹元皇」（m_vol3_04）"
    },
    {
      "stage": 5,
      "code": "vol5_kunlun",
      "label": "卷五 · 昆仑玉虚",
      "capRealm": "法身",
      "triggerDesc": "完成「绝刀遗迹 · 半步破关」（m_vol4_04）"
    },
    {
      "stage": 6,
      "code": "vol6_legend",
      "label": "卷六 · 诸界唯一",
      "capRealm": "传说",
      "triggerDesc": "完成「诸果之因 · 法身圆满」（m_vol5_04）"
    },
    {
      "stage": 7,
      "code": "vol7_8_endgame",
      "label": "卷七至八 · 苦海彼岸",
      "capRealm": "造化",
      "triggerDesc": "完成「诸界唯一 · 传说登极」（m_vol6_03）"
    }
  ],
  "canonRealmProgression": {
    "孟奇": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "传说",
      "造化"
    ],
    "苏孟": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "传说",
      "造化"
    ],
    "真定": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "传说",
      "造化"
    ],
    "真慧": [
      "蓄气",
      "蓄气",
      "开窍",
      "开窍",
      "外景",
      "外景",
      "外景",
      "外景"
    ],
    "江芷微": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "传说",
      "造化"
    ],
    "阮玉书": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "传说",
      "传说"
    ],
    "齐正言": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "传说",
      "造化"
    ],
    "张远山": [
      "蓄气",
      "蓄气",
      "开窍",
      "开窍",
      "开窍",
      "开窍",
      "开窍",
      "开窍"
    ],
    "顾小桑": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "传说",
      "彼岸"
    ],
    "王载": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "法身",
      "法身"
    ],
    "清景": [
      "蓄气",
      "蓄气",
      "开窍",
      "开窍",
      "开窍",
      "开窍",
      "开窍",
      "开窍"
    ],
    "戚夏": [
      "蓄气",
      "蓄气",
      "开窍",
      "外景",
      "外景",
      "法身",
      "法身",
      "法身"
    ],
    "真明": [
      "开窍",
      "开窍",
      "开窍",
      "外景",
      "外景",
      "外景",
      "外景",
      "外景"
    ],
    "真量": [
      "开窍",
      "开窍",
      "开窍",
      "外景",
      "外景",
      "外景",
      "外景",
      "外景"
    ],
    "真常": [
      "开窍",
      "开窍",
      "开窍",
      "外景",
      "外景",
      "外景",
      "外景",
      "外景"
    ],
    "真永": [
      "外景",
      "外景",
      "外景",
      "外景",
      "外景",
      "外景",
      "外景",
      "外景"
    ],
    "空闻": [
      "外景",
      "外景",
      "外景",
      "法身",
      "法身",
      "法身",
      "法身",
      "法身"
    ],
    "玄悲": [
      "法身",
      "法身",
      "法身",
      "法身",
      "法身",
      "造化",
      "造化",
      "造化"
    ],
    "玄心": [
      "法身",
      "法身",
      "法身",
      "法身",
      "法身",
      "法身",
      "法身",
      "法身"
    ]
  },
  "stageFallbackCap": [
    "开窍",
    "外景",
    "外景",
    "法身",
    "法身",
    "传说",
    "造化",
    "彼岸"
  ],
  "questGuides": {
    "m_shaolin_00": {
      "poiId": "poi_shaolin",
      "poiName": "莲台山·少林寺",
      "buildingId": "sl_zayi",
      "buildingName": "大斋堂 / 客僧禅房 / 杂役院",
      "npc": "杂役院管事僧",
      "action": "先赴大斋堂领斋粮或客僧禅房歇息，再点「杂役院」报到领差事"
    },
    "m_shaolin_02": {
      "poiId": "poi_shaolin",
      "poiName": "莲台山·少林寺",
      "buildingId": "sl_yanwu",
      "buildingName": "演武大殿",
      "npc": "演武教习",
      "action": "点「演武大殿」同阶切磋胜 1 场，或在杂役院攒够 30 贡献后于演武大殿结清"
    },
    "m_shaolin_01": {
      "poiId": "poi_shaolin",
      "poiName": "莲台山·少林寺",
      "buildingId": "sl_cave",
      "buildingName": "后山禁地·阿难净土石门",
      "npc": "巡山戒律僧",
      "action": "点「后山禁地」或「戒律院」触发巡查，识破并击败混入寺中的「邪派细作」"
    },
    "m_shaolin_03": {
      "poiId": "poi_shaolin",
      "poiName": "莲台山·少林寺",
      "buildingId": "sl_luohan",
      "buildingName": "罗汉堂",
      "npc": "罗汉堂执事 · 真慧",
      "action": "点「罗汉堂」挑战罗汉阵考校获胜（或赴方丈院请空闻印证）"
    },
    "m_shaolin_04": {
      "poiId": "poi_shaolin",
      "poiName": "莲台山·少林寺",
      "buildingId": "sl_daxiong",
      "buildingName": "六道轮回广场 / 大雄宝殿",
      "npc": "六道轮回之主",
      "action": "点顶部「六道」接取并通关 1 次小世界试炼，或点「大雄宝殿」由佛光接引初试"
    },
    "m_shaolin_05": {
      "poiId": "poi_shaolin",
      "poiName": "莲台山·少林寺",
      "buildingId": "sl_fangzhang",
      "buildingName": "方丈院 / 少林山门",
      "npc": "少林方丈 · 空闻",
      "action": "点「方丈院」或「少林山门」辞别空闻领下山路引（可邀真慧同行），西赴瀚海"
    },
    "m_hanhai_01": {
      "poiId": "poi_yuhai",
      "poiName": "鱼海（小江东）",
      "buildingId": "yh_inn",
      "buildingName": "天海源驿站 / 玉门关",
      "npc": "驿站掌柜",
      "action": "大地图西行至「玉门关」或进「鱼海」点「天海源驿站 / 胡商驼队总集」打听西域风声"
    },
    "m_hanhai_02": {
      "poiId": "poi_luorihai",
      "poiName": "落日海（马匪哨）",
      "buildingId": "yh_pass",
      "buildingName": "落日海据点 / 鱼海北出贪汗哨关",
      "npc": "商队向导",
      "action": "大地图赴「落日海」或进鱼海点「北出贪汗哨关」，迎战并击败「赤沙马贼首领」"
    },
    "m_hanhai_03": {
      "poiId": "poi_yuhai",
      "poiName": "鱼海（小江东）",
      "buildingId": "yh_island",
      "buildingName": "鱼海湖心岛水榭 / 西域密宗客院",
      "npc": "潜伏密探",
      "action": "进「鱼海」点「鱼海湖心岛水榭」或「西域密宗客院」，探查并清除魔门暗桩"
    },
    "m_hanhai_04": {
      "poiId": "poi_yuhai",
      "poiName": "鱼海（小江东）",
      "buildingId": "yh_lvzhou",
      "buildingName": "城西绿洲清泉 / 贪汗秘境",
      "npc": "黑沙教护法 · 沙罗陀",
      "action": "赴「贪汗」或进鱼海点「城西绿洲清泉」，决战「沙罗陀」夺古碑后东赴神都"
    },
    "m_vol3_01": {
      "poiId": "poi_shendu",
      "poiName": "神都（大晋皇城）",
      "buildingId": "sd_gate",
      "buildingName": "望天门 / 六扇门总衙",
      "npc": "神都人榜执事",
      "action": "大地图东归「神都」，进城点「望天门」或「六扇门总衙」登人榜擂台初试锋芒"
    }
  },
  "originalQuests": {
    "m_shaolin_00": "同人原创引导 · 少林外院起居历练",
    "m_shaolin_01": "同人原创桥段 · 莲台细作巡查",
    "m_shaolin_02": "同人原创引导 · 外院杂役演武",
    "m_shaolin_03": "同人原创桥段 · 罗汉阵入门考校",
    "m_shaolin_04": "同人原创引导 · 六道初试接引",
    "m_shaolin_05": "同人原创过渡 · 辞别山门赴瀚海",
    "m_maoling_01": "同人原创支线 · 茂陵水巷邪修案",
    "m_shendu_01": "同人原创支线 · 东市密折暗流",
    "m_side_bandit_01": "同人原创支线 · 洛少官道清匪",
    "m_side_herb_01": "同人原创支线 · 莲台山采药除猿",
    "m_hanhai_02": "同人原创首领 · 赤沙马贼首领",
    "m_hanhai_03": "同人原创桥段 · 鱼海魔门暗桩",
    "m_hanhai_04": "同人原创首领 · 黑沙教护法沙罗陀",
    "m_hanhai_side_caravan": "同人原创支线 · 胡商失货追凶",
    "m_hanhai_side_gu": "同人原创支线 · 金裟古井邪修",
    "m_vol3_01": "同人原创桥段 · 神都人榜挑战者",
    "m_vol3_02": "同人原创桥段 · 洗剑阁执剑长老考校",
    "m_vol3_03": "同人原创首领 · 罗教外景密使",
    "m_vol3_04": "同人原创首领 · 雪山魔宗护法巴图尔",
    "m_vol3_side_guangling": "同人原创支线 · 广陵水榭白骨刺客",
    "m_vol3_side_chunyang": "同人原创支线 · 纯阳护法道人问剑",
    "m_vol4_01": "同人原创首领 · 东海悍寇头目",
    "m_vol4_02": "同人原创首领 · 海眼妖圣残卫",
    "m_vol4_03": "同人原创首领 · 血衣教宗师血手罗刹",
    "m_vol4_04": "同人原创首领 · 神话黑衣宗师",
    "m_vol4_side_langya": "同人原创支线 · 琅琊琴魔残影",
    "m_vol4_side_yuhuang": "同人原创支线 · 玉皇观劫丹邪道",
    "m_vol5_01": "同人原创首领 · 古井镇守傀儡",
    "m_vol5_02": "同人原创首领 · 金刚寺密宗法王",
    "m_vol5_side_lankesi": "同人原创支线 · 兰柯寺业火心魔",
    "m_vol6_01": "同人原创首领 · 虚空劫灵",
    "m_vol6_02": "同人原创首领 · 宙光截道使",
    "m_vol6_03": "同人原创桥段 · 妖圣魔尊联手化身",
    "m_vol6_side_fusang": "同人原创支线 · 扶桑炎妖将",
    "m_vol7_01": "同人原创首领 · 九幽血海魔尊",
    "m_vol7_02": "同人原创首领 · 白莲无生法相",
    "m_vol7_03": "同人原创首领 · 太古天庭劫煞",
    "m_vol7_side_dizang": "同人原创支线 · 幽冥蚀魂魔",
    "m_vol8_01": "同人原创首领 · 彼岸劫影",
    "sw_snow_temple": "同人原创六道残界 · 雪山古刹密宗妖僧",
    "sw_sword_tomb": "同人原创六道残界 · 剑冢魔影",
    "sw_goose_mist": "同人原创六道残界 · 飞雁湖夜雾邪修",
    "sw_asura_ruin": "同人原创六道残界 · 阿修罗残界战将",
    "sw_hanhai_ruin": "同人原创六道残界 · 血月沙魔",
    "sw_zhenwu_tomb": "同人原创六道残界 · 真武疑冢剑灵",
    "sw_juedao_ruins": "同人原创六道残界 · 绝刀残灵",
    "sw_lingshan_trial": "同人原创六道残界 · 灵山护法魔罗",
    "sw_fengshen_fragment": "同人原创六道残界 · 宙光剑煞",
    "sw_zhenkong_trial": "同人原创六道残界 · 真空劫主",
    "sw_zhixu_endgame": "同人原创六道残界 · 止虚宿命投影"
  },
  "longTermGoals": [
    {
      "id": "lt_realm_path",
      "title": "武道破境 · 六阶登临",
      "desc": "由蓄气起步，点亮窍穴、凝练法身、登临传说，直至直面苦海彼岸。",
      "worldName": "真实界 · 长期修行",
      "milestones": [
        "蓄气",
        "开窍",
        "外景",
        "法身",
        "传说",
        "造化",
        "彼岸"
      ]
    },
    {
      "id": "lt_sect_rank",
      "title": "门派阶位 · 步步高升",
      "desc": "在门派中积攒贡献、通过考校，由外院杂役晋升至达摩院核心弟子。",
      "worldName": "莲台山·少林寺 · 长期晋升",
      "poiId": "poi_shaolin",
      "targetRankIdx": 4
    },
    {
      "id": "lt_samsara_trials",
      "title": "六道轮回 · 诸天历练",
      "desc": "响应六道轮回之主征召，通关至少 3 处诸天小世界试炼，积攒善功兑换奇珍。",
      "worldName": "六道轮回广场 · 长期试炼",
      "targetCount": 3
    }
  ]
};

  var DEFAULT_SCENARIO_ID = DATA.defaultScenarioId || "reincarnator";
  var MAX_PARTY_SIZE = Number(DATA.maxPartySize) || 4;
  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];

  // Keep data/game_scenarios.json as runtime source of truth when reachable
  if (typeof module !== "undefined" && module.exports) {
    try {
      var fs = require("fs");
      var path = require("path");
      var p = path.resolve(__dirname, "../../data/game_scenarios.json");
      if (fs.existsSync(p)) {
        var parsed = JSON.parse(fs.readFileSync(p, "utf8"));
        if (parsed && Array.isArray(parsed.scenarios)) DATA = parsed;
      }
    } catch (_e) {}
  } else if (typeof fetch === "function") {
    try {
      fetch("../data/game_scenarios.json").then(function (r) {
        return r && r.ok ? r.json() : null;
      }).then(function (parsed) {
        if (parsed && Array.isArray(parsed.scenarios)) {
          DATA = parsed;
          normalizeScenarioCopy();
        }
      }).catch(function () {});
    } catch (_e) {}
  }

  function normalizeScenarioCopy() {
    (DATA.scenarios || []).forEach(function (sc) {
      if (sc && typeof sc.subtitle === "string" && sc.subtitle.indexOf("与孟奇小队共闯江湖") !== -1) {
        sc.subtitle = sc.subtitle.replace("与孟奇小队共闯江湖", "初入少林后可结伴共闯江湖");
      }
    });
  }
  normalizeScenarioCopy();

  function getScenarios() {
    return (DATA.scenarios || []).map(function (sc) { return Object.assign({}, sc); });
  }

  function getScenario(id) {
    var target = id || DEFAULT_SCENARIO_ID;
    var found = (DATA.scenarios || []).find(function (sc) { return sc.id === target; });
    return found ? Object.assign({}, found) : Object.assign({}, (DATA.scenarios || [])[0] || { id: DEFAULT_SCENARIO_ID, title: "轮回者 · 自由入世", locked: false });
  }

  function buildScenarioProfile(scenarioId, userOverrides) {
    var sc = getScenario(scenarioId);
    var ov = userOverrides || {};
    if (sc.id === "mengqi") {
      return {
        scenarioId: "mengqi",
        protagonistId: sc.protagonistId || "char_001",
        name: sc.name || "真定",
        origin: sc.origin || "shaolin",
        originLabel: sc.originLabel || "少林杂役 · 真定",
        weapon: sc.weapon || "刀",
        portrait: sc.portrait || "../assets/v6_bespoke/portraits/char_001.webp",
        spawnPoiId: sc.spawnPoiId || "poi_shaolin",
        currentPoiId: sc.spawnPoiId || "poi_shaolin",
        timelineMode: "main_shaolin",
        attrs: Object.assign({ gengu: 64, bili: 62, shenfa: 60, zhenqi: 60, wuxing: 72, dingli: 66 }, sc.attrs || {}),
        innateTraits: Array.isArray(sc.innateTraits) ? sc.innateTraits.slice() : ["tr_shaolin_zen", "tr_blade_bone", "tr_samsara_blessed", "tr_exquisite_heart"],
        destinyTrait: sc.destinyTrait || "禅武合一"
      };
    }
    return Object.assign({}, ov, {
      scenarioId: DEFAULT_SCENARIO_ID
    });
  }

  function realmRank(realm) {
    var text = String(realm || "");
    for (var i = REALM_ORDER.length - 1; i >= 0; i--) {
      if (text.indexOf(REALM_ORDER[i]) !== -1) return i;
    }
    if (/元始|道果/.test(text)) return 6;
    return 0;
  }

  // Strictly driven by player's main-story quest completion progress (Stage 0..7)
  function getStoryStage(state) {
    var s = state || (typeof window !== "undefined" && window.GameState ? window.GameState.get() : null) || {};
    var hist = s.missionHistory || {};
    var flags = s.storyFlags || {};
    if (hist.m_vol6_03 || flags["vol6:completed"] || hist.m_vol7_01 || hist.m_vol7_03 || hist.m_vol8_01) return 7;
    if (hist.m_vol5_04 || flags["vol5:completed"] || hist.m_vol6_01) return 6;
    if (hist.m_vol4_04 || flags["vol4:completed"] || hist.m_vol5_01) return 5;
    if (hist.m_vol3_04 || flags["vol3:completed"] || hist.m_vol4_01) return 4;
    if (hist.m_hanhai_04 || flags["hanhai:completed"] || hist.m_vol3_01) return 3;
    if (hist.m_shaolin_05 || flags["vol1:completed"] || hist.m_hanhai_01) return 2;
    if (hist.m_shaolin_00 || hist.m_shaolin_01 || hist.m_shaolin_02 || hist.m_shaolin_03 || hist.m_shaolin_04 ||
        (s.activeQuest && /^m_shaolin_/.test(s.activeQuest.id || "")) ||
        s.timelineMode === "main_shaolin" || s.scenarioId === "mengqi") {
      return 1;
    }
    return 0;
  }

  function getStoryStageInfo(state) {
    var stg = typeof state === "number" ? state : getStoryStage(state);
    var list = DATA.storyStages || [];
    return Object.assign({}, list[stg] || list[0] || { stage: stg, code: "stage_" + stg, label: "阶段 " + stg, capRealm: "蓄气" });
  }

  function getCanonRealmForStage(charOrName, stageOrState) {
    var stg = typeof stageOrState === "number" ? stageOrState : getStoryStage(stageOrState);
    if (stg < 0) stg = 0;
    if (stg > 7) stg = 7;
    var name = typeof charOrName === "string" ? charOrName : ((charOrName && charOrName.name) || "");
    var rawRealm = (typeof charOrName === "object" && charOrName && charOrName.realm) || "";
    var prog = DATA.canonRealmProgression || {};
    if (name && prog[name]) {
      return prog[name][stg] || prog[name][prog[name].length - 1];
    }
    var caps = DATA.stageFallbackCap || ["开窍", "外景", "外景", "法身", "法身", "传说", "造化", "彼岸"];
    var capRealm = caps[stg] || "外景";
    if (!rawRealm) return stg <= 1 ? "蓄气" : capRealm;
    return realmRank(rawRealm) > realmRank(capRealm) ? capRealm : rawRealm;
  }

  function getGuideForQuest(questOrId) {
    var id = typeof questOrId === "string" ? questOrId : (questOrId && questOrId.id);
    if (!id) return null;
    var g = (DATA.questGuides || {})[id];
    return g ? Object.assign({}, g) : null;
  }

  function formatGuideText(questOrId) {
    var g = getGuideForQuest(questOrId);
    if (!g) return "";
    return "前往【" + g.poiName + "】→【" + g.buildingName + "】→ 找「" + g.npc + "」：" + g.action;
  }

  function isOriginalQuest(questOrId) {
    if (questOrId && typeof questOrId === "object" && questOrId.isOriginal === true) return true;
    var id = typeof questOrId === "string" ? questOrId : (questOrId && questOrId.id);
    return !!(id && DATA.originalQuests && DATA.originalQuests[id]);
  }

  function getOriginalNote(questOrId) {
    if (questOrId && typeof questOrId === "object" && questOrId.originalNote) return questOrId.originalNote;
    var id = typeof questOrId === "string" ? questOrId : (questOrId && questOrId.id);
    return (id && DATA.originalQuests && DATA.originalQuests[id]) || "";
  }

  function getLongTermQuests(state) {
    var s = state || (typeof window !== "undefined" && window.GameState ? window.GameState.get() : null) || {};
    var gs = typeof window !== "undefined" ? window.GameState : null;
    var goals = DATA.longTermGoals || [];
    var hist = s.missionHistory || {};
    var rIdx = gs && gs.realmIndex ? gs.realmIndex(s.realm) : realmRank(s.realm);
    var sectRank = Number(s.sectRank) || 0;
    var swCount = Object.keys(hist).filter(function (k) { return k.indexOf("sw_") === 0; }).length;

    return goals.map(function (g) {
      var done = false;
      var progressText = "";
      var objective = g.desc;
      if (g.id === "lt_realm_path") {
        var nextRealm = REALM_ORDER[Math.min(REALM_ORDER.length - 1, rIdx + 1)];
        done = rIdx >= REALM_ORDER.length - 1;
        progressText = done ? "已登苦海彼岸" : ("当前：" + (s.realm || "蓄气") + " · 下一境：" + nextRealm);
        objective = done ? "已达成彼岸之境" : ("修炼功法与点亮窍穴，冲击「" + nextRealm + "」境（在「命格 · 功法突破」中破境）");
      } else if (g.id === "lt_sect_rank") {
        var targetRank = g.targetRankIdx || 4;
        var rankInfo = gs && gs.getSectRankInfo ? gs.getSectRankInfo() : null;
        done = sectRank >= targetRank;
        progressText = done ? "已位列门派核心" : ("当前阶位：" + (rankInfo ? rankInfo.current.name : ("阶位 " + sectRank)) + " · 贡献 " + (s.sectContrib || 0));
        objective = done ? "已登门派最高阶位" : ("于少林方丈院晋升阶位（下一阶：" + (rankInfo && rankInfo.next ? rankInfo.next.name : "更高阶位") + "）");
      } else if (g.id === "lt_samsara_trials") {
        var need = g.targetCount || 3;
        done = swCount >= need;
        progressText = done ? ("已通关 " + swCount + " 次小世界") : ("进度：" + swCount + " / " + need + " 处小世界");
        objective = "自顶部「六道」进入轮回广场，接取并通关诸天小世界敕令（" + swCount + "/" + need + "）";
      }
      return {
        id: g.id,
        category: "long_term",
        categoryLabel: "长期目标",
        title: g.title,
        desc: g.desc,
        objective: objective,
        worldName: g.worldName || "真实界 · 长期修行",
        poiId: g.poiId || null,
        poiName: g.worldName || "真实界",
        difficulty: "长期",
        meritReward: 0,
        silverReward: 0,
        status: done ? "completed" : "active",
        isPinned: false,
        isLongTerm: true,
        isOriginal: true,
        originalNote: "游戏系统长期成长目标",
        progressText: progressText
      };
    });
  }

  // Build crisp, zero-dead-end story progression actions for Shaolin L2 buildings & anchors
  function getShaolinStoryActions(poi, buildingOrAnchorId, state, helpers) {
    if (!poi || poi.id !== "poi_shaolin") return [];
    var s = state || (window.GameState && window.GameState.get()) || {};
    var hist = s.missionHistory || {};
    var flags = s.storyFlags || {};
    var bId = String(buildingOrAnchorId || "");
    var actions = [];
    var gm = window.GameMissions;
    var hud = window.GameHUD;
    var gs = window.GameState;
    if (!gm || !gs) return actions;

    // Step 1: m_shaolin_00 初入外院 · 熟习起居
    if (!hist.m_shaolin_00) {
      if (bId === "sl_living_shi" || bId === "sl_living_zhu") {
        var stepKey = bId === "sl_living_shi" ? "sl_intro_shi" : "sl_intro_zhu";
        if (!flags[stepKey]) {
          actions.push({
            label: bId === "sl_living_shi" ? "【主线】大斋堂领斋粮（初入外院 1/2）" : "【主线】禅房认领铺位（初入外院 1/2）",
            icon: "quest",
            tag: "卷一 · 引导",
            onClick: function () {
              if (bId === "sl_living_shi") gs.claimDailyRations();
              else gs.applyHeal({ healOuter: 9999, healInner: 9999, restoreBreath: 100 });
              var cur = gs.get();
              gs.set({ storyFlags: Object.assign({}, cur.storyFlags, { [stepKey]: true, sl_intro_living: true }) });
              if (hud) hud.toast("已熟习少林起居！下一步：点「杂役院」向管事僧报到。");
              if (helpers && helpers.reopen) helpers.reopen();
            }
          });
        }
      }
      if (bId === "sl_zayi") {
        actions.push({
          label: "【主线】向杂役院管事报到 · 领外院差事",
          icon: "quest",
          tag: "完成「初入外院」",
          onClick: function () {
            gs.addSectContrib(15, "外院报到");
            gm.completeRealQuest("m_shaolin_00", {
              summary: "你已熟习大斋堂与客僧禅房起居，在杂役院正式领得外院差牌与 15 点门派贡献。管事僧嘱你去「演武大殿」拆招练手，打好蓄气根基。",
              returnPoiId: "poi_shaolin"
            });
          }
        });
      }
    }

    // Step 2: m_shaolin_02 外院杂役 · 演武磨砺
    if (hist.m_shaolin_00 && !hist.m_shaolin_02) {
      var met02 = (Number(s.combatWins) || 0) >= 1 || (Number(s.sectContrib) || 0) >= 30;
      if (bId === "sl_yanwu" || bId === "sl_zayi") {
        if (met02) {
          actions.push({
            label: "【主线】向演武教习复命 · 结清「外院演武」",
            icon: "quest",
            tag: "可立即结清",
            onClick: function () {
              gm.completeRealQuest("m_shaolin_02", {
                summary: "演武教习赞你拳脚沉稳、根基已固。忽闻巡山僧急报：后山禁地石门附近发现行迹可疑之辈，命你速赴「后山禁地」或「戒律院」巡查！",
                returnPoiId: "poi_shaolin"
              });
            }
          });
        } else if (bId === "sl_yanwu" && helpers && helpers.startShaolinBattle) {
          actions.push({
            label: "【主线】与外院武僧演武拆招（胜后可结清）",
            icon: "battle",
            tag: "卷一 · 实战",
            onClick: function () {
              gm.pinQuest("m_shaolin_02");
              helpers.startShaolinBattle(poi, {
                sparIntensity: "peer",
                enemyName: "外院武僧",
                questId: "m_shaolin_02",
                onWinSummary: "你在演武大殿切磋胜出，外院根基已成！巡山僧随即来报后山禁地有邪派细作潜入。"
              });
            }
          });
        }
      }
    }

    // Step 3: m_shaolin_01 莲台晨钟 · 识破细作
    if (hist.m_shaolin_02 && !hist.m_shaolin_01) {
      if (bId === "sl_cave" || bId === "sl_jielv") {
        actions.push({
          label: "【主线】巡查禁地 · 擒拿「邪派细作」",
          icon: "battle",
          tag: "卷一 · 护法之战",
          onClick: function () {
            gm.pinQuest("m_shaolin_01");
            if (helpers && helpers.startStoryBoss) {
              helpers.startStoryBoss(
                "m_shaolin_01",
                "邪派细作",
                "蓄气",
                "blade",
                0.82,
                "shaolin",
                "你在后山禁地当场识破并擒获潜入窥伺的邪派细作！戒律院大赞你的机警，引荐你前往「罗汉堂」接受罗汉阵考校。"
              );
            } else {
              gm.completeRealQuest("m_shaolin_01", {
                summary: "你在后山禁地擒获邪派细作，获戒律院引荐前往「罗汉堂」接受考校。",
                returnPoiId: "poi_shaolin"
              });
            }
          }
        });
      }
    }

    // Step 4: m_shaolin_03 罗汉堂考校 · 证明根基
    if (hist.m_shaolin_01 && !hist.m_shaolin_03) {
      if (bId === "sl_luohan" || bId === "sl_fangzhang") {
        actions.push({
          label: bId === "sl_luohan" ? "【主线】闯罗汉阵 · 迎战罗汉堂武僧" : "【主线】请空闻方丈印证根基（免战通过）",
          icon: bId === "sl_luohan" ? "battle" : "quest",
          tag: "卷一 · 考校",
          onClick: function () {
            gm.pinQuest("m_shaolin_03");
            if (bId === "sl_luohan" && helpers && helpers.startStoryBoss) {
              helpers.startStoryBoss(
                "m_shaolin_03",
                "罗汉堂武僧",
                "蓄气",
                "staff",
                0.86,
                "shaolin",
                "你力破罗汉阵考校，真慧拍手叫好！是夜怀中忽有浩渺梵音与冰冷威压响起——「六道轮回之主」首次征召降临，请往顶部「六道」或「大雄宝殿」赴初试！"
              );
            } else {
              gm.completeRealQuest("m_shaolin_03", {
                summary: "空闻方丈轻点你肩头，赞你禅心已定、蓄气圆满。当夜六道轮回光柱初显，请往「六道」广场或「大雄宝殿」接受第一次小世界试炼。",
                returnPoiId: "poi_shaolin"
              });
            }
          }
        });
      }
    }

    // Step 5: m_shaolin_04 六道初试 · 轮回试炼
    if (hist.m_shaolin_03 && !hist.m_shaolin_04) {
      if (bId === "sl_daxiong" || bId === "sl_pagoda") {
        var swDone = Object.keys(hist).some(function (k) { return k.indexOf("sw_") === 0; });
        if (swDone) {
          actions.push({
            label: "【主线】回禀大雄宝殿 · 结清「六道初试」",
            icon: "quest",
            tag: "已通关小世界",
            onClick: function () {
              gm.completeRealQuest("m_shaolin_04", {
                summary: "历经首次六道小世界洗礼归来，你与江芷微、齐正言、阮玉书等轮回同伴初结袍泽之谊。如今蓄气圆满，可赴「方丈院」或「少林山门」辞别空闻下山赴瀚海！",
                returnPoiId: "poi_shaolin"
              });
            }
          });
        } else {
          actions.push({
            label: "【主线】响应六道初召 · 开启「雪山古刹残界」",
            icon: "spark",
            tag: "第一次六道小世界",
            onClick: function () {
              gm.accept("sw_snow_temple");
              if (gm.openSmallWorld) gm.openSmallWorld("sw_snow_temple");
            }
          });
        }
      }
    }

    // Step 6: m_shaolin_05 蓄气圆满 · 拜别下山
    if (hist.m_shaolin_04 && !hist.m_shaolin_05) {
      if (bId === "sl_fangzhang" || bId === "sl_gate") {
        actions.push({
          label: "【主线】拜别空闻方丈 · 领出山路引赴瀚海",
          icon: "map",
          tag: "卷一终章 · 升入卷二",
          onClick: function () {
            if (gs.inviteShaolinCompanion && !s.partyIds.includes("char_015")) {
              gs.inviteShaolinCompanion();
            }
            gm.completeRealQuest("m_shaolin_05", {
              summary: "空闻方丈赐下下山路引与盘缠，叮嘱你西出玉门、历练红尘。真慧亦随行相伴！自此卷一「少林初起」圆满了结，原著群雄与同伴境界随主线晋入「卷二 · 西出瀚海」（开窍阶段），请出山门西赴玉门关与鱼海！",
              returnPoiId: "poi_yuhai"
            });
          }
        });
      }
    }

    return actions;
  }

  function getProgressiveGuide(stateObj) {
    var s = stateObj || (window.GameState && window.GameState.get ? window.GameState.get() : null) || {};
    var hist = s.missionHistory || {};
    var flags = s.storyFlags || {};
    var dismissed = (s.guideProgress && s.guideProgress.dismissed) || {};
    var storyStage = Number(s.storyStage) || 0;
    var leftShaolin = !!(hist.m_shaolin_05 || hist.m_shaolin_06 || flags["vol1:completed"] || storyStage >= 2 || (s.currentPoiId && s.currentPoiId !== "poi_shaolin"));
    var silver = Number(s.silver) || 0;
    var wins = Number(s.battleStats && s.battleStats.wins) || 0;
    var realmOrder = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
    var realmIdx = Math.max(0, realmOrder.indexOf(s.realm || "蓄气"));
    var ownsTown = !!(s.town && s.town.owned);
    var tlState = s.timeline || {};
    var curDay = Number((s.calendar && s.calendar.day) || s.day) || 1;
    var tlStatus = (window.GameTimeline && window.GameTimeline.getStatus) ? window.GameTimeline.getStatus(s) : null;
    var nextSamDays = (tlStatus && typeof tlStatus.nextSamsaraDays === "number")
      ? tlStatus.nextSamsaraDays
      : (typeof tlState.nextNormalEventDay === "number" ? Math.max(0, tlState.nextNormalEventDay - curDay) : null);
    var samsaraNear = typeof nextSamDays === "number" && nextSamDays <= 10;
    var acupointCount = Number(s.acupointCount) || (Array.isArray(s.acupoints) ? s.acupoints.length : Object.keys(s.acupoints || {}).length);
    var townElig = (window.GameTown && window.GameTown.checkUnlockEligibility) ? window.GameTown.checkUnlockEligibility() : null;
    var vol1Done = !!(hist.m_shaolin_05 || hist.m_hanhai_01 || flags["vol1:completed"] || storyStage >= 2);
    var estateReady = ownsTown || (townElig ? !!townElig.ok : (vol1Done && (realmIdx >= 1 || acupointCount >= 10) && silver >= 280));

    var primaryTabs = ["quests", "techniques", "inventory", "guide"];
    if (leftShaolin) primaryTabs.push("factions", "arsenal");
    if (leftShaolin && estateReady) primaryTabs.push("town");
    var allTabs = ["inventory", "techniques", "arsenal", "identity", "curios", "factions", "quests", "town", "achievements", "guide"];
    var collapsedTabs = allTabs.filter(function (k) { return primaryTabs.indexOf(k) < 0; });

    var steps = [];
    if (!leftShaolin) {
      steps.push({
        id: "g_step0_shaolin", stage: 0, badge: "卷一 · 少林聚焦",
        title: "先练功、备药、推少林主线",
        body: "初入少林不必急着翻遍全系统，先专心完成少林六幕主线，练熟招式与打通穴窍。",
        actionLabel: "查看主线", action: { scene: "codex", tab: "quests" }
      });
    } else {
      steps.push({
        id: "g_step1_travel", stage: 1, badge: "出少林指引 1/5",
        title: "江湖初行 · 路线选择、盘缠与干粮",
        body: "下山后选路卡片可权衡官道、山径与水路耗时；远行前务必备足干粮，避免途中断粮掉状态。",
        actionLabel: "查看行囊", action: { scene: "codex", tab: "inventory" }
      });
      if (silver < 180 || (s.currentPoiId && s.currentPoiId !== "poi_shaolin")) {
        steps.push({
          id: "g_step2_economy", stage: 2, badge: "出少林指引 2/5",
          title: "生计与悬赏 · 委托板与跑商",
          body: "盘缠紧缺或抵达城镇时，可去城镇委托板接悬赏赚银，或在商行买特产带货跑商（满载货物会触发商旅奇遇）。",
          actionLabel: "查看任务志", action: { scene: "codex", tab: "quests" }
        });
      }
      if (wins >= 2 || samsaraNear || storyStage >= 1) {
        steps.push({
          id: "g_step3_power", stage: 3, badge: "出少林指引 3/5",
          title: "强敌与大限 · 武学修炼、换装与六道",
          body: "卷二起首领带有破防、蓄势与内耗机制，逼近六道倒计时前记得点通穴窍、换装并赴六道试炼磨砺。",
          actionLabel: "功法突破", action: { scene: "codex", tab: "techniques" }
        });
      }
      if (estateReady) {
        steps.push({
          id: "g_step4_estate", stage: 4, badge: "出少林指引 4/5",
          title: "基业初成 · 买镇子置业",
          body: "你已攒下足够本钱与名望，可在「置业派遣」物色合适城镇购置产业，形成长线收益。",
          actionLabel: "置业派遣", action: { scene: "codex", tab: "town" }
        });
      }
      if (ownsTown) {
        steps.push({
          id: "g_step5_dispatch", stage: 5, badge: "出少林指引 5/5",
          title: "太阁经营 · 镇子派遣与 AI 托管",
          body: "名下已有镇业，可指派门人执行跑商、巡防与采集，亦可在派遣页开启 AI 托管统筹全局。",
          actionLabel: "管理派遣", action: { scene: "codex", tab: "town" }
        });
      }
    }
    var activeStep = null;
    for (var i = 0; i < steps.length; i++) {
      if (!dismissed[steps[i].id]) { activeStep = steps[i]; break; }
    }
    return { leftShaolin: leftShaolin, primaryTabs: primaryTabs, collapsedTabs: collapsedTabs, steps: steps, activeStep: activeStep };
  }

  function dismissGuideStep(stepId) {
    if (!stepId || !window.GameState || !window.GameState.get) return false;
    var s = window.GameState.get();
    var gp = (s.guideProgress && typeof s.guideProgress === "object") ? s.guideProgress : { dismissed: {}, seen: {} };
    var nextDismissed = Object.assign({}, gp.dismissed || {});
    nextDismissed[stepId] = true;
    window.GameState.set({ guideProgress: { dismissed: nextDismissed, seen: Object.assign({}, gp.seen || {}) } });
    return true;
  }

  var api = {
    DEFAULT_SCENARIO_ID: DEFAULT_SCENARIO_ID,
    MAX_PARTY_SIZE: MAX_PARTY_SIZE,
    getScenarios: getScenarios,
    getScenario: getScenario,
    buildScenarioProfile: buildScenarioProfile,
    getStoryStage: getStoryStage,
    getStoryStageInfo: getStoryStageInfo,
    getCanonRealmForStage: getCanonRealmForStage,
    getGuideForQuest: getGuideForQuest,
    formatGuideText: formatGuideText,
    isOriginalQuest: isOriginalQuest,
    getOriginalNote: getOriginalNote,
    getLongTermQuests: getLongTermQuests,
    getShaolinStoryActions: getShaolinStoryActions,
    getProgressiveGuide: getProgressiveGuide,
    dismissGuideStep: dismissGuideStep
  };

  if (typeof window !== "undefined") window.GameStoryDirector = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
