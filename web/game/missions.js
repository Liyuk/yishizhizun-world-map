(function () {
  "use strict";

  const QUEST_SEEDS = [
    {
      id: "m_shaolin_01",
      title: "莲台晨钟护法",
      poiId: "poi_shaolin",
      path: "人间道",
      difficulty: "普通",
      desc: "于寺外巡查三日，识破并擒获趁佛事混入山门的邪派细作。",
      reward: "善功 360",
      bossName: "邪派细作",
      meritReward: 360,
      silverReward: 48,
    },
    {
      id: "m_maoling_01",
      title: "茂陵水巷追凶",
      poiId: "poi_maoling",
      path: "人间道",
      difficulty: "普通",
      desc: "配合地方捕快彻查运河连环失踪案，截获幕后邪修的渡船。",
      reward: "善功 320",
      bossName: "邪修渡船主",
      meritReward: 320,
      silverReward: 42,
    },
    {
      id: "m_shendu_01",
      title: "神都坊市暗流",
      poiId: "poi_shendu",
      path: "人间道",
      difficulty: "困难",
      desc: "在宵禁钟敲响前截获混入东市的密折，安全交至六扇门暗桩。",
      reward: "善功 450",
      bossName: "东市密使",
      meritReward: 450,
      silverReward: 60,
    },
    {
      id: "m_changle_01",
      title: "飞雁湖密会",
      poiId: "poi_changle",
      path: "人间道",
      difficulty: "困难",
      desc: "于北周长乐飞雁湖畔接应潜伏密探，并避开朝廷鹰犬追踪。",
      reward: "善功 1100",
      bossName: "飞雁湖伏兵",
      meritReward: 1100,
      silverReward: 120,
    },
  ];

  const gs = () => window.GameState;
  const fail = message => ({ ok: false, message });

  function list() {
    const world = window.WORLD_DATA;
    return QUEST_SEEDS.filter(quest => world?.interior_maps?.[quest.poiId]).map((quest, index) => ({
      ...quest,
      worldName: "真实界",
      poiName: world.pois.find(poi => poi.id === quest.poiId)?.name || quest.poiId,
      objective: "在目标据点击败" + quest.bossName,
      deathMission: index === 3,
      itemRewards: [{ id: index === 0 ? "orig_tech_pine_guard" : "orig_med_inner", qty: 1 }]
    }));
  }

  function draw() {
    const s = gs().get();
    if (s.activeQuest) return fail("请先完成当前任务");
    const pool = list().filter(quest => !Object.hasOwn(s.missionHistory, quest.id));
    const held = pool.find(quest => quest.id === s.drawnMissionId);
    // Give the Shaolin start a local objective on its first draw.
    const local = !Object.keys(s.missionHistory).length && pool.find(quest => quest.poiId === s.currentPoiId);
    const mission = held || local || pool[Math.floor(Math.random() * pool.length)];
    if (!mission) return fail("六道敕令已全部结清");
    if (!held) gs().set({ drawnMissionId: mission.id });
    return { ok: true, mission };
  }

  function accept(id) {
    const s = gs().get();
    const mission = list().find(quest => quest.id === id);
    if (!mission) return fail("未找到此敕令");
    if (s.activeQuest) return fail("已有正在追踪的敕令");
    if (Object.hasOwn(s.missionHistory, id)) return fail("此敕令已结清");
    const status = s.currentPoiId === mission.poiId ? "arrived" : "accepted";
    gs().set({
      activeQuest: mission, drawnMissionId: null, missionProgress: { id, status },
      storyFlags: { ...s.storyFlags, ["mission:" + id + ":accepted"]: true }
    });
    gs().emit("quest", mission);
    return { ok: true, mission };
  }

  function arrive(poiId) {
    const s = gs().get();
    const quest = s.activeQuest;
    if (quest?.poiId !== poiId || s.missionProgress?.status === "ready") return;
    gs().set({ missionProgress: { id: quest.id, status: "arrived" } });
  }

  function statusLabel(s = gs().get()) {
    if (!s.activeQuest) return "";
    if (s.missionProgress?.status === "ready") return "首领已败 · 可领取赏格";
    return s.missionProgress?.status === "arrived" || s.currentPoiId === s.activeQuest.poiId
      ? "已抵达 · 前往目标首领所在处" : "已接取 · 赶赴目标据点";
  }

  function finish(quest, status) {
    const s = gs().get();
    const key = status === "completed" ? "completed" : "failed";
    gs().set({
      activeQuest: null, missionProgress: null,
      missionHistory: { ...s.missionHistory, [quest.id]: { status, day: s.day } },
      storyFlags: { ...s.storyFlags, ["mission:" + quest.id + ":" + status]: true },
      questStats: { ...s.questStats, [key]: (Number(s.questStats?.[key]) || 0) + 1 }
    });
    gs().emit("quest", null);
  }

  function recordBattle(context, winner, reason) {
    const s = gs().get();
    const quest = s.activeQuest;
    if (!quest || context?.type !== "quest_boss" || context.questId !== quest.id ||
      context.poiId !== quest.poiId || s.missionProgress?.status === "ready") return null;
    if (winner === "left") {
      gs().set({ missionProgress: { id: quest.id, status: "ready" } });
      return "ready";
    }
    if (winner === "right" && reason !== "retreat" && quest.deathMission) {
      finish(quest, "failed");
      return "failed";
    }
    return null;
  }

  function settle() {
    const s = gs().get();
    const mission = s.activeQuest;
    if (!mission || s.missionProgress?.id !== mission.id || s.missionProgress.status !== "ready") {
      return fail("任务目标尚未达成");
    }
    return gs().transaction(() => {
      const items = mission.itemRewards || list().find(entry => entry.id === mission.id)?.itemRewards || [];
      const merit = Number(mission.meritReward) || 0;
      const silver = Number(mission.silverReward) || 0;
      if (merit) gs().addMerit(merit, "敕令赏格");
      if (silver) gs().addSilver(silver, "敕令赏银");
      items.forEach(({ id, qty }) => gs().addItem(id, qty));
      finish(mission, "completed");
      return { ok: true, mission, items, merit, silver };
    });
  }

  function rewardsHtml(rows) {
    const { escapeHtml } = window.GameHUD;
    return (rows || []).map(({ id, qty }) => {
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
      body: `<p>善功 +${reward.merit} · 银两 +${reward.silver}</p><p>${rewardsHtml(reward.items)}</p>`,
      choices: [{ label: "继续", icon: "scroll" }]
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
      title: "六道轮回 · 任务卡",
      body: `<article class="mission-slip samsara-card">
        <div class="mission-top"><h4 class="mission-title">${esc(mission.title)}</h4>
          <span class="seal-tag ${mission.deathMission ? "crimson" : "gold"}">${mission.deathMission ? "死亡任务 · " : ""}${esc(mission.difficulty)}</span></div>
        <p>${esc(mission.worldName)} · ${esc(mission.poiName)}</p>
        <p>${esc(mission.desc)}</p><p>目标 · ${esc(mission.objective)}</p>
        <p class="party-card-sub">善功 ${mission.meritReward} · 银两 ${mission.silverReward} · ${rewardsHtml(mission.itemRewards)}</p>
      </article>`,
      choices: [{ label: "接受任务", icon: "scroll", onClick() {
        const accepted = accept(mission.id);
        if (!accepted.ok) return hud.toast(accepted.message);
        hud.toast("已接取「" + mission.title + "」");
        window.GameRouter.go("map", { poiId: mission.poiId, openDrawer: true,
          enterL2: gs().get().activeL2Id === mission.poiId });
      } }]
    });
  }

  window.GameMissions = { list, draw, accept, arrive, recordBattle, settle, statusLabel, openCard, claim };
})();
