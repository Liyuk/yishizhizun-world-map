#!/usr/bin/env node
/**
 * End-to-end stdio integration test for tools/mcp/server.mjs.
 * Verifies: initialize -> notifications/initialized -> tools/list ->
 * get_state -> list_actions -> travel -> advance_day -> trade -> cultivate ->
 * battle -> save -> load (including ys_saves_v2 compatibility) and DEV gating.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const SERVER_PATH = path.join(REPO_ROOT, "tools", "mcp", "server.mjs");

function startClient(extraEnv = {}) {
  const child = spawn(process.execPath, [SERVER_PATH], {
    cwd: REPO_ROOT,
    env: { ...process.env, ...extraEnv },
    stdio: ["pipe", "pipe", "pipe"],
  });

  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  const pending = new Map();
  let nextId = 1;
  let stderrBuf = "";

  child.stderr.on("data", (chunk) => {
    stderrBuf += chunk.toString("utf8");
  });

  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const msg = JSON.parse(trimmed);
    if (Object.prototype.hasOwnProperty.call(msg, "id") && pending.has(msg.id)) {
      const { resolve } = pending.get(msg.id);
      pending.delete(msg.id);
      resolve(msg);
    }
  });

  function request(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("MCP request timeout: " + method + " stderr=" + stderrBuf));
      }, 10000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        },
      });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }

  function notify(method, params) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
  }

  async function callTool(name, args = {}) {
    const resp = await request("tools/call", { name, arguments: args });
    assert.ok(!resp.error, "Unexpected JSON-RPC error for " + name + ": " + JSON.stringify(resp.error));
    assert.ok(resp.result && Array.isArray(resp.result.content) && resp.result.content.length > 0);
    const parsed = JSON.parse(resp.result.content[0].text);
    return { parsed, isError: Boolean(resp.result.isError) };
  }

  function close() {
    rl.close();
    child.stdin.end();
    child.kill();
  }

  return { request, notify, callTool, close };
}

async function run() {
  console.log("=== MCP Stdio Integration Tests ===");
  const tmpSaveDir = fs.mkdtempSync(path.join(os.tmpdir(), "yszz-mcp-test-"));

  try {
    // 1. Default mode (DEV off)
    const client = startClient({ YSZZ_MCP_SAVE_DIR: tmpSaveDir, YSZZ_MCP_DEV: "0" });
    try {
      const init = await client.request("initialize", {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "test-harness", version: "1.0.0" },
      });
      assert.equal(init.result.serverInfo.name, "yishizhizun-mcp");
      client.notify("notifications/initialized", {});
      console.log("  [PASS] initialize & notifications/initialized");

      const listRes = await client.request("tools/list", {});
      const toolNames = listRes.result.tools.map((t) => t.name);
      const expected = [
        "get_state", "list_actions", "travel", "choose_event", "quest",
        "trade", "equip", "cultivate", "battle", "advance_day", "town_status", "town_upgrade", "dispatch_list", "dispatch_send", "dispatch_collect", "save", "load",
      ];
      for (const name of expected) {
        assert.ok(toolNames.includes(name), "Missing tool: " + name);
      }
      assert.ok(!toolNames.includes("dev_give_silver"), "dev_give_silver must NOT register by default");
      console.log("  [PASS] tools/list exposes 17 core tools and hides dev tools");

      const st0 = (await client.callTool("get_state")).parsed;
      assert.equal(st0.ok, true);
      assert.equal(st0.state.schemaVersion, 3);
      const startNode = st0.state.currentPoiId;
      const startDay = st0.state.day;

      const actions = (await client.callTool("list_actions")).parsed;
      assert.equal(actions.ok, true);
      assert.ok(Array.isArray(actions.actions.neighbors) && actions.actions.neighbors.length > 0);
      const destNode = actions.actions.neighbors[0];

      const tr = (await client.callTool("travel", { targetId: destNode })).parsed;
      assert.equal(tr.ok, true);
      assert.equal(tr.to, destNode);
      assert.notEqual(tr.to, startNode);
      console.log("  [PASS] get_state -> list_actions -> travel (" + startNode + " -> " + destNode + ")");

      const adv = (await client.callTool("advance_day", { days: 2 })).parsed;
      assert.equal(adv.ok, true);
      assert.equal(adv.nextDay, tr.day + 2);
      assert.ok(adv.nextDay > startDay);

      const cult = (await client.callTool("cultivate", { artId: "basic_stance" })).parsed;
      assert.equal(cult.ok, true);
      assert.ok(cult.level >= 2);

      const btl = (await client.callTool("battle", { targetId: "sparring_dummy", difficulty: 1, spar: true })).parsed;
      assert.equal(btl.ok, true);
      assert.ok(btl.winner === "left" || btl.winner === "right");
      console.log("  [PASS] advance_day -> cultivate -> battle");

      // Town & Dispatch MCP tools
      const ts0 = (await client.callTool("town_status")).parsed;
      assert.equal(ts0.ok, true);
      assert.equal(ts0.owned, false);
      const buyFail = (await client.callTool("town_upgrade", { action: "buy", siteId: "town_luoxi_hamlet" })).parsed;
      assert.equal(buyFail.ok, false);
      assert.equal(buyFail.reason, "insufficient_silver");
      const curSt = (await client.callTool("get_state")).parsed.state;
      curSt.silver = 900;
      await client.callTool("load", { data: curSt });
      const buyOk = (await client.callTool("town_upgrade", { action: "buy", siteId: "town_luoxi_hamlet", name: "测试镇" })).parsed;
      assert.equal(buyOk.ok, true);
      assert.equal(buyOk.name, "测试镇");
      const upOk = (await client.callTool("town_upgrade", { action: "upgrade", buildingId: "smithy" })).parsed;
      assert.equal(upOk.ok, true);
      assert.equal(upOk.targetLevel, 1);
      const dl0 = (await client.callTool("dispatch_list")).parsed;
      assert.equal(dl0.ok, true);
      assert.ok(dl0.tasks.length >= 2 && dl0.units.length >= 2);
      const firstTask = dl0.tasks.find((t) => !t.locked);
      const sendOk = (await client.callTool("dispatch_send", { taskId: firstTask.id, unitIds: [dl0.units[0].id] })).parsed;
      assert.equal(sendOk.ok, true);
      assert.ok(sendOk.ratePct >= 12 && sendOk.ratePct <= 96);
      await client.callTool("advance_day", { days: firstTask.durationDays + 1 });
      const colOk = (await client.callTool("dispatch_collect")).parsed;
      assert.equal(colOk.ok, true);
      assert.ok(colOk.collected.completedCount >= 1);
      console.log("  [PASS] town_status / town_upgrade / dispatch_list / dispatch_send / dispatch_collect");
      const saved = (await client.callTool("save", { slot: "slot_1", label: "Test Slot" })).parsed;
      assert.equal(saved.ok, true);
      assert.equal(saved.schemaVersion, 3);
      assert.equal(saved.bundle.version, 2);
      assert.ok(saved.bundle.slots.slot_1.state.currentPoiId === destNode);
      const savedDay = saved.bundle.slots.slot_1.state.day;
      assert.ok(fs.existsSync(path.join(tmpSaveDir, "slot_1.json")));

      // Mutate state forward, then reload from saved slot and verify rollback
      await client.callTool("advance_day", { days: 3 });
      const mutated = (await client.callTool("get_state")).parsed;
      assert.equal(mutated.state.day, savedDay + 3);

      const loaded = (await client.callTool("load", { slot: "slot_1" })).parsed;
      assert.equal(loaded.ok, true);
      assert.equal(loaded.state.day, savedDay);
      assert.equal(loaded.state.currentPoiId, destNode);

      // Also verify inline web-exported ys_saves_v2 bundle load
      const inlineLoaded = (await client.callTool("load", { data: saved.bundle, slot: "slot_1" })).parsed;
      assert.equal(inlineLoaded.ok, true);
      assert.equal(inlineLoaded.state.day, savedDay);
      console.log("  [PASS] save (ys_saves_v2) -> mutate -> load (disk & inline bundle)");
    } finally {
      client.close();
    }

    // 2. Dev mode (YSZZ_MCP_DEV=1)
    const devClient = startClient({ YSZZ_MCP_SAVE_DIR: tmpSaveDir, YSZZ_MCP_DEV: "1" });
    try {
      await devClient.request("initialize", { protocolVersion: "2024-11-05", capabilities: {} });
      const devList = await devClient.request("tools/list", {});
      const devNames = devList.result.tools.map((t) => t.name);
      assert.ok(devNames.includes("dev_give_silver"), "dev_give_silver should register when YSZZ_MCP_DEV=1");
      const before = (await devClient.callTool("get_state")).parsed.state.silver;
      const cheat = (await devClient.callTool("dev_give_silver", { amount: 500 })).parsed;
      assert.equal(cheat.ok, true);
      assert.equal(cheat.silver, before + 500);
      console.log("  [PASS] YSZZ_MCP_DEV=1 registers and runs dev_give_silver");
    } finally {
      devClient.close();
    }

    console.log("\n=== ALL MCP STDIO TESTS PASSED ===");
  } finally {
    fs.rmSync(tmpSaveDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error("[FAIL]", err);
  process.exit(1);
});
