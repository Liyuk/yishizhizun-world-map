#!/usr/bin/env node
/**
 * 3-tier coverage & integrity validator for data/game_towns.json + web/game/towns.js.
 * Tiers:
 *   1. l2        (existing full L2 interiors): rumors >= 2, specialty, residents >= 1, events >= 1
 *   2. town_page (city / town / sect):         backdrop exists, specialty, rumors >= 2, residents 1-2, 4 living anchors, events >= 1
 *   3. wild_menu (wild / water / hazard):      NO town page (no backdrop/anchors), rumors >= 1, events 1-2
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const errors = [];

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "web/data.js"), "utf8"), ctx);
const wd = ctx.window.WORLD_DATA;
const townsData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_towns.json"), "utf8"));
const tradeData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_trade.json"), "utf8"));
const wikiData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/character_wiki.json"), "utf8"));

const validGoods = new Set((tradeData.goods || []).map(g => g.id));
const validCharIds = new Set((wikiData.characters || []).map(c => c.id));
const charById = new Map((wikiData.characters || []).map(c => [c.id, c]));
const FORBIDDEN_REALM_RE = /彼岸|道果|造化|传说|天仙|地仙|人仙|圣人|魔佛|元始|道德|灵宝|道尊/;

const tierCounts = { l2: 0, town_page: 0, wild_menu: 0 };
const typeCounts = { city: 0, town: 0, sect: 0, wild: 0, water: 0, hazard: 0 };
const uniqueCanon = new Set();
const uniqueOrig = new Set();

for (const p of wd.pois) {
  const t = townsData.towns[p.id];
  if (!t) { errors.push("Missing POI in game_towns.json: " + p.id); continue; }
  if (!["l2", "town_page", "wild_menu"].includes(t.tier)) {
    errors.push("Invalid tier for " + p.id + ": " + t.tier);
    continue;
  }
  tierCounts[t.tier]++;
  typeCounts[t.townType] = (typeCounts[t.townType] || 0) + 1;

  if (!Array.isArray(t.eventIds) || t.eventIds.length < 1 || t.eventIds.length > 2) {
    errors.push(p.id + " must have 1-2 events, got " + (t.eventIds ? t.eventIds.length : 0));
  } else {
    for (const eid of t.eventIds) {
      if (!townsData.eventTemplates[eid]) errors.push(p.id + " references unknown eventTemplate: " + eid);
    }
  }

  if (t.tier === "wild_menu") {
    if (!["wild", "water", "hazard"].includes(t.townType)) {
      errors.push(p.id + " wild_menu has non-wild townType: " + t.townType);
    }
    if (t.backdrop) errors.push(p.id + " wild_menu must NOT have town_page backdrop");
    if (t.anchorStyle) errors.push(p.id + " wild_menu must NOT have living anchors");
    if (!Array.isArray(t.rumors) || t.rumors.length < 1) {
      errors.push(p.id + " wild_menu missing rumor");
    }
  } else {
    // l2 or town_page
    if (!Array.isArray(t.rumors) || t.rumors.length < 2) {
      errors.push(p.id + " (" + t.tier + ") must have >= 2 rumors");
    }
    if (!t.specialty || !Array.isArray(t.specialty.buyLow) || !t.specialty.buyLow.length) {
      errors.push(p.id + " missing specialty.buyLow");
    } else {
      for (const gid of [...t.specialty.buyLow, ...(t.specialty.sellHigh || [])]) {
        if (!validGoods.has(gid)) errors.push(p.id + " references unknown trade good: " + gid);
      }
    }
    if (!Array.isArray(t.residents) || t.residents.length < 1 || t.residents.length > 2) {
      errors.push(p.id + " must have 1-2 residents");
    } else {
      for (const r of t.residents) {
        if (r.kind === "canon") {
          if (!validCharIds.has(r.charId)) errors.push(p.id + " unknown canon charId: " + r.charId);
          const ch = charById.get(r.charId);
          if (ch && FORBIDDEN_REALM_RE.test(String(ch.realm || ""))) {
            errors.push(p.id + " OOC high-realm canon resident: " + ch.name + " (" + ch.realm + ")");
          }
          uniqueCanon.add(r.charId);
        } else if (r.kind === "original") {
          if (!r.isOriginal || r.tag !== "同人原创") errors.push(p.id + " original NPC missing isOriginal/同人原创 tag");
          if (!townsData.originalNpcs[r.npcId]) errors.push(p.id + " unknown original npcId: " + r.npcId);
          uniqueOrig.add(r.npcId);
        } else {
          errors.push(p.id + " invalid resident kind: " + r.kind);
        }
      }
    }
    if (t.tier === "town_page") {
      if (!["city", "town", "sect"].includes(t.townType)) {
        errors.push(p.id + " town_page has invalid townType: " + t.townType);
      }
      if (!t.backdrop) errors.push(p.id + " town_page missing backdrop");
      else {
        const assetAbs = path.join(ROOT, "web", t.backdrop);
        if (!fs.existsSync(assetAbs)) errors.push(p.id + " backdrop file missing: " + t.backdrop);
      }
      const anchors = townsData.anchorTemplates[t.anchorStyle];
      if (!anchors || anchors.length !== 4) errors.push(p.id + " town_page must have 4 living anchors");
    }
  }
}

// Capability layer purity check on web/game/towns.js
const townsCapSrc = fs.readFileSync(path.join(ROOT, "web/game/towns.js"), "utf8");
const capViolations = townsCapSrc.match(/\b(document|HTMLElement|querySelector|innerHTML|Math\.random)\b/g);
if (capViolations) errors.push("Capability layer web/game/towns.js violation: " + capViolations.join(", "));

console.log("=== 3-TIER COVERAGE REPORT ===");
console.log("Total WORLD_DATA POIs checked:", wd.pois.length);
console.log("Tiers:", tierCounts);
console.log("By townType:", typeCounts);
console.log("Unique canon resident NPCs:", uniqueCanon.size);
console.log("Unique original resident NPCs:", uniqueOrig.size);
console.log("Errors:", errors.length);
if (errors.length) {
  console.error(errors.slice(0, 20).join("\n"));
  process.exit(1);
}
console.log("VALIDATE_TOWNS_PASS");

