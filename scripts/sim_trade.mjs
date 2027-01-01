#!/usr/bin/env node
/**
 * Headless Trade & Economy Simulation for 《一世之尊》 Web Game
 * Runs the exact web/game/trade.js engine against web/data.js + data/game_trade.json.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// Load WORLD_DATA from web/data.js
const dataJs = fs.readFileSync(path.join(ROOT, "web/data.js"), "utf8");
const sb = { window: {} };
vm.runInNewContext(dataJs, sb);
const WORLD_DATA = sb.window.WORLD_DATA || sb.window.MAP_DATA;

// Load trade.js and game_trade.json
const tradeJson = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game_trade.json"), "utf8"));
const GameTrade = require(path.join(ROOT, "web/game/trade.js"));
GameTrade.loadData(tradeJson);

const realPois = WORLD_DATA.pois.filter(p => (p.plane || "real") === "real");
const poiById = Object.fromEntries(realPois.map(p => [p.id, p]));

// Build shortest path table (days, silver, rations) matching map.js
const adj = {};
for (const rt of WORLD_DATA.routes) {
  if ((rt.from_plane || "real") !== "real" || (rt.to_plane || "real") !== "real") continue;
  const days = Number(rt.travel_days) > 0 ? Number(rt.travel_days) : 1;
  const silver = rt.travel_cost_silver != null ? Math.max(0, Number(rt.travel_cost_silver) || 0) : Math.max(2, Math.round(days * 2.2));
  const rations = Math.max(1, Math.ceil(days / 2));
  (adj[rt.from] ||= []).push({ to: rt.to, days, silver, rations });
  if (rt.bidirectional !== false) {
    (adj[rt.to] ||= []).push({ to: rt.from, days, silver, rations });
  }
}

const pathMemo = new Map();
function shortestTrip(fromId, toId) {
  if (fromId === toId) return { days: 0, silver: 0, rations: 0, reachable: true };
  const key = fromId + "->" + toId;
  if (pathMemo.has(key)) return pathMemo.get(key);
  const dist = { [fromId]: { days: 0, silver: 0, rations: 0 } };
  const vis = new Set();
  const q = [{ id: fromId, days: 0 }];
  while (q.length) {
    q.sort((a, b) => a.days - b.days);
    const cur = q.shift();
    if (vis.has(cur.id)) continue;
    vis.add(cur.id);
    if (cur.id === toId) {
      const ans = { ...dist[toId], reachable: true };
      pathMemo.set(key, ans);
      return ans;
    }
    for (const e of adj[cur.id] || []) {
      const nd = dist[cur.id].days + e.days;
      if (!dist[e.to] || nd < dist[e.to].days) {
        dist[e.to] = {
          days: nd,
          silver: dist[cur.id].silver + e.silver,
          rations: dist[cur.id].rations + e.rations
        };
        q.push({ id: e.to, days: nd });
      }
    }
  }
  const miss = { days: 999, silver: 999, rations: 999, reachable: false };
  pathMemo.set(key, miss);
  return miss;
}

// Connected trade cities (major + regional POIs reachable from poi_shaolin)
const reachablePois = realPois.filter(p => shortestTrip("poi_shaolin", p.id).reachable);

// =========================================================================
// 1. EXPLOIT & INVARIANT CHECKS
// =========================================================================
console.log("=== 1. EXPLOIT & INVARIANT AUDIT ===");
let sameCityViolations = 0;
let minSpreadPct = 999;
for (const poi of reachablePois) {
  for (const g of tradeJson.goods) {
    const q = GameTrade.getQuote(g.id, poi.id, { worldData: WORLD_DATA, state: { timeShichen: 12, bagTier: 0, tradeCargo: {}, tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} } }, day: 1, ignoreDiscount: true });
    if (!q) continue;
    if (q.sellPrice >= q.buyPrice) sameCityViolations++;
    const sp = (q.buyPrice - q.sellPrice) / q.buyPrice * 100;
    if (sp < minSpreadPct) minSpreadPct = sp;
  }
}
console.log("Same-city buy<=sell violations:", sameCityViolations, "| Min buy-sell spread:", minSpreadPct.toFixed(1) + "%");

// Test over-capacity block
{
  const st = { silver: 5000, bagTier: 0, inventory: [], equipment: {}, tradeCargo: {}, tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} }, timeShichen: 12 };
  // Buy 30 weight worth -> then try 1 more
  st.tradeCargo = { trade_lulong_iron: { qty: 10, avgCost: 40 } }; // 10 * 3 = 30 weight (full!)
  const res = GameTrade.buyGood("poi_shaolin", "trade_shaolin_tea", 1, { worldData: WORLD_DATA, state: st, day: 1, ignoreDiscount: true });
  console.log("Over-capacity guard:", !res.ok && res.code === "OVER_CAPACITY" ? "PASS" : "FAIL", "->", res.message);
}

// Test small world merchant cooldown anti-exploit
{
  const st = { silver: 2000, bagTier: 1, inventory: [], equipment: {}, tradeCargo: { trade_shaolin_tea: { qty: 10, avgCost: 14 } }, tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} }, timeShichen: 12 };
  let sold = 0;
  for (let i = 0; i < 12; i++) {
    const r = GameTrade.sellToSmallWorld("sw_snow_temple", "trade_shaolin_tea", 1, { state: st });
    if (r.ok) sold++;
  }
  let bought = 0;
  for (let i = 0; i < 10; i++) {
    const r = GameTrade.buyFromSmallWorld("sw_snow_temple", "trade_sw_snow_butter", 1, { state: st });
    if (r.ok) bought++;
  }
  const asura = GameTrade.getSmallWorldMerchant("sw_asura_ruin");
  console.log("Small world anti-exploit (same day):", sold === 6 && bought === 4 ? "PASS" : "FAIL", "(sold=" + sold + "/6, bought=" + bought + "/4)");
  console.log("Asura ruin no-merchant canon check:", asura && asura.hasMerchant === false ? "PASS" : "FAIL");
}

// =========================================================================
// 2. MULTI-STRATEGY SIMULATION (90 game days = 6 game hours at 15 days/hr)
// =========================================================================
const SIM_DAYS = 90;
const DAYS_PER_HOUR = 15; // ~15 in-game travel days per 1 real hour of gameplay
const RATION_COST = 2;    // silver per ration

function makeSimState(realm, bagTier, startSilver) {
  return {
    realm,
    silver: startSilver,
    merit: 0,
    bagTier,
    inventory: [{ id: "food:军中干粮", qty: 8 }], // 4 weight reserved for rations
    equipment: {},
    tradeCargo: {},
    tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} },
    timeShichen: 12
  };
}

// Deterministic PRNG for reproducible simulation
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function runStrategy(name, opts) {
  const { realm, bagTier, startSilver, mode, seed = 42, allowSmallWorld = false, allowedSw = [] } = opts;
  const rng = mulberry32(seed);
  const st = makeSimState(realm, bagTier, startSilver);
  let curPoi = "poi_shaolin";
  let day = 1;
  let trips = 0;
  let hazardHits = 0;
  let travelExpense = 0;
  let swVisits = 0;

  // Candidate trade cities (20 major hubs & origins for fast greedy search)
  const hubCandidates = [
    "poi_shaolin", "poi_shendu", "poi_guangling", "poi_maoling", "poi_changle",
    "poi_lulong", "poi_xijiange", "poi_zhenwu", "poi_xiliang", "poi_yuhai",
    "poi_jinsha", "poi_nanzhou", "poi_luyang", "poi_wangchaoshi", "poi_linhai",
    "poi_jinzhang", "poi_xueshan", "poi_yuxugong"
  ].filter(id => poiById[id] && shortestTrip("poi_shaolin", id).reachable);

  // Realm-appropriate city pool (蓄气 stays in core Central/Jiangdong/Beizhou; higher realms unlock farther zones)
  const realmIdx = ["蓄气", "开窍", "外景", "法身"].indexOf(realm);
  const cityPool = hubCandidates.filter(id => {
    const z = poiById[id].region_id;
    if (realmIdx === 0) return ["zone_zhongzhou", "zone_jiangdong", "zone_beizhou", "zone_huanzhou_longxi"].includes(z);
    if (realmIdx === 1) return !["zone_kunlun_snow", "zone_steppe"].includes(z);
    return true;
  });

  function sellAllAt(poiId) {
    for (const gid of Object.keys(st.tradeCargo)) {
      const qty = st.tradeCargo[gid]?.qty || 0;
      if (qty > 0) GameTrade.sellGood(poiId, gid, qty, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
    }
  }

  function travelTo(destId) {
    const trip = shortestTrip(curPoi, destId);
    if (!trip.reachable || trip.days <= 0) return false;
    const cost = trip.silver + trip.rations * RATION_COST;
    if (st.silver < cost) return false;
    st.silver -= cost;
    travelExpense += cost;
    day += Math.max(1, Math.round(trip.days));
    st.timeShichen = day * 12;
    GameTrade.decayMarketIfNeeded(st);
    curPoi = destId;
    trips++;

    // Bandit cargo hazard expectation
    if (GameTrade.getTotalCargoUnits(st) > 0) {
      const safety = String(poiById[destId].zone_safety || "");
      const wildZone = /hanhai|steppe|south_wildlands|lingshan|east_sea|kunlun/.test(String(poiById[destId].region_id || ""));
      let prob = /险|危/.test(safety) ? 0.18 : wildZone ? 0.14 : /安全/.test(safety) ? 0.05 : 0.09;
      if (st.bagTier >= 3) prob *= 0.65;
      if (rng() < prob) {
        hazardHits++;
        // Pay 10% toll if affordable, else lose 20% cargo
        const toll = Math.max(12, Math.round(GameTrade.getTotalCargoValue(st) * 0.10));
        if (st.silver >= toll) { st.silver -= toll; travelExpense += toll; }
        else GameTrade.applyCargoLoss(0.2, st);
      }
    }
    return true;
  }

  while (day < SIM_DAYS) {
    // 1. Sell cargo if profitable or at destination
    sellAllAt(curPoi);

    // 2. Optional small world visit every 5 days if enabled
    if (allowSmallWorld && allowedSw.length) {
      for (const swId of allowedSw) {
        const vs = GameTrade.getSmallWorldVisitState(swId, st);
        const cfg = GameTrade.getSmallWorldMerchant(swId);
        if (cfg && cfg.hasMerchant && vs.soldCount === 0 && Object.keys(vs.boughtMap).length === 0) {
          // Buy local accepted goods first if available
          const localGoods = tradeJson.goods.filter(g => !g.smallWorldOnly && cfg.acceptedTags.includes(g.tag) && GameTrade.isGoodSoldAtPoi(g, poiById[curPoi]));
          for (const g of localGoods) {
            const q = GameTrade.getQuote(g.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
            const canBuy = Math.min(q.remainingStock, cfg.maxBuyUnitsPerVisit, Math.floor(st.silver / q.buyPrice), Math.floor(GameTrade.getFreeCapacity(st) / g.weight));
            if (canBuy > 0) GameTrade.buyGood(curPoi, g.id, canBuy, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
          }
          // Sell into small world
          for (const gid of Object.keys(st.tradeCargo)) {
            const qty = st.tradeCargo[gid]?.qty || 0;
            if (qty > 0) GameTrade.sellToSmallWorld(swId, gid, qty, { state: st });
          }
          // Buy small world specialties
          for (const offer of cfg.sells || []) {
            const g = GameTrade.getGood(offer.id);
            const canBuy = Math.min(offer.stock, Math.floor(st.silver / offer.price), Math.floor(GameTrade.getFreeCapacity(st) / g.weight));
            if (canBuy > 0) GameTrade.buyFromSmallWorld(swId, offer.id, canBuy, { state: st });
          }
          day += 1; // small world dungeon takes ~1 day
          st.timeShichen = day * 12;
          swVisits++;
          break;
        }
      }
    }

    // 3. Pick next destination & buy cargo
    let targetPoi = null;
    if (mode === "fixed_pair") {
      targetPoi = curPoi === "poi_shaolin" ? "poi_guangling" : "poi_shaolin";
      if (realmIdx >= 1) targetPoi = curPoi === "poi_shendu" ? "poi_yuhai" : "poi_shendu";
      const localGoods = tradeJson.goods.filter(g => GameTrade.isGoodSoldAtPoi(g, poiById[curPoi]));
      // Sort by best profit per weight at targetPoi
      localGoods.sort((a, b) => {
        const qa = GameTrade.getQuote(a.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const ta = GameTrade.getQuote(a.id, targetPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const qb = GameTrade.getQuote(b.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const tb = GameTrade.getQuote(b.id, targetPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        return ((tb.sellPrice - qb.buyPrice) / b.weight) - ((ta.sellPrice - qa.buyPrice) / a.weight);
      });
      const tripCost = shortestTrip(curPoi, targetPoi).silver + shortestTrip(curPoi, targetPoi).rations * RATION_COST;
      for (const g of localGoods) {
        const q = GameTrade.getQuote(g.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const t = GameTrade.getQuote(g.id, targetPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        if (t.sellPrice <= q.buyPrice) continue;
        const maxQty = Math.min(q.remainingStock, Math.floor(Math.max(0, st.silver - tripCost) / q.buyPrice), Math.floor(GameTrade.getFreeCapacity(st) / g.weight));
        if (maxQty > 0) GameTrade.buyGood(curPoi, g.id, maxQty, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
      }
    } else if (mode === "random") {
      const others = cityPool.filter(id => id !== curPoi);
      targetPoi = others[Math.floor(rng() * others.length)];
      const tripCost = shortestTrip(curPoi, targetPoi).silver + shortestTrip(curPoi, targetPoi).rations * RATION_COST;
      const localGoods = tradeJson.goods.filter(g => GameTrade.isGoodSoldAtPoi(g, poiById[curPoi]));
      if (localGoods.length) {
        const pick = localGoods[Math.floor(rng() * localGoods.length)];
        const q = GameTrade.getQuote(pick.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const maxQty = Math.min(q.remainingStock, Math.floor(Math.max(0, st.silver - tripCost) / q.buyPrice), Math.floor(GameTrade.getFreeCapacity(st) / pick.weight));
        if (maxQty > 0) GameTrade.buyGood(curPoi, pick.id, Math.max(1, Math.floor(maxQty * 0.6)), { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
      }
    } else {
      // Greedy optimal: pick (dest, purchase plan) maximizing net silver / day
      let bestScore = -Infinity;
      let bestDest = null;
      let bestBuys = [];
      const localGoods = tradeJson.goods.filter(g => GameTrade.isGoodSoldAtPoi(g, poiById[curPoi]));
      for (const dest of cityPool) {
        if (dest === curPoi) continue;
        const trip = shortestTrip(curPoi, dest);
        if (!trip.reachable || trip.days <= 0) continue;
        const tripCost = trip.silver + trip.rations * RATION_COST;
        if (st.silver < tripCost) continue;
        let remSilver = st.silver - tripCost;
        let remCap = GameTrade.getFreeCapacity(st);
        let estProfit = -tripCost;
        const buys = [];
        // Existing small world cargo value at dest
        for (const gid of Object.keys(st.tradeCargo)) {
          const hold = st.tradeCargo[gid];
          if (!hold || hold.qty <= 0) continue;
          const dq = GameTrade.getQuote(gid, dest, { worldData: WORLD_DATA, state: st, day: day + Math.round(trip.days), ignoreDiscount: true });
          estProfit += (dq.sellPrice - hold.avgCost) * hold.qty;
        }
        const scored = localGoods.map(g => {
          const bq = GameTrade.getQuote(g.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
          const sq = GameTrade.getQuote(g.id, dest, { worldData: WORLD_DATA, state: st, day: day + Math.round(trip.days), ignoreDiscount: true });
          return { g, bq, sq, ppw: (sq.sellPrice - bq.buyPrice) / g.weight };
        }).filter(x => x.ppw > 0 && x.bq.remainingStock > 0).sort((a, b) => b.ppw - a.ppw);

        for (const x of scored) {
          const qty = Math.min(x.bq.remainingStock, Math.floor(remSilver / x.bq.buyPrice), Math.floor(remCap / x.g.weight));
          if (qty > 0) {
            buys.push({ id: x.g.id, qty });
            remSilver -= qty * x.bq.buyPrice;
            remCap -= qty * x.g.weight;
            const satFactor = Math.max(0.68, 1 - 0.022 * qty); estProfit += (x.sq.sellPrice * satFactor - x.bq.buyPrice) * qty;
          }
        }
        const score = estProfit / Math.max(1, trip.days);
        if (score > bestScore) {
          bestScore = score;
          bestDest = dest;
          bestBuys = buys;
        }
      }
      targetPoi = bestDest || cityPool.find(id => id !== curPoi);
      for (const b of bestBuys) {
        GameTrade.buyGood(curPoi, b.id, b.qty, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
      }
    }

    if (!targetPoi || !travelTo(targetPoi)) {
      day += 2;
      st.timeShichen = day * 12;
      GameTrade.decayMarketIfNeeded(st);
    }
  }
  sellAllAt(curPoi);

  const netProfit = Math.round(st.silver - startSilver);
  const hours = SIM_DAYS / DAYS_PER_HOUR;
  const silverPerHour = Math.round(netProfit / hours);
  return { name, realm, bagCap: GameTrade.getCapacity(st), startSilver, endSilver: Math.round(st.silver), netProfit, silverPerHour, trips, hazardHits, swVisits, merit: st.merit };
}

console.log("\n=== 2. MULTI-STRATEGY SIMULATION (90 days = 6 game hours) ===");
const runs = [
  runStrategy("固定两城往返 (少林↔广陵)", { realm: "蓄气", bagTier: 0, startSilver: 150, mode: "fixed_pair" }),
  runStrategy("随机游走顺路跑商",         { realm: "蓄气", bagTier: 0, startSilver: 150, mode: "random" }),
  runStrategy("贪心最优跑商 (蓄气·30格)", { realm: "蓄气", bagTier: 0, startSilver: 150, mode: "greedy" }),
  runStrategy("贪心最优跑商 (蓄气·50格)", { realm: "蓄气", bagTier: 1, startSilver: 300, mode: "greedy" }),
  runStrategy("贪心+小世界 (蓄气·50格)",  { realm: "蓄气", bagTier: 1, startSilver: 300, mode: "greedy", allowSmallWorld: true, allowedSw: ["sw_snow_temple", "sw_sword_tomb"] }),
  runStrategy("固定两城往返 (神都↔鱼海)", { realm: "开窍", bagTier: 2, startSilver: 600, mode: "fixed_pair" }),
  runStrategy("贪心最优跑商 (开窍·80格)", { realm: "开窍", bagTier: 2, startSilver: 600, mode: "greedy" }),
  runStrategy("贪心+小世界 (开窍·80格)",  { realm: "开窍", bagTier: 2, startSilver: 600, mode: "greedy", allowSmallWorld: true, allowedSw: ["sw_goose_mist", "sw_hanhai_ruin"] }),
  runStrategy("贪心最优跑商 (外景·120格)",{ realm: "外景", bagTier: 3, startSilver: 1500, mode: "greedy" }),
  runStrategy("贪心最优跑商 (法身·180格)",{ realm: "法身", bagTier: 4, startSilver: 3500, mode: "greedy" }),
];

// Re-run each config across 5 seeds to report stable averages
const configs = [
  ["固定两城往返 (少林↔广陵)", { realm: "蓄气", bagTier: 0, startSilver: 150, mode: "fixed_pair" }],
  ["随机游走顺路跑商",         { realm: "蓄气", bagTier: 0, startSilver: 150, mode: "random" }],
  ["贪心最优跑商 (蓄气·30格)", { realm: "蓄气", bagTier: 0, startSilver: 150, mode: "greedy" }],
  ["贪心最优跑商 (蓄气·50格)", { realm: "蓄气", bagTier: 1, startSilver: 300, mode: "greedy" }],
  ["贪心+小世界 (蓄气·50格)",  { realm: "蓄气", bagTier: 1, startSilver: 300, mode: "greedy", allowSmallWorld: true, allowedSw: ["sw_snow_temple", "sw_sword_tomb"] }],
  ["固定两城往返 (神都↔鱼海)", { realm: "开窍", bagTier: 2, startSilver: 600, mode: "fixed_pair" }],
  ["贪心最优跑商 (开窍·80格)", { realm: "开窍", bagTier: 2, startSilver: 600, mode: "greedy" }],
  ["贪心+小世界 (开窍·80格)",  { realm: "开窍", bagTier: 2, startSilver: 600, mode: "greedy", allowSmallWorld: true, allowedSw: ["sw_goose_mist", "sw_hanhai_ruin"] }],
  ["贪心最优跑商 (外景·120格)",{ realm: "外景", bagTier: 3, startSilver: 1500, mode: "greedy" }],
  ["贪心最优跑商 (法身·180格)",{ realm: "法身", bagTier: 4, startSilver: 3500, mode: "greedy" }],
];
const avgRuns = configs.map(([label, cfg]) => {
  const seeds = [11, 29, 42, 77, 103];
  const rs = seeds.map(seed => runStrategy(label, { ...cfg, seed }));
  const mean = fn => Math.round(rs.reduce((a, r) => a + fn(r), 0) / rs.length);
  return {
    name: label,
    realm: cfg.realm,
    bagCap: rs[0].bagCap,
    startSilver: cfg.startSilver,
    avgNetProfit: mean(r => r.netProfit),
    silverPerHour: mean(r => r.silverPerHour),
    avgTrips: mean(r => r.trips),
    avgHazards: (rs.reduce((a, r) => a + r.hazardHits, 0) / rs.length).toFixed(1),
    swVisits: mean(r => r.swVisits),
    merit: mean(r => r.merit)
  };
});
console.table(avgRuns);
const anyMerit = runs.some(r => r.merit !== 0);
console.log("Zero-merit invariant:", !anyMerit ? "PASS (all merit = 0)" : "FAIL");
