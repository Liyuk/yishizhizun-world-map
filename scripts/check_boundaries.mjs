#!/usr/bin/env node
// 边界校验（零侵入，只读）：
//  1. engine/ 下不得出现《一世之尊》专有名词，也不得引用 content/、data/、web/；
//  2. 舆图百科核心数据 web/data.js、web/wiki_data.js 不得包含「同人原创」或游戏专属新增标记；
//  3. git 已跟踪文件中不得包含 data/novel/。
// 用法：node scripts/check_boundaries.mjs [--terms-out <file>]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const termsOutIdx = args.indexOf("--terms-out");
const termsOut = termsOutIdx >= 0 ? args[termsOutIdx + 1] : null;

const CANON_FILES = ["web/data.js", "web/wiki_data.js"];
const GAME_ONLY_MARKERS = ["同人原创", "游戏专属", "游戏原创", "gameOnly", "game_only", "game-only"];
const ENGINE_FORBIDDEN_IMPORTS = [
  /(?:from\s*|import\s*\(\s*|require\s*\(\s*)["'][^"']*(?:\.\.\/)+(?:content|data|web)\//,
  /["']\/?(?:content|data|web)\/[^"']*["']/,
];
const TEXT_EXT = new Set([".js", ".mjs", ".cjs", ".ts", ".d.ts", ".json", ".md", ".html", ".css", ".txt", ".yml", ".yaml"]);
const ID_PREFIXES = [/\bpoi_[a-z0-9_]+/g, /\bchar_\d+/g, /\bfac_[a-z0-9_]+/g];
const TITLE_TERMS = ["一世之尊", "yishizhizun"];

/** @param {string} rel */
function readJsonAssigned(rel) {
  const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error(rel + " 不是可解析的赋值式 JSON");
  return JSON.parse(text.slice(start, end + 1));
}

function loadAllowlist() {
  const p = path.join(ROOT, "scripts/boundary_allowlist.json");
  if (!fs.existsSync(p)) return new Set();
  const data = JSON.parse(fs.readFileSync(p, "utf8"));
  return new Set(Array.isArray(data) ? data : data.allow || []);
}

const CJK = /[\u3400-\u9fff]/;
/** 去掉书名号、括号注释与分隔符，拆出可匹配的名词片段 */
function variants(raw) {
  if (typeof raw !== "string") return [];
  const cleaned = raw.replace(/[《》「」『』【】]/g, "").trim();
  const out = new Set();
  const pieces = [cleaned, ...cleaned.split(/[·・\/／（）()、，,：:\s]+/)];
  for (const piece of pieces) {
    const t = piece.trim();
    if (t.length >= 2 && CJK.test(t)) out.add(t);
    const noSuffix = t.replace(/第.+式.*$/, "").trim();
    if (noSuffix.length >= 2 && CJK.test(noSuffix)) out.add(noSuffix);
  }
  return [...out];
}

function collectTerms() {
  const allow = loadAllowlist();
  const terms = new Set(TITLE_TERMS);
  const add = (v) => { for (const t of variants(v)) if (!allow.has(t)) terms.add(t); };
  const addTechniques = (node) => {
    if (!node) return;
    if (typeof node === "string") return add(node);
    if (Array.isArray(node)) return node.forEach(addTechniques);
    if (typeof node === "object") {
      if (typeof node.name === "string") add(node.name);
      else Object.values(node).forEach(addTechniques);
    }
  };

  const world = readJsonAssigned("web/data.js");
  for (const p of world.pois || []) add(p.name);
  for (const r of world.regions || []) add(r.name);
  const factions = Array.isArray(world.factions) ? world.factions : Object.values(world.factions || {});
  for (const f of factions) add(f && f.name);
  for (const m of world.loot_and_manuals || []) add(m && m.name);
  const interiors = world.interior_maps || {};
  for (const im of Object.values(interiors)) {
    if (!im || typeof im !== "object") continue;
    add(im.title);
    for (const b of im.buildings || []) add(b && (b.name || b.label));
  }

  const wiki = readJsonAssigned("web/wiki_data.js");
  for (const c of wiki.characters || []) {
    add(c.name);
    for (const a of c.aliases || []) add(a);
    addTechniques(c.techniques_by_realm);
    for (const s of c.signatures || []) add(s);
  }
  return [...terms].sort((a, b) => b.length - a.length || a.localeCompare(b));
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const failures = [];
const notes = [];

// 1 & 2. engine/ 专有名词与反向依赖
const engineDir = path.join(ROOT, "engine");
const terms = collectTerms();
if (termsOut) fs.writeFileSync(termsOut, terms.join("\n") + "\n");
if (!fs.existsSync(engineDir)) {
  notes.push("engine/ 尚不存在，跳过引擎专有名词扫描（已收集专有名词 " + terms.length + " 条）");
} else {
  let scanned = 0;
  let hits = 0;
  for (const file of walk(engineDir)) {
    const ext = file.endsWith(".d.ts") ? ".d.ts" : path.extname(file);
    if (!TEXT_EXT.has(ext)) continue;
    scanned++;
    const rel = path.relative(ROOT, file);
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, i) => {
      const lower = line.toLowerCase();
      for (const term of terms) {
        const found = CJK.test(term) ? line.includes(term) : lower.includes(term.toLowerCase());
        if (found) { failures.push("[ENGINE_IP] " + rel + ":" + (i + 1) + " 出现专有名词「" + term + "」"); hits++; }
      }
      for (const re of ID_PREFIXES) {
        const m = line.match(re);
        if (m) { failures.push("[ENGINE_IP] " + rel + ":" + (i + 1) + " 出现内容包 id「" + m[0] + "」"); hits++; }
      }
      if (/\.(js|mjs|cjs|ts|html)$/.test(file) && ENGINE_FORBIDDEN_IMPORTS.some((re) => re.test(line))) {
        failures.push("[ENGINE_DEP] " + rel + ":" + (i + 1) + " 引擎反向引用了内容目录"); hits++;
      }
    });
  }
  notes.push("engine/ 扫描 " + scanned + " 个文本文件，专有名词表 " + terms.length + " 条，命中 " + hits + " 处");
}

// 3. 舆图百科核心数据不得含游戏专属标记
for (const rel of CANON_FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) { failures.push("[CANON_MISSING] 缺少 " + rel); continue; }
  const lines = fs.readFileSync(full, "utf8").split(/\r?\n/);
  let hits = 0;
  lines.forEach((line, i) => {
    for (const marker of GAME_ONLY_MARKERS) {
      if (line.includes(marker)) { failures.push("[CANON_POLLUTED] " + rel + ":" + (i + 1) + " 含游戏专属标记「" + marker + "」"); hits++; }
    }
  });
  notes.push(rel + " 游戏专属标记命中 " + hits + " 处");
}

// 4. 小说原文目录不得入库
try {
  const tracked = execFileSync("git", ["ls-files", "data/novel"], { cwd: ROOT, encoding: "utf8" }).trim();
  if (tracked) failures.push("[NOVEL_TRACKED] data/novel/ 下有文件被 git 跟踪");
  else notes.push("data/novel/ 未被 git 跟踪");
} catch {
  notes.push("无法执行 git ls-files，跳过 data/novel/ 检查");
}

for (const n of notes) console.log("  · " + n);
if (failures.length) {
  console.log("\n=== BOUNDARY CHECK FAILED (" + failures.length + ") ===");
  for (const f of failures.slice(0, 200)) console.log("  [FAIL] " + f);
  process.exit(1);
}
console.log("\n=== BOUNDARY CHECK OK ===");
