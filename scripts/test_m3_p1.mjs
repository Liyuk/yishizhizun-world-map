#!/usr/bin/env node
/**
 * M3 P1-1 六道最小完整刷宝闭环自动化回归测试：
 *  1. 3 难度（常劫/险劫/死劫）× 3 已有小世界（雪山古刹/浣花剑冢/飞雁湖夜雾界）× 3 类定向词缀掉落差异
 *  2. 严格幂等防刷：退回、重进、战败、重复结算、冷却期内再入 均 0 重复收益
 *  3. 换装掉落词缀装备后，战斗属性真实提升
 *  4. 返界完整恢复进入前据点、L2 内城与追踪任务
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeSandbox() {
  const modalStack = [];
  const toasts = [];
  const storage = new Map();
  const win = {
    location: { search: "", href: "http://127.0.0.1/" },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    WORLD_DATA: {
      pois: [
        { id: "poi_shaolin", name: "少林", region: "中州" },
        { id: "poi_shendu", name: "神都", region: "中州" },
        { id: "poi_jiangdong", name: "茂陵", region: "江东" }
      ],
      characters: [{ id: "char_001", name: "孟奇", faction: "少林" }],
      arsenal: { weapons: [], manuals: [], medicines: [], foods: [], items: [] },
      interior_maps: { poi_shaolin: {}, poi_shendu: {} }
    },
    GameHUD: {
      escapeHtml: (s) => String(s == null ? "" : s),
      toast: (msg) => toasts.push(String(msg)),
      openEventModal: (cfg) => modalStack.push(cfg),
      render: () => {}
    },
    GameRouter: { go: () => {} },
    GameFX: { play: () => {} },
    EngineCore: {
      plugins: { runHook: () => {} },
      rng: { next: () => 0.42 }
    }
  };
  win.window = win;
  win.globalThis = win;
  const ctx = vm.createContext({
    window: win,
    globalThis: win,
    localStorage: win.localStorage,
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Set,
    Map,
    RegExp,
    Promise,
    setTimeout,
    clearTimeout,
    fetch: async (url) => {
      const clean = String(url).replace(/^\.\.\//, "").replace(/^\.\//, "");
      const abs = path.join(ROOT, clean);
      const txt = fs.readFileSync(abs, "utf8");
      return { ok: true, json: async () => JSON.parse(txt), text: async () => txt };
    }
  });
  for (const rel of [
    "web/game/calendar.js",
    "web/game/talents.js",
    "web/game/items.js",
    "web/game/state.js",
    "web/game/missions.js"
  ]) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    vm.runInContext(code, ctx, { filename: rel });
  }
  const talentsJson = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_talents.json"), "utf8"));
  if (win.GameTalents && win.GameTalents.setData) win.GameTalents.setData(talentsJson);
  else if (win.GameTalents && win.GameTalents.load) {
    // fallback if async load needed
  }
  win.GameItems.init();
  win.GameState.init();
  return { win, modalStack, toasts };
}

// Ensure talents data loaded
const { win, modalStack } = makeSandbox();
await new Promise(r => setTimeout(r, 30));

const gs = win.GameState;
const gm = win.GameMissions;

const TIER_IDX = { fan: 0, liang: 1, jing: 2, zhen: 3, jue: 4, shen: 5 };

// 1. 验证 3 小世界 × 3 难度掉落差异、耗时、定向词缀与保底品质
{
  const cases = [
    { sw: "sw_snow_temple", diff: "normal", minTier: "liang", days: 1, rewardMul: 1.0 },
    { sw: "sw_sword_tomb", diff: "hard", minTier: "jing", days: 2, rewardMul: 1.45 },
    { sw: "sw_goose_mist", diff: "deadly", minTier: "zhen", days: 3, rewardMul: 1.95 }
  ];
  for (const tc of cases) {
    const dayBefore = gs.get().calendar.day;
    const startRes = gm.startSmallWorldRun(tc.sw, tc.diff);
    assert.equal(startRes.ok, true, "应能开启 " + tc.sw + " " + tc.diff);
    const prof = gm.getSmallWorldLootProfile(tc.sw);
    const done = gm.completeSmallWorld(tc.sw, {}, { runId: startRes.run.runId, difficultyId: tc.diff });
    assert.equal(done.ok, true, "应能正常结算 " + tc.sw);
    assert.equal(done.daysCost, tc.days, tc.diff + " 耗时应为 " + tc.days + " 日");
    assert.equal(gs.get().calendar.day - dayBefore, tc.days, "真实界日历应准确推进 " + tc.days + " 日");
    assert.ok(done.droppedGear && done.droppedGear.id && done.droppedGear.item, "首领战必须掉落带词缀装备");
    const affixes = done.droppedGear.affixData.affixes;
    assert.ok(affixes.length >= 2, "掉落装备至少含 2 条词缀");
    const hitPreferred = affixes.some(a => prof.preferredStats.includes(a.stat));
    assert.equal(hitPreferred, true, tc.sw + " 掉落词缀必须命中定向池 " + prof.directionLabel + ", 实际=" + affixes.map(a => a.stat).join(","));
    const minIdx = TIER_IDX[tc.minTier];
    const allMeetTier = affixes.every(a => TIER_IDX[a.tier] >= minIdx);
    assert.equal(allMeetTier, true, tc.diff + " 词缀品质必须 >= " + tc.minTier + ", 实际=" + affixes.map(a => a.tier).join(","));

    // 验证重复调用 completeSmallWorld 严格幂等（0 重复收益）
    const silverAfter = gs.get().silver;
    const meritAfter = gs.get().merit;
    const dup = gm.completeSmallWorld(tc.sw, {}, { runId: startRes.run.runId, difficultyId: tc.diff });
    assert.equal(dup.ok, false, "同一 runId 重复结算必须被拒绝");
    assert.equal(dup.duplicate, true, "重复结算应标记 duplicate=true");
    assert.equal(gs.get().silver, silverAfter, "重复结算银两变动必须为 0");
    assert.equal(gs.get().merit, meritAfter, "重复结算善功变动必须为 0");

    // 验证冷却期间禁止立刻重刷同一小世界
    const reenter = gm.startSmallWorldRun(tc.sw, tc.diff);
    assert.equal(reenter.ok, false, "通关后冷却期内应阻止立刻重入 " + tc.sw);
    assert.ok(reenter.cooldownRemaining > 0, "应返回剩余冷却天数");

    console.log("[PASS] 1." + tc.sw + "(" + tc.diff + "): 掉落「" + done.droppedGear.item.name + "」[" + affixes.map(a => a.tierName + ":" + a.stat).join(", ") + "]，耗时 " + tc.days + " 日，冷却 " + reenter.cooldownRemaining + " 日，重复结算 0 收益");
  }
}

// 2. 验证换装掉落的词缀装备后，战斗属性真实提升
{
  const drop = gm.rollSmallWorldGearDrop("sw_sword_tomb", "deadly");
  assert.ok(drop && drop.item && drop.item.slot, "应生成可穿戴武器实例");
  gs.addItem(drop.id, 1, "测试掉落", { preserve: true });
  // 先清空该槽位看基础面板
  gs.unequipItem(drop.item.slot);
  const beforeProfile = gs.getComputedStats();
  const okEquip = gs.equipItem(drop.item.slot, drop.id);
  assert.equal(okEquip, true, "应成功穿戴掉落装备");
  const afterProfile = gs.getComputedStats();
  const sumStats = (p) => (Number(p.maxHp)||0) + (Number(p.outerAtk)||0) + (Number(p.innerAtk)||0) + (Number(p.pierce)||0) + (Number(p.speed)||0) + (Number(p.maxGuard)||0) + (Number(p.critChance)||0)*1000 + (Number(p.bili)||0) + (Number(p.shenfa)||0) + (Number(p.gengu)||0);
  const beforeSum = sumStats(beforeProfile);
  const afterSum = sumStats(afterProfile);
  assert.ok(afterSum > beforeSum, "穿戴词缀装备后战斗属性总和必须真实提升: before=" + beforeSum + ", after=" + afterSum);
  console.log("[PASS] 2. 换装属性验证：穿戴「" + drop.item.name + "」后属性综合值 " + Math.round(beforeSum) + " -> " + Math.round(afterSum));
}

// 3. 验证退回/重进/战败 0 重复收益，以及返界完整恢复据点、L2与追踪任务
{
  const { win: w2, modalStack: ms2 } = makeSandbox();
  await new Promise(r => setTimeout(r, 30));
  const gs2 = w2.GameState;
  const gm2 = w2.GameMissions;
  const realQ = gm2.getRealWorldQuests().find(q => q.id === "m_hanhai_01") || gm2.getRealWorldQuests()[0];
  gs2.set({
    currentPoiId: "poi_shendu",
    activeL2Id: "poi_shendu",
    activeQuest: realQ,
    missionProgress: { id: realQ.id, status: "accepted" },
    silver: 200
  });

  // 退回重进 10 次只拿 1 次供桌银两
  const s0 = gs2.get().silver;
  for (let i = 0; i < 10; i++) {
    ms2.length = 0;
    gm2.openSmallWorld("sw_snow_temple", { difficultyId: "normal" });
    const m = ms2[ms2.length - 1];
    const lootBtn = m.choices.find(c => c.label.includes("供桌") || c.label.includes("银两"));
    assert.ok(lootBtn, "应找到供桌选项");
    lootBtn.onClick();
    // 模拟战败或退回六道光柱（不调用 completeSmallWorld）
  }
  assert.equal(gs2.get().silver - s0, 28, "退回/战败重进 10 次银两只应涨 +28");

  // 正式通关结算后恢复进入前据点、L2 与追踪任务
  const run = gs2.get().samsaraActiveRun;
  const settled = gm2.completeSmallWorld("sw_snow_temple", {}, { runId: run.runId, difficultyId: "normal" });
  assert.equal(settled.ok, true);
  assert.equal(gs2.get().currentPoiId, "poi_shendu", "返界必须恢复进入前据点 poi_shendu");
  assert.equal(gs2.get().activeL2Id, "poi_shendu", "返界必须恢复进入前 L2 poi_shendu");
  assert.equal(gs2.get().activeQuest?.id, realQ.id, "返界必须恢复进入前追踪任务");
  console.log("[PASS] 3. 退回/战败防刷与返界恢复：10 次重进 +28 两，通关后完整恢复 poi_shendu + " + realQ.id);
}

// 4. 验证 P1-2 后七卷剧情选择后果（state.storyConsequences 持久化 + 影响后续首领难度/提气/悬赏 + 卷八结局分支）
{
  const storyCode = fs.readFileSync(path.join(ROOT, "web/game/story_vol2_8.js"), "utf8");
  const storyData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_story_vol2_8.json"), "utf8"));
  const { win: w3 } = makeSandbox();
  await new Promise(r => setTimeout(r, 30));
  vm.runInContext(storyCode, vm.createContext(Object.assign(w3, {
    console, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, RegExp, Promise, setTimeout, clearTimeout,
    fetch: async () => ({ ok: true, json: async () => storyData })
  })), { filename: "web/game/story_vol2_8.js" });
  w3.GameStoryVol28.setData(storyData);
  const gs3 = w3.GameState;
  const sv28 = w3.GameStoryVol28;

  // 卷二选择「暗毁祭坛」 -> 影响 m_hanhai_04 首领战力 -0.08、提气 +18
  const qV2 = sv28.getQuest("m_hanhai_03");
  const actBreak = qV2.actions.find(a => a.id === "v2_altar_broken");
  assert.ok(actBreak && actBreak.consequence, "卷二应存在暗毁祭坛选择");
  sv28.applyChoiceConsequence(gs3, actBreak.consequence, "m_hanhai_03");
  assert.ok(gs3.get().storyConsequences.v2_altar_broken, "选择标记应持久化到 state.storyConsequences");
  const modsV2 = sv28.getBossModifiersForQuest("m_hanhai_04", gs3.get());
  assert.equal(modsV2.bossScaleDelta, -0.08, "暗毁祭坛应使卷二终幕首领战力 -0.08");
  assert.equal(modsV2.playerBonusQi, 18, "暗毁祭坛应提供战初提气 +18");

  // 卷七选择「论道破妄」 -> 不再全打架，且削弱卷七终幕首领
  const qV7 = sv28.getQuest("m_vol7_02");
  const nonBattleV7 = qV7.actions.filter(a => a.kind !== "battle");
  assert.ok(nonBattleV7.length >= 2, "卷七 m_vol7_02 应包含至少 2 个非纯战斗选择");
  sv28.applyChoiceConsequence(gs3, nonBattleV7[0].consequence, "m_vol7_02");
  const modsV7 = sv28.getBossModifiersForQuest("m_vol7_03", gs3.get());
  assert.ok(modsV7.bossScaleDelta < 0, "卷七论道破妄应削弱太古天庭劫煞");

  // 卷八选择「仁道护持」 -> 写入结局分支评语
  const qV8 = sv28.getQuest("m_vol8_01b");
  const actGuard = qV8.actions.find(a => a.id === "v8_guard_mortals");
  sv28.applyChoiceConsequence(gs3, actGuard.consequence, "m_vol8_01b");
  const ending = sv28.getEndingSummaryBranch(gs3.get());
  assert.equal(ending.tag, "benevolent", "卷八选择应写入对应结局评语分支");
  assert.ok(ending.title.includes("仁者彼岸"), "结局称号应包含仁者彼岸");

  console.log("[PASS] 4. P1-2 后七卷剧情选择后果：卷二/卷七/卷八标记持久化、首领修正与结局分支全部生效");
}

console.log("\n=== M3 P1-1 & P1-2 TESTS ALL PASSED ===");
