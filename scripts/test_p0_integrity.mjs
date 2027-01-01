#!/usr/bin/env node
// P0-1 完整性回归测试：六道防刷、单次任务完成钩子、跨系统字段统一、小世界返回恢复
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { EngineCore, matchesConditions } from "../engine/index.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeSandbox() {
  const modalStack = [];
  const toasts = [];
  const hooksFired = [];
  const win = {
    EngineCore,
    WORLD_DATA: {
      pois: [
        { id: "poi_shaolin", name: "少林寺", region_id: "zone_zhongzhou" },
        { id: "poi_shendu", name: "神都", region_id: "zone_zhongzhou" },
        { id: "poi_jiangdong", name: "江东", region_id: "zone_jiangdong" }
      ],
      interior_maps: { poi_shaolin: {}, poi_shendu: {} }
    },
    WIKI_DATA: {
      characters: [
        { id: "char_001", name: "孟奇", realm: "蓄气", faction: "少林" },
        { id: "char_015", name: "真慧", realm: "蓄气", faction: "少林" }
      ]
    },
    CODEX_DATA: { items: [], manuals: [] },
    GameHUD: {
      escapeHtml: (s) => String(s ?? ""),
      toast: (msg) => toasts.push(String(msg)),
      openEventModal: (cfg) => modalStack.push(cfg),
    },
    GameRouter: { go: () => {} },
    GameAudio: { play: () => {} },
    localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  };
  win.window = win;
  win.globalThis = win;
  const ctx = vm.createContext({
    window: win,
    globalThis: win,
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Set,
    Map,
    Number,
    String,
    Boolean,
    Promise,
    setTimeout,
    clearTimeout,
    localStorage: win.localStorage,
    document: { readyState: "complete", addEventListener: () => {} }, fetch: () => Promise.resolve({ ok: false, json: () => Promise.resolve({}) }),
  });
  function load(rel) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    vm.runInContext(code, ctx, { filename: rel });
  }
  load("web/game/calendar.js");
  load("web/game/items.js");
  load("web/game/state.js");
  load("web/game/missions.js");
  load("web/game/travel_events.js");
  win.GameState.init();
  return { win, modalStack, toasts, hooksFired };
}

// 1. 测试六道雪山古刹 20 次退回重进防刷
{
  const { win, modalStack } = makeSandbox();
  const gs = win.GameState;
  const gm = win.GameMissions;
  gs.set({ currentPoiId: "poi_shendu", activeL2Id: "poi_shendu", silver: 100 });
  const beforeSilver = gs.get().silver;
  const beforeShichen = gs.get().calendar.shichen;
  const beforeDay = gs.get().calendar.day;

  for (let i = 0; i < 20; i++) {
    modalStack.length = 0;
    gm.openSmallWorld("sw_snow_temple");
    const m = modalStack[modalStack.length - 1];
    assert.ok(m && Array.isArray(m.choices), "openSmallWorld 应弹出探查窗口");
    const lootChoice = m.choices.find(c => c.label.includes("供桌") || c.label.includes("银两"));
    assert.ok(lootChoice, "应找到雪山古刹搜刮供桌选项");
    lootChoice.onClick();
    // 模拟在步二首领战前退回六道光柱（不打首领）
  }

  const afterSilver = gs.get().silver;
  const deltaSilver = afterSilver - beforeSilver;
  assert.equal(deltaSilver, 28, "雪山古刹重复 20 次搜刮供桌后，银两净增必须严格为 28，实际=" + deltaSilver);
  const movedTime = (gs.get().calendar.day !== beforeDay) || (gs.get().calendar.shichen !== beforeShichen);
  assert.equal(movedTime, true, "首次探查应推进游戏时间（至少 1 时辰）");
  console.log("[PASS] 1. 雪山古刹 20 次退回重进防刷：银两净增 +" + deltaSilver + "（预期 +28），且消耗了时间");

  // 2. 验证后期高额搜刮节点也严格幂等（1800 两只发 1 次）
  const lateMission = gm.list().find(m => m.isSmallWorld && Array.isArray(m.step1Choices) && m.step1Choices.some(c => (c.bonusSilver || 0) >= 1000));
  assert.ok(lateMission, "应存在后期高额搜刮小世界");
  const lateChoiceIdx = lateMission.step1Choices.findIndex(c => (c.bonusSilver || 0) >= 1000);
  const lateBonus = lateMission.step1Choices[lateChoiceIdx].bonusSilver;
  const beforeLate = gs.get().silver;
  for (let i = 0; i < 20; i++) {
    const r = gm.claimSmallWorldNode(lateMission.id, lateChoiceIdx);
    if (i === 0) assert.equal(r.bonusSilver, lateBonus);
    else assert.equal(r.bonusSilver, 0);
  }
  assert.equal(gs.get().silver - beforeLate, lateBonus, "后期小世界 20 次重复领取只应发 " + lateBonus + " 两");
  console.log("[PASS] 2. 后期小世界 20 次防刷：宿命之河净增 +1800（预期 +1800）");
}

// 3. 测试小世界返回恢复进入前的据点与追踪任务（不强制扔回少林）
{
  const { win } = makeSandbox();
  const gs = win.GameState;
  const gm = win.GameMissions;
  const realQuests = gm.getRealWorldQuests();
  const sampleQuest = realQuests.find(q => q.id === "m_hanhai_01") || realQuests[0];
  gs.set({
    currentPoiId: "poi_shendu",
    activeL2Id: "poi_shendu",
    activeQuest: sampleQuest,
    missionProgress: { id: sampleQuest.id, status: "accepted" },
    samsaraReturnContext: null,
  });
  gm.openSmallWorld("sw_snow_temple");
  assert.equal(gs.get().samsaraReturnContext.returnPoiId, "poi_shendu", "进入小世界应记录原据点 poi_shendu");
  assert.equal(gs.get().samsaraReturnContext.returnPinnedQuestId, sampleQuest.id, "进入小世界应记录原追踪任务");

  gm.completeSmallWorld("sw_snow_temple", { merit: 10, silver: 5 });
  assert.equal(gs.get().currentPoiId, "poi_shendu", "小世界完成后必须回到 poi_shendu 而非少林");
  assert.equal(gs.get().activeL2Id, "poi_shendu", "小世界完成后应恢复原 L2 状态");
  assert.equal(gs.get().activeQuest?.id, sampleQuest.id, "小世界完成后应恢复进入前的追踪任务");
  assert.equal(gs.get().samsaraClaimedNodes["sw_snow_temple"], undefined, "小世界正式完成后应重置本次搜刮记录");
  console.log("[PASS] 3. 小世界完成后恢复原据点(poi_shendu)与原追踪任务(" + sampleQuest.id + ")");
}

// 4. 测试 completeRealQuest 仅发射 1 次 onQuestEvent 钩子
{
  const { win } = makeSandbox();
  const gs = win.GameState;
  const gm = win.GameMissions;
  let completedCalls = 0;
  const unregister = EngineCore.plugins.register({
    id: "test-quest-hook-once",
    name: "test-quest-hook-once",
    hooks: {
      onQuestEvent(payload) {
        if (payload && payload.type === "completed" && payload.questId === "m_shaolin_01") {
          completedCalls++;
        }
      }
    }
  });
  gm.completeRealQuest("m_shaolin_01");
  assert.equal(completedCalls, 1, "completeRealQuest 必须只触发 1 次 onQuestEvent(completed)，实际=" + completedCalls);
  // 再次调用应幂等不重复触发
  gm.completeRealQuest("m_shaolin_01");
  assert.equal(completedCalls, 1, "重复 completeRealQuest 不应再触发 onQuestEvent(completed)");
  if (typeof unregister === "function") unregister();
  console.log("[PASS] 4. completeRealQuest 单次幂等触发 onQuestEvent 钩子（1 次）");
}

// 5. 测试跑商 tradeCargo 与同伴 partyIds 对齐 travel_events + event_deck
{
  const { win } = makeSandbox();
  const gs = win.GameState;
  gs.set({
    tradeCargo: { good_tea: { qty: 4, avgCost: 30 } },
    partyIds: ["char_001", "char_015"],
  });
  const ctx = win.GameTravelEvents.buildContext({ id: "poi_shendu", region_id: "zone_zhongzhou" }, "imperial_road");
  assert.equal(ctx.cargoQty, 4, "cargoQty 应读取 tradeCargo 真实件数 4");
  assert.equal(ctx.hasCargo, true, "hasCargo 应为 true");
  assert.equal(ctx.cargoValue, 120, "cargoValue 应为 120");
  assert.equal(ctx.partySize, 2, "partySize 应读取 partyIds 长度 2");
  assert.equal(ctx.hasCompanion, true, "hasCompanion 应为 true");
  assert.equal(matchesConditions({ hasCargo: true }, ctx), true, "event_deck 应命中 hasCargo: true");
  assert.equal(matchesConditions({ hasCompanion: true }, ctx), true, "event_deck 应命中 hasCompanion: true");

  // 空货仓 & 单人对照
  gs.set({ tradeCargo: {}, partyIds: ["char_001"] });
  const ctxEmpty = win.GameTravelEvents.buildContext({ id: "poi_shendu", region_id: "zone_zhongzhou" }, "imperial_road");
  assert.equal(ctxEmpty.cargoQty, 0);
  assert.equal(ctxEmpty.hasCargo, false);
  assert.equal(ctxEmpty.partySize, 1);
  assert.equal(ctxEmpty.hasCompanion, false);
  assert.equal(matchesConditions({ hasCargo: true }, ctxEmpty), false);
  assert.equal(matchesConditions({ hasCompanion: true }, ctxEmpty), false);
  console.log("[PASS] 5. tradeCargo -> cargoQty/hasCargo 与 partyIds -> partySize/hasCompanion 全链路对齐");
}

console.log("\n=== P0-1 INTEGRITY TESTS ALL PASSED ===");
