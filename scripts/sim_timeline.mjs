#!/usr/bin/env node
/**
 * Timeline & preparation-window numerical simulation (scripts/sim_timeline.mjs).
 * Estimates whether a casual player doing normal cultivation + commissions + trade
 * reaches ~70% pass rate on each chapter's recommended realm/goal before the deadline.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRng } from "../engine/core/rng.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_timeline.json"), "utf8"));

// Casual player daily progress model calibrated against web/game/state.js & taiko_systems.js:
// - 1 day = 12 shichen; casual player spends ~4 shichen cultivating/breaking acupoints,
//   ~4 shichen on commissions/quests/samsara, ~4 shichen on travel/trade/rest.
// - Each chapter's target progress points represent reaching the chapter's recommended realm + key quest.
const CHAPTER_TARGET_POINTS = [
  78,  // ch0 卷一：蓄气圆满/开脉四窍 + 少林主线
  82,  // ch1 卷二：开窍境 + 瀚海主线
  92,  // ch2 卷三：外景境 + 神都/大雪山主线
  98,  // ch3 卷四：外景圆满/半步法身
  112, // ch4 卷五：法身境
  114, // ch5 卷六：传说境
  114, // ch6 卷七：造化境
  82,  // ch7 卷八：彼岸终局
];

function simulateChapter(ch, targetPoints, runs = 400, seed = 20270101) {
  const rng = createRng(seed + ch.index * 997);
  let metCount = 0;
  let totalPoints = 0;
  let deathCleared = 0;
  let deathTotal = 0;

  for (let r = 0; r < runs; r++) {
    // Casual player variance: efficiency 0.72..1.22
    const playerEfficiency = 0.72 + rng.next() * 0.50;
    let points = 0;
    for (let day = 1; day <= ch.prepDays; day++) {
      // Normal day: cultivation + commission/trade (~0.92 base points/day)
      const dayGain = (0.78 + rng.next() * 0.30) * playerEfficiency;
      points += dayGain;

      // Every 30 days: normal Samsara event (casual accepts ~65%)
      if (day % (cfg.normalSamsaraIntervalDays || 30) === 0) {
        if (rng.next() < 0.65) {
          points += 4.5 * playerEfficiency;
        }
      }

      // Death missions at fixed dayOffset
      for (const dm of ch.deathMissions || []) {
        if (day === dm.dayOffset) {
          deathTotal++;
          const readiness = points / Math.max(1, targetPoints * (day / ch.prepDays));
          const winProb = Math.min(0.92, Math.max(0.35, 0.52 + (readiness - 0.85) * 0.45));
          if (rng.next() < winProb) {
            deathCleared++;
            points += 7.5; // High merit reward accelerates breakthrough
          } else {
            points = Math.max(0, points - 3.0); // Injury recovery costs ~3 days
          }
        }
      }
    }
    totalPoints += points;
    if (points >= targetPoints) metCount++;
  }

  return {
    id: ch.id,
    volume: ch.volumeLabel,
    prepDays: ch.prepDays,
    targetPoints,
    avgPoints: Number((totalPoints / runs).toFixed(1)),
    metRatePct: Number(((metCount / runs) * 100).toFixed(1)),
    deathWinRatePct: deathTotal ? Number(((deathCleared / deathTotal) * 100).toFixed(1)) : 100,
    deathMissionsCount: (ch.deathMissions || []).length,
  };
}

const results = cfg.chapters.map((ch, idx) => simulateChapter(ch, CHAPTER_TARGET_POINTS[idx] || 90));
const avgMetRate = Number((results.reduce((a, b) => a + b.metRatePct, 0) / results.length).toFixed(1));

console.log("=== 主线时间轴筹备期数值模拟（每章 400 次蒙特卡洛） ===");
for (const row of results) {
  console.log(
    `${row.id.padEnd(16)} | 筹备 ${String(row.prepDays).padStart(3)}天 | 死亡任务 ${row.deathMissionsCount}次(胜率 ${String(row.deathWinRatePct).padStart(5)}%) | 均分 ${String(row.avgPoints).padStart(5)}/${row.targetPoints} | 休闲达标率 ${String(row.metRatePct).padStart(5)}%`
  );
}
console.log(`综合休闲达标率：${avgMetRate}%（目标区间 65% ~ 78%）`);
if (avgMetRate < 60 || avgMetRate > 85) {
  console.error("WARNING: avgMetRate out of target casual band [60%, 85%]");
  process.exit(1);
}
