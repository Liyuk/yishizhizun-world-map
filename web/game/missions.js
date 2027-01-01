(function () {
  "use strict";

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
      id: "m_hanhai_01",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "瀚海篇 · 第一幕",
      title: "西出玉门 · 瀚海风声",
      poiId: "poi_yuhai",
      worldName: "真实界 · 鱼海（小江东）",
      difficulty: "开窍 · 入门",
      desc: "离少林西出玉门关，穿越黄沙抵达瀚海明珠「鱼海」，在客栈驿站与胡商总集补给干粮，打听沙盗横行与草原密使异动。",
      objective: "前往鱼海（小江东）天海源驿站或胡商驼队总集补给干粮并打听西域风声",
      bossName: "",
      nextQuestId: "m_hanhai_02",
      meritReward: 260,
      silverReward: 55,
      itemRewards: [{ id: "orig_waterskin", qty: 1 }, { id: "food:军中干粮", qty: 3 }]
    },
    {
      id: "m_hanhai_02",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "瀚海篇 · 第二幕",
      title: "沙海马贼 · 血战黄沙",
      poiId: "poi_luorihai",
      worldName: "真实界 · 落日海（马匪哨）",
      difficulty: "开窍 · 普通",
      desc: "沿线商队频遭赤沙马贼劫掠，传闻其背后有草原铁骑暗中接济。前往落日海马匪哨或鱼海北关迎击马贼伏兵。",
      objective: "击败「赤沙马贼首领」，夺回商路补给与密信",
      bossName: "赤沙马贼首领",
      nextQuestId: "m_hanhai_03",
      meritReward: 380,
      silverReward: 88,
      itemRewards: [{ id: "orig_river_blade", qty: 1 }, { id: "orig_med_bruise", qty: 2 }, { id: "food:军中干粮", qty: 2 }]
    },
    {
      id: "m_hanhai_03",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "瀚海篇 · 第三幕",
      title: "绿洲密探 · 魔门踪迹",
      poiId: "poi_yuhai",
      worldName: "真实界 · 鱼海（小江东）",
      difficulty: "开窍 · 进阶",
      desc: "从马贼身上搜出的密信直指鱼海湖心岛与西域密宗客院。魔门暗桩正与草原密使接头，可选择潜查智取或当场武力破局。",
      objective: "在鱼海内城（湖心岛水榭 / 密宗客院 / 城主府）查明魔门踪迹并破局",
      bossName: "魔门暗桩首领",
      nextQuestId: "m_hanhai_04",
      meritReward: 460,
      silverReward: 95,
      itemRewards: [{ id: "orig_med_inner", qty: 2 }]
    },
    {
      id: "m_hanhai_04",
      category: "sect",
      categoryLabel: "门派与主线",
      chapter: "瀚海篇 · 第四幕",
      title: "瀚海古碑 · 开窍破关",
      poiId: "poi_yuhai",
      worldName: "真实界 · 鱼海绿洲 / 贪汗古碑",
      difficulty: "开窍 · 首领",
      desc: "魔门黑沙教护法沙罗陀已潜入城西绿洲清泉与北出贪汗古碑，欲借地脉阴煞强开秘境。此战关乎西域安危，亦是破入外景前的大考。",
      objective: "在鱼海城西绿洲清泉 / 北出贪汗哨关或贪汗秘境击败「黑沙教护法 · 沙罗陀」",
      bossName: "黑沙教护法 · 沙罗陀",
      nextQuestId: "m_vol3_01",
      meritReward: 680,
      silverReward: 150,
      itemRewards: [{ id: "orig_tide_sword", qty: 1 }, { id: "orig_tech_ridge_step", qty: 1 }, { id: "orig_med_qi", qty: 2 }]
    },
    {
      id: "m_hanhai_side_caravan",
      category: "side",
      categoryLabel: "江湖奇遇 · 支线",
      title: "驼铃暗契 · 胡商失货",
      poiId: "poi_yuhai",
      worldName: "真实界 · 鱼海胡商总集",
      difficulty: "开窍 · 支线",
      desc: "鱼海胡商驼队总集的西域药商遗失一匣冰心雪莲，疑被流沙集黑道截胡，愿以骏驼与重金酬谢追回之人。",
      objective: "于鱼海胡商驼队总集接洽胡商，追回失落的西域药匣",
      bossName: "流沙劫货匪",
      meritReward: 240,
      silverReward: 90,
      itemRewards: [{ id: "orig_camel", qty: 1 }, { id: "food:军中干粮", qty: 3 }]
    },
    {
      id: "m_hanhai_side_gu",
      category: "side",
      categoryLabel: "江湖奇遇 · 支线",
      title: "金裟古井 · 顾堡旧闻",
      poiId: "poi_jinsha",
      worldName: "真实界 · 金裟绿洲（顾家堡）",
      difficulty: "开窍 · 支线",
      desc: "金裟绿洲顾家堡后院古井连夜传出金铁交鸣，堡中长老怀疑有邪修暗布阴阵，广邀路过俊彦相助勘破。",
      objective: "前往金裟绿洲（顾家堡）探查古井异响并化解阴阵危机",
      bossName: "古井邪修",
      meritReward: 300,
      silverReward: 78,
      itemRewards: [{ id: "orig_med_detox", qty: 2 }, { id: "orig_water_charm", qty: 1 }]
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
    },
    {
          "id": "m_vol3_01",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷三 · 神都风云",
          "title": "神都风云 · 人榜初临",
          "poiId": "poi_shendu",
          "worldName": "真实界 · 中州神都",
          "difficulty": "外景 · 初阶",
          "desc": "瀚海一战后狂刀威名传入中原。初抵大晋神都，望天门与六扇门朱衣楼暗流涌动，可凭刀名闯人榜或借苏氏旧帖暗察局势。",
          "objective": "前往中州神都（望天门 / 六扇门朱衣楼 / 神威侯苏氏府邸）立稳脚跟",
          "bossName": "人榜挑战者",
          "nextQuestId": "m_vol3_02",
          "meritReward": 780,
          "silverReward": 160,
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol3_02",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷三 · 华洲洗剑",
          "title": "华洲洗剑 · 剑意争锋",
          "poiId": "poi_xijiange",
          "worldName": "真实界 · 华洲洗剑阁",
          "difficulty": "外景 · 进阶",
          "desc": "应江芷微之邀赴华洲北洗剑阁。持剑六派之首剑气森严，于洗剑寒潭与试剑台印证外景剑意，方能赢得剑宗敬重。",
          "objective": "前往华洲洗剑阁（试剑演武台 / 洗剑寒潭）与执剑长老实战论剑",
          "bossName": "洗剑阁执剑长老",
          "nextQuestId": "m_vol3_03",
          "meritReward": 960,
          "silverReward": 185,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol3_03",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷三 · 北周风雷",
          "title": "北周长乐 · 疯王义结",
          "poiId": "poi_changle",
          "worldName": "真实界 · 北周长乐 / 陪京",
          "difficulty": "外景 · 进阶",
          "desc": "北上大周长乐城，结识胸怀人道大志的疯王高览。此时陪京曹氏与飞雁湖暗藏罗教外景密使，须择机破局。",
          "objective": "在北周长乐或陪京曹氏祖宅挫败罗教外景密使暗局",
          "bossName": "罗教外景密使",
          "nextQuestId": "m_vol3_04",
          "meritReward": 1180,
          "silverReward": 210,
          "itemRewards": [
                {
                      "id": "orig_med_detox",
                      "qty": 2
                },
                {
                      "id": "orig_med_qi",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol3_04",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷三 · 雪山仙迹",
          "title": "大雪山秘 · 仙迹元皇",
          "poiId": "poi_xueshan",
          "worldName": "真实界 · 大雪山 / 金帐王庭",
          "difficulty": "外景 · 首领",
          "desc": "追索魔门线索至大雪山九古墓与草原边缘，揭开上古守陵秘辛。击溃魔宗护法后，神秘组织「仙迹」向你递出代号「元皇」的玉符。",
          "objective": "在大雪山或古纳河金帐王庭击败「雪山魔宗护法 · 巴图尔」",
          "bossName": "雪山魔宗护法 · 巴图尔",
          "nextQuestId": "m_vol4_01",
          "meritReward": 1650,
          "silverReward": 280,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol3_side_guangling",
          "category": "side",
          "categoryLabel": "江湖奇遇 · 支线",
          "title": "广陵水榭 · 王氏棋局",
          "poiId": "poi_guangling",
          "worldName": "真实界 · 江东广陵",
          "difficulty": "外景 · 支线",
          "desc": "江东王氏王思远于广陵宗祠水榭设局论势，席间白骨教刺客暗藏杀机。",
          "objective": "拜访广陵王氏祖宅，识破并击退白骨教刺客",
          "bossName": "白骨教刺客",
          "meritReward": 620,
          "silverReward": 140,
          "itemRewards": [
                {
                      "id": "orig_med_bruise",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol3_side_chunyang",
          "category": "side",
          "categoryLabel": "江湖奇遇 · 支线",
          "title": "纯阳观云 · 剑意问心",
          "poiId": "poi_chunyang",
          "worldName": "真实界 · 北周纯阳宗",
          "difficulty": "外景 · 支线",
          "desc": "北周纯阳宗观云剑台云海翻涌，冲和道长邀江湖后俊论剑问心。",
          "objective": "前往北周纯阳宗观云剑台拜会冲和道长",
          "bossName": "纯阳护法道人",
          "meritReward": 680,
          "silverReward": 130,
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol4_01",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷四 · 东海潮起",
          "title": "东海潮起 · 望潮拍卖",
          "poiId": "poi_wangchaoshi",
          "worldName": "真实界 · 东海望潮石 / 剑庄",
          "difficulty": "外景高阶",
          "desc": "海外仙山异动频生，望潮石拍卖岛与东海剑庄风云汇聚。一卷标注海眼与蓬莱古路的玉简引来四方觊觎。",
          "objective": "前往东海望潮石或东海剑庄（何家）夺得海外仙山古玉简",
          "bossName": "东海悍寇头目",
          "nextQuestId": "m_vol4_02",
          "meritReward": 1450,
          "silverReward": 260,
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol4_02",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷四 · 海眼妖踪",
          "title": "海眼妖踪 · 妖皇遗殿",
          "poiId": "poi_haiyan",
          "worldName": "真实界 · 东海海眼 / 龙台古墓",
          "difficulty": "半步法身",
          "desc": "循玉简潜入东海海眼妖皇殿与龙台古墓外围，妖圣残卫苏醒阻路，幕后似有生死无常宗与魔门窥伺。",
          "objective": "在东海海眼妖皇殿或龙台古墓入口击退「海眼妖圣残卫」",
          "bossName": "海眼妖圣残卫",
          "nextQuestId": "m_vol4_03",
          "meritReward": 1850,
          "silverReward": 310,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol4_03",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷四 · 南荒血战",
          "title": "南荒十万山 · 血衣围杀",
          "poiId": "poi_xueyijiao",
          "worldName": "真实界 · 荒荡山 / 南州庐阳",
          "difficulty": "半步法身",
          "desc": "南荒十万大山妖气弥漫，血衣教联手神话外围宗师设下杀局围攻故交齐正言，须火速驰援破围。",
          "objective": "前往荒荡山血衣教或南州庐阳击败「血衣教宗师 · 血手罗刹」",
          "bossName": "血衣教宗师 · 血手罗刹",
          "nextQuestId": "m_vol4_04",
          "meritReward": 2200,
          "silverReward": 340,
          "itemRewards": [
                {
                      "id": "orig_med_detox",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol4_04",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷四 · 绝刀破关",
          "title": "绝刀遗迹 · 半步破关",
          "poiId": "poi_zhenwu",
          "worldName": "真实界 · 华洲真武派 / 南州",
          "difficulty": "宗师 · 首领",
          "desc": "感应霸王绝刀残韵之际，神话黑衣宗师携魔佛因果杀局合围而来。唯有破此死局，方见法身大道之门。",
          "objective": "在华洲真武派或南州州城击败「神话黑衣宗师」",
          "bossName": "神话黑衣宗师",
          "nextQuestId": "m_vol5_01",
          "meritReward": 2900,
          "silverReward": 420,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 3
                },
                {
                      "id": "orig_med_qi",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol4_side_langya",
          "category": "side",
          "categoryLabel": "江湖奇遇 · 支线",
          "title": "琅琊琴音 · 余湖旧约",
          "poiId": "poi_langya",
          "worldName": "真实界 · 蓬州琅琊",
          "difficulty": "外景高阶 · 支线",
          "desc": "蓬州琅琊余湖琅嬛琴阁夜传焦尾异响，阮玉书邀你共破琴音心魔阵。",
          "objective": "前往琅琊琅嬛琴阁助阮氏破除心魔异响",
          "bossName": "琴魔残影",
          "meritReward": 950,
          "silverReward": 180,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol4_side_yuhuang",
          "category": "side",
          "categoryLabel": "江湖奇遇 · 支线",
          "title": "玉皇问丹 · 玄天论道",
          "poiId": "poi_yuhuang",
          "worldName": "真实界 · 玉皇山玄天宗",
          "difficulty": "外景高阶 · 支线",
          "desc": "中州玉皇山玄天宗丹阁开炉，道门丹师愿以护脉灵丹酬谢护法之人。",
          "objective": "前往玉皇山玄天宗丹阁论道护法",
          "bossName": "劫丹邪道",
          "meritReward": 980,
          "silverReward": 190,
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol5_01",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷五 · 昆仑立基",
          "title": "昆仑开宫 · 玉虚立基",
          "poiId": "poi_yuxugong",
          "worldName": "真实界 · 昆仑玉虚宫",
          "difficulty": "法身 · 初阶",
          "desc": "踏足万山之祖昆仑，重开尘封万古的玉虚宫朱红大门。三十六口古井波澜再起，以「元皇」之名重立元始道统。",
          "objective": "前往昆仑玉虚宫（朱红大门 / 三十六口古井 / 玉清正殿）开启玉虚道统",
          "bossName": "古井镇守傀儡",
          "nextQuestId": "m_vol5_02",
          "meritReward": 3200,
          "silverReward": 460,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol5_02",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷五 · 金刚论禅",
          "title": "葬神佛影 · 金刚论禅",
          "poiId": "poi_jingangsi",
          "worldName": "真实界 · 葬神山金刚寺",
          "difficulty": "法身 · 进阶",
          "desc": "西极阿难因果暗动，葬神山金刚寺密宗法王镇守西域边陲。登临金顶法王殿印证大日金身与如来神掌，查明灵山异象。",
          "objective": "前往葬神山金刚寺（金顶法王殿）与密宗法王法身印证",
          "bossName": "金刚寺密宗法王",
          "nextQuestId": "m_vol5_03",
          "meritReward": 3800,
          "silverReward": 520,
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol5_03",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷五 · 西极灵山",
          "title": "西极灵山 · 逆转万佛",
          "poiId": "poi_lingshan_ruin",
          "worldName": "真实界 · 西极灵山遗迹",
          "difficulty": "法身 · 进阶",
          "desc": "灵山坠落遗迹残瓦遍地，万佛逆转大阵深处通幽裂隙隐现。阿难魔念借残阵诱敌，须破其法相方能全身而退。",
          "objective": "在西极灵山遗迹或西游大雷音寺破除万佛残阵并击退「阿难魔念化身」",
          "bossName": "阿难魔念化身",
          "nextQuestId": "m_vol5_04",
          "meritReward": 4600,
          "silverReward": 600,
          "itemRewards": [
                {
                      "id": "orig_med_detox",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol5_04",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷五 · 逆斩心魔",
          "title": "诸果之因 · 法身圆满",
          "poiId": "poi_yuxugong",
          "worldName": "真实界 · 昆仑玄冰灵池",
          "difficulty": "法身 · 首领",
          "desc": "魔佛阿难因果投影循因果线反扑昆仑。于玄冰灵池青莲畔悟透「诸果之因」，逆斩魔佛投影，奠定天仙与传说根基。",
          "objective": "于昆仑玉虚宫玄冰灵池击败「魔佛阿难 · 因果投影」",
          "bossName": "魔佛阿难 · 因果投影",
          "nextQuestId": "m_vol6_01",
          "meritReward": 6200,
          "silverReward": 780,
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
          "id": "m_vol5_side_lankesi",
          "category": "side",
          "categoryLabel": "江湖奇遇 · 支线",
          "title": "兰柯显化 · 禅心试炼",
          "poiId": "poi_lankesi",
          "worldName": "真实界 · 南荒兰柯寺",
          "difficulty": "法身 · 支线",
          "desc": "南荒兰柯寺显化秘径开启，佛门古刹梵音荡魔，可借机平复法身业火。",
          "objective": "前往南荒兰柯寺完成禅心印证",
          "bossName": "业火心魔",
          "meritReward": 1800,
          "silverReward": 260,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 2
                }
          ]
    },
    {
          "id": "m_vol6_01",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷六 · 万界通识",
          "title": "万界通识 · 光脉初连",
          "poiId": "poi_mw_wanjie_mall",
          "worldName": "诸天 · 万界商城 / 昆仑",
          "difficulty": "传说 · 初阶",
          "desc": "末劫征兆初显，你主导炼制「万界通识符」，在昆仑玉虚与万界中枢架设因果光脉，汇聚众生愿力与诸天讯息。",
          "objective": "前往万界商城或昆仑玉虚宫点亮万界通识因果光脉",
          "bossName": "虚空劫灵",
          "nextQuestId": "m_vol6_02",
          "meritReward": 7200,
          "silverReward": 880,
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 4
                }
          ]
    },
    {
          "id": "m_vol6_02",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷六 · 收束他我",
          "title": "诸天收束 · 他我归一",
          "poiId": "poi_mw_hub",
          "worldName": "外环星海 · 彼岸星海总枢",
          "difficulty": "传说 · 进阶",
          "desc": "循万界通识光脉踏入诸天大千世界与宙光碎片，点化收束无数他我，却遭幕后古老者棋子截道阻击。",
          "objective": "在彼岸星海总枢或昆仑界击败「宙光截道使」",
          "bossName": "宙光截道使",
          "nextQuestId": "m_vol6_03",
          "meritReward": 9500,
          "silverReward": 1050,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 4
                }
          ]
    },
    {
          "id": "m_vol6_03",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷六 · 诸界唯一",
          "title": "诸界唯一 · 传说登极",
          "poiId": "poi_changle",
          "worldName": "真实界 · 北周长乐封天台",
          "difficulty": "传说 · 首领",
          "desc": "北周人皇高览一统中原、登坛封天。金皇暗棋联手妖圣魔尊化身突袭封天台，此战既定人道大势，亦助你证得诸界唯一传说境。",
          "objective": "在北周长乐九层封天台击败「妖圣魔尊联手化身」",
          "bossName": "妖圣魔尊联手化身",
          "nextQuestId": "m_vol7_01",
          "meritReward": 14500,
          "silverReward": 1400,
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
          "id": "m_vol6_side_fusang",
          "category": "side",
          "categoryLabel": "江湖奇遇 · 支线",
          "title": "扶桑神树 · 妖界秘约",
          "poiId": "poi_haiyan",
          "worldName": "东海 · 海眼 / 扶桑古树",
          "difficulty": "传说 · 支线",
          "desc": "扶桑神根界门震颤，妖族古部寻求末劫同盟，前往海眼查探可结善缘。",
          "objective": "前往东海海眼妖皇殿或扶桑古树平息妖界异动",
          "bossName": "扶桑炎妖将",
          "meritReward": 3600,
          "silverReward": 480,
          "itemRewards": [
                {
                      "id": "orig_med_detox",
                      "qty": 3
                }
          ]
    },
    {
          "id": "m_vol7_01",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷七 · 九幽血海",
          "title": "九幽血海 · 深入暗面",
          "poiId": "poi_u_xuehai",
          "worldName": "下极 · 九幽血海 / 黄泉",
          "difficulty": "造化 · 初阶",
          "desc": "纪元末劫全面爆发，九幽魔潮逆卷真实界。深入九幽血海与黄泉石庙，直面魔佛与九幽邪神布下的暗面杀局。",
          "objective": "前往九幽血海或九幽黄泉击败「九幽血海魔尊」",
          "bossName": "九幽血海魔尊",
          "nextQuestId": "m_vol7_02",
          "meritReward": 18000,
          "silverReward": 1600,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 5
                }
          ]
    },
    {
          "id": "m_vol7_02",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷七 · 真空家乡",
          "title": "真空家乡 · 因果反制",
          "poiId": "poi_u_redmt",
          "worldName": "下极 · 赤色山脉 / 真空家乡",
          "difficulty": "造化 · 进阶",
          "desc": "看破魔佛欲借你「做减求空」收割因果的万古算计。于赤色山脉与真空家乡外围，择机以元始九印或顾小桑因果线反向设局。",
          "objective": "在赤色山脉或真空家乡白莲圣殿击败「白莲无生法相」",
          "bossName": "白莲无生法相",
          "nextQuestId": "m_vol7_03",
          "meritReward": 24000,
          "silverReward": 2000,
          "itemRewards": [
                {
                      "id": "orig_med_qi",
                      "qty": 5
                }
          ]
    },
    {
          "id": "m_vol7_03",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷七 · 九重天阙",
          "title": "九重天阙 · 天庭遗恨",
          "poiId": "poi_h_nantianmen",
          "worldName": "上极 · 九重天南天门 / 瑶池",
          "difficulty": "造化 · 首领",
          "desc": "九幽动乱引动太古天庭遗迹剧烈共振。登临南天门残骸与九重天瑶池，斩灭太古天庭劫煞，占据过去未来时光长河。",
          "objective": "在九重天南天门残骸或瑶池击败「太古天庭劫煞」",
          "bossName": "太古天庭劫煞",
          "nextQuestId": "m_vol8_01",
          "meritReward": 36000,
          "silverReward": 2800,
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
    },
    {
          "id": "m_vol7_side_dizang",
          "category": "side",
          "categoryLabel": "江湖奇遇 · 支线",
          "title": "阴世地藏 · 幽冥渡魂",
          "poiId": "poi_u_dizang",
          "worldName": "下极 · 阴世地藏净土",
          "difficulty": "造化 · 支线",
          "desc": "阴世地藏净土孤悬九幽暗面，前往护持渡魂法阵可消弭末劫戾气。",
          "objective": "前往阴世地藏净土击退侵扰魔众",
          "bossName": "幽冥蚀魂魔",
          "meritReward": 8500,
          "silverReward": 900,
          "itemRewards": [
                {
                      "id": "orig_med_detox",
                      "qty": 4
                }
          ]
    },
    {
          "id": "m_vol8_01",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷八 · 彼岸苦海",
          "title": "苦海彼岸 · 做减求空",
          "poiId": "poi_h_doushuai",
          "worldName": "上极 · 三十三天兜率宫",
          "difficulty": "彼岸 · 初阶",
          "desc": "诸世之外苦海翻涌，万古古老者相继落子。于三十三天兜率宫外定住元始道心，或借地球现代锚点守住本我真灵。",
          "objective": "前往三十三天兜率宫或彼岸星海总枢收束终极因果",
          "bossName": "彼岸劫影",
          "nextQuestId": "m_vol8_02",
          "meritReward": 42000,
          "silverReward": 3200,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 6
                }
          ]
    },
    {
          "id": "m_vol8_02",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷八 · 逆斩魔佛",
          "title": "逆斩魔佛 · 终局对决",
          "poiId": "poi_u_origin",
          "worldName": "终局 · 生死原点 / 九重天建木",
          "difficulty": "彼岸 · 终局首领",
          "desc": "九重天建木与九幽生死原点轰然相撞，魔佛阿难终局法身横亘纪元尽头。一刀斩断万古算计，诸果之因尽归己身！",
          "objective": "于生死原点或九重天建木击败「魔佛阿难 · 终局法身」",
          "bossName": "魔佛阿难 · 终局法身",
          "nextQuestId": "m_vol8_03",
          "meritReward": 80000,
          "silverReward": 6000,
          "itemRewards": [
                {
                      "id": "orig_med_inner",
                      "qty": 8
                },
                {
                      "id": "orig_med_qi",
                      "qty": 8
                }
          ]
    },
    {
          "id": "m_vol8_03",
          "category": "sect",
          "categoryLabel": "门派与主线",
          "chapter": "卷八 · 一世为尊",
          "title": "烟雨归舟 · 一世为尊",
          "poiId": "poi_me_city",
          "worldName": "现世锚点 · 现代都市 / 莲台故地",
          "difficulty": "终章 · 圆满",
          "desc": "纪元新开，万古宿命已破。重回现代都市紫霄锚点或莲台山少林故地，回望一路刀光剑影：不问前尘，不求来世，只一世为尊。",
          "objective": "前往现代都市与紫霄宫（或莲台山少林寺）见证全书完满终章",
          "bossName": "无",
          "meritReward": 100000,
          "silverReward": 9999,
          "itemRewards": []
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
    const guideText = sd && sd.formatGuideText ? sd.formatGuideText(q) : "";
    const isOrig = sd && sd.isOriginalQuest ? sd.isOriginalQuest(q) : !!q.isOriginal;
    const originalNote = sd && sd.getOriginalNote ? sd.getOriginalNote(q) : (q.originalNote || "");
    return { ...q, guideText, isOriginal: isOrig, originalNote };
  }

  function getRealWorldQuests() {
    const world = window.WORLD_DATA;
    return REAL_WORLD_QUESTS.map(q => enrichQuestMeta({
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
    const mission = held || pool[Math.floor(Math.random() * pool.length)];
    if (!mission) return fail("六道敕令已全部结清");
    if (!held) gs().set({ drawnMissionId: mission.id });
    return { ok: true, mission };
  }

  function accept(id) {
    const s = gs().get();
    const mission = [...SAMSARA_MISSIONS, ...getRealWorldQuests()].find(q => q.id === id);
    if (!mission) return fail("未找到此敕令");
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
    const extraMerit = Number(extra?.bonusMerit) || 0;
    const extraSilver = Number(extra?.bonusSilver) || 0;
    if (merit + extraMerit) gs().addMerit(merit + extraMerit, "任务结算 · " + quest.title);
    if (silver + extraSilver) gs().addSilver(silver + extraSilver, "任务赏银 · " + quest.title);
    const items = alreadyDone ? [] : (quest.itemRewards || []).slice();
    items.forEach(({ id, qty }) => gs().addItem(id, qty, "任务奖励", { preserve: true }));

    const prevStage = window.GameStoryDirector ? window.GameStoryDirector.getStoryStage(gs().get()) : (s.storyStage || 1);
    const nextFlags = { ...(gs().get().storyFlags || {}), ["mission:" + quest.id + ":done"]: true };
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
    if (window.EngineCore && window.EngineCore.plugins) window.EngineCore.plugins.runHook("onQuestEvent", { type: "completed", questId: quest.id, quest: quest, nextQuest: nextQuest });
    return { ok: true, quest, nextQuest };
  }

  function openSmallWorld(missionId) {
    const mission = SAMSARA_MISSIONS.find(m => m.id === missionId) || gs().get().activeQuest;
    if (!mission || !mission.isSmallWorld) return window.GameHUD.toast("未找到对应小世界敕令");
    const hud = window.GameHUD;
    const esc = hud.escapeHtml;
    if (gs().get().activeQuest?.id !== mission.id) accept(mission.id);

    hud.openEventModal({
      badge: "诸天小世界 · 步一 破界探查",
      title: mission.title,
      body: '<div class="small-world-stage">' +
        '<div class="small-world-banner" style="background-image:url(' + esc(mission.bg) + ')">' +
          '<span class="small-world-tag">' + esc(mission.worldName) + '</span>' +
          '<span class="small-world-diff">' + esc(mission.difficulty) + '</span>' +
        '</div>' +
        '<p class="small-world-desc">' + esc(mission.step1Intro || mission.desc) + '</p>' +
        '<p class="party-card-sub">目标 · ' + esc(mission.objective) + ' · 赏格：善功 ' + mission.meritReward + ' · 银两 ' + mission.silverReward + '</p>' +
      '</div>',
      choices: (function () {
        const swm = window.GameTrade && window.GameTrade.getSmallWorldMerchant ? window.GameTrade.getSmallWorldMerchant(mission.id) : null;
        const extra = [];
        if (swm && swm.hasMerchant) {
          extra.push({ label: "拜访秘境行商「" + swm.name + "」（跨界买卖）", icon: "silver", tag: "跨界差价", onClick() { window.GameTrade.openSmallWorldMerchantModal(mission.id, () => openSmallWorld(mission.id)); } });
        } else if (swm && swm.hasMerchant === false) {
          extra.push({ label: "探查此界商迹（无行商 · 死域考据）", icon: "scroll", tag: "无商", onClick() { window.GameTrade.openSmallWorldMerchantModal(mission.id, () => openSmallWorld(mission.id)); } });
        }
        return extra;
      })().concat((mission.step1Choices || []).map(ch => ({
        label: ch.label,
        icon: "samsara",
        onClick() {
          if (ch.bonusSilver) gs().addSilver(ch.bonusSilver, "小世界搜获");
          openSmallWorldBossStep(mission, ch);
        }
      }))).concat([{ label: "暂退回真实界", icon: "map" }])
    });
  }

  function openSmallWorldBossStep(mission, choiceTaken) {
    const hud = window.GameHUD;
    const esc = hud.escapeHtml;
    hud.openEventModal({
      badge: "诸天小世界 · 步二 守关首领战",
      title: mission.bossName + " 现身",
      body: '<div class="small-world-stage">' +
        '<div class="small-world-banner" style="background-image:url(' + esc(mission.bg) + ')">' +
          '<span class="small-world-tag">守关首领 · ' + esc(mission.bossName) + '</span>' +
          '<span class="small-world-diff">' + esc(mission.bossRealm || "蓄气") + '</span>' +
        '</div>' +
        '<p class="small-world-desc">' + esc(choiceTaken?.note || "杀机骤至，守关首领已挡住归路！") + '</p>' +
        '<p class="party-card-sub">战胜后立即结算善功 +' + mission.meritReward + ' · 银两 +' + mission.silverReward + ' 并传回真实界少林。</p>' +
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
              missionContext: { type: "small_world_boss", missionId: mission.id, bossName: mission.bossName },
              left: { qi: 48 + (choiceTaken?.bonusQi || 0) },
              right: {
                name: mission.bossName,
                realm: mission.bossRealm || s.realm || "蓄气",
                weaponKind: mission.bossWeapon || "blade",
                boss: true,
                sparScale: mission.sparScale || 0.96
              }
            });
          }
        },
        { label: "退回六道光柱", icon: "samsara", onClick() { window.GameRouter.go("hub"); } }
      ]
    });
  }

  function completeSmallWorld(missionId, combatLoot) {
    const s = gs().get();
    const mission = SAMSARA_MISSIONS.find(m => m.id === missionId) || s.activeQuest;
    if (!mission) return;
    const merit = Number(mission.meritReward) || 0;
    const silver = Number(mission.silverReward) || 0;
    if (merit) gs().addMerit(merit, "六道小世界结算 · " + mission.title);
    if (silver) gs().addSilver(silver, "六道小世界赏银");
    const items = (mission.itemRewards || []).slice();
    items.forEach(({ id, qty }) => gs().addItem(id, qty, "任务奖励", { preserve: true }));
    if (window.EngineCore && window.EngineCore.plugins) window.EngineCore.plugins.runHook("onQuestEvent", { type: "completed", questId: mission.id, quest: mission, isSmallWorld: true });
    const nextHist = {
      ...(s.missionHistory || {}),
      [mission.id]: { id: mission.id, title: mission.title, category: "samsara", worldName: mission.worldName, at: Date.now() }
    };
    const nextFlags = { ...(s.storyFlags || {}) };
    let autoNextQuest = null;
    if (nextHist.m_shaolin_03 && !nextHist.m_shaolin_04) {
      nextHist.m_shaolin_04 = { id: "m_shaolin_04", title: "六道初试 · 轮回试炼", category: "sect", worldName: "六道轮回广场", at: Date.now() };
      nextFlags["mission:m_shaolin_04:done"] = true;
      autoNextQuest = getRealWorldQuests().find(q => q.id === "m_shaolin_05") || null;
    }
    gs().set({
      activeQuest: autoNextQuest,
      missionProgress: autoNextQuest ? { id: autoNextQuest.id, status: "arrived" } : null,
      currentPoiId: "poi_shaolin",
      storyFlags: nextFlags,
      missionHistory: nextHist,
      questStats: { completed: (s.questStats?.completed || 0) + 1, failed: s.questStats?.failed || 0 }
    });
    if (autoNextQuest) gs().emit("quest", autoNextQuest);
    const totalMerit = merit + (combatLoot?.merit || 0);
    const totalSilver = silver + (combatLoot?.silver || 0);
    window.GameHUD.openEventModal({
      badge: "六道轮回 · 步三 返界结算",
      title: mission.title + " · 敕令已了",
      body: '<p>白光垂落，你已斩杀「' + window.GameHUD.escapeHtml(mission.bossName) + '」，回归真实界少林。</p>' +
        '<p>结算收益：善功 +' + totalMerit + ' · 银两 +' + totalSilver + '</p>' +
        (items.length ? '<p>战利品：' + rewardsHtml(items) + '</p>' : ''),
      choices: [{
        label: "回归真实界少林",
        icon: "map",
        onClick() {
          window.GameRouter.go("map", { poiId: "poi_shaolin", enterL2: true });
        }
      }]
    });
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
    openSmallWorld,
    completeSmallWorld,
    completeRealQuest,
    claim
  };
})();
