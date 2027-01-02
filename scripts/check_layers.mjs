#!/usr/bin/env node
// @ts-check
/**
 * 三层架构依赖与串层校验（带基线白名单，只许减少不许增加）。
 *
 * 三层定义：
 *   1. engine       — 通用引擎层（含最底层薄 Server / Headless 宿主）
 *   2. capability   — 中间能力层（玩法系统、规则、状态、内容挂接；严禁碰 DOM / Vendor / 表现层全局）
 *   3. presentation — 顶层游戏表现层（UI / HUD / 卷轴 / 地图与战斗视图 / 特效 / 音频）
 *
 * 用法：
 *   node scripts/check_layers.mjs                   # 校验是否超过基线（CI / 提交前必跑）
 *   node scripts/check_layers.mjs --update-baseline # 重建 scripts/layer_baseline.json
 *   node scripts/check_layers.mjs --report          # 打印完整各层统计与现存违规明细
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE_PATH = path.join(ROOT, "scripts/layer_baseline.json");
const args = new Set(process.argv.slice(2));

/** @type {Record<string, "engine" | "capability" | "presentation">} */
export const LAYER_MAP = {
  // ── 1. 引擎层（含薄 Server / Headless 宿主）──
  "engine/index.js": "engine",
  "engine/core/dispatch.js": "engine",
  "engine/core/event_deck.js": "engine",
  "engine/core/plugin_host.js": "engine",
  "engine/core/quest_engine.js": "engine",
  "engine/core/rng.js": "engine",
  "engine/core/signal_bus.js": "engine",
  "engine/core/world_sim.js": "engine",
  "engine/save/schema.js": "engine",
  "engine/headless/runner.js": "engine",
  "tools/mcp/server.mjs": "engine",

  // ── 2. 能力层（玩法系统、规则、状态与内容挂接）──
  "web/game/achievements.js": "capability",
  "web/game/battle_modes.js": "capability",
  "web/game/calendar.js": "capability",
  "web/game/combat_engine.js": "capability",
  "web/game/doudizhu_rules.js": "capability",
  "web/game/event_engine.js": "capability",
  "web/game/events.js": "capability",
  "web/game/game_interiors.js": "capability",
  "web/game/hd_assets.js": "capability",
  "web/game/hd_assets.js": "capability",
  "web/game/items.js": "capability",
  "web/game/missions.js": "capability",
  "web/game/relations.js": "capability",
  "web/game/save.js": "capability",
  "web/game/services.js": "capability",
  "web/game/state.js": "capability",
  "web/game/story_director.js": "capability",
  "web/game/story_vol2_8.js": "capability",
  "web/game/towns.js": "capability",
  "web/game/taiko_systems.js": "capability",
  "web/game/talents.js": "capability",
  "web/game/trade.js": "capability",
  "web/game/visible_foes.js": "capability",
  "web/game/weather.js": "capability",
  "web/game/rankings.js": "capability",
  "web/game/arc_segments.js": "capability",
  "web/game/feature_unlocks.js": "capability",
  "web/game/world_roam.js": "capability",

  // ── 3. 游戏表现层（UI / 渲染 / 特效 / 音频 / 路由壳）──
  "web/game/audio.js": "presentation",
  "web/game/battle.js": "presentation",
  "web/game/codex.js": "presentation",
  "web/game/dispatch.js": "presentation",
  "web/game/rankings_ui.js": "presentation",
  "web/game/arc_ui.js": "presentation",
  "web/game/doudizhu.js": "presentation",
  "web/game/fx.js": "presentation",
  "web/game/hub.js": "presentation",
  "web/game/hud.js": "presentation",
  "web/game/icons.js": "presentation",
  "web/game/loading.js": "presentation",
  "web/game/loading.js": "presentation",
  "web/game/main.js": "presentation",
  "web/game/map.js": "presentation",
  "web/game/title-ambience.js": "presentation",
  "web/game/timeline.js": "presentation",
  "web/game/title.js": "presentation",
  "web/game/town.js": "presentation",
  "web/game/town_view.js": "presentation",
  "web/game/travel_events.js": "presentation",
  "web/game/ui_controls.js": "presentation",
};

const SCAN_DIRS = ["engine", "web/game", "tools/mcp"];

const PRESENTATION_GLOBALS = [
  "GameHUD",
  "GameRouter",
  "GameFX",
  "GameAudio",
  "GameIcons",
  "GameUI",
  "GameCodex",
  "GameTitle",
  "GameTitleAmbience",
  "GameHub",
  "GameMap",
  "GameBattle",
  "GameDevCheats",
];

const RE_DOM = /\bdocument\.|\bquerySelector(?:All)?\b|\binnerHTML\b|\bcreateElement\b|\bgetElementById\b|\bclassList\b|\bwindow\.(?:alert|confirm|prompt)\b|\brequestAnimationFrame\b/;
const RE_VENDOR = /\bL\.(?:map|CRS|imageOverlay|circleMarker|divIcon|polyline|layerGroup|marker|polygon|latLng|bounds|control)\b|\bPIXI\.|\bgsap\.|\bnew\s+Howl\b|\bHowler\b|\b(?:webkit)?AudioContext\b/;
const RE_ENGINE_GAME_GLOBAL = /\b(?:window\.)?Game[A-Z][A-Za-z0-9_]*\b/;
const RE_CAP_TO_PRES = new RegExp("\\b(?:window\\.)?(?:" + PRESENTATION_GLOBALS.join("|") + ")\\b");
const RE_MATH_RANDOM = /\bMath\.random\s*\(/;
const RE_DIRECT_STATE_MUT = /\b(?:s|st|state)\.(?:karma|silver|hp|maxHp|qi|maxQi|realm|day|shichen|reputation|murder|shaYe|notoriety|sect)\s*(?:[+\-*/]?=(?!=))/;

/** @param {string} relDir */
function walkJs(relDir) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return [];
  /** @type {string[]} */
  const out = [];
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = path.posix.join(relDir, ent.name);
    if (ent.isDirectory()) out.push(...walkJs(rel));
    else if (/\.(?:m?js)$/.test(ent.name)) out.push(rel);
  }
  return out;
}

/**
 * Strip block comments while preserving line numbers.
 * @param {string} src
 */
function stripBlockComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

/**
 * @param {string} rel
 * @param {"engine" | "capability" | "presentation"} layer
 */
function auditFile(rel, layer) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const clean = stripBlockComments(src);
  const lines = clean.split("\n");
  /** @type {Record<string, number>} */
  const counts = {};
  /** @type {Record<string, number[]>} */
  const samples = {};

  /** @param {string} rule @param {number} lineNo */
  const hit = (rule, lineNo) => {
    counts[rule] = (counts[rule] || 0) + 1;
    if (!samples[rule]) samples[rule] = [];
    if (samples[rule].length < 5) samples[rule].push(lineNo);
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("//")) continue;
    const code = raw.replace(/(^|[^:])\/\/.*$/, "$1");
    const ln = i + 1;

    if (layer === "engine") {
      if (RE_ENGINE_GAME_GLOBAL.test(code)) hit("engine:no-game-global", ln);
      if (RE_DOM.test(code)) hit("engine:no-dom", ln);
      if (RE_VENDOR.test(code)) hit("engine:no-vendor", ln);
      if (RE_MATH_RANDOM.test(code)) hit("engine:no-math-random", ln);
    } else if (layer === "capability") {
      if (RE_DOM.test(code)) hit("cap:no-dom", ln);
      if (RE_VENDOR.test(code)) hit("cap:no-vendor", ln);
      if (RE_CAP_TO_PRES.test(code)) hit("cap:no-presentation-global", ln);
      if (RE_MATH_RANDOM.test(code)) hit("cap:no-math-random", ln);
    } else if (layer === "presentation") {
      if (RE_DIRECT_STATE_MUT.test(code)) hit("pres:no-direct-state-mutation", ln);
      if (RE_VENDOR.test(code) && !["web/game/fx.js", "web/game/audio.js", "web/game/map.js"].includes(rel)) {
        hit("pres:vendor-outside-adapter", ln);
      }
    }
  }

  return { file: rel, layer, lines: lines.length, counts, samples };
}

function run() {
  const discovered = SCAN_DIRS.flatMap(walkJs).sort();
  const unregistered = discovered.filter((f) => !(f in LAYER_MAP));
  const missing = Object.keys(LAYER_MAP).filter((f) => !fs.existsSync(path.join(ROOT, f)));

  /** @type {Record<string, { files: number; lines: number; violations: number }>} */
  const layerStats = {
    engine: { files: 0, lines: 0, violations: 0 },
    capability: { files: 0, lines: 0, violations: 0 },
    presentation: { files: 0, lines: 0, violations: 0 },
  };

  /** @type {Record<string, Record<string, number>>} */
  const currentViolations = {};
  const details = [];

  for (const file of discovered) {
    const layer = LAYER_MAP[file];
    if (!layer) continue;
    const res = auditFile(file, layer);
    layerStats[layer].files += 1;
    layerStats[layer].lines += res.lines;
    const totalForFile = Object.values(res.counts).reduce((a, b) => a + b, 0);
    layerStats[layer].violations += totalForFile;
    if (totalForFile > 0) {
      currentViolations[file] = res.counts;
      details.push(res);
    }
  }

  if (args.has("--update-baseline")) {
    const payload = {
      _note: "三层架构违规基线白名单：只许减少不许增加。清理串层后运行 node scripts/check_layers.mjs --update-baseline 收紧基线。",
      updatedAt: new Date().toISOString().slice(0, 10),
      totals: {
        engine: layerStats.engine.violations,
        capability: layerStats.capability.violations,
        presentation: layerStats.presentation.violations,
      },
      violations: currentViolations,
    };
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");
    console.log("已更新基线:", path.relative(ROOT, BASELINE_PATH));
  }

  if (args.has("--report")) {
    console.log("=== 三层代码统计 ===");
    for (const [layer, st] of Object.entries(layerStats)) {
      console.log("  " + layer.padEnd(13) + " | " + String(st.files).padStart(2) + " 文件 | " + String(st.lines).padStart(6) + " 行 | 基线违规 " + st.violations + " 处");
    }
    console.log("\n=== 现存违规明细 ===");
    for (const d of details) {
      const parts = Object.entries(d.counts).map(([k, v]) => k + "=" + v + " (L" + d.samples[k].join(",") + ")");
      console.log("  [" + d.layer + "] " + d.file + ": " + parts.join(", "));
    }
    if (unregistered.length) console.log("\n未登记文件:", unregistered);
    if (missing.length) console.log("\n归属表失效文件:", missing);
    return;
  }

  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const improvements = [];

  if (unregistered.length > 0) {
    errors.push("存在未在 LAYER_MAP 登记的 JS 文件（必须明确归属层）：" + unregistered.join(", "));
  }
  if (missing.length > 0) {
    errors.push("LAYER_MAP 中存在已删除的文件，请同步清理：" + missing.join(", "));
  }

  if (!fs.existsSync(BASELINE_PATH)) {
    errors.push("缺少 scripts/layer_baseline.json，请先运行 --update-baseline 生成基线。");
  } else {
    const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));
    /** @type {Record<string, Record<string, number>>} */
    const baseMap = baseline.violations || {};

    const allFiles = new Set([...Object.keys(baseMap), ...Object.keys(currentViolations)]);
    for (const file of [...allFiles].sort()) {
      const curRules = currentViolations[file] || {};
      const baseRules = baseMap[file] || {};
      const rules = new Set([...Object.keys(curRules), ...Object.keys(baseRules)]);
      for (const rule of [...rules].sort()) {
        const cur = curRules[rule] || 0;
        const base = baseRules[rule] || 0;
        if (cur > base) {
          errors.push("[" + file + "] 规则 " + rule + " 违规数上升：" + base + " -> " + cur + "（超出基线 +" + (cur - base) + "）");
        } else if (cur < base) {
          improvements.push("[" + file + "] 规则 " + rule + " 违规数下降：" + base + " -> " + cur + "（可运行 --update-baseline 收紧）");
        }
      }
    }
  }

  console.log("  · 三层扫描：" + discovered.length + " 个 JS 文件（engine:" + layerStats.engine.files + " / capability:" + layerStats.capability.files + " / presentation:" + layerStats.presentation.files + "）");
  console.log("  · 现存违规：engine=" + layerStats.engine.violations + ", capability=" + layerStats.capability.violations + ", presentation=" + layerStats.presentation.violations);
  if (improvements.length > 0) {
    console.log("  · 恭喜！有 " + improvements.length + " 项违规低于基线，建议运行 --update-baseline 收紧。");
  }

  if (errors.length > 0) {
    console.error("\n=== LAYER CHECK FAILED ===");
    for (const e of errors) console.error("  - " + e);
    process.exit(1);
  }
  console.log("\n=== LAYER CHECK OK ===");
}

run();
