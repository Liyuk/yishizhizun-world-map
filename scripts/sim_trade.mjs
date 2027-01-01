#!/usr/bin/env node
/**
 * Headless Trade & Economy Simulation for 《一世之尊》 Web Game
 * Runs the exact web/game/trade.js engine against web/data.js + data/game_trade.json.
 */
import assert from "node:assert/strict";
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
    const q = GameTrade.getQuote(g.id, poi.id, { worldData: WORLD_DATA, state: { timeShichen: 12, bagExpansions: 0, tradeCargo: {}, tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} } }, day: 1, ignoreDiscount: true });
    if (!q) continue;
    if (q.sellPrice >= q.buyPrice) sameCityViolations++;
    const sp = (q.buyPrice - q.sellPrice) / q.buyPrice * 100;
    if (sp < minSpreadPct) minSpreadPct = sp;
  }
}
console.log("Same-city buy<=sell violations:", sameCityViolations, "| Min buy-sell spread:", minSpreadPct.toFixed(1) + "%");

assert.equal(sameCityViolations, 0, "same-city arbitrage");

// Slot and stacking tests
{
  const st = { silver: 500000, realm: "蓄气", bagExpansions: 0, inventory: [], equipment: {}, tradeCargo: {}, tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} }, timeShichen: 12 };
  st.inventory = [
    { id: "food:军中干粮", qty: 21 },
    { id: "medicine:普通疗伤丹药", qty: 20 },
    { id: "item:杂物", qty: 41 },
    { id: "orig_manual", qty: 1 },
    { id: "manual:功法", qty: 1 },
    { id: "quest:任务信物", qty: 1 }
  ];
  assert.equal(GameTrade.getUsedCapacity(st), 2 + 1 + 3 + 1 + 0 + 0);
  st.inventory = [{ id: "trade_lulong_iron", qty: 1 }];
  st.tradeCargo = { trade_lulong_iron: { qty: 230, avgCost: 40 }, trade_shaolin_tea: { qty: 9, avgCost: 14 } };
  assert.equal(GameTrade.getUsedCapacity(st), 25);
  const blocked = GameTrade.buyGood("poi_shaolin", "trade_shaolin_tea", 1, { worldData: WORLD_DATA, state: st, day: 1, ignoreDiscount: true });
  assert.equal(blocked.code, "OVER_CAPACITY");
  delete st.inventory[0];
  st.inventory = [];
  assert.equal(GameTrade.getUsedCapacity(st), 24);
  assert.equal(GameTrade.canFitItem("trade_shaolin_tea", 1, st), true, "partial stack remains usable at exact capacity");
  const ok = GameTrade.buyGood("poi_shaolin", "trade_shaolin_tea", 1, { worldData: WORLD_DATA, state: st, day: 1, ignoreDiscount: true });
  assert.equal(ok.ok, true);
  const before = st.silver;
  const full = GameTrade.buyGood("poi_shaolin", "trade_shaolin_tea", 1, { worldData: WORLD_DATA, state: st, day: 1, ignoreDiscount: true });
  assert.equal(full.code, "OVER_CAPACITY");
  assert.equal(st.silver, before);
  assert(full.message.includes("24 / 24 格"));
  console.log("Over-capacity guard: PASS ->", full.message);

  const legacyExpected = [1, 6, 14, 18, 18, 18];
  legacyExpected.forEach((expected, tier) => {
    const old = { silver: 0, bagTier: tier, inventory: [], equipment: {}, tradeCargo: { trade_shaolin_tea: { qty: 1000, avgCost: 10 } }, timeShichen: 12 };
    GameTrade.ensureTradeState(old);
    assert.equal(old.bagExpansions, expected);
    assert.equal(Object.hasOwn(old, "bagTier"), false);
    assert.equal(old.tradeCargo.trade_shaolin_tea.qty, 1000);
    assert.equal(GameTrade.canFitItem("trade_shaolin_tea", 1, old), false);
  });
  console.log("Legacy save migration: PASS");
}

// Expansion prices and hard cap; available independently of realm.
{
  const st = { silver: 100000, realm: "蓄气", bagExpansions: 0, inventory: [], equipment: {}, tradeCargo: {}, timeShichen: 12 };
  assert.equal(GameTrade.getCapacity(st), 24);
  let previous = 0, total = 0;
  const prices = [];
  for (let n = 1; n <= 18; n++) {
    const price = GameTrade.expansionPrice(n);
    assert(price > previous, "expansion prices must increase");
    assert.equal(price, Math.round(100 * Math.pow(1.3, n - 1) / 10) * 10);
    const bought = GameTrade.upgradeBag({ state: st });
    assert.equal(bought.ok, true);
    assert.equal(bought.price, price);
    assert.equal(GameTrade.getCapacity(st), 24 + 4 * n);
    previous = price; total += price; prices.push(price);
  }
  const silver = st.silver;
  assert.equal(GameTrade.getCapacity(st), 96);
  assert.equal(st.inventory.length, 0);
  assert.equal(GameTrade.upgradeBag({ state: st }).ok, false);
  assert.equal(st.silver, silver);
  assert.equal(total, 100000 - st.silver);
  console.log("Expansion price/cap invariant: PASS", prices.join(","), "total=" + total);
}

// Progressive trade levy: shared by markets, independent of sale splitting.
{
  function make() {
    return { silver: 0, realm: "蓄气", bagExpansions: 0, inventory: [], equipment: {},
      tradeCargo: { trade_shaolin_tea: { qty: 6, avgCost: 1 } },
      tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {}, profitLevy: { period: 0, gross: 150 } }, timeShichen: 12 };
  }
  const a = make(), b = make();
  const whole = GameTrade.sellGood("poi_guangling", "trade_shaolin_tea", 6, { worldData: WORLD_DATA, state: a, ignoreDiscount: true });
  assert(whole.ok);
  let taxes = 0;
  for (let i = 0; i < 6; i++) {
    const sold = GameTrade.sellGood("poi_guangling", "trade_shaolin_tea", 1, { worldData: WORLD_DATA, state: b, ignoreDiscount: true });
    assert(sold.ok);
    taxes += sold.levy;
  }
  assert.equal(whole.levy, taxes);
  assert(whole.levy > 0);
  a.tradeCargo = { trade_shaolin_tea: { qty: 1, avgCost: 1 } };
  const small = GameTrade.sellToSmallWorld("sw_snow_temple", "trade_shaolin_tea", 1, { state: a });
  assert(small.ok && small.levy > 0, "small world shares levy");
  assert.equal(GameTrade.getProfitLevy(a, -10).tax, 0, "loss sales are not taxed");
  a.timeShichen = 16 * 12;
  assert.equal(GameTrade.getProfitLevy(a, 100).tax, 0, "levy resets in next period");
  console.log("Progressive profit levy: PASS");
}

// Test small world merchant cooldown anti-exploit
{
  const st = { silver: 2000, bagExpansions: 1, inventory: [], equipment: {}, tradeCargo: { trade_shaolin_tea: { qty: 10, avgCost: 14 } }, tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} }, timeShichen: 12 };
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

function makeSimState(realm, bagExpansions, startSilver) {
  return {
    realm,
    silver: startSilver,
    merit: 0,
    bagExpansions,
    inventory: [{ id: "food:军中干粮", qty: 8 }], // 1 inventory slot reserved for rations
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

let meritViolations = 0;
function heldQty(st, id) { return Number(st.tradeCargo[id]?.qty) || 0; }
function greedyFit(st, id, free) {
  if (GameTrade.getUsedCapacity(st) > GameTrade.getCapacity(st)) return 0;
  const limit = GameTrade.getStackLimit(id);
  const rem = heldQty(st, id) % limit;
  return (rem ? limit - rem : 0) + Math.max(0, free) * limit;
}

function runStrategy(name, opts) {
  const { realm, bagExpansions, startSilver, mode, seed = 42, allowSmallWorld = false, allowedSw = [] } = opts;
  const rng = mulberry32(seed);
  const st = makeSimState(realm, bagExpansions, startSilver);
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
            const canBuy = Math.min(q.remainingStock, cfg.maxBuyUnitsPerVisit, Math.floor(st.silver / q.buyPrice), GameTrade.getMaxAddable(g.id, st));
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
            const canBuy = Math.min(offer.stock, Math.floor(st.silver / offer.price), GameTrade.getMaxAddable(g.id, st));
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
      // Sort by best profit per unit at targetPoi
      localGoods.sort((a, b) => {
        const qa = GameTrade.getQuote(a.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const ta = GameTrade.getQuote(a.id, targetPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const qb = GameTrade.getQuote(b.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const tb = GameTrade.getQuote(b.id, targetPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        return (tb.sellPrice - qb.buyPrice) - (ta.sellPrice - qa.buyPrice);
      });
      const tripCost = shortestTrip(curPoi, targetPoi).silver + shortestTrip(curPoi, targetPoi).rations * RATION_COST;
      for (const g of localGoods) {
        const q = GameTrade.getQuote(g.id, curPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        const t = GameTrade.getQuote(g.id, targetPoi, { worldData: WORLD_DATA, state: st, day, ignoreDiscount: true });
        if (t.sellPrice <= q.buyPrice) continue;
        const maxQty = Math.min(q.remainingStock, Math.floor(Math.max(0, st.silver - tripCost) / q.buyPrice), GameTrade.getMaxAddable(g.id, st));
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
        const maxQty = Math.min(q.remainingStock, Math.floor(Math.max(0, st.silver - tripCost) / q.buyPrice), GameTrade.getMaxAddable(pick.id, st));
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
          return { g, bq, sq, ppw: sq.sellPrice - bq.buyPrice };
        }).filter(x => x.ppw > 0 && x.bq.remainingStock > 0).sort((a, b) => b.ppw - a.ppw);

        const pr = tradeJson.pricing;
        const clampSd = v => Math.max(pr.saturationMin, Math.min(pr.saturationMax, 1 - pr.saturationStep * v));
        let grossPlan = Math.max(0, estProfit + tripCost);
        for (const x of scored) {
          const limit = Math.min(x.bq.remainingStock, Math.floor(remSilver / x.bq.buyPrice), greedyFit(st, x.g.id, remCap));
          let qty = 0, profit = 0;
          while (qty < limit) {
            const margin = x.sq.sellPrice / clampSd(x.sq.saturation) * clampSd(x.sq.saturation + qty) - x.bq.buyPrice;
            if (margin <= 0) break;
            qty++;
            profit += margin;
          }
          if (qty > 0) {
            buys.push({ id: x.g.id, qty });
            remSilver -= qty * x.bq.buyPrice;
            remCap -= GameTrade.slotsFor(x.g.id, heldQty(st, x.g.id) + qty) - GameTrade.slotsFor(x.g.id, heldQty(st, x.g.id));
            estProfit += profit;
            grossPlan += profit;
          }
        }
        estProfit -= GameTrade.getProfitLevy(st, grossPlan).tax;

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

  if (st.merit !== 0) meritViolations++;
  assert(GameTrade.getUsedCapacity(st) <= GameTrade.getCapacity(st), "simulation exceeded capacity");
  const netProfit = Math.round(st.silver - startSilver);
  const hours = SIM_DAYS / DAYS_PER_HOUR;
  const silverPerHour = Math.round(netProfit / hours);
  return { name, realm, bagCap: GameTrade.getCapacity(st), startSilver, endSilver: Math.round(st.silver), netProfit, silverPerHour, trips, hazardHits, swVisits, merit: st.merit };
}

console.log("\n=== 2. MULTI-STRATEGY SIMULATION (90 days = 6 game hours) ===");
const configs = [
  ["固定两城往返（少林↔广陵）", { realm: "蓄气", bagExpansions: 0, startSilver: 150, mode: "fixed_pair" }],
  ["随机游走顺路跑商",           { realm: "蓄气", bagExpansions: 0, startSilver: 150, mode: "random" }],
  ["贪心最优跑商",               { realm: "蓄气", bagExpansions: 0, startSilver: 150, mode: "greedy" }],
  ["贪心最优跑商（扩充2次）",    { realm: "蓄气", bagExpansions: 2, startSilver: 300, mode: "greedy" }],
  ["贪心+小世界",                { realm: "蓄气", bagExpansions: 2, startSilver: 300, mode: "greedy", allowSmallWorld: true, allowedSw: ["sw_snow_temple", "sw_sword_tomb"] }],
  ["蓄气高本金压力测试",         { realm: "蓄气", bagExpansions: 18, startSilver: 2000, mode: "greedy" }],
  ["固定两城往返（神都↔鱼海）",  { realm: "开窍", bagExpansions: 6, startSilver: 600, mode: "fixed_pair" }],
  ["贪心最优跑商",               { realm: "开窍", bagExpansions: 6, startSilver: 600, mode: "greedy" }],
  ["贪心+小世界",                { realm: "开窍", bagExpansions: 6, startSilver: 600, mode: "greedy", allowSmallWorld: true, allowedSw: ["sw_goose_mist", "sw_hanhai_ruin"] }],
  ["贪心最优跑商",               { realm: "外景", bagExpansions: 12, startSilver: 1500, mode: "greedy" }],
  ["贪心最优跑商",               { realm: "法身", bagExpansions: 18, startSilver: 3500, mode: "greedy" }],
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
const anyMerit = avgRuns.some(r => r.merit !== 0) || meritViolations > 0;
assert.equal(meritViolations, 0, "trade must not produce merit");
for (const r of avgRuns.filter(r => r.realm === "蓄气")) {
  assert(r.silverPerHour <= 270, "early trade income exceeds 270/hour: " + r.name + " = " + r.silverPerHour);
}
if (process.argv.includes("--json")) console.log("JSON_RESULT=" + JSON.stringify(avgRuns));
console.log("Zero-merit invariant:", !anyMerit ? "PASS (all merit = 0)" : "FAIL");
