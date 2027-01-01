#!/usr/bin/env node
// Validate all data/game_travel_events*.json files for schema, canon guardrails, chains, coverage, and balance.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const INDEX_PATH = path.join(ROOT, "data", "game_travel_events.json");
const RELATIONS_PATH = path.join(ROOT, "data", "game_relations.json");
const WEATHER_PATH = path.join(ROOT, "data", "game_weather.json");
const PROF_PATH = path.join(ROOT, "data", "game_professions.json");

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
const VALID_REGIONS = new Set([
  "zone_zhongzhou", "zone_beizhou", "zone_gezhou_hexi", "zone_jiangdong",
  "zone_huanzhou_longxi", "zone_hanhai", "zone_kunlun_snow", "zone_lingshan",
  "zone_south_wildlands", "zone_east_sea", "zone_steppe",
  "heaven_nine_layers", "underworld_jiuyou", "any"
]);
const VALID_ROUTES = new Set([
  "imperial_road", "mountain_trail", "river_waterway", "sea_route", "desert_shortcut", "wilds_track"
]);
const VALID_SEASONS = new Set(["spring", "summer", "autumn", "winter"]);
const VALID_PERIODS = new Set(["dawn", "morning", "noon", "afternoon", "dusk", "night"]);
const VALID_ATTRS = new Set(["str", "agi", "int", "per", "con", "wil", "body", "mind", "qi"]);

const relData = JSON.parse(fs.readFileSync(RELATIONS_PATH, "utf8"));
const blockedNames = new Set(relData.blockedNames || []);
const weatherData = JSON.parse(fs.readFileSync(WEATHER_PATH, "utf8"));
const validWeathers = new Set(Object.keys(weatherData.weathers || {}));
const profData = JSON.parse(fs.readFileSync(PROF_PATH, "utf8"));
const validProfs = new Set((profData.professions || []).map((p) => p.id));

const errors = [];
const warnings = [];

if (!fs.existsSync(INDEX_PATH)) {
  console.error("Missing index:", INDEX_PATH);
  process.exit(1);
}

const index = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
if (!Array.isArray(index.packs) || index.packs.length === 0) {
  errors.push("Index must declare non-empty packs array.");
}

const allEvents = [];
const idSet = new Set();
const regionCounts = {};
const chainIds = new Set();
let chainEventCount = 0;
let canonNpcCount = 0;
const producedFlags = new Set();
const consumedFlags = new Set();

for (const packFile of index.packs || []) {
  const full = path.join(ROOT, "data", packFile);
  if (!fs.existsSync(full)) {
    errors.push("Missing pack file: data/" + packFile);
    continue;
  }
  const pack = JSON.parse(fs.readFileSync(full, "utf8"));
  if (!Array.isArray(pack.events)) {
    errors.push(packFile + ": missing events array");
    continue;
  }
  for (const ev of pack.events) {
    allEvents.push(ev);
    const tag = packFile + "#" + (ev.id || "NO_ID");
    if (!ev.id || typeof ev.id !== "string") errors.push(tag + ": missing id");
    else if (idSet.has(ev.id)) errors.push(tag + ": duplicate id");
    else idSet.add(ev.id);

    if (ev.isOriginal !== true) errors.push(tag + ": isOriginal must be true");
    if (!ev.title || typeof ev.title !== "string") errors.push(tag + ": missing title");
    if (!ev.body || typeof ev.body !== "string") errors.push(tag + ": missing body");
    else {
      if (ev.body.length < 55) errors.push(tag + ": body too short (" + ev.body.length + ")");
      if (ev.body.length > 260) warnings.push(tag + ": body long (" + ev.body.length + ")");
    }

    const fullText = JSON.stringify(ev);
    if (EMOJI_RE.test(fullText)) errors.push(tag + ": contains Emoji");
    for (const bn of blockedNames) {
      if (ev.npcName === bn) errors.push(tag + ": npcName is blocked beyond-tier figure: " + bn);
    }

    if (ev.region) {
      if (!VALID_REGIONS.has(ev.region)) errors.push(tag + ": invalid region " + ev.region);
      regionCounts[ev.region] = (regionCounts[ev.region] || 0) + 1;
    } else {
      errors.push(tag + ": missing region");
    }

    if (ev.chainId) {
      chainIds.add(ev.chainId);
      chainEventCount += 1;
    }
    if (ev.npcName) {
      canonNpcCount += 1;
    }

    const cond = ev.conditions || {};
    for (const r of cond.regions || []) {
      if (!VALID_REGIONS.has(r)) errors.push(tag + ": invalid condition region " + r);
    }
    for (const w of cond.weathers || []) {
      if (!validWeathers.has(w)) errors.push(tag + ": invalid condition weather " + w);
    }
    for (const rt of cond.routeTypes || []) {
      if (!VALID_ROUTES.has(rt)) errors.push(tag + ": invalid condition routeType " + rt);
    }
    for (const s of cond.seasons || []) {
      if (!VALID_SEASONS.has(s)) errors.push(tag + ": invalid condition season " + s);
    }
    for (const p of cond.periods || []) {
      if (!VALID_PERIODS.has(p)) errors.push(tag + ": invalid condition period " + p);
    }
    for (const pr of cond.professions || []) {
      if (!validProfs.has(pr)) errors.push(tag + ": invalid condition profession " + pr);
    }
    for (const f of cond.allFlags || []) consumedFlags.add(f);
    for (const f of cond.anyFlags || []) consumedFlags.add(f);

    if (!Array.isArray(ev.choices) || ev.choices.length < 2 || ev.choices.length > 4) {
      errors.push(tag + ": choices must have 2..4 items");
    } else {
      for (let ci = 0; ci < ev.choices.length; ci++) {
        const ch = ev.choices[ci];
        if (!ch.label || typeof ch.label !== "string") errors.push(tag + " choice[" + ci + "]: missing label");
        if (!ch.success || typeof ch.success.text !== "string" || ch.success.text.length < 10) {
          errors.push(tag + " choice[" + ci + "]: missing success.text");
        }
        if (ch.req && ch.req.attr && !VALID_ATTRS.has(ch.req.attr)) {
          errors.push(tag + " choice[" + ci + "]: invalid req.attr " + ch.req.attr);
        }
        if (ch.req && ch.req.profession && !validProfs.has(ch.req.profession)) {
          errors.push(tag + " choice[" + ci + "]: invalid req.profession " + ch.req.profession);
        }
        for (const outcome of [ch.success, ch.fail]) {
          if (!outcome) continue;
          for (const f of outcome.setFlags || []) producedFlags.add(f);
          if (outcome.battle && Array.isArray(outcome.battle.winFlags)) {
            for (const f of outcome.battle.winFlags) producedFlags.add(f);
          }
          if (typeof outcome.silver === "number" && Math.abs(outcome.silver) > 120) {
            warnings.push(tag + " choice[" + ci + "]: large silver delta " + outcome.silver);
          }
        }
      }
    }
  }
}

for (const cf of consumedFlags) {
  if (!producedFlags.has(cf)) {
    errors.push("Unproduced consumed flag: " + cf);
  }
}

const coveredRegions = Object.keys(regionCounts).filter((r) => r !== "any" && regionCounts[r] >= 8);
if (allEvents.length < 300) errors.push("Total events < 300 (" + allEvents.length + ")");
if (coveredRegions.length < 8) errors.push("Covered regions (>=8 events each) < 8 (" + coveredRegions.length + ")");
if (chainEventCount < 30) errors.push("Chain events < 30 (" + chainEventCount + ")");
if (canonNpcCount < 20) errors.push("Canon NPC events < 20 (" + canonNpcCount + ")");

console.log("=== Travel Events Validation Summary ===");
console.log("Total events:", allEvents.length);
console.log("Unique chains:", chainIds.size, "| Chain events:", chainEventCount);
console.log("Canon NPC encounter events:", canonNpcCount);
console.log("Region distribution:", JSON.stringify(regionCounts));
console.log("Warnings:", warnings.length, "| Errors:", errors.length);
if (warnings.length) console.log("Sample warnings:", warnings.slice(0, 10));
if (errors.length) {
  console.error("ERRORS:");
  for (const e of errors.slice(0, 30)) console.error("  -", e);
  process.exit(1);
}
console.log("=== VALIDATE TRAVEL EVENTS OK ===");
