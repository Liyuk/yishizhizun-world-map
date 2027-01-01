#!/usr/bin/env node
/**
 * Engine Property & Integration Test Suite (M1 + M2 + M3)
 * Uses Node built-in assert + deterministic PRNG seeds across multi-round fuzzing.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  createRng,
  createSignalBus,
  createPluginHost,
  createQuestEngine,
  QUEST_ACTIONS,
  stepNpcRoaming,
  convergeNpcs,
  CURRENT_SAVE_SCHEMA_VERSION,
  migrateSavePayload,
  migrateSaveBundle,
} from "../engine/index.js";
import { createSession, loadContentPack } from "../engine/headless/runner.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log("  [PASS] " + name);
}

console.log("=== Engine Property & Integration Tests ===");

// 1. PRNG determinism, fork independence, and bounds
test("PRNG determinism & bounds across 50 seeds", () => {
  for (let s = 1; s <= 50; s++) {
    const r1 = createRng("seed-" + s);
    const r2 = createRng("seed-" + s);
    const snapState = r1.getState();
    for (let i = 0; i < 40; i++) {
      const a = r1.next();
      const b = r2.next();
      assert.equal(a, b, "same seed must produce identical floats");
      assert.ok(a >= 0 && a < 1);
      const n = r1.int(-10, 25);
      const m = r2.int(-10, 25);
      assert.equal(n, m);
      assert.ok(n >= -10 && n <= 25);
    }
    const r3 = createRng(0);
    r3.setState(snapState);
    assert.equal(r3.next(), createRng("seed-" + s).next());
    const f1 = r1.fork("branch-A");
    const f2 = r1.fork("branch-B");
    assert.notEqual(f1.next(), f2.next());
  }
});

// 2. Save schema migration idempotency & web <-> headless interoperability
test("Save schema migration v0..v3 + relations/karma/bounty/npcRoam + idempotency", () => {
  const rng = createRng(998877);
  for (let i = 0; i < 50; i++) {
    const version = rng.int(0, 3);
    const raw = {
      ...(version > 0 ? { schemaVersion: version } : {}),
      name: "Tester_" + i,
      silver: rng.int(0, 9999),
      sin: rng.int(0, 120),
      storyFlags: { "mission:q1:accepted": true },
      missionHistory: { q_done: { at: 1000 } },
    };
    const m1 = migrateSavePayload(raw);
    const m2 = migrateSavePayload(m1);
    assert.equal(m1.schemaVersion, CURRENT_SAVE_SCHEMA_VERSION);
    assert.deepEqual(m2, m1, "migration must be idempotent");
    assert.equal(m1.name, "Tester_" + i);
    assert.equal(m1.silver, raw.silver);
    assert.ok(m1.karma >= 0 && m1.karma <= 100, "karma must be clamped [0,100]");
    assert.equal(m1.karma, Math.min(100, raw.sin), "legacy sin must migrate to karma");
    assert.equal(typeof m1.bounty, "number");
    assert.ok(m1.bounty >= 0);
    assert.equal(typeof m1.relations, "object");
    assert.equal(typeof m1.npcRoam, "object");
    assert.ok(m1.acceptedQuests.includes("q1"));
    assert.ok(!m1.acceptedQuests.includes("q_done"));
  }
  const bundle = migrateSaveBundle({ slots: { slot1: { state: { name: "BundleUser", sin: 45 } } } });
  assert.equal(bundle.schemaVersion, 3);
  assert.equal(bundle.slots.slot1.state.karma, 45);
});

// 3. 4-action Quest Engine state machine invariants
test("Quest engine 4-action state machine invariants across 30 trials", () => {
  assert.deepEqual([...QUEST_ACTIONS], ["deliver", "procure", "hunt", "mediate"]);
  const rng = createRng(424242);
  for (let t = 0; t < 30; t++) {
    const events = [];
    const host = createPluginHost(createSignalBus());
    host.register({ id: "watcher", hooks: { onQuestEvent: (e) => events.push(e) } });

    const qe = createQuestEngine({
      pluginHost: host,
      definitions: [
        { id: "q_del", title: "Deliver", action: "deliver", targetId: "n2", targetCount: 1, rewards: { silver: 10 } },
        { id: "q_pro", title: "Procure", action: "procure", targetId: "item_a", targetCount: rng.int(2, 5), rewards: { silver: 20 } },
        { id: "q_hun", title: "Hunt", action: "hunt", targetId: "foe_x", targetCount: rng.int(1, 4), rewards: { merit: 30 } },
        { id: "q_med", title: "Mediate", action: "mediate", targetId: "n1", targetCount: 1, rewards: { merit: 15 } },
      ],
    });

    // Accept & duplicate accept guard
    assert.equal(qe.accept("q_pro", 1).ok, true);
    assert.equal(qe.accept("q_pro", 1).ok, false);
    // Cannot complete before targetCount reached
    assert.equal(qe.complete("q_pro", { day: 2 }).ok, false);
    // Target mismatch rejected
    assert.equal(qe.recordProgress("q_pro", { targetId: "wrong_item", delta: 1 }).ok, false);
    // Overshoot delta clamped to targetCount
    const prog = qe.recordProgress("q_pro", { targetId: "item_a", delta: 999 });
    assert.equal(prog.ok, true);
    assert.equal(prog.entry.progress, qe.getDefinition("q_pro").targetCount);
    assert.equal(qe.isReadyToComplete("q_pro"), true);
    // Complete & double-complete guard
    const done = qe.complete("q_pro", { day: 3 });
    assert.equal(done.ok, true);
    assert.equal(done.rewards.silver, 20);
    assert.equal(qe.complete("q_pro", { day: 3 }).ok, false);
    assert.equal(qe.accept("q_pro", 4).ok, false);

    // Deliver, hunt, mediate & fail/abandon
    assert.equal(qe.accept("q_del", 1).ok, true);
    assert.equal(qe.recordProgress("q_del", { targetId: "n2", matched: true }).ok, true);
    assert.equal(qe.complete("q_del", { day: 2 }).ok, true);

    assert.equal(qe.accept("q_med", 1).ok, true);
    assert.equal(qe.fail("q_med", { day: 2, reason: "timeout" }).ok, true);
    assert.ok(qe.getFailed().includes("q_med"));

    assert.equal(qe.accept("q_hun", 1).ok, true);
    const snap = qe.serialize();
    const qe2 = createQuestEngine({ definitions: [qe.getDefinition("q_hun")], snapshot: snap });
    assert.deepEqual(qe2.serialize(), snap);
    assert.ok(events.length >= 6);
  }
});

// 4. NPC Roaming invariants (ceiling tier never breached, party stays with player, converge pins)
test("NPC roaming invariants across 40 multi-day simulations", () => {
  const graph = {
    nodes: [
      { id: "n1", neighbors: ["n2", "n3"], region: "r1" },
      { id: "n2", neighbors: ["n1", "n4"], region: "r1" },
      { id: "n3", neighbors: ["n1", "n4"], region: "r2" },
      { id: "n4", neighbors: ["n2", "n3"], region: "r2" },
    ],
    npcs: [
      { id: "npc_1", homeNodeId: "n1", tier: 0, maxTier: 5, mobile: true },
      { id: "npc_2", homeNodeId: "n2", tier: 1, maxTier: 5, mobile: true },
      { id: "npc_party", homeNodeId: "n3", tier: 0, maxTier: 5, mobile: true },
      { id: "npc_elder", homeNodeId: "n4", tier: 6, maxTier: 6, locked: true, mobile: false },
    ],
  };

  for (let trial = 0; trial < 40; trial++) {
    const ceiling = trial % 4; // 0, 1, 2, 3
    const stateA = { day: 1, currentPoiId: "n1", partyIds: ["npc_party"], npcRoam: {} };
    const stateB = { day: 1, currentPoiId: "n1", partyIds: ["npc_party"], npcRoam: {} };
    const rngA = createRng("roam-trial-" + trial);
    const rngB = createRng("roam-trial-" + trial);

    for (let d = 1; d <= 30; d++) {
      stateA.day = d;
      stateB.day = d;
      const rA = stepNpcRoaming(stateA, graph, ceiling, rngA, { day: d, moveChance: 0.6, trainChance: 0.9 });
      const rB = stepNpcRoaming(stateB, graph, ceiling, rngB, { day: d, moveChance: 0.6, trainChance: 0.9 });
      assert.deepEqual(rA.npcRoam, rB.npcRoam, "roaming must be deterministic");
      // Non-locked NPCs strictly <= ceiling
      assert.ok(rA.npcRoam.npc_1.tier <= ceiling, "npc_1 must never exceed ceilingTier");
      assert.ok(rA.npcRoam.npc_2.tier <= ceiling, "npc_2 must never exceed ceilingTier");
      // Party member stays at player's node
      assert.equal(rA.npcRoam.npc_party.nodeId, "n1");
      // Locked elder never moves and keeps tier 6
      assert.equal(rA.npcRoam.npc_elder.nodeId, "n4");
      assert.equal(rA.npcRoam.npc_elder.tier, 6);
    }

    // Converge pins plot NPC immediately
    convergeNpcs(stateA, { npc_1: "n4" }, 31);
    assert.equal(stateA.npcRoam.npc_1.nodeId, "n4");
    assert.equal(stateA.npcRoam.npc_1.pinned, true);
  }
});

// 5. Headless Runner full core loop + Web <-> Headless save interoperability
test("Headless runner full loop (start -> travel -> event -> trade -> equip -> cultivate -> battle -> save -> load)", () => {
  const pack = loadContentPack(DATA_DIR);
  assert.ok(pack.nodes.length >= 10, "should load real world graph nodes from data/");

  const firedHooks = [];
  const session = createSession({
    contentDir: DATA_DIR,
    seed: 20270101,
    plugins: [
      {
        id: "test-probe",
        hooks: {
          onDayPass: () => firedHooks.push("onDayPass"),
          onTravel: () => firedHooks.push("onTravel"),
          onEnterPoi: () => firedHooks.push("onEnterPoi"),
          onBattleStart: () => firedHooks.push("onBattleStart"),
          onBattleEnd: () => firedHooks.push("onBattleEnd"),
          onQuestEvent: () => firedHooks.push("onQuestEvent"),
        },
      },
    ],
  });

  const actions0 = session.listActions();
  assert.ok(actions0.neighbors.length > 0, "start node should have reachable neighbors");
  assert.ok(actions0.tradeGoods.length > 0, "should have trade goods");

  // Accept deliver quest and travel
  const qAcc = session.quest("accept", "q_deliver_parcel");
  assert.equal(qAcc.ok, true);

  const targetNode = actions0.neighbors[0];
  const tr = session.travel(targetNode);
  assert.equal(tr.ok, true);
  assert.equal(session.getState().currentPoiId, targetNode);

  // Event choice
  const ev = session.chooseEvent(0);
  assert.equal(ev.ok, true);

  // Trade buy & sell
  const goodId = actions0.tradeGoods[0].id;
  const buy = session.trade("buy", goodId, 1);
  assert.equal(buy.ok, true);
  const sell = session.trade("sell", goodId, 1);
  assert.equal(sell.ok, true);

  // Equip & cultivate
  assert.equal(session.equip("weapon:iron_blade").ok, true);
  const cult = session.cultivate("basic_stance");
  assert.equal(cult.ok, true);
  assert.equal(cult.level, 2);

  // Battle
  const bat = session.battle("foe_bandit", { difficulty: 1 });
  assert.equal(bat.ok, true);
  assert.ok(bat.winner === "left" || bat.winner === "right");

  // Verify all 6 standard hooks fired
  for (const h of ["onDayPass", "onTravel", "onEnterPoi", "onBattleStart", "onBattleEnd", "onQuestEvent"]) {
    assert.ok(firedHooks.includes(h), "expected hook to fire: " + h);
  }

  // Save from headless -> migrate via browser shared schema -> load into fresh session
  const snapshot = session.save();
  assert.equal(snapshot.schemaVersion, CURRENT_SAVE_SCHEMA_VERSION);
  const webMigrated = migrateSavePayload(snapshot);
  assert.deepEqual(webMigrated, snapshot);

  const session2 = createSession({ contentDir: DATA_DIR, seed: 20270101 });
  session2.load(webMigrated);
  assert.deepEqual(session2.getState(), session.getState());

  // Reverse direction: web-shaped save -> headless load -> headless save preserves web fields
  const webSave = {
    schemaVersion: 2,
    scenarioId: "mengqi",
    name: "Zhending",
    currentPoiId: targetNode,
    silver: 888,
    merit: 320,
    sin: 35,
    bounty: 400,
    relations: { char_002: { id: "char_002", affinity: 75, bond: "sworn" } },
    storyFlags: { "vol1:completed": true },
  };
  session2.load(webSave);
  const reExported = session2.save();
  assert.equal(reExported.schemaVersion, 3);
  assert.equal(reExported.scenarioId, "mengqi");
  assert.equal(reExported.silver, 888);
  assert.equal(reExported.karma, 35);
  assert.equal(reExported.bounty, 400);
  assert.equal(reExported.relations.char_002.bond, "sworn");
  assert.equal(reExported.storyFlags["vol1:completed"], true);
});

console.log("\n=== ALL " + passed + " ENGINE PROPERTY TESTS PASSED ===");
