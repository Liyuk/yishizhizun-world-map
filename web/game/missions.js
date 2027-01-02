(function () {
  "use strict";
  var _r1FallbackSeed = (Date.now() ^ 0x5f3759df) >>> 0;
  function _rngNext() {
    if (typeof window !== "undefined" && window.EngineCore && window.EngineCore.rng) return window.EngineCore.rng.next();
    _r1FallbackSeed = (Math.imul(_r1FallbackSeed, 1664525) + 1013904223) >>> 0;
    return _r1FallbackSeed / 4294967296;
  }

  // 真实界任务（门派与主线 + 江湖奇遇/支线）—— 严禁混入六道抽卡池
  const REAL_WORLD_QUESTS = [
    {
      id: "m_shaolin_00",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "少林篇 · 第一幕",
      title: "初入外院 · 熟习起居",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "蓄气 · 引路",
      desc: "初入莲台山少林外院，先熟悉寺内衣食住行：于大斋堂领斋粮或客僧禅房歇息，再往杂役院报到领外院差事。",
      objective: "在少林寺「大斋堂 / 客僧禅房」熟习起居后，前往「杂役院」向管事僧报到",
      bossName: "",
      nextQuestId: "m_shaolin_02",
      isOriginal: true,
      meritReward: 120,
      silverReward: 24,
      itemRewards: [{ id: "food:军中干粮", qty: 2 }]
    },
    {
      id: "m_shaolin_02",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "少林篇 · 第二幕",
      title: "外院杂役 · 演武磨砺",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "蓄气 · 入门",
      desc: "于演武大殿与同门切磋，或在杂役院、武僧院积攒门派贡献，打牢蓄气期的实战根基。",
      objective: "赴少林「演武大殿」同阶切磋胜 1 场（或攒足 30 贡献后于演武大殿复命）",
      bossName: "外院武僧",
      nextQuestId: "m_shaolin_01",
      isOriginal: true,
      meritReward: 180,
      silverReward: 36,
      itemRewards: [{ id: "orig_med_bruise", qty: 2 }]
    },
    {
      id: "m_shaolin_01",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "少林篇 · 第三幕",
      title: "莲台晨钟 · 识破细作",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "蓄气 · 普通",
      desc: "巡山僧急报后山禁地有可疑身影窥伺。速往后山禁地或戒律院巡查，识破并擒获混入寺中的邪派细作。",
      objective: "赴少林「后山禁地」或「戒律院」巡查并击败「邪派细作」",
      bossName: "邪派细作",
      nextQuestId: "m_shaolin_03",
      isOriginal: true,
      meritReward: 320,
      silverReward: 48,
      itemRewards: [{ id: "orig_tech_pine_guard", qty: 1 }]
    },
    {
      id: "m_shaolin_03",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "少林篇 · 第四幕",
      title: "罗汉堂考校 · 证明根基",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "蓄气 · 进阶",
      desc: "在罗汉堂通过武僧考校（或请方丈院空闻印证），证明自身已有踏足中原江湖之资。",
      objective: "赴少林「罗汉堂」迎战罗汉堂武僧（或赴「方丈院」请空闻方丈印证）",
      bossName: "罗汉堂武僧",
      nextQuestId: "m_shaolin_04",
      isOriginal: true,
      meritReward: 420,
      silverReward: 65,
      itemRewards: [{ id: "orig_med_inner", qty: 1 }]
    },
    {
      id: "m_shaolin_04",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "少林篇 · 第五幕",
      title: "六道初试 · 轮回试炼",
      poiId: "poi_shaolin",
      worldName: "六道轮回广场 / 少林大雄宝殿",
      difficulty: "蓄气 · 试炼",
      desc: "浩渺冷漠之声自心底响起——六道轮回之主首次征召降临。完成一次诸天小世界试炼，初见江芷微、齐正言等轮回同伴。",
      objective: "点顶部「六道」通关任意小世界试炼，或点少林「大雄宝殿」直接接引「雪山古刹残界」",
      bossName: "密宗妖僧",
      nextQuestId: "m_shaolin_05",
      isOriginal: true,
      meritReward: 360,
      silverReward: 55,
      itemRewards: [{ id: "orig_med_qi", qty: 1 }]
    },
    {
      id: "m_shaolin_05",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "少林篇 · 终幕",
      title: "蓄气圆满 · 拜别下山",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "蓄气 · 圆满",
      desc: "历经外院历练与六道初试，蓄气根基已成。前往方丈院或少林山门拜别空闻方丈，领下山路引（可邀真慧同行），西出玉门赴瀚海！",
      objective: "赴少林「方丈院」或「少林山门」辞别空闻方丈，启程西赴瀚海",
      bossName: "",
      nextQuestId: "m_hanhai_01",
      isOriginal: true,
      meritReward: 480,
      silverReward: 88,
      itemRewards: [{ id: "food:军中干粮", qty: 3 }]
    },
    {
      id: "m_maoling_01",
      category: "sect",
      categoryLabel: "门派与主线",
      title: "茂陵水巷追凶",
      poiId: "poi_maoling",
      worldName: "真实界 · 茂陵",
      difficulty: "普通",
      desc: "配合地方捕快彻查运河连环失踪案，截获幕后邪修的渡船。",
      objective: "前往茂陵击败「邪修渡船主」",
      bossName: "邪修渡船主",
      meritReward: 340,
      silverReward: 52,
      itemRewards: [{ id: "orig_med_inner", qty: 1 }]
    },
    {
      id: "m_shendu_01",
      category: "sect",
      categoryLabel: "门派与主线",
      title: "神都坊市暗流",
      poiId: "poi_shendu",
      worldName: "真实界 · 神都",
      difficulty: "困难",
      desc: "在宵禁钟敲响前截获混入东市的密折，安全交至六扇门暗桩。",
      objective: "前往神都击败「东市密使」",
      bossName: "东市密使",
      meritReward: 480,
      silverReward: 75,
      itemRewards: [{ id: "orig_med_qi", qty: 2 }]
    },
    {
      id: "m_changle_01",
      category: "side",
      categoryLabel: "江湖奇遇 · 支线",
      title: "飞雁湖密会",
      poiId: "poi_changle",
      worldName: "真实界 · 北周长乐",
      difficulty: "困难",
      desc: "于北周长乐飞雁湖畔接应潜伏密探，并避开朝廷鹰犬追踪。",
      objective: "前往长乐飞雁湖击败「飞雁湖伏兵」",
      bossName: "飞雁湖伏兵",
      meritReward: 950,
      silverReward: 120,
      itemRewards: [{ id: "orig_med_inner", qty: 2 }]
    },
    {
      id: "m_side_bandit_01",
      category: "side",
      categoryLabel: "江湖奇遇 · 支线",
      title: "洛少官道清匪",
      poiId: "poi_shaolin",
      worldName: "真实界 · 洛少官道",
      difficulty: "普通",
      desc: "近来洛阳至莲台山官道山匪出没，行商苦不堪言，山门悬赏清剿。",
      objective: "前往周边官道行旅或山门巡查，击退劫道山匪",
      bossName: "黑风山匪首",
      meritReward: 220,
      silverReward: 68,
      itemRewards: [{ id: "food:军中干粮", qty: 3 }]
    },
    {
      id: "m_side_herb_01",
      category: "side",
      categoryLabel: "江湖奇遇 · 支线",
      title: "莲台山采药传闻",
      poiId: "poi_shaolin",
      worldName: "真实界 · 莲台山",
      difficulty: "入门",
      desc: "药王院急缺石苓草配制金创药，若能助僧采办可得银两与丹药酬谢。",
      objective: "拜访少林药王院完成采药协理",
      bossName: "毒瘴山猿",
      meritReward: 150,
      silverReward: 45,
      itemRewards: [{ id: "orig_med_detox", qty: 1 }]
    }
  ];

  // 六道轮回 · 诸天小世界专属任务池（完全独立于真实界少林）
  const SAMSARA_MISSIONS = [
    {
      id: "sw_snow_temple",
      category: "samsara",
      categoryLabel: "六道轮回",
      isSmallWorld: true,
      title: "雪山古刹残界 · 密宗伏诛",
      worldName: "诸天小世界 · 雪山残界",
      poiId: "poi_shaolin",
      poiName: "雪山古刹残界",
      path: "人间道 · 敕令",
      difficulty: "蓄气 · 普通",
      minRealmIdx: 0,
      bg: "../assets/regions/sw_shenghuoshan.jpg",
      desc: "六道光柱将你传送至风雪封山的中古残刹，密宗妖僧正以血祭锁住佛塔舍利。",
      objective: "破除古刹迷障并斩杀守关首领「密宗妖僧」",
      bossName: "密宗妖僧",
      bossRealm: "蓄气",
      bossWeapon: "staff",
      sparScale: 0.96,
      meritReward: 380,
      silverReward: 58,
      deathMission: false,
      step1Intro: "风雪扑面，残破大殿前燃着幽暗酥油灯。石阶两侧隐约有密宗护法巡哨，殿内梵音诡谲。",
      step1Choices: [
        { label: "借风雪潜行绕后，先夺先手（战初提气 +15）", bonusQi: 15, bonusSilver: 0, note: "你悄无声息越过残垣，避开耳目直逼大殿佛龛。" },
        { label: "正面破开山门禁制，搜刮供桌财物（银两 +28）", bonusQi: 0, bonusSilver: 28, note: "你一招震碎冰封铜门，顺手收起散落的西域金银。" }
      ],
      itemRewards: [{ id: "orig_med_inner", qty: 1 }]
    },
    {
      id: "sw_sword_tomb",
      category: "samsara",
      categoryLabel: "六道轮回",
      isSmallWorld: true,
      title: "浣花剑冢小世界 · 魔影清剿",
      worldName: "诸天小世界 · 浣花剑冢",
      poiId: "poi_shaolin",
      poiName: "浣花剑冢",
      path: "修罗道 · 敕令",
      difficulty: "蓄气 · 进阶",
      minRealmIdx: 0,
      bg: "../assets/regions/sw_jianhuang.jpg",
      desc: "断剑插满荒原的剑冢残界中，一缕域外魔影寄宿古剑苏醒，正吞噬残存剑意。",
      objective: "探明剑冢阵眼并斩灭守关首领「剑冢魔影」",
      bossName: "剑冢魔影",
      bossRealm: "蓄气",
      bossWeapon: "sword",
      sparScale: 1.0,
      meritReward: 440,
      silverReward: 68,
      deathMission: false,
      step1Intro: "千百柄锈剑在暮色里发出低鸣，中央断碑下黑雾翻涌，魔影正凝炼剑胎。",
      step1Choices: [
        { label: "以自身真气共鸣残碑古剑（战初提气 +18）", bonusQi: 18, bonusSilver: 0, note: "古剑齐鸣，一道浩然剑意顺势汇入你经脉。" },
        { label: "趁魔影未成拾取剑冢遗珍（银两 +35）", bonusQi: 0, bonusSilver: 35, note: "你在断剑丛中掘出一枚前人遗留的古玉钱囊。" }
      ],
      itemRewards: [{ id: "orig_med_qi", qty: 1 }]
    },
    {
      id: "sw_goose_mist",
      category: "samsara",
      categoryLabel: "六道轮回",
      isSmallWorld: true,
      title: "飞雁湖夜雾界 · 邪修夺宝",
      worldName: "诸天小世界 · 飞雁夜雾界",
      poiId: "poi_shaolin",
      poiName: "飞雁湖夜雾界",
      path: "饿鬼道 · 敕令",
      difficulty: "开窍 · 困难",
      minRealmIdx: 1,
      bg: "../assets/regions/sw_lanruo_heishan.jpg",
      desc: "黑雾弥漫的镜面小世界里，数名魔门邪修正围攻一座即将崩塌的中古藏宝楼。",
      objective: "于夜雾界截杀守关首领「夜雾邪修」",
      bossName: "夜雾邪修",
      bossRealm: "开窍",
      bossWeapon: "blade",
      sparScale: 0.96,
      meritReward: 720,
      silverReward: 98,
      deathMission: false,
      step1Intro: "湖面死寂无风，黑雾中飘来刺鼻血腥。残楼二层传出兵刃相交与冷笑之声。",
      step1Choices: [
        { label: "屏息踏水潜近残楼，占据高处（战初提气 +20）", bonusQi: 20, bonusSilver: 0, note: "你悄然登梁俯瞰，已看破邪修招式起手。" },
        { label: "先截胡楼下邪修赃物箱（银两 +55）", bonusQi: 0, bonusSilver: 55, note: "你趁乱抄走铁箱中的银锭，随即惊动了楼上邪修。" }
      ],
      itemRewards: [{ id: "orig_med_inner", qty: 2 }]
    },
    {
      id: "sw_asura_ruin",
      category: "samsara",
      categoryLabel: "六道轮回",
      isSmallWorld: true,
      title: "阿修罗残界 · 血海镇魔",
      worldName: "诸天小世界 · 阿修罗残界",
      poiId: "poi_shaolin",
      poiName: "阿修罗残界",
      path: "修罗道 · 死亡敕令",
      difficulty: "外景 · 死亡",
      minRealmIdx: 2,
      bg: "../assets/regions/sw_asura_demon.jpg",
      desc: "天穹猩红、战鼓不绝的阿修罗残界，一尊苏醒的修罗战将正试图撕开界壁。",
      objective: "镇杀守关首领「修罗战将」",
      bossName: "修罗战将",
      bossRealm: "外景",
      bossWeapon: "blade",
      sparScale: 1.0,
      meritReward: 1550,
      silverReward: 190,
      deathMission: true,
      step1Intro: "血海翻涌，焦土之上白骨成堆。修罗战将立于祭坛中央，煞气直冲云霄。",
      step1Choices: [
        { label: "静守灵台、蓄满真气迎战（战初提气 +22）", bonusQi: 22, bonusSilver: 0, note: "你以定力压下修罗煞气，心境澄明如镜。" },
        { label: "顺手收拢祭坛古兵碎金（银两 +90）", bonusQi: 0, bonusSilver: 90, note: "你收起祭坛边散落的玄铁金锭，战将已怒吼扑来。" }
      ],
      itemRewards: [{ id: "orig_med_detox", qty: 2 }]
    },
    {
      id: "sw_hanhai_ruin",
      category: "samsara",
      categoryLabel: "六道轮回",
      isSmallWorld: true,
      title: "大漠魔坟残界 · 血月伏魔",
      worldName: "诸天小世界 · 大漠魔坟",
      poiId: "poi_yuhai",
      poiName: "大漠魔坟残界",
      path: "修罗道 · 开窍敕令",
      difficulty: "开窍 · 困难",
      minRealmIdx: 1,
      bg: "../assets/regions/west_hanhai_kunlun.jpg",
      desc: "血月悬于黑沙荒漠之上，中古魔主神庙残界裂缝重开。六道敕令命你踏入大漠魔坟，斩杀苏醒的血月沙魔。",
      objective: "破除黑沙魔阵并斩杀守关首领「血月沙魔」",
      bossName: "血月沙魔",
      bossRealm: "开窍",
      bossWeapon: "blade",
      sparScale: 0.92,
      meritReward: 620,
      silverReward: 120,
      deathMission: false,
      step1Intro: "黑沙如潮，血月倒映在残破魔坛之上。残碑四周游荡着煞气凝成的沙影，魔坛深处传来沉闷鼓声。",
      step1Choices: [
        { label: "借风沙掩形，先毁血月阵眼（战初提气 +22）", bonusQi: 22, bonusSilver: 0, note: "阵眼崩裂，血月煞气骤减，你乘势直逼魔坛主座。" },
        { label: "强闯魔坛偏殿，搜刮中古秘藏（银两 +55）", bonusQi: 0, bonusSilver: 55, note: "你震开残殿石匣，收起一囊西域古金币，惊动了坛中魔影。" }
      ],
      itemRewards: [{ id: "orig_med_inner", qty: 2 }, { id: "orig_med_qi", qty: 1 }]
    },
    {
          "id": "sw_zhenwu_tomb",
          "category": "samsara",
          "categoryLabel": "六道轮回",
          "isSmallWorld": true,
          "title": "九乡秘境 · 真武疑冢",
          "worldName": "诸天小世界 · 真武疑冢",
          "poiId": "poi_zhenwu",
          "poiName": "真武疑冢",
          "path": "人道 · 敕令",
          "difficulty": "外景 · 困难",
          "minRealmIdx": 2,
          "bg": "../assets/regions/sw_zhenwu_tomb.jpg",
          "desc": "六道光柱将你送入云雾锁山的九乡秘境，真武古殿遗址内太极剑意纵横，疑冢剑灵已苏醒。",
          "objective": "破除太极残阵并击败守关首领「真武疑冢剑灵」",
          "bossName": "真武疑冢剑灵",
          "bossRealm": "外景",
          "bossWeapon": "sword",
          "sparScale": 0.88,
          "meritReward": 1550,
          "silverReward": 220,
          "deathMission": false,
          "step1Intro": "石阶隐没在太极云海之间，古殿前立着七柄残剑，剑气与地脉隐隐呼应。",
          "step1Choices": [
                {
                      "label": "顺太极阴阳流转步入剑阵（战初提气 +24）",
                      "bonusQi": 24,
                      "bonusSilver": 0,
                      "note": "你借阴阳气机卸去剑压，反得一道精纯真气灌注经脉。"
                },
                {
                      "label": "开启偏殿真武丹室搜检遗藏（银两 +110）",
                      "bonusQi": 0,
                      "bonusSilver": 110,
                      "note": "你取走丹室玉盒中的古钱与药材，同时惊动了正殿剑灵。"
                }
          ],
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 2
                },
                {
                      "id": "orig_med_qi",
                      "qty": 2
                }
          ]
    },
    {
          "id": "sw_juedao_ruins",
          "category": "samsara",
          "categoryLabel": "六道轮回",
          "isSmallWorld": true,
          "title": "绝刀遗迹 · 霸王残意",
          "worldName": "诸天小世界 · 绝刀遗迹",
          "poiId": "poi_donghai_jianzhuang",
          "poiName": "绝刀遗迹",
          "path": "修罗道 · 敕令",
          "difficulty": "外景圆满 · 极难",
          "minRealmIdx": 2,
          "bg": "../assets/regions/sw_juedao_ruins.jpg",
          "desc": "断崖裂海的荒古遗迹中残留着霸王绝刀的凛冽刀意，凡踏入者皆须经受绝刀残灵斩心考验。",
          "objective": "承受霸王刀意并战胜守关首领「绝刀残灵」",
          "bossName": "绝刀残灵",
          "bossRealm": "外景",
          "bossWeapon": "blade",
          "sparScale": 0.92,
          "meritReward": 2400,
          "silverReward": 320,
          "deathMission": false,
          "step1Intro": "苍穹仿佛被一刀劈开，漆黑刀痕横贯荒原，狂烈刀意压得寻常外景喘不过气。",
          "step1Choices": [
                {
                      "label": "以自身刀胆迎锋砥砺（战初提气 +28）",
                      "bonusQi": 28,
                      "bonusSilver": 0,
                      "note": "你不退反进，借荒古刀意洗炼真气，战意攀至顶峰。"
                },
                {
                      "label": "绕行刀壑收集前人陨落遗宝（银两 +160）",
                      "bonusQi": 0,
                      "bonusSilver": 160,
                      "note": "你在断壑拾得几枚古宗师遗留的储物玉佩。"
                }
          ],
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 3
                }
          ]
    },
    {
          "id": "sw_lingshan_trial",
          "category": "samsara",
          "categoryLabel": "六道轮回",
          "isSmallWorld": true,
          "title": "西游残境 · 凌云渡劫",
          "worldName": "诸天小世界 · 西游灵山残境",
          "poiId": "poi_lingshan_ruin",
          "poiName": "灵山残境",
          "path": "天道 · 死亡任务",
          "difficulty": "法身 · 死亡",
          "minRealmIdx": 3,
          "bg": "../assets/regions/sw_xiyou_lingshan.jpg",
          "desc": "残破凌云渡横亘浊浪之上，彼岸大雷音寺金顶崩塌，一尊被魔念侵蚀的护法魔罗盘踞古刹。",
          "objective": "渡过凌云渡并斩灭守关首领「灵山护法魔罗」",
          "bossName": "灵山护法魔罗",
          "bossRealm": "法身",
          "bossWeapon": "staff",
          "sparScale": 0.86,
          "meritReward": 5200,
          "silverReward": 580,
          "deathMission": true,
          "step1Intro": "独木桥悬于无底浊浪，残寺内佛光与黑莲交织，稍有失神便会堕入魔佛幻境。",
          "step1Choices": [
                {
                      "label": "守住本心直渡凌云独木（战初提气 +32）",
                      "bonusQi": 32,
                      "bonusSilver": 0,
                      "note": "道心澄澈，你安然踏过独木桥，法身气机圆融无瑕。"
                },
                {
                      "label": "破开残塔佛龛取走香火舍利（银两 +280）",
                      "bonusQi": 0,
                      "bonusSilver": 280,
                      "note": "舍利金光入囊，残寺深处的护法魔罗亦随之睁眼。"
                }
          ],
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 3
                },
                {
                      "id": "orig_med_detox",
                      "qty": 2
                }
          ]
    },
    {
          "id": "sw_fengshen_fragment",
          "category": "samsara",
          "categoryLabel": "六道轮回",
          "isSmallWorld": true,
          "title": "封神宙光 · 诛仙残阵",
          "worldName": "诸天小世界 · 封神宙光碎片",
          "poiId": "poi_mw_hub",
          "poiName": "封神宙光碎片",
          "path": "天道 · 敕令",
          "difficulty": "传说 · 极难",
          "minRealmIdx": 4,
          "bg": "../assets/regions/sw_fengshen_xiyou.jpg",
          "desc": "时光长河崩落的封神碎片中，四道诛仙剑气残影绞杀虚空，唯有传说强者方可闯阵夺机缘。",
          "objective": "破开诛仙残阵并击败守关首领「宙光剑煞」",
          "bossName": "宙光剑煞",
          "bossRealm": "传说",
          "bossWeapon": "sword",
          "sparScale": 0.86,
          "meritReward": 12500,
          "silverReward": 1100,
          "deathMission": true,
          "step1Intro": "赤红剑门虚影镇压四方，残存的太古杀意连宙光都能斩断。",
          "step1Choices": [
                {
                      "label": "以诸界唯一道果定住阵眼（战初提气 +36）",
                      "bonusQi": 36,
                      "bonusSilver": 0,
                      "note": "你以传说伟力稳住一方时空，剑阵威能骤降三成。"
                },
                {
                      "label": "截取宙光碎片中的上古灵玉（银两 +520）",
                      "bonusQi": 0,
                      "bonusSilver": 520,
                      "note": "数枚封神古玉落入手中，剑煞随之破空杀来。"
                }
          ],
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 4
                },
                {
                      "id": "orig_med_qi",
                      "qty": 4
                }
          ]
    },
    {
          "id": "sw_zhenkong_trial",
          "category": "samsara",
          "categoryLabel": "六道轮回",
          "isSmallWorld": true,
          "title": "真空家乡 · 六魂幡阵",
          "worldName": "诸天小世界 · 真空家乡",
          "poiId": "poi_u_redmt",
          "poiName": "真空家乡",
          "path": "地狱道 · 死亡任务",
          "difficulty": "造化 · 死亡",
          "minRealmIdx": 5,
          "bg": "../assets/regions/sw_zhenkong.jpg",
          "desc": "白莲光海之下暗藏混沌阴曹，六魂幡台摇动末劫因果。深入其间破阵，方可削弱无生老母布局。",
          "objective": "摧毁六魂幡阵眼并击溃守关首领「真空劫主」",
          "bossName": "真空劫主",
          "bossRealm": "造化",
          "bossWeapon": "staff",
          "sparScale": 0.85,
          "meritReward": 28000,
          "silverReward": 2200,
          "deathMission": true,
          "step1Intro": "纯白莲海看似祥和，底下却翻涌着吞噬时光的阴曹黑水。",
          "step1Choices": [
                {
                      "label": "以元始九印先镇六魂幡台（战初提气 +40）",
                      "bonusQi": 40,
                      "bonusSilver": 0,
                      "note": "九印金光垂落，六魂幡诅咒被你强行截断。"
                },
                {
                      "label": "掠夺白莲宝殿库藏奇珍（银两 +980）",
                      "bonusQi": 0,
                      "bonusSilver": 980,
                      "note": "你顺手卷走莲台秘藏，惊动了镇殿劫主。"
                }
          ],
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 5
                },
                {
                      "id": "orig_med_qi",
                      "qty": 5
                }
          ]
    },
    {
          "id": "sw_zhixu_endgame",
          "category": "samsara",
          "categoryLabel": "六道轮回",
          "isSmallWorld": true,
          "title": "清微止虚 · 彼岸演法",
          "worldName": "诸天小世界 · 清微止虚界",
          "poiId": "poi_h_doushuai",
          "poiName": "清微止虚界",
          "path": "天道 · 终极试炼",
          "difficulty": "彼岸 · 终极",
          "minRealmIdx": 6,
          "bg": "../assets/regions/sw_zhixu_qingwei.jpg",
          "desc": "止虚山冰晶止步墙隔绝宿命之河，清微界残墟中留存着古老者交锋的法则余韵。",
          "objective": "踏破止步冰墙并战胜守关首领「止虚宿命投影」",
          "bossName": "止虚宿命投影",
          "bossRealm": "彼岸",
          "bossWeapon": "blade",
          "sparScale": 0.84,
          "meritReward": 60000,
          "silverReward": 4800,
          "deathMission": true,
          "step1Intro": "宿命之河在脚下无声流淌，冰晶巨墙上刻满古纪元的真理与术数纹路。",
          "step1Choices": [
                {
                      "label": "以诸果之因破开宿命冰墙（战初提气 +45）",
                      "bonusQi": 45,
                      "bonusSilver": 0,
                      "note": "冰墙寸寸崩解，彼岸道韵汇入周身。"
                },
                {
                      "label": "采撷清微古墟仙金神粹（银两 +1800）",
                      "bonusQi": 0,
                      "bonusSilver": 1800,
                      "note": "仙金神粹入手，宿命投影随即凝形迎战。"
                }
          ],
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 6
                },
                {
                      "id": "orig_med_qi",
                      "qty": 6
                }
          ]
    }
  ];

  const gs = () => window.GameState;
  const fail = message => ({ ok: false, message });

  function enrichQuestMeta(q) {
    const sd = window.GameStoryDirector;
    const sv28 = window.GameStoryVol28;
    const scenarioId = gs()?.get?.()?.scenarioId || "reincarnator";
    const svGuide = sv28 && sv28.getQuestGuide ? sv28.getQuestGuide(q.id, scenarioId) : "";
    const guideText = svGuide || (sd && sd.formatGuideText ? sd.formatGuideText(q) : (q.guideText || ""));
    const isOrig = q.isOriginal !== undefined ? !!q.isOriginal : (sd && sd.isOriginalQuest ? sd.isOriginalQuest(q) : false);
    const originalNote = q.originalNote || (sd && sd.getOriginalNote ? sd.getOriginalNote(q) : "");
    return { ...q, guideText, isOriginal: isOrig, originalNote };
  }

  function getRealWorldQuests() {
    const world = window.WORLD_DATA;
    const svQuests = window.GameStoryVol28 && window.GameStoryVol28.getQuests ? window.GameStoryVol28.getQuests() : [];
    const merged = [...REAL_WORLD_QUESTS, ...svQuests];
    return merged.map(q => enrichQuestMeta({
      ...q,
      poiName: world?.pois?.find(p => p.id === q.poiId)?.name || q.worldName
    }));
  }

  function list() {
    return SAMSARA_MISSIONS.map(m => enrichQuestMeta({ ...m }));
  }

  function getAcceptedSet(s) {
    const hist = s.missionHistory || {};
    const acc = new Set(Array.isArray(s.acceptedQuests) ? s.acceptedQuests : []);
    if (s.activeQuest && s.activeQuest.id) acc.add(s.activeQuest.id);
    Object.keys(s.storyFlags || {}).forEach(k => {
      const m = /^mission:([^:]+):accepted$/.exec(k);
      if (m && s.storyFlags[k]) acc.add(m[1]);
    });
    Object.keys(hist).forEach(k => acc.delete(k));
    return acc;
  }

  function listAllQuests() {
    const s = gs().get();
    const hist = s.missionHistory || {};
    const activeId = s.activeQuest?.id || null;
    const accepted = getAcceptedSet(s);
    const all = [...getRealWorldQuests(), ...list()];
    const mapped = all
      .filter(q => Object.hasOwn(hist, q.id) || accepted.has(q.id))
      .map(q => {
        const done = Object.hasOwn(hist, q.id);
        const isPinned = activeId === q.id;
        let status = done ? "completed" : "active";
        let progressText = done ? "已了结" : isPinned ? (statusLabel(s) || "追踪中") : "进行中（未追踪）";
        if (!done && q.id === "m_shaolin_02") {
          const met = (Number(s.combatWins) || 0) >= 1 || (Number(s.sectContrib) || 0) >= 30;
          if (met) progressText = "目标已达成 · 可结清";
        }
        return { ...q, status, isPinned, progressText, completedInfo: hist[q.id] || null };
      });
    const longTerm = window.GameStoryDirector && window.GameStoryDirector.getLongTermQuests
      ? window.GameStoryDirector.getLongTermQuests(s)
      : [];
    return [...longTerm, ...mapped];
  }

  function pinQuest(questId) {
    const s = gs().get();
    const q = [...getRealWorldQuests(), ...SAMSARA_MISSIONS].find(item => item.id === questId);
    if (!q) return fail("未找到该任务");
    if (Object.hasOwn(s.missionHistory || {}, questId)) return fail("此任务已了结");
    const status = q.isSmallWorld ? "accepted" : (s.currentPoiId === q.poiId ? "arrived" : "accepted");
    const acc = Array.from(new Set([...(Array.isArray(s.acceptedQuests) ? s.acceptedQuests : []), q.id]));
    gs().set({
      activeQuest: q,
      acceptedQuests: acc,
      missionProgress: { id: q.id, status },
      storyFlags: { ...(s.storyFlags || {}), ["mission:" + q.id + ":accepted"]: true }
    });
    gs().emit("quest", q);
    return { ok: true, mission: q };
  }

  function unpinQuest() {
    const s = gs().get();
    if (!s.activeQuest) return { ok: true };
    const acc = Array.from(new Set([...(Array.isArray(s.acceptedQuests) ? s.acceptedQuests : []), s.activeQuest.id]));
    gs().set({
      activeQuest: null,
      acceptedQuests: acc
    });
    gs().emit("quest", null);
    return { ok: true };
  }

  function draw() {
    const s = gs().get();
    if (s.activeQuest && s.activeQuest.isSmallWorld) {
      return { ok: true, mission: s.activeQuest, resumed: true };
    }
    const rIdx = gs().realmIndex ? gs().realmIndex(s.realm) : 0;
    const hist = s.missionHistory || {};
    let pool = SAMSARA_MISSIONS.filter(m => !Object.hasOwn(hist, m.id) && (m.minRealmIdx || 0) <= rIdx);
    if (!pool.length) pool = SAMSARA_MISSIONS.filter(m => (m.minRealmIdx || 0) <= rIdx);
    if (!pool.length) pool = SAMSARA_MISSIONS.slice();
    const held = pool.find(m => m.id === s.drawnMissionId);
    const mission = held || pool[Math.floor(_rngNext() * pool.length)];
    if (!mission) return fail("六道敕令已全部结清");
    if (!held) gs().set({ drawnMissionId: mission.id });
    return { ok: true, mission };
  }

  const SAMSARA_DIFFICULTIES = {
    normal: {
      id: "normal", label: "常劫", tierTag: "普通",
      daysCost: 1, cooldownDays: 2, scaleMul: 1.0, rewardMul: 1.0,
      minTier: "liang", affixCount: 2, mechCount: 0,
      riskHint: "标准首领强度 · 耗时 1 日 · 保底「良」级定向词缀"
    },
    hard: {
      id: "hard", label: "险劫", tierTag: "进阶",
      daysCost: 2, cooldownDays: 3, scaleMul: 1.16, rewardMul: 1.45,
      minTier: "jing", affixCount: 2, mechCount: 2,
      riskHint: "首领战力 +16%（2 项首领机制） · 耗时 2 日 · 保底「精」级定向词缀"
    },
    deadly: {
      id: "deadly", label: "死劫", tierTag: "高难",
      daysCost: 3, cooldownDays: 4, scaleMul: 1.34, rewardMul: 1.95,
      minTier: "zhen", affixCount: 3, mechCount: 3,
      riskHint: "首领战力 +34%（3 项全机制） · 耗时 3 日 · 保底「珍」级定向词缀（3 词缀）"
    }
  };

  const SAMSARA_LOOT_PROFILES = {
    sw_sword_tomb: {
      missionId: "sw_sword_tomb",
      directionId: "armor_pierce",
      directionLabel: "破甲重击（刀剑流）",
      preferredStats: ["outerAtk", "pierce", "bili", "critChance", "critDmgPct", "guardIgnorePct"],
      dropPool: ["orig_reed_sword", "orig_tide_sword", "orig_river_blade"],
      bossMechanics: ["guard_break", "qi_surge", "qi_burn"]
    },
    sw_goose_mist: {
      missionId: "sw_goose_mist",
      directionId: "agility_combo",
      directionLabel: "身法连击（拳腿/快攻流）",
      preferredStats: ["shenfa", "speed", "dodge", "critChance", "skillPowerPct", "qiRate"],
      dropPool: ["orig_river_blade", "orig_water_charm", "orig_reed_armor"],
      bossMechanics: ["qi_surge", "qi_burn", "guard_break"]
    },
    sw_snow_temple: {
      missionId: "sw_snow_temple",
      directionId: "iron_guard",
      directionLabel: "金刚护体（硬抗续航流）",
      preferredStats: ["maxHp", "maxGuard", "gengu", "dingli", "dmgReducePct", "reflectPct", "resistSeal"],
      dropPool: ["orig_reed_armor", "orig_cotton_robe", "orig_bell_staff"],
      bossMechanics: ["qi_burn", "guard_break", "qi_surge"]
    }
  };

  function getSmallWorldLootProfile(missionId) {
    return SAMSARA_LOOT_PROFILES[missionId] || SAMSARA_LOOT_PROFILES.sw_snow_temple;
  }

  function getDifficultyConfig(diffId) {
    return SAMSARA_DIFFICULTIES[diffId] || SAMSARA_DIFFICULTIES.normal;
  }

  function getSmallWorldCooldownRemaining(missionId) {
    const s = gs().get();
    const curDay = Math.max(1, Number((s.calendar && s.calendar.day) || s.day) || 1);
    const until = Number(s.samsaraCooldowns && s.samsaraCooldowns[missionId]) || 0;
    return Math.max(0, until - curDay);
  }

  function startSmallWorldRun(missionId, difficultyId) {
    const s = gs().get();
    const mission = SAMSARA_MISSIONS.find(m => m.id === missionId);
    if (!mission) return fail("未找到对应小世界敕令");
    const diff = getDifficultyConfig(difficultyId);
    const profile = getSmallWorldLootProfile(mission.id);
    const isFirstShaolinTrial = mission.id === "sw_snow_temple" && !(s.missionHistory && (s.missionHistory.m_shaolin_04 || s.missionHistory.sw_snow_temple));
    const cd = isFirstShaolinTrial ? 0 : getSmallWorldCooldownRemaining(mission.id);
    if (cd > 0) return { ok: false, cooldownRemaining: cd, message: "「" + mission.worldName + "」尚在轮回冷却中，还需 " + cd + " 日方可再入" };
    const existing = s.samsaraActiveRun;
    const curDay = Math.max(1, Number((s.calendar && s.calendar.day) || s.day) || 1);
    let run;
    if (existing && !existing.settled && existing.missionId === mission.id) {
      recordSmallWorldReturn(false);
      run = { ...existing, difficultyId: diff.id };
    } else {
      recordSmallWorldReturn(true);
      run = {
        runId: mission.id + ":" + diff.id + ":" + curDay + ":" + Math.floor(_rngNext() * 1e6).toString(36),
        missionId: mission.id,
        difficultyId: diff.id,
        startedDay: curDay,
        settled: false
      };
    }
    gs().set({ samsaraActiveRun: run });
    return { ok: true, run, difficulty: diff, profile, cooldownRemaining: 0 };
  }

  function rollSmallWorldGearDrop(missionId, difficultyId) {
    const profile = getSmallWorldLootProfile(missionId);
    const diff = getDifficultyConfig(difficultyId);
    if (!window.GameItems || typeof window.GameItems.rollEquipmentInstance !== "function") return null;
    const pool = profile.dropPool || ["orig_reed_sword"];
    const baseId = pool[Math.floor(_rngNext() * pool.length)] || pool[0];
    return window.GameItems.rollEquipmentInstance(baseId, {
      preferredStats: profile.preferredStats,
      minTier: diff.minTier,
      forceCount: diff.affixCount,
      rng: _rngNext
    });
  }

  function advanceSmallWorldDays(days) {
    const d = Math.max(1, Math.round(Number(days) || 1));
    if (typeof gs().advanceTime === "function") {
      for (let i = 0; i < d; i++) {
        gs().advanceTime(12, "small_world_complete");
      }
      return;
    }
    const s = gs().get();
    if (window.GameCalendar && typeof window.GameCalendar.advance === "function") {
      gs().set({ calendar: window.GameCalendar.advance(s.calendar, d * 12) });
    } else {
      const nextDay = (Number(s.day) || 1) + d;
      gs().set({ day: nextDay, calendar: { ...(s.calendar || {}), day: nextDay } });
    }
  }

  function recordSmallWorldReturn(force) {
    const s = gs().get();
    if (!force && s.samsaraActiveRun && !s.samsaraActiveRun.settled && s.samsaraReturnContext && s.samsaraReturnContext.returnPoiId) {
      return s.samsaraReturnContext;
    }
    const pinned = (s.activeQuest && !s.activeQuest.isSmallWorld) ? s.activeQuest.id : null;
    const ctx = {
      returnPoiId: s.currentPoiId || "poi_shaolin",
      returnL2Id: s.activeL2Id || null,
      returnPinnedQuestId: pinned,
      returnMissionProgress: (pinned && s.missionProgress && typeof s.missionProgress === "object") ? { ...s.missionProgress } : null
    };
    gs().set({ samsaraReturnContext: ctx });
    return ctx;
  }

  function claimSmallWorldNode(missionId, choiceIdx) {
    const s = gs().get();
    const mission = SAMSARA_MISSIONS.find(m => m.id === missionId);
    if (!mission) return fail("未找到对应小世界敕令");
    const choices = Array.isArray(mission.step1Choices) ? mission.step1Choices : [];
    const idx = Number(choiceIdx);
    const ch = choices[idx];
    if (!ch) return fail("无效探查选项");
    const claimedMap = (s.samsaraClaimedNodes && typeof s.samsaraClaimedNodes === "object") ? s.samsaraClaimedNodes : {};
    const missionClaimed = (claimedMap[mission.id] && typeof claimedMap[mission.id] === "object") ? claimedMap[mission.id] : {};
    if (missionClaimed[idx]) {
      return { ok: true, alreadyClaimed: true, bonusSilver: 0, bonusQi: Number(ch.bonusQi) || 0, choice: ch };
    }
    const bonusSilver = Number(ch.bonusSilver) || 0;
    const nextClaimed = {
      ...claimedMap,
      [mission.id]: {
        ...missionClaimed,
        [idx]: { at: Date.now(), day: Number(s.day) || 1, silver: bonusSilver }
      }
    };
    gs().set({ samsaraClaimedNodes: nextClaimed });
    if (bonusSilver > 0) gs().addSilver(bonusSilver, "小世界搜获");
    if (typeof gs().advanceTime === "function") {
      gs().advanceTime(1, "small_world_explore");
    } else if (window.GameCalendar && typeof window.GameCalendar.advance === "function") {
      gs().set({ calendar: window.GameCalendar.advance(gs().get().calendar, 1) });
    }
    return { ok: true, alreadyClaimed: false, bonusSilver, bonusQi: Number(ch.bonusQi) || 0, choice: ch };
  }

  function accept(id) {
    const s = gs().get();
    const mission = [...SAMSARA_MISSIONS, ...getRealWorldQuests()].find(q => q.id === id);
    if (!mission) return fail("未找到此敕令");
    if (mission.isSmallWorld) recordSmallWorldReturn();
    const status = mission.isSmallWorld ? "small_world" : (s.currentPoiId === mission.poiId ? "arrived" : "accepted");
    const acc = Array.from(new Set([...(Array.isArray(s.acceptedQuests) ? s.acceptedQuests : []), id]));
    gs().set({
      activeQuest: mission,
      acceptedQuests: acc,
      drawnMissionId: null,
      missionProgress: { id, status },
      storyFlags: { ...(s.storyFlags || {}), ["mission:" + id + ":accepted"]: true }
    });
    gs().emit("quest", mission);
    if (window.EngineCore && window.EngineCore.plugins) window.EngineCore.plugins.runHook("onQuestEvent", { type: "accepted", questId: id, quest: mission });
    return { ok: true, mission };
  }

  function arrive(poiId) {
    const s = gs().get();
    const quest = s.activeQuest;
    if (!quest || quest.isSmallWorld || quest.poiId !== poiId || s.missionProgress?.status === "ready") return;
    gs().set({ missionProgress: { id: quest.id, status: "arrived" } });
  }

  function statusLabel(s = gs().get()) {
    if (!s.activeQuest) return "";
    if (s.activeQuest.isSmallWorld) {
      if (s.missionProgress?.status === "ready") return "守关首领已伏诛 · 可结算返界";
      return "诸天小世界 · 进行中";
    }
    if (s.missionProgress?.status === "ready") return "目标已成 · 可领取赏格";
    return s.missionProgress?.status === "arrived" || s.currentPoiId === s.activeQuest.poiId
      ? "已抵目标据点 · 可探查" : "行旅前往目标据点";
  }

  function recordBattle(won) {
    const s = gs().get();
    const quest = s.activeQuest;
    if (!won || !quest) return;
    if (!quest.isSmallWorld && s.currentPoiId !== quest.poiId) return;
    gs().set({ missionProgress: { id: quest.id, status: "ready" } });
  }

  function settle() {
    const s = gs().get();
    const mission = s.activeQuest;
    if (!mission) return fail("当前并无进行中的任务");
    if (s.missionProgress?.status !== "ready" && mission.id !== "m_shaolin_02") return fail("尚未完成任务目标");
    const merit = Number(mission.meritReward) || 0;
    const silver = Number(mission.silverReward) || 0;
    if (merit) gs().addMerit(merit, "任务结算 · " + mission.title);
    if (silver) gs().addSilver(silver, "任务赏银");
    const items = (mission.itemRewards || []).slice();
    items.forEach(({ id, qty }) => gs().addItem(id, qty, "任务奖励", { preserve: true }));
    gs().set({
      activeQuest: null,
      missionProgress: null,
      missionHistory: { ...(s.missionHistory || {}), [mission.id]: { id: mission.id, title: mission.title, category: mission.category, at: Date.now() } },
      questStats: { completed: (s.questStats?.completed || 0) + 1, failed: s.questStats?.failed || 0 }
    });
    return { ok: true, mission, merit, silver, items };
  }

  function rewardsHtml(items) {
    const escapeHtml = window.GameHUD.escapeHtml;
    return (items || []).map(({ id, qty }) => {
      const item = window.GameItems.getItem(id);
      return item ? escapeHtml(item.name) + " ×" + qty + window.GameItems.originalBadge(item) : "";
    }).filter(Boolean).join(" · ");
  }

  function claim() {
    const reward = settle();
    if (!reward.ok) return window.GameHUD.toast(reward.message);
    window.GameHUD.openEventModal({
      badge: "任务结算",
      title: reward.mission.title,
      body: '<p>善功 +' + reward.merit + ' · 银两 +' + reward.silver + '</p><p>' + rewardsHtml(reward.items) + '</p>',
      choices: [{ label: "继续", icon: "scroll" }]
    });
  }


  function completeRealQuest(questId, extra) {
    const s = gs().get();
    const quest = getRealWorldQuests().find(q => q.id === questId) || (s.activeQuest && s.activeQuest.id === questId ? s.activeQuest : null);
    if (!quest) return fail("未找到该任务");
    const hist = s.missionHistory || {};
    const alreadyDone = Object.hasOwn(hist, quest.id);
    const merit = alreadyDone ? 0 : (Number(quest.meritReward) || 0);
    const silver = alreadyDone ? 0 : (Number(quest.silverReward) || 0);
    const extraMerit = alreadyDone ? 0 : (Number(extra?.bonusMerit) || 0);
    const extraSilver = alreadyDone ? 0 : (Number(extra?.bonusSilver) || 0);
    if (merit + extraMerit) gs().addMerit(merit + extraMerit, "任务结算 · " + quest.title);
    if (silver + extraSilver) gs().addSilver(silver + extraSilver, "任务赏银 · " + quest.title);
    const items = alreadyDone ? [] : (quest.itemRewards || []).slice();
    items.forEach(({ id, qty }) => gs().addItem(id, qty, "任务奖励", { preserve: true }));

    const prevStage = window.GameStoryDirector ? window.GameStoryDirector.getStoryStage(gs().get()) : (s.storyStage || 1);
    const svFlags = window.GameStoryVol28 && window.GameStoryVol28.getStageFlagsForCompletion ? window.GameStoryVol28.getStageFlagsForCompletion(quest.id) : {};
    const nextFlags = { ...(gs().get().storyFlags || {}), ...svFlags, ["mission:" + quest.id + ":done"]: true };
    if (quest.id === "m_shaolin_05") nextFlags["vol1:completed"] = true;
    if (quest.id === "m_hanhai_01") nextFlags["hanhai:act1"] = true;
    if (quest.id === "m_hanhai_02") nextFlags["hanhai:act2"] = true;
    if (quest.id === "m_hanhai_03") nextFlags["hanhai:act3"] = true;
    if (quest.id === "m_hanhai_04") nextFlags["hanhai:completed"] = true;
    if (quest.id === "m_vol3_04") nextFlags["vol3:completed"] = true;
    if (quest.id === "m_vol4_04") nextFlags["vol4:completed"] = true;
    if (quest.id === "m_vol5_04") nextFlags["vol5:completed"] = true;
    if (quest.id === "m_vol6_03") nextFlags["vol6:completed"] = true;
    if (quest.id === "m_vol7_03") nextFlags["vol7:completed"] = true;
    if (quest.id === "m_vol8_03") {
      nextFlags["vol8:completed"] = true;
      nextFlags["ending:yishizhizun"] = true;
    }

    const nextQuest = quest.nextQuestId ? getRealWorldQuests().find(q => q.id === quest.nextQuestId && !Object.hasOwn(hist, q.id)) : null;
    const patch = {
      storyFlags: nextFlags,
      missionHistory: {
        ...hist,
        [quest.id]: { id: quest.id, title: quest.title, category: quest.category, worldName: quest.worldName, at: Date.now() }
      },
      questStats: {
        completed: (s.questStats?.completed || 0) + (alreadyDone ? 0 : 1),
        failed: s.questStats?.failed || 0
      }
    };
    const nextAcc = (Array.isArray(s.acceptedQuests) ? s.acceptedQuests : []).filter(id => id !== quest.id);
    if (nextQuest) {
      if (!nextAcc.includes(nextQuest.id)) nextAcc.push(nextQuest.id);
      patch.acceptedQuests = nextAcc;
      patch.activeQuest = nextQuest;
      patch.missionProgress = { id: nextQuest.id, status: gs().get().currentPoiId === nextQuest.poiId ? "arrived" : "accepted" };
    } else {
      patch.acceptedQuests = nextAcc;
      if (s.activeQuest?.id === quest.id) {
        patch.activeQuest = null;
        patch.missionProgress = null;
      }
    }
    const nextStage = window.GameStoryDirector
      ? window.GameStoryDirector.getStoryStage({ ...gs().get(), ...patch })
      : prevStage;
    patch.storyStage = nextStage;
    gs().set(patch);
    if (!alreadyDone && window.EngineCore && window.EngineCore.plugins) {
      window.EngineCore.plugins.runHook("onQuestEvent", { type: "completed", questId: quest.id, quest: quest, nextQuest: nextQuest, isSmallWorld: false });
    }
    if (nextQuest) gs().emit("quest", nextQuest);

    const hud = window.GameHUD;
    const esc = hud.escapeHtml;
    const combatLoot = extra?.combatLoot || {};
    const totalMerit = merit + extraMerit + (Number(combatLoot.merit) || 0);
    const totalSilver = silver + extraSilver + (Number(combatLoot.silver) || 0);
    const stageInfo = window.GameStoryDirector && nextStage > prevStage ? window.GameStoryDirector.getStoryStageInfo(nextStage) : null;
    const stageHtml = stageInfo
      ? '<p class="party-card-sub" style="margin-top:8px">【江湖时势推进】已步入 <strong>' + esc(stageInfo.label) + '</strong>，原著同伴与江湖群雄境界同步精进至「' + esc(stageInfo.capRealm) + '」阶段。</p>'
      : '';
    const nextGuide = nextQuest && nextQuest.guideText ? ('<br>指引：' + esc(nextQuest.guideText)) : '';
    const hookHtml = stageHtml + (quest.id === "m_hanhai_04"
      ? '<p class="party-card-sub" style="margin-top:8px">【外景篇引子】瀚海古碑既破，天海源秘境异光直冲霄汉。后续主线已自动追踪：<strong>神都风云 · 人榜初临</strong>' + nextGuide + '</p>'
      : (nextQuest ? '<p class="party-card-sub" style="margin-top:8px">后续主线已自动追踪：<strong>' + esc(nextQuest.title) + '</strong>（' + esc(nextQuest.objective) + '）' + nextGuide + '</p>' : ''));
    const customSummary = extra?.summary ? '<p>' + esc(extra.summary) + '</p>' : '<p>任务「' + esc(quest.title) + '」已圆满了结。</p>';
    const returnPoi = extra?.returnPoiId || quest.poiId || gs().get().currentPoiId;

    hud.openEventModal({
      badge: quest.chapter || quest.categoryLabel || "任务结算",
      title: quest.title + " · 已了结",
      body: customSummary +
        '<p>结算收益：善功 +' + totalMerit + ' · 银两 +' + totalSilver + '</p>' +
        (items.length ? '<p>获赠宝物：' + rewardsHtml(items) + '</p>' : '') +
        hookHtml,
      choices: [
        {
          label: nextQuest ? "继续推进「" + nextQuest.title + "」" : "返回江湖",
          icon: "map",
          onClick() {
            const targetPoi = nextQuest ? nextQuest.poiId : returnPoi;
            const hasL2 = !!window.WORLD_DATA?.interior_maps?.[targetPoi];
            if (window.GameRouter) window.GameRouter.go("map", { poiId: targetPoi, enterL2: hasL2 && gs().get().currentPoiId === targetPoi });
          }
        },
        {
          label: "打开任务志查看",
          icon: "scroll",
          onClick() {
            if (window.GameRouter) window.GameRouter.go("codex", { tab: "quests" });
          }
        }
      ]
    });
    return { ok: true, quest, nextQuest };
  }

  function openSmallWorld(missionId, opts) {
    const mission = SAMSARA_MISSIONS.find(m => m.id === missionId) || gs().get().activeQuest;
    const hud = window.GameHUD;
    if (!mission || !mission.isSmallWorld) return hud && hud.toast("未找到对应小世界敕令");
    const esc = hud.escapeHtml;
    const profile = getSmallWorldLootProfile(mission.id);
    const isFirstShaolinTrial = mission.id === "sw_snow_temple" && !(gs().get().missionHistory && (gs().get().missionHistory.m_shaolin_04 || gs().get().missionHistory.sw_snow_temple));
    const cd = isFirstShaolinTrial ? 0 : getSmallWorldCooldownRemaining(mission.id);
    if (cd > 0) {
      hud.toast("「" + mission.worldName + "」轮回冷却中，还需 " + cd + " 日方可再入");
      return;
    }
    const selectedDiffId = opts && opts.difficultyId;
    if (!selectedDiffId) {
      const tlSnap = window.GameTimeline && window.GameTimeline.getStatus ? window.GameTimeline.getStatus(gs().get()) : null;
      const deadlineHint = tlSnap && Number.isFinite(tlSnap.mainDaysLeft)
        ? ("当前主线节点剩余 " + Math.max(0, tlSnap.mainDaysLeft) + " 日 · 刷宝耗时会计入真实界日历")
        : "每次通关将消耗真实界 1–3 日并进入轮回冷却，请权衡主线期限";
      const diffList = ["normal", "hard", "deadly"].map(k => SAMSARA_DIFFICULTIES[k]);
      hud.openEventModal({
        badge: "诸天小世界 · 择劫入界",
        title: mission.title + " · 抉择劫难",
        body: '<div class="small-world-stage">' +
          '<div class="small-world-banner" style="background-image:url(' + esc(mission.bg) + ')">' +
            '<span class="small-world-tag">' + esc(mission.worldName) + '</span>' +
            '<span class="small-world-diff">定向词缀 · ' + esc(profile.directionLabel) + '</span>' +
          '</div>' +
          '<p class="small-world-desc">' + esc(mission.desc) + '</p>' +
          '<p class="party-card-sub">' + esc(deadlineHint) + '</p>' +
          '<div class="sw-diff-preview">' + diffList.map(d => {
            const mRew = Math.round((Number(mission.meritReward) || 0) * d.rewardMul);
            const sRew = Math.round((Number(mission.silverReward) || 0) * d.rewardMul);
            return '<p class="party-card-sub"><strong>' + esc(d.label + "（" + d.tierTag + "）") + '</strong>：' + esc(d.riskHint) + ' · 善功 ' + mRew + ' / 银两 ' + sRew + '</p>';
          }).join("") + '</div>' +
        '</div>',
        choices: diffList.map(d => ({
          label: d.label + "（" + d.tierTag + " · 耗 " + d.daysCost + " 日 · 保底" + (d.minTier === "zhen" ? "珍" : d.minTier === "jing" ? "精" : "良") + "）",
          icon: "samsara",
          onClick() { openSmallWorld(mission.id, { difficultyId: d.id }); }
        })).concat([{
          label: "暂不入界",
          icon: "map",
          onClick() {
            const cur = gs().get();
            if (!cur.samsaraActiveRun || cur.samsaraActiveRun.settled) {
              gs().set({ samsaraReturnContext: null });
            }
          }
        }])
      });
      return;
    }

    const started = startSmallWorldRun(mission.id, selectedDiffId);
    if (!started.ok) return hud.toast(started.message);
    const diff = started.difficulty;
    const run = started.run;
    if (gs().get().activeQuest?.id !== mission.id) accept(mission.id);
    const claimedForMission = (gs().get().samsaraClaimedNodes && gs().get().samsaraClaimedNodes[mission.id]) || {};
    const estMerit = Math.round((Number(mission.meritReward) || 0) * diff.rewardMul);
    const estSilver = Math.round((Number(mission.silverReward) || 0) * diff.rewardMul);

    hud.openEventModal({
      badge: "诸天小世界 · 步一 破界探查（" + diff.label + "）",
      title: mission.title,
      body: '<div class="small-world-stage">' +
        '<div class="small-world-banner" style="background-image:url(' + esc(mission.bg) + ')">' +
          '<span class="small-world-tag">' + esc(mission.worldName) + '</span>' +
          '<span class="small-world-diff">' + esc(diff.label + " · " + profile.directionLabel) + '</span>' +
        '</div>' +
        '<p class="small-world-desc">' + esc(mission.step1Intro || mission.desc) + '</p>' +
        '<p class="party-card-sub">目标 · ' + esc(mission.objective) + ' · 赏格：善功 ' + estMerit + ' · 银两 ' + estSilver + ' · 定向神兵掉落（耗 ' + diff.daysCost + ' 日）</p>' +
      '</div>',
      choices: (function () {
        const swm = window.GameTrade && window.GameTrade.getSmallWorldMerchant ? window.GameTrade.getSmallWorldMerchant(mission.id) : null;
        const extra = [];
        if (swm && swm.hasMerchant) {
          extra.push({ label: "拜访秘境行商「" + swm.name + "」（跨界买卖）", icon: "silver", tag: "跨界差价", onClick() { window.GameTrade.openSmallWorldMerchantModal(mission.id, () => openSmallWorld(mission.id, { difficultyId: diff.id })); } });
        } else if (swm && swm.hasMerchant === false) {
          extra.push({ label: "探查此界商迹（无行商 · 死域考据）", icon: "scroll", tag: "无商", onClick() { window.GameTrade.openSmallWorldMerchantModal(mission.id, () => openSmallWorld(mission.id, { difficultyId: diff.id })); } });
        }
        return extra;
      })().concat((mission.step1Choices || []).map((ch, idx) => {
        const claimed = !!claimedForMission[idx];
        return {
          label: claimed ? (ch.label + "（已搜刮）") : ch.label,
          icon: "samsara",
          onClick() {
            const res = claimSmallWorldNode(mission.id, idx);
            if (res && res.alreadyClaimed && ch.bonusSilver) {
              hud.toast("此处已搜刮完毕，不再重复获银");
            }
            openSmallWorldBossStep(mission, ch, diff, run);
          }
        };
      })).concat([{ label: "暂退回真实界", icon: "map" }])
    });
  }

  function openSmallWorldBossStep(mission, choiceTaken, diffCfg, runObj) {
    const hud = window.GameHUD;
    const esc = hud.escapeHtml;
    const diff = diffCfg || getDifficultyConfig(gs().get().samsaraActiveRun?.difficultyId);
    const profile = getSmallWorldLootProfile(mission.id);
    const run = runObj || gs().get().samsaraActiveRun;
    const estMerit = Math.round((Number(mission.meritReward) || 0) * diff.rewardMul);
    const estSilver = Math.round((Number(mission.silverReward) || 0) * diff.rewardMul);
    const bossMechs = (profile.bossMechanics || []).slice(0, diff.mechCount || 0);
    hud.openEventModal({
      badge: "诸天小世界 · 步二 守关首领战（" + diff.label + "）",
      title: mission.bossName + " 现身",
      body: '<div class="small-world-stage">' +
        '<div class="small-world-banner" style="background-image:url(' + esc(mission.bg) + ')">' +
          '<span class="small-world-tag">守关首领 · ' + esc(mission.bossName) + '</span>' +
          '<span class="small-world-diff">' + esc((mission.bossRealm || "蓄气") + " · " + diff.label) + '</span>' +
        '</div>' +
        '<p class="small-world-desc">' + esc(choiceTaken?.note || "杀机骤至，守关首领已挡住归路！") + '</p>' +
        '<p class="party-card-sub">战胜后一次性结算：善功 +' + estMerit + ' · 银两 +' + estSilver + ' · 定向「' + esc(profile.directionLabel) + '」词缀装备（耗 ' + diff.daysCost + ' 日）。</p>' +
      '</div>',
      choices: [
        {
          label: "拔兵迎战「" + mission.bossName + "」",
          icon: "blade",
          onClick() {
            const s = gs().get();
            window.GameRouter.go("battle", {
              mode: "campaign",
              fieldId: mission.id === "sw_snow_temple" ? "shaolin" : mission.id === "sw_sword_tomb" ? "xijiange" : "hanhai",
              missionContext: {
                type: "small_world_boss",
                missionId: mission.id,
                bossName: mission.bossName,
                runId: run ? run.runId : null,
                difficultyId: diff.id
              },
              left: { qi: 48 + (choiceTaken?.bonusQi || 0) },
              right: {
                name: mission.bossName,
                realm: mission.bossRealm || s.realm || "蓄气",
                weaponKind: mission.bossWeapon || "blade",
                boss: true,
                sparScale: Number(((mission.sparScale || 0.96) * diff.scaleMul).toFixed(2)),
                bossMechanics: bossMechs
              }
            });
          }
        },
        { label: "退回六道光柱", icon: "samsara", onClick() { window.GameRouter.go("hub"); } }
      ]
    });
  }

  function completeSmallWorld(missionId, combatLoot, opts) {
    const s = gs().get();
    const mission = SAMSARA_MISSIONS.find(m => m.id === missionId) || s.activeQuest;
    if (!mission) return { ok: false, message: "未找到对应小世界敕令" };
    const activeRun = s.samsaraActiveRun;
    const settledMap = (s.samsaraSettledRuns && typeof s.samsaraSettledRuns === "object") ? s.samsaraSettledRuns : {};
    const runId = (opts && opts.runId) || (combatLoot && combatLoot.runId) || null;
    if (!runId || typeof runId !== "string") {
      return { ok: false, invalidRun: true, message: "缺少有效的六道挑战编号，拒绝重复或越权结算" };
    }
    if (settledMap[runId]) {
      return { ok: false, duplicate: true, runId, message: "此次六道结算已领取，不可重复领赏" };
    }
    if (!activeRun || activeRun.settled || activeRun.missionId !== mission.id || activeRun.runId !== runId) {
      return { ok: false, invalidRun: true, runId, message: "当前并无匹配的有效六道挑战，不可结算" };
    }
    // 难度锁死为入界时记录的 activeRun.difficultyId，忽略调用方传入的 difficultyId，杜绝「常劫入界、结算传死劫领奖」
    const diffId = activeRun.difficultyId || "normal";
    const diff = getDifficultyConfig(diffId);
    const profile = getSmallWorldLootProfile(mission.id);
    const finalRunId = runId;
    // 事务加固：先把该 runId 标记为已结算并封存 activeRun，再发放奖励与触发 onQuestEvent，堵死钩子内同步重入双发
    gs().set({
      samsaraSettledRuns: { ...settledMap, [finalRunId]: { missionId: mission.id, difficultyId: diff.id, day: Math.max(1, Number((s.calendar && s.calendar.day) || s.day) || 1), pending: true } },
      samsaraActiveRun: { ...activeRun, settled: true }
    });
    const merit = Math.round((Number(mission.meritReward) || 0) * diff.rewardMul);
    const silver = Math.round((Number(mission.silverReward) || 0) * diff.rewardMul);
    if (merit) gs().addMerit(merit, "六道小世界结算 · " + mission.title + "（" + diff.label + "）");
    if (silver) gs().addSilver(silver, "六道小世界赏银（" + diff.label + "）");
    const items = (mission.itemRewards || []).slice();
    items.forEach(({ id, qty }) => gs().addItem(id, qty, "任务奖励", { preserve: true }));
    const droppedGear = rollSmallWorldGearDrop(mission.id, diff.id);
    if (droppedGear && droppedGear.id) {
      gs().addItem(droppedGear.id, 1, "六道首领词缀掉落", { preserve: true });
    }
    advanceSmallWorldDays(diff.daysCost);
    const afterDay = Math.max(1, Number((gs().get().calendar && gs().get().calendar.day) || gs().get().day) || 1);
    const cooldownUntilDay = afterDay + diff.cooldownDays;
    if (window.EngineCore && window.EngineCore.plugins) window.EngineCore.plugins.runHook("onQuestEvent", { type: "completed", questId: mission.id, quest: mission, isSmallWorld: true, difficultyId: diff.id });
    const sNow = gs().get();
    const nextHist = {
      ...(sNow.missionHistory || {}),
      [mission.id]: { id: mission.id, title: mission.title, category: "samsara", worldName: mission.worldName, difficultyId: diff.id, at: Date.now() }
    };
    const nextFlags = { ...(sNow.storyFlags || {}) };
    let autoNextQuest = null;
    if (nextHist.m_shaolin_03 && !nextHist.m_shaolin_04) {
      nextHist.m_shaolin_04 = { id: "m_shaolin_04", title: "六道初试 · 轮回试炼", category: "sect", worldName: "六道轮回广场", at: Date.now() };
      nextFlags["mission:m_shaolin_04:done"] = true;
      autoNextQuest = getRealWorldQuests().find(q => q.id === "m_shaolin_05") || null;
    }
    const retCtx = (sNow.samsaraReturnContext && typeof sNow.samsaraReturnContext === "object") ? sNow.samsaraReturnContext : {};
    const targetPoi = retCtx.returnPoiId || sNow.currentPoiId || "poi_shaolin";
    const targetL2 = (retCtx.returnL2Id && retCtx.returnL2Id === targetPoi) ? retCtx.returnL2Id : null;
    let restoredQuest = autoNextQuest;
    if (!restoredQuest && retCtx.returnPinnedQuestId && !Object.hasOwn(nextHist, retCtx.returnPinnedQuestId)) {
      restoredQuest = getRealWorldQuests().find(q => q.id === retCtx.returnPinnedQuestId) || null;
    }
    const nextClaimed = { ...(sNow.samsaraClaimedNodes || {}) };
    delete nextClaimed[mission.id];
    const nextSettled = { ...(sNow.samsaraSettledRuns || {}), [finalRunId]: { missionId: mission.id, difficultyId: diff.id, day: afterDay } };
    const nextCooldowns = { ...(sNow.samsaraCooldowns || {}), [mission.id]: cooldownUntilDay };
    const targetPoiObj = (window.WORLD_DATA && Array.isArray(window.WORLD_DATA.pois))
      ? window.WORLD_DATA.pois.find(p => p.id === targetPoi)
      : null;
    const targetPoiName = targetPoiObj ? targetPoiObj.name : (targetPoi === "poi_shaolin" ? "少林" : "真实界");
    gs().set({
      activeQuest: restoredQuest,
      missionProgress: restoredQuest
        ? ((retCtx.returnMissionProgress && retCtx.returnMissionProgress.id === restoredQuest.id)
            ? { ...retCtx.returnMissionProgress }
            : { id: restoredQuest.id, status: targetPoi === restoredQuest.poiId ? "arrived" : "accepted" })
        : null,
      currentPoiId: targetPoi,
      activeL2Id: targetL2,
      samsaraReturnContext: null,
      samsaraActiveRun: null,
      samsaraClaimedNodes: nextClaimed,
      samsaraSettledRuns: nextSettled,
      samsaraCooldowns: nextCooldowns,
      storyFlags: nextFlags,
      missionHistory: nextHist,
      questStats: { completed: (sNow.questStats?.completed || 0) + 1, failed: sNow.questStats?.failed || 0 }
    });
    if (restoredQuest) gs().emit("quest", restoredQuest);
    const totalMerit = merit + (combatLoot?.merit || 0);
    const totalSilver = silver + (combatLoot?.silver || 0);
    const hud = window.GameHUD;
    if (hud && hud.openEventModal) {
      const esc = hud.escapeHtml;
      const gearItem = droppedGear && droppedGear.item;
      const gearAffixes = (droppedGear && droppedGear.affixData && droppedGear.affixData.affixes) || [];
      const gearHtml = gearItem
        ? ('<div class="sw-loot-card"><p><strong>定向掉落 · ' + esc(gearItem.name) + '</strong>（' + esc(profile.directionLabel) + '）</p>' +
           gearAffixes.map(a => '<p class="party-card-sub">' + esc(a.label || (a.name + " +" + a.value)) + '</p>').join("") + '</div>')
        : "";
      const choices = [];
      if (gearItem && gearItem.slot && typeof gs().equipItem === "function") {
        choices.push({
          label: "立即换装「" + gearItem.name + "」并回归「" + targetPoiName + "」",
          icon: "blade",
          onClick() {
            gs().equipItem(gearItem.slot, gearItem.id);
            hud.toast("已换装「" + gearItem.name + "」");
            window.GameRouter.go("map", { poiId: targetPoi, enterL2: !!targetL2 });
          }
        });
      }
      choices.push({
        label: "收入行囊并回归「" + targetPoiName + "」",
        icon: "map",
        onClick() {
          window.GameRouter.go("map", { poiId: targetPoi, enterL2: !!targetL2 });
        }
      });
      hud.openEventModal({
        badge: "六道轮回 · 步三 返界结算（" + diff.label + "）",
        title: mission.title + " · 敕令已了",
        body: '<p>白光垂落，你已斩杀「' + esc(mission.bossName) + '」（' + esc(diff.label) + '），回归真实界「' + esc(targetPoiName) + '」。</p>' +
          '<p>结算收益：善功 +' + totalMerit + ' · 银两 +' + totalSilver + ' · 耗时 ' + diff.daysCost + ' 日（此界冷却 ' + diff.cooldownDays + ' 日）</p>' +
          gearHtml +
          (items.length ? '<p>战利品：' + rewardsHtml(items) + '</p>' : ''),
        choices
      });
    }
    return { ok: true, runId: finalRunId, difficultyId: diff.id, merit, silver, droppedGear, daysCost: diff.daysCost, cooldownUntilDay, targetPoi, targetL2, restoredQuestId: restoredQuest ? restoredQuest.id : null };
  }

  function openCard() {
    const result = draw();
    const hud = window.GameHUD;
    if (!result.ok) return hud.toast(result.message);
    const mission = result.mission;
    const esc = hud.escapeHtml;
    hud.openEventModal({
      badge: mission.path,
      title: "六道轮回 · 诸天小世界敕令",
      body: '<article class="mission-slip samsara-card">' +
        '<div class="small-world-banner" style="background-image:url(' + esc(mission.bg) + ');margin-bottom:10px">' +
          '<span class="small-world-tag">' + esc(mission.worldName) + '</span>' +
          '<span class="small-world-diff">' + esc(mission.difficulty) + '</span>' +
        '</div>' +
        '<div class="mission-top"><h4 class="mission-title">' + esc(mission.title) + '</h4>' +
          '<span class="seal-tag ' + (mission.deathMission ? "crimson" : "gold") + '">' + (mission.deathMission ? "死亡任务 · " : "") + esc(mission.difficulty) + '</span></div>' +
        '<p>' + esc(mission.desc) + '</p><p>目标 · ' + esc(mission.objective) + '</p>' +
        '<p class="party-card-sub">善功 ' + mission.meritReward + ' · 银两 ' + mission.silverReward + ' · ' + rewardsHtml(mission.itemRewards) + '</p>' +
      '</article>',
      choices: [
        {
          label: "接取并踏入小世界",
          icon: "samsara",
          onClick() {
            const accepted = accept(mission.id);
            if (!accepted.ok) return hud.toast(accepted.message);
            hud.toast("六道光柱降临 · 传送至「" + mission.worldName + "」");
            openSmallWorld(mission.id);
          }
        },
        { label: "稍后再定", icon: "scroll" }
      ]
    });
  }

  window.GameMissions = {
    claimSmallWorldNode,
    recordSmallWorldReturn,
    list,
    listAllQuests,
    getRealWorldQuests,
    pinQuest,
    unpinQuest,
    draw,
    accept,
    arrive,
    recordBattle,
    settle,
    statusLabel,
    openCard,
    SAMSARA_DIFFICULTIES,
    SAMSARA_LOOT_PROFILES,
    getSmallWorldLootProfile,
    getSmallWorldCooldownRemaining,
    startSmallWorldRun,
    rollSmallWorldGearDrop,
    openSmallWorld,
    completeSmallWorld,
    completeRealQuest,
    claim
  };
})();
