#!/usr/bin/env node
// @ts-check
/**
 * Zero-dependency Node ESM stdio MCP Server for Yishizhizun Game Engine.
 * Implements minimal JSON-RPC 2.0 over newline-delimited stdio:
 *   initialize, notifications/initialized, ping, tools/list, tools/call
 *
 * Uses engine/headless/runner.js against the repository content pack (data/),
 * sharing the exact schema-v3 save format (ys_saves_v2 compatible) with web/.
 * Never accesses data/novel/. Dev cheat tools only register when YSZZ_MCP_DEV=1.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { createSession, loadContentPack } from "../../engine/headless/runner.js";
import { CURRENT_SAVE_SCHEMA_VERSION, migrateSavePayload } from "../../engine/save/schema.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const CONTENT_DIR = process.env.YSZZ_CONTENT_DIR
  ? path.resolve(process.env.YSZZ_CONTENT_DIR)
  : path.join(REPO_ROOT, "data");
const SAVE_DIR = process.env.YSZZ_MCP_SAVE_DIR
  ? path.resolve(process.env.YSZZ_MCP_SAVE_DIR)
  : path.join(__dirname, "saves");
const DEV_MODE = process.env.YSZZ_MCP_DEV === "1";

const SERVER_INFO = {
  name: "yishizhizun-mcp",
  version: "0.1.0",
};
const PROTOCOL_VERSION = "2024-11-05";

const SAFE_SLOT_RE = /^[A-Za-z0-9_-]{1,32}$/;

/**
 * @typedef {Object} ToolDef
 * @property {string} name
 * @property {string} description
 * @property {Record<string, any>} inputSchema
 * @property {(args: Record<string, any>) => Record<string, any>} handler
 */

const pack = loadContentPack(CONTENT_DIR);
const session = createSession({
  contentPack: pack,
  seed: process.env.YSZZ_MCP_SEED ? Number(process.env.YSZZ_MCP_SEED) : 20270101,
});

/**
 * Validates and normalizes a save slot identifier to prevent path traversal.
 * @param {unknown} raw
 * @returns {string}
 */
function sanitizeSlot(raw) {
  const slot = typeof raw === "string" && raw.trim() ? raw.trim() : "slot_1";
  if (!SAFE_SLOT_RE.test(slot)) {
    throw new Error("Invalid slot name; allowed pattern: [A-Za-z0-9_-]{1,32}");
  }
  return slot;
}

/**
 * Resolves a save file path strictly inside SAVE_DIR.
 * @param {string} slot
 * @returns {string}
 */
function resolveSavePath(slot) {
  const filePath = path.resolve(SAVE_DIR, slot + ".json");
  const normalizedBase = path.resolve(SAVE_DIR) + path.sep;
  if (!filePath.startsWith(normalizedBase)) {
    throw new Error("Save path escapes SAVE_DIR");
  }
  return filePath;
}

/**
 * Wraps a schema-v3 state snapshot into a web ys_saves_v2 compatible bundle.
 * @param {Record<string, any>} snapshot
 * @param {string} slot
 * @param {string} [label]
 * @returns {Record<string, any>}
 */
function buildWebCompatibleBundle(snapshot, slot, label) {
  const nowIso = new Date().toISOString();
  const node = pack.nodes.find((n) => n.id === snapshot.currentPoiId);
  const slotEntry = {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    meta: {
      slotId: slot,
      label: label || (slot === "autosave" ? "自动存档" : "MCP 存档 (" + slot + ")"),
      name: String(snapshot.name || "Wanderer"),
      realm: String(snapshot.realm || "开窍"),
      poiName: node ? node.name : String(snapshot.currentPoiId || "江湖"),
      silver: Number(snapshot.silver) || 0,
      merit: Number(snapshot.merit) || 0,
      savedAt: nowIso,
    },
    state: snapshot,
  };
  return {
    version: 2,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    uid: "MCP_AGENT",
    rev: 1,
    updatedAt: nowIso,
    slots: {
      [slot]: slotEntry,
    },
  };
}

/**
 * Extracts a single state payload from a ys_saves_v2 bundle, a slot entry, or a raw state object.
 * @param {unknown} raw
 * @param {string} [preferredSlot]
 * @returns {Record<string, any>}
 */
function extractStateFromPayload(raw, preferredSlot) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Save payload must be a JSON object");
  }
  const obj = /** @type {Record<string, any>} */ (raw);
  if (obj.slots && typeof obj.slots === "object" && !Array.isArray(obj.slots)) {
    const slots = /** @type {Record<string, any>} */ (obj.slots);
    const chosenKey =
      preferredSlot && slots[preferredSlot]
        ? preferredSlot
        : Object.keys(slots)[0];
    if (!chosenKey || !slots[chosenKey]) {
      throw new Error("Save bundle contains no matching slot");
    }
    const entry = slots[chosenKey];
    if (entry && typeof entry === "object" && entry.state && typeof entry.state === "object") {
      return migrateSavePayload(entry.state);
    }
    return migrateSavePayload(entry);
  }
  if (obj.state && typeof obj.state === "object" && !Array.isArray(obj.state)) {
    return migrateSavePayload(obj.state);
  }
  return migrateSavePayload(obj);
}

/**
 * @param {unknown} v
 * @returns {Record<string, any>}
 */
function asObject(v) {
  return v && typeof v === "object" && !Array.isArray(v)
    ? /** @type {Record<string, any>} */ (v)
    : {};
}

/** @type {ToolDef[]} */
const CORE_TOOLS = [
  {
    name: "get_state",
    description: "Read a structured snapshot of the current game state (location, day, resources, inventory, equipment, quests, party, relations, schemaVersion).",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => ({ ok: true, state: session.getState() }),
  },
  {
    name: "list_actions",
    description: "List all legal actions available from the current node (reachable neighbors, pending event options, quests, trade market prices, equippable items, arts).",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => ({ ok: true, actions: session.listActions() }),
  },
  {
    name: "travel",
    description: "Travel to a target node id in the world graph, advancing time and triggering travel/arrival hooks.",
    inputSchema: {
      type: "object",
      properties: {
        targetId: { type: "string", description: "Destination node id (see list_actions.neighbors)." },
      },
      required: ["targetId"],
      additionalProperties: false,
    },
    handler: (args) => {
      if (typeof args.targetId !== "string" || !args.targetId.trim()) {
        return { ok: false, reason: "invalid_targetId" };
      }
      return session.travel(args.targetId.trim());
    },
  },
  {
    name: "choose_event",
    description: "Resolve the currently pending narrative/encounter event by choosing an option index (0-based).",
    inputSchema: {
      type: "object",
      properties: {
        optionIndex: { type: "integer", minimum: 0, description: "0-based option index from list_actions.pendingEvent.options." },
      },
      required: ["optionIndex"],
      additionalProperties: false,
    },
    handler: (args) => {
      const idx = Number(args.optionIndex);
      if (!Number.isInteger(idx) || idx < 0) {
        return { ok: false, reason: "invalid_optionIndex" };
      }
      return session.chooseEvent(idx);
    },
  },
  {
    name: "quest",
    description: "Manage quests through the 4-action quest engine (list, accept, progress, complete, abandon).",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["list", "accept", "progress", "complete", "abandon"] },
        questId: { type: "string", description: "Quest identifier (required for accept/progress/complete/abandon)." },
        payload: { type: "object", description: "Optional progress payload (e.g., { targetId, delta })." },
      },
      required: ["action"],
      additionalProperties: false,
    },
    handler: (args) => {
      const action = args.action;
      if (action !== "list" && action !== "accept" && action !== "progress" && action !== "complete" && action !== "abandon") {
        return { ok: false, reason: "invalid_quest_action" };
      }
      const questId = typeof args.questId === "string" ? args.questId : undefined;
      const payload = asObject(args.payload);
      return session.quest(action, questId, payload);
    },
  },
  {
    name: "trade",
    description: "Buy or sell a trade good at the current node using deterministic market pricing.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["buy", "sell"] },
        itemId: { type: "string", description: "Trade good id (see list_actions.tradeGoods)." },
        qty: { type: "integer", minimum: 1, default: 1, description: "Quantity to trade (default 1)." },
      },
      required: ["action", "itemId"],
      additionalProperties: false,
    },
    handler: (args) => {
      const action = args.action;
      if (action !== "buy" && action !== "sell") {
        return { ok: false, reason: "invalid_trade_action" };
      }
      if (typeof args.itemId !== "string" || !args.itemId.trim()) {
        return { ok: false, reason: "invalid_itemId" };
      }
      const qty = args.qty === undefined ? 1 : Number(args.qty);
      if (!Number.isInteger(qty) || qty < 1) {
        return { ok: false, reason: "invalid_qty" };
      }
      return session.trade(action, args.itemId.trim(), qty);
    },
  },
  {
    name: "equip",
    description: "Equip an item currently owned in inventory into its matching equipment slot.",
    inputSchema: {
      type: "object",
      properties: {
        itemId: { type: "string", description: "Inventory item id to equip." },
      },
      required: ["itemId"],
      additionalProperties: false,
    },
    handler: (args) => {
      if (typeof args.itemId !== "string" || !args.itemId.trim()) {
        return { ok: false, reason: "invalid_itemId" };
      }
      return session.equip(args.itemId.trim());
    },
  },
  {
    name: "cultivate",
    description: "Cultivate a martial/skill art, increasing its level, recovering inner HP, and advancing 1 day.",
    inputSchema: {
      type: "object",
      properties: {
        artId: { type: "string", description: "Art identifier to cultivate." },
      },
      required: ["artId"],
      additionalProperties: false,
    },
    handler: (args) => {
      if (typeof args.artId !== "string" || !args.artId.trim()) {
        return { ok: false, reason: "invalid_artId" };
      }
      return session.cultivate(args.artId.trim());
    },
  },
  {
    name: "battle",
    description: "Run a deterministic combat encounter against a target using the engine battle settlement contract.",
    inputSchema: {
      type: "object",
      properties: {
        targetId: { type: "string", description: "Opponent identifier." },
        difficulty: { type: "number", minimum: 1, default: 1, description: "Difficulty multiplier (>= 1)." },
        spar: { type: "boolean", default: false, description: "If true, non-lethal sparring match." },
      },
      required: ["targetId"],
      additionalProperties: false,
    },
    handler: (args) => {
      if (typeof args.targetId !== "string" || !args.targetId.trim()) {
        return { ok: false, reason: "invalid_targetId" };
      }
      const difficulty = args.difficulty === undefined ? 1 : Number(args.difficulty);
      if (!Number.isFinite(difficulty) || difficulty < 1) {
        return { ok: false, reason: "invalid_difficulty" };
      }
      return session.battle(args.targetId.trim(), {
        difficulty,
        spar: Boolean(args.spar),
      });
    },
  },
  {
    name: "advance_day",
    description: "Advance the world clock by 1..30 days, triggering daily hooks and NPC autonomous roaming.",
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "integer", minimum: 1, maximum: 30, default: 1, description: "Number of days to advance (1..30)." },
      },
      additionalProperties: false,
    },
    handler: (args) => {
      const days = args.days === undefined ? 1 : Number(args.days);
      if (!Number.isInteger(days) || days < 1 || days > 30) {
        return { ok: false, reason: "invalid_days" };
      }
      return session.advanceDay(days);
    },
  },
  {
    name: "town_status",
    description: "Inspect player town ownership, candidate sites, building levels, upgrade timers, vault stock, and caps.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    handler: () => session.townStatus(),
  },
  {
    name: "town_upgrade",
    description: "Buy a candidate town site (action=buy), upgrade a town building (action=upgrade), or toggle AI auto-management (action=toggle_auto) with full rule validation.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["buy", "upgrade", "toggle_auto"], description: "Operation mode." },
        siteId: { type: "string", description: "Candidate site ID when action=buy." },
        name: { type: "string", description: "Optional custom town name when action=buy." },
        buildingId: { type: "string", enum: ["training", "herbary", "smithy", "escort", "inn", "post"], description: "Building ID when action=upgrade." },
        autoManage: { type: "boolean", description: "Target auto-manage flag when action=toggle_auto." },
      },
      additionalProperties: false,
    },
    handler: (args) => session.townUpgrade(args),
  },
  {
    name: "dispatch_list",
    description: "List available dispatch missions, eligible squad units, active dispatches, and completed dispatches ready to collect.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    handler: () => session.dispatchList(),
  },
  {
    name: "dispatch_send",
    description: "Assign 1-3 available squad units to a dispatch task with full slot and prerequisite validation.",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "Dispatch task ID from dispatch_list." },
        unitIds: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 3, description: "1 to 3 available unit IDs." },
      },
      required: ["taskId", "unitIds"],
      additionalProperties: false,
    },
    handler: (args) => session.dispatchSend(String(args.taskId || ""), Array.isArray(args.unitIds) ? args.unitIds.map(String) : []),
  },
  {
    name: "dispatch_collect",
    description: "Collect all completed dispatch rewards and town vault production into player silver/merit/vault.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    handler: () => session.dispatchCollect(),
  },
  {
    name: "save",
    description: "Export a web-compatible ys_saves_v2 (schemaVersion 3) save bundle and optionally write it to tools/mcp/saves/<slot>.json.",
    inputSchema: {
      type: "object",
      properties: {
        slot: { type: "string", default: "slot_1", description: "Save slot name (e.g. slot_1..slot_5, autosave)." },
        label: { type: "string", description: "Optional display label for the save slot." },
        writeFile: { type: "boolean", default: true, description: "Whether to persist the JSON file under tools/mcp/saves/." },
      },
      additionalProperties: false,
    },
    handler: (args) => {
      const slot = sanitizeSlot(args.slot);
      const label = typeof args.label === "string" ? args.label : undefined;
      const writeFile = args.writeFile !== false;
      const snapshot = session.save();
      const bundle = buildWebCompatibleBundle(snapshot, slot, label);
      let savedPath = null;
      if (writeFile) {
        fs.mkdirSync(SAVE_DIR, { recursive: true });
        savedPath = resolveSavePath(slot);
        fs.writeFileSync(savedPath, JSON.stringify(bundle, null, 2) + "\n", "utf8");
      }
      return {
        ok: true,
        slot,
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        savedTo: savedPath ? path.relative(REPO_ROOT, savedPath) : null,
        bundle,
      };
    },
  },
  {
    name: "load",
    description: "Restore game state from a saved slot file in tools/mcp/saves/ or from an inline web-exported ys_saves_v2 JSON object.",
    inputSchema: {
      type: "object",
      properties: {
        slot: { type: "string", description: "Slot name to read from tools/mcp/saves/<slot>.json (or pick from bundle.slots)." },
        data: { type: "object", description: "Optional inline JSON object (ys_saves_v2 bundle, slot object, or raw state)." },
      },
      additionalProperties: false,
    },
    handler: (args) => {
      const preferredSlot = typeof args.slot === "string" && args.slot.trim() ? sanitizeSlot(args.slot) : undefined;
      /** @type {unknown} */
      let raw = args.data;
      if (raw === undefined) {
        const slot = preferredSlot || "slot_1";
        const filePath = resolveSavePath(slot);
        if (!fs.existsSync(filePath)) {
          return { ok: false, reason: "save_not_found", slot };
        }
        raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
      }
      const extracted = extractStateFromPayload(raw, preferredSlot);
      const restored = session.load(extracted);
      return {
        ok: true,
        schemaVersion: restored.schemaVersion,
        state: restored,
      };
    },
  },
];

/** @type {ToolDef[]} */
const DEV_TOOLS = [
  {
    name: "dev_give_silver",
    description: "[DEV ONLY] Grant silver to the current session state. Only registered when YSZZ_MCP_DEV=1.",
    inputSchema: {
      type: "object",
      properties: {
        amount: { type: "integer", minimum: 1, maximum: 1000000, description: "Silver amount to grant." },
      },
      required: ["amount"],
      additionalProperties: false,
    },
    handler: (args) => {
      const amount = Number(args.amount);
      if (!Number.isInteger(amount) || amount < 1 || amount > 1000000) {
        return { ok: false, reason: "invalid_amount" };
      }
      const snap = session.save();
      snap.silver = (Number(snap.silver) || 0) + amount;
      const updated = session.load(snap);
      return { ok: true, granted: amount, silver: updated.silver };
    },
  },
];

/** @type {ToolDef[]} */
const REGISTERED_TOOLS = DEV_MODE ? CORE_TOOLS.concat(DEV_TOOLS) : CORE_TOOLS;
/** @type {Map<string, ToolDef>} */
const TOOL_MAP = new Map(REGISTERED_TOOLS.map((t) => [t.name, t]));

/**
 * Writes a single JSON-RPC 2.0 response line to stdout.
 * @param {Record<string, any>} message
 */
function sendJsonRpc(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
}

/**
 * Handles one parsed JSON-RPC 2.0 request/notification object.
 * @param {Record<string, any>} req
 */
function handleRequest(req) {
  const hasId = Object.prototype.hasOwnProperty.call(req, "id") && req.id !== undefined;
  const id = hasId ? req.id : null;
  const method = req.method;

  if (typeof method !== "string") {
    if (hasId) {
      sendJsonRpc({ jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid Request" } });
    }
    return;
  }

  // Notifications have no id and expect no response.
  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return;
  }

  if (method === "initialize") {
    if (!hasId) return;
    sendJsonRpc({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          tools: {},
        },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }

  if (method === "ping") {
    if (!hasId) return;
    sendJsonRpc({ jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "tools/list") {
    if (!hasId) return;
    sendJsonRpc({
      jsonrpc: "2.0",
      id,
      result: {
        tools: REGISTERED_TOOLS.map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
        })),
      },
    });
    return;
  }

  if (method === "tools/call") {
    if (!hasId) return;
    const params = asObject(req.params);
    const toolName = typeof params.name === "string" ? params.name : "";
    const tool = TOOL_MAP.get(toolName);
    if (!tool) {
      sendJsonRpc({
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Unknown tool: " + toolName },
      });
      return;
    }
    try {
      const result = tool.handler(asObject(params.arguments));
      const isError = result && result.ok === false;
      sendJsonRpc({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          isError: Boolean(isError),
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      sendJsonRpc({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify({ ok: false, error: msg }) }],
          isError: true,
        },
      });
    }
    return;
  }

  if (hasId) {
    sendJsonRpc({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: "Method not found: " + method },
    });
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      handleRequest(parsed);
    } else {
      sendJsonRpc({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } });
    }
  } catch (_err) {
    sendJsonRpc({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
});

rl.on("close", () => {
  process.exit(0);
});
