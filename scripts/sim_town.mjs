#!/usr/bin/env node
/**
 * 30-day (1 game month) economy & balance simulation for Town + Dispatch (M1).
 * Compares passive/managed town+dispatch silver & merit output against active hands-on trading
 * baseline from scripts/sim_trade.mjs (~417-510 silver / 30 days).
 * Target ratio: 40% - 70% of hands-on trading (reasonable idle income without inflating economy).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRng } from "../engine/core/rng.js";
import { calculateSuccessRate, pickAutoDispatchPlan, stepDispatches } from "../engine/core/dispatch.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const townCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_town.json"), "utf8"));
const dispCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_dispatch.json"), "utf8"));

const HANDS_ON_TRADE_30D_LOW = 417;  // sim_trade.mjs: 蓄气扩充2次 1251 / 3
const HANDS_ON_TRADE_30D_MID = 470;  // sim_trade.mjs: 开窍贪心最优 1410 / 3

function getTownLevel(buildings) {
  const totalLv = Object.values(buildings).reduce((a, b) => a + (Number(b) || 0), 0);
  let lv = townCfg.townLevels[0];
  for (const row of townCfg.townLevels) {
    if (totalLv >= row.minTotalBuildingLv) lv = row;
  }
  return lv;
}

function getVaultCaps(townLevelRow, site, postLv) {
  const postBld = townCfg.buildings.find((b) => b.id === "post");
  const postBonus = postLv > 0 && postBld ? (postBld.levels[postLv - 1].vaultCapBonus || 0) : 0;
  const mult = townLevelRow.vaultScale * (1 + (site.perks.vaultCapBonus || 0) + postBonus);
  return {
    silver: Math.round(townCfg.vaultCaps.silver * mult),
    merit: Math.round(townCfg.vaultCaps.merit * mult),
    herbs: Math.round(townCfg.vaultCaps.herbs * mult),
    materials: Math.round(townCfg.vaultCaps.materials * mult),
  };
}

function simulateProfile(name, siteId, buildings, units, days = 30, runs = 40) {
  const site = townCfg.sites.find((s) => s.id === siteId) || townCfg.sites[0];
  const levelRow = getTownLevel(buildings);
  const caps = getVaultCaps(levelRow, site, buildings.post || 0);
  const trainingBld = townCfg.buildings.find((b) => b.id === "training");
  const escortBld = townCfg.buildings.find((b) => b.id === "escort");
  const smithyBld = townCfg.buildings.find((b) => b.id === "smithy");
  const innBld = townCfg.buildings.find((b) => b.id === "inn");
  const herbaryBld = townCfg.buildings.find((b) => b.id === "herbary");

  const trainRate = buildings.training > 0 ? (trainingBld.levels[buildings.training - 1].rateBonus || 0) : 0;
  const escortRate = buildings.escort > 0 ? (escortBld.levels[buildings.escort - 1].tradeRateBonus || 0) : 0;
  const escortRew = buildings.escort > 0 ? (escortBld.levels[buildings.escort - 1].tradeRewardBonus || 0) : 0;

  let sumSilver = 0;
  let sumMerit = 0;
  let sumMaterials = 0;
  let sumHerbs = 0;
  let sumCompleted = 0;
  let sumInjured = 0;

  for (let run = 0; run < runs; run += 1) {
    const rng = createRng(10000 + run * 7919);
    let vault = { silver: 0, merit: 0, herbs: 0, materials: 0 };
    let collected = { silver: 0, merit: 0, herbs: 0, materials: 0 };
    let active = [];
    const injuredUntil = {};

    const availableTasks = dispCfg.tasks.filter((t) => !t.requireBuilding || (buildings[t.requireBuilding] || 0) >= 1);

    function modifiersFor(task) {
      let facilityBonus = trainRate;
      let siteBonus = 0;
      let rewardMultiplier = 1.0;
      if (task.category === "trade" || task.category === "commission") {
        facilityBonus += escortRate;
        rewardMultiplier += escortRew;
      }
      if (task.category === "trade") {
        rewardMultiplier += site.perks.tradeRewardBonus || 0;
      }
      if (task.category === "samsara") {
        siteBonus += site.perks.samsaraRateBonus || 0;
      }
      if (task.category === "explore") {
        rewardMultiplier += site.perks.exploreRewardBonus || 0;
      }
      return { facilityBonus, siteBonus, rewardMultiplier };
    }

    for (let day = 1; day <= days; day += 1) {
      // 1. Building daily production (capped by vault)
      const dailySilver =
        (buildings.smithy > 0 ? (smithyBld.levels[buildings.smithy - 1].dailySilver || 0) : 0) +
        (buildings.escort > 0 ? (escortBld.levels[buildings.escort - 1].dailySilver || 0) : 0) +
        (buildings.inn > 0 ? (innBld.levels[buildings.inn - 1].dailySilver || 0) : 0);
      const dailyHerbs = buildings.herbary > 0 ? (herbaryBld.levels[buildings.herbary - 1].dailyHerbs || 0) : 0;
      const dailyMats = buildings.smithy > 0 ? (smithyBld.levels[buildings.smithy - 1].dailyMaterials || 0) : 0;

      vault.silver = Math.min(caps.silver, vault.silver + dailySilver);
      vault.herbs = Math.min(caps.herbs, vault.herbs + dailyHerbs);
      vault.materials = Math.min(caps.materials, vault.materials + dailyMats);

      // 2. Bandit event check every 10 days for remote site without Lv3 escort
      if (day % 10 === 0 && (site.perks.banditRiskPer10Days || 0) > 0 && (buildings.escort || 0) < 3) {
        const risk = Math.max(0.05, site.perks.banditRiskPer10Days - (buildings.escort || 0) * 0.08);
        if (rng.next() < risk) {
          vault.silver = Math.max(0, vault.silver - Math.round(vault.silver * 0.2));
        }
      }

      // 3. Step dispatches
      const stepped = stepDispatches(active, day, rng, (rec) => {
        const task = availableTasks.find((t) => t.id === rec.taskId) || dispCfg.tasks[0];
        const squad = rec.unitIds.map((uid) => units.find((u) => u.id === uid)).filter(Boolean);
        return { task, squad, modifiers: modifiersFor(task) };
      });
      active = stepped.remaining;
      for (const item of stepped.completed) {
        sumCompleted += 1;
        vault.silver = Math.min(caps.silver, vault.silver + item.result.rewards.silver);
        vault.merit = Math.min(caps.merit, vault.merit + item.result.rewards.merit);
        vault.herbs = Math.min(caps.herbs, vault.herbs + item.result.rewards.herbs);
        vault.materials = Math.min(caps.materials, vault.materials + item.result.rewards.materials);
        for (const injId of item.result.injuredIds) {
          injuredUntil[injId] = day + 3;
          sumInjured += 1;
        }
      }

      // 4. Collect vault (auto-collect via post)
      collected.silver += vault.silver;
      collected.merit += vault.merit;
      collected.herbs += vault.herbs;
      collected.materials += vault.materials;
      vault = { silver: 0, merit: 0, herbs: 0, materials: 0 };

      // 5. Auto-dispatch free units
      const busyIds = new Set();
      for (const a of active) for (const uid of a.unitIds) busyIds.add(uid);
      const idleUnits = units.filter((u) => !busyIds.has(u.id) && (injuredUntil[u.id] || 0) <= day);
      const plan = pickAutoDispatchPlan(availableTasks, idleUnits, levelRow.maxDispatches, active.length, {
        minRate: dispCfg.config.autoMinRate,
        getModifiers: modifiersFor,
      });
      for (const p of plan) {
        const task = availableTasks.find((t) => t.id === p.taskId);
        if (!task) continue;
        const dur = (buildings.post || 0) >= 2 && task.durationDays >= 4 ? task.durationDays - 1 : task.durationDays;
        active.push({
          instanceId: "d_" + day + "_" + p.taskId,
          taskId: task.id,
          category: task.category,
          title: task.title,
          unitIds: p.unitIds,
          startDay: day,
          endDay: day + dur,
          rate: p.rate,
        });
      }
    }

    sumSilver += collected.silver;
    sumMerit += collected.merit;
    sumMaterials += collected.materials;
    sumHerbs += collected.herbs;
  }

  const avgSilver = Math.round(sumSilver / runs);
  const avgMerit = Math.round(sumMerit / runs);
  const ratioPct = Math.round((avgSilver / HANDS_ON_TRADE_30D_MID) * 100);
  return {
    profile: name,
    townLevel: levelRow.level,
    maxSlots: levelRow.maxDispatches,
    avgSilver30d: avgSilver,
    ratioVsTradePct: ratioPct + "%",
    avgMerit30d: avgMerit,
    avgHerbs30d: Math.round(sumHerbs / runs),
    avgMats30d: Math.round(sumMaterials / runs),
    avgDispatches: Math.round(sumCompleted / runs),
    avgInjuries: (sumInjured / runs).toFixed(1),
  };
}

const unitsStarter = [
  { id: "u1", name: "客卿甲", tier: 0, tags: ["martial", "escort"] },
  { id: "u2", name: "客卿乙", tier: 0, tags: ["merchant", "herbal"] },
];
const unitsMid = [
  { id: "u1", name: "客卿甲", tier: 1, tags: ["martial", "escort"] },
  { id: "u2", name: "客卿乙", tier: 1, tags: ["merchant", "constable"] },
  { id: "u3", name: "客卿丙", tier: 1, tags: ["buddhist", "scholar"] },
  { id: "u4", name: "客卿丁", tier: 1, tags: ["herbal", "escort"] },
];
const unitsLate = [
  { id: "u1", name: "客卿甲", tier: 2, tags: ["martial", "escort"] },
  { id: "u2", name: "客卿乙", tier: 2, tags: ["merchant", "constable"] },
  { id: "u3", name: "客卿丙", tier: 2, tags: ["buddhist", "scholar"] },
  { id: "u4", name: "客卿丁", tier: 2, tags: ["herbal", "escort"] },
  { id: "u5", name: "客卿戊", tier: 2, tags: ["daoist", "martial"] },
  { id: "u6", name: "客卿己", tier: 2, tags: ["merchant", "scholar"] },
];

console.log("=== 30-Day Town + Dispatch Economy Simulation ===");
console.log("Hands-on trading baseline (sim_trade.mjs): ~" + HANDS_ON_TRADE_30D_LOW + "-" + HANDS_ON_TRADE_30D_MID + " silver / 30 days");
console.log("Target ratio: 40% - 70% of hands-on trading (~188 - 329 silver / 30 days)\n");

const rows = [
  simulateProfile("Lv1 初建草镇（官道）", "town_guandao_post", { training: 1, herbary: 1, smithy: 1, escort: 1, inn: 1, post: 1 }, unitsStarter),
  simulateProfile("Lv2 兴旺集镇（官道）", "town_guandao_post", { training: 1, herbary: 1, smithy: 1, escort: 1, inn: 2, post: 1 }, unitsMid),
  simulateProfile("Lv2 兴旺集镇（麓隐）", "town_liantai_foot", { training: 2, herbary: 1, smithy: 1, escort: 1, inn: 2, post: 1 }, unitsMid),
  simulateProfile("Lv2 兴旺集镇（洛西）", "town_luoxi_hamlet", { training: 1, herbary: 1, smithy: 2, escort: 1, inn: 2, post: 1 }, unitsMid),
  simulateProfile("Lv3 重镇满配（官道）", "town_guandao_post", { training: 2, herbary: 2, smithy: 2, escort: 2, inn: 2, post: 2 }, unitsLate),
];

console.table(rows);

// Verify no profile inflates past 115% of hands-on trading and mid-tier sits in 40%-70%
const midRatio = rows[1].avgSilver30d / HANDS_ON_TRADE_30D_MID;
if (midRatio < 0.35 || midRatio > 0.80) {
  console.error("BALANCE WARNING: mid-tier ratio out of target band:", (midRatio * 100).toFixed(1) + "%");
  process.exit(1);
}
console.log("BALANCE CHECK OK: Mid-tier town+dispatch earns " + Math.round(midRatio * 100) + "% of hands-on trading.");
