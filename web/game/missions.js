(function () {
  "use strict";

  // 真实界任务（门派与主线 + 江湖奇遇/支线）—— 严禁混入六道抽卡池
  const REAL_WORLD_QUESTS = [
    {
      id: "m_shaolin_01",
      category: "sect",
      categoryLabel: "门派与主线",
      title: "莲台晨钟护法",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "普通",
      desc: "于少林后山禁地与山门巡查，识破并擒获趁佛事混入寺中的邪派细作。",
      objective: "前往少林寺后山禁地击败「邪派细作」",
      bossName: "邪派细作",
      meritReward: 320,
      silverReward: 48,
      itemRewards: [{ id: "orig_tech_pine_guard", qty: 1 }]
    },
    {
      id: "m_shaolin_02",
      category: "sect",
      categoryLabel: "门派与主线",
      title: "外院杂役历练",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "入门",
      desc: "于大斋堂领干粮、演武场与同门切磋，积攒门派贡献与实战根基。",
      objective: "在少林寺累计获得 1 场战斗胜利或 30 门派贡献",
      bossName: "外院武僧",
      meritReward: 180,
      silverReward: 36,
      itemRewards: [{ id: "orig_med_bruise", qty: 2 }]
    },
    {
      id: "m_shaolin_03",
      category: "sect",
      categoryLabel: "门派与主线",
      title: "罗汉阵试炼",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少林寺",
      difficulty: "进阶",
      desc: "在罗汉堂通过武僧考校，证明自身已有踏足中原江湖之资。",
      objective: "于少林罗汉堂或演武场切磋获胜并晋升外院以上阶位",
      bossName: "罗汉堂武僧",
      meritReward: 420,
      silverReward: 65,
      itemRewards: [{ id: "orig_med_inner", qty: 1 }]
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
      title: "少室山采药传闻",
      poiId: "poi_shaolin",
      worldName: "真实界 · 少室山",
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
    }
  ];

  const gs = () => window.GameState;
  const fail = message => ({ ok: false, message });

  function getRealWorldQuests() {
    const world = window.WORLD_DATA;
    return REAL_WORLD_QUESTS.map(q => ({
      ...q,
      poiName: world?.pois?.find(p => p.id === q.poiId)?.name || q.worldName
    }));
  }

  function list() {
    return SAMSARA_MISSIONS.map(m => ({ ...m }));
  }

  function listAllQuests() {
    const s = gs().get();
    const hist = s.missionHistory || {};
    const activeId = s.activeQuest?.id || null;
    const all = [...getRealWorldQuests(), ...SAMSARA_MISSIONS];
    return all.map(q => {
      const done = Object.hasOwn(hist, q.id);
      const isPinned = activeId === q.id;
      let status = done ? "completed" : isPinned ? "active" : "available";
      let progressText = done ? "已了结" : isPinned ? (statusLabel(s) || "追踪中") : (q.isSmallWorld ? "六道光柱可接取" : "可设为追踪");
      if (!done && q.id === "m_shaolin_02") {
        const met = (Number(s.combatWins) || 0) >= 1 || (Number(s.sectContrib) || 0) >= 30;
        if (met) progressText = "目标已达成 · 可结清";
      }
      return { ...q, status, isPinned, progressText, completedInfo: hist[q.id] || null };
    });
  }

  function pinQuest(questId) {
    const s = gs().get();
    const q = [...getRealWorldQuests(), ...SAMSARA_MISSIONS].find(item => item.id === questId);
    if (!q) return fail("未找到该任务");
    if (Object.hasOwn(s.missionHistory || {}, questId)) return fail("此任务已了结");
    const status = q.isSmallWorld ? "accepted" : (s.currentPoiId === q.poiId ? "arrived" : "accepted");
    gs().set({
      activeQuest: q,
      missionProgress: { id: q.id, status },
      storyFlags: { ...(s.storyFlags || {}), ["mission:" + q.id + ":accepted"]: true }
    });
    gs().emit("quest", q);
    return { ok: true, mission: q };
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
    gs().set({
      activeQuest: mission,
      drawnMissionId: null,
      missionProgress: { id, status },
      storyFlags: { ...(s.storyFlags || {}), ["mission:" + id + ":accepted"]: true }
    });
    gs().emit("quest", mission);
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
    items.forEach(({ id, qty }) => gs().addItem(id, qty));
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
      choices: (mission.step1Choices || []).map(ch => ({
        label: ch.label,
        icon: "samsara",
        onClick() {
          if (ch.bonusSilver) gs().addSilver(ch.bonusSilver, "小世界搜获");
          openSmallWorldBossStep(mission, ch);
        }
      })).concat([{ label: "暂退回真实界", icon: "map" }])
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
    items.forEach(({ id, qty }) => gs().addItem(id, qty));
    gs().set({
      activeQuest: null,
      missionProgress: null,
      currentPoiId: "poi_shaolin",
      missionHistory: {
        ...(s.missionHistory || {}),
        [mission.id]: { id: mission.id, title: mission.title, category: "samsara", worldName: mission.worldName, at: Date.now() }
      },
      questStats: { completed: (s.questStats?.completed || 0) + 1, failed: s.questStats?.failed || 0 }
    });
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
    draw,
    accept,
    arrive,
    recordBattle,
    settle,
    statusLabel,
    openCard,
    openSmallWorld,
    completeSmallWorld,
    claim
  };
})();
