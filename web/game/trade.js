(function () {
  "use strict";

  var DATA = null;
  var READY_PROMISE = null;
  var ROUTE_CACHE = null;

  function gs() { return typeof window !== "undefined" ? window.GameState : null; }
  function hud() { return typeof window !== "undefined" ? window.GameHUD : null; }
  function worldData() { return typeof window !== "undefined" ? (window.WORLD_DATA || window.MAP_DATA || null) : null; }
  function itemsApi() { return typeof window !== "undefined" ? window.GameItems : null; }
  function esc(s) {
    if (hud() && hud().escapeHtml) return hud().escapeHtml(s);
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function loadData(obj) {
    DATA = obj;
    ROUTE_CACHE = null;
    return DATA;
  }

  function ensureLoaded() {
    if (DATA) return Promise.resolve(DATA);
    if (READY_PROMISE) return READY_PROMISE;
    if (typeof fetch !== "function") return Promise.resolve(null);
    READY_PROMISE = fetch("../data/game_trade.json")
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (json) { DATA = json; return DATA; })
      .catch(function (err) { console.warn("[GameTrade] failed to load game_trade.json:", err); return null; });
    return READY_PROMISE;
  }

  function getData() { return DATA; }

  function currentDay(s) {
    s = s || (gs() ? gs().get() : null) || {};
    if (typeof window !== "undefined" && window.GameCalendar && s.calendar) {
      return Math.max(1, Number(window.GameCalendar.dayNumber(s.calendar)) || 1);
    }
    return Math.max(1, Math.floor((Number(s.timeShichen) || 0) / 12) + 1);
  }

  var BAG_DEFAULT = {
    baseSlots: 24, slotsPerExpansion: 4, maxExpansions: 18,
    item: { id: "orig_bag_mending_kit", name: "行囊缝补包", isOriginal: true, label: "同人原创", desc: "当场替客官添缝一层暗袋。" },
    basePrice: 100, priceGrowth: 1.3,
    stacks: { equipment: 1, food: 20, medicine: 20, trade: 10, item: 20 },
    legacyCapacities: [30, 50, 80, 120, 180, 260]
  };
  function bagConfig() { return (DATA && DATA.bag) || BAG_DEFAULT; }

  function expansionCount(st) {
    var cfg = bagConfig();
    st = st || {};
    var n;
    if (st.bagExpansions != null && Number.isFinite(Number(st.bagExpansions))) n = Number(st.bagExpansions);
    else if (st.bagTier != null && Number.isFinite(Number(st.bagTier))) {
      var old = Math.max(0, Math.min(cfg.legacyCapacities.length - 1, Math.floor(Number(st.bagTier))));
      n = Math.floor((cfg.legacyCapacities[old] - cfg.baseSlots) / cfg.slotsPerExpansion);
    } else n = 0;
    return Math.max(0, Math.min(cfg.maxExpansions, Math.floor(n)));
  }

  function ensureTradeState(s) {
    var st = s || (gs() ? gs().get() : null);
    if (!st) return { bagExpansions: 0, tradeCargo: {}, tradeMarket: { lastDecayDay: 1, saturation: {}, stockUsed: {}, swVisit: {} } };
    var changed = false;
    var bagExpansions = expansionCount(st);
    if (st.bagExpansions !== bagExpansions || Object.prototype.hasOwnProperty.call(st, "bagTier")) changed = true;
    var tradeCargo = (st.tradeCargo && typeof st.tradeCargo === "object" && !Array.isArray(st.tradeCargo)) ? st.tradeCargo : {};
    if (!st.tradeCargo) changed = true;
    var tm = (st.tradeMarket && typeof st.tradeMarket === "object") ? st.tradeMarket : null;
    if (!tm) {
      tm = { lastDecayDay: currentDay(st), saturation: {}, stockUsed: {}, swVisit: {} };
      changed = true;
    } else {
      if (!tm.saturation) { tm.saturation = {}; changed = true; }
      if (!tm.stockUsed) { tm.stockUsed = {}; changed = true; }
      if (!tm.swVisit) { tm.swVisit = {}; changed = true; }
      if (!Number.isFinite(Number(tm.lastDecayDay))) { tm.lastDecayDay = currentDay(st); changed = true; }
    }
    if (changed) {
      if (!s && gs()) gs().set({ bagExpansions: bagExpansions, tradeCargo: tradeCargo, tradeMarket: tm });
      else {
        st.bagExpansions = bagExpansions;
        st.tradeCargo = tradeCargo;
        st.tradeMarket = tm;
        delete st.bagTier;
      }
    }
    return { bagExpansions: bagExpansions, tradeCargo: tradeCargo, tradeMarket: tm };
  }

    function decayMarketIfNeeded(stateObj) {
    var s = stateObj || (gs() ? gs().get() : null);
    if (!s || !DATA) return;
    var ts = ensureTradeState(s);
    var day = currentDay(s);
    var last = Number(ts.tradeMarket.lastDecayDay) || day;
    if (day <= last) return;
    var elapsed = day - last;
    var decay = Math.pow(1 - (DATA.pricing.saturationDailyDecay || 0.18), elapsed);
    var nextSat = {};
    Object.keys(ts.tradeMarket.saturation || {}).forEach(function (k) {
      var v = Number(ts.tradeMarket.saturation[k]) || 0;
      var nv = v * decay;
      if (Math.abs(nv) >= 0.05) nextSat[k] = Math.round(nv * 100) / 100;
    });
    var nextTm = Object.assign({}, ts.tradeMarket, { lastDecayDay: day, saturation: nextSat });
    if (stateObj) stateObj.tradeMarket = nextTm;
    else if (gs()) gs().set({ tradeMarket: nextTm });
  }

  function getCapacity(s) {
    var st = s || (gs() ? gs().get() : {});
    var cfg = bagConfig();
    return cfg.baseSlots + expansionCount(st) * cfg.slotsPerExpansion;
  }

  function expansionPrice(n) {
    var cfg = bagConfig();
    n = Number(n);
    if (!Number.isInteger(n) || n < 1 || n > cfg.maxExpansions) return null;
    return Math.round(cfg.basePrice * Math.pow(cfg.priceGrowth, n - 1) / 10) * 10;
  }

  function getNextExpansion(s) {
    var st = s || (gs() ? gs().get() : {});
    var cfg = bagConfig();
    var cur = expansionCount(st);
    if (cur >= cfg.maxExpansions) return null;
    return {
      id: cfg.item.id, name: cfg.item.name, isOriginal: true,
      purchaseNumber: cur + 1, maxExpansions: cfg.maxExpansions,
      price: expansionPrice(cur + 1),
      capacity: cfg.baseSlots + (cur + 1) * cfg.slotsPerExpansion,
      desc: cfg.item.desc
    };
  }

  function resolveId(id) {
    if (!id || getGood(id)) return id;
    var api = itemsApi();
    return api && api.resolveId ? (api.resolveId(id) || id) : id;
  }

  // Maximum quantity per slot; zero means the item does not occupy a slot.
  function getStackLimit(itemId) {
    if (!itemId) return 0;
    var stacks = bagConfig().stacks;
    if (getGood(itemId) || /^trade_/.test(itemId)) return stacks.trade;
    var item = itemsApi() && itemsApi().getItem ? itemsApi().getItem(itemId) : null;
    if (!item) {
      if (/^food:|干粮/.test(itemId)) return stacks.food;
      if (/^medicine:/.test(itemId)) return stacks.medicine;
      if (/^(manual|quest):|通识符|敕令|密信/.test(itemId)) return 0;
      return stacks.item;
    }
    if (item.category === "manual" || item.category === "quest" || /通识符|敕令|密信/.test(item.name || "")) return 0;
    if (item.category === "food") return stacks.food;
    if (item.category === "medicine") return stacks.medicine;
    if (["weapon", "armor", "treasure", "accessory", "mask"].indexOf(item.category) >= 0) return stacks.equipment;
    if (item.slot && /^(weaponShort|weaponMid|weaponLong|armor|treasure|accessory|mask)$/.test(item.slot)) return stacks.equipment;
    return stacks.item;
  }

  function storedInventory(s) {
    var stored = {};
    (s.inventory || []).forEach(function (row) {
      if (!row || !row.id) return;
      var k = resolveId(row.id);
      stored[k] = (stored[k] || 0) + Math.max(0, Number(row.qty) || 0);
    });
    var subtract = function (eq) {
      if (!eq) return;
      Object.values(eq).forEach(function (id) {
        if (!id) return;
        var k = resolveId(id);
        if (stored[k] > 0) stored[k] -= 1;
      });
    };
    subtract(s.equipment);
    if (s.companions) Object.values(s.companions).forEach(function (c) { if (c && c.equipment) subtract(c.equipment); });
    return stored;
  }

  function slotsFor(itemId, qty) {
    var limit = getStackLimit(itemId);
    return limit > 0 ? Math.ceil(Math.max(0, Number(qty) || 0) / limit) : 0;
  }

  function getUsedCapacity(s) {
    var st = s || (gs() ? gs().get() : {});
    var used = 0;
    var stored = storedInventory(st);
    Object.keys(stored).forEach(function (id) { used += slotsFor(id, stored[id]); });
    var cargo = st.tradeCargo || {};
    Object.keys(cargo).forEach(function (gid) {
      var entry = cargo[gid];
      used += slotsFor(gid, Number(entry && entry.qty) || 0);
    });
    return used;
  }

  function getFreeCapacity(s) {
    var st = s || (gs() ? gs().get() : {});
    return Math.max(0, getCapacity(st) - getUsedCapacity(st));
  }

  function capacityText(s) {
    var st = s || (gs() ? gs().get() : {});
    return getUsedCapacity(st) + " / " + getCapacity(st) + " 格";
  }

  function storedQty(itemId, st) {
    if (getGood(itemId) || /^trade_/.test(itemId)) {
      return Math.max(0, Number(st.tradeCargo && st.tradeCargo[itemId] && st.tradeCargo[itemId].qty) || 0);
    }
    return storedInventory(st)[resolveId(itemId)] || 0;
  }

  function getMaxAddable(itemId, s) {
    var st = s || (gs() ? gs().get() : {});
    var limit = getStackLimit(itemId);
    if (limit === 0) return Infinity;
    var used = getUsedCapacity(st), cap = getCapacity(st);
    if (used > cap) return 0;
    var held = storedQty(itemId, st);
    var remainder = held % limit;
    var partial = remainder === 0 ? 0 : limit - remainder;
    return partial + (cap - used) * limit;
  }

  function canFitItem(itemId, qty, s) {
    qty = qty == null ? 1 : Math.max(0, Number(qty) || 0);
    if (qty === 0 || getStackLimit(itemId) === 0) return true;
    return getMaxAddable(itemId, s) >= qty;
  }

  function capacityMessage(itemId, qty, s) {
    var st = s || (gs() ? gs().get() : {});
    var held = storedQty(itemId, st);
    var extra = slotsFor(itemId, held + Math.max(1, Number(qty) || 1)) - slotsFor(itemId, held);
    return "行囊已满（已用 " + capacityText(st) + "），" +
      (getUsedCapacity(st) > getCapacity(st)
        ? "已超出上限，请先清出空位再放入物品。"
        : "本次新增需 " + extra + " 格；请出售、丢弃物品或到城镇杂货铺扩充行囊。");
  }

  function checkFit(itemId, qty) {
    if (canFitItem(itemId, qty)) return true;
    if (hud() && hud().toast) hud().toast(capacityMessage(itemId, qty));
    return false;
  }

  function preserveOverflow(itemId, qty) {
    if (!gs()) return;
    var st = gs().get();
    var pending = (Array.isArray(st.bagPending) ? st.bagPending : []).map(function (r) { return { id: r.id, qty: r.qty }; });
    var existing = pending.find(function (r) { return r.id === itemId; });
    if (existing) existing.qty += qty;
    else pending.push({ id: itemId, qty: qty });
    gs().set({ bagPending: pending });
    if (hud() && hud().toast) {
      var item = itemsApi() && itemsApi().getItem(itemId);
      hud().toast("行囊已满（已用 " + capacityText() + "），奖励「" + ((item && item.name) || itemId) + "」×" + qty + " 已暂存，清出空位后可在行囊领取。");
    }
  }

  function claimPending() {
    if (!gs()) return { ok: false, message: "数据未就绪" };
    var initial = gs().get().bagPending || [];
    var claimed = 0;
    var remaining = [];
    for (var i = 0; i < initial.length; i++) {
      var row = initial[i];
      var qty = Math.min(row.qty, getMaxAddable(row.id));
      if (qty > 0) {
        var before = gs().getItemQty(row.id);
        var after = gs().addItem(row.id, qty);
        var added = Math.max(0, after - before);
        claimed += added;
        row = { id: row.id, qty: row.qty - added };
      }
      if (row.qty > 0) remaining.push({ id: row.id, qty: row.qty });
    }
    gs().set({ bagPending: remaining });
    return { ok: claimed > 0, message: "已领取 " + claimed + " 件暂存奖励 · 行囊已用 " + capacityText() };
  }

    function getGood(id) {
    if (!DATA || !Array.isArray(DATA.goods)) return null;
    for (var i = 0; i < DATA.goods.length; i++) {
      if (DATA.goods[i].id === id) return DATA.goods[i];
    }
    return null;
  }

  function getGoods() {
    return (DATA && DATA.goods) ? DATA.goods.slice() : [];
  }

  function buildGraph(wd) {
    wd = wd || worldData();
    if (!wd) return null;
    if (ROUTE_CACHE && ROUTE_CACHE.wd === wd) return ROUTE_CACHE;
    var poisById = {};
    (wd.pois || []).forEach(function (p) { poisById[p.id] = p; });
    var adj = {};
    (wd.routes || []).forEach(function (rt) {
      if ((rt.from_plane || "real") !== "real" || (rt.to_plane || "real") !== "real") return;
      var d = Number(rt.distance_li);
      if (!Number.isFinite(d) || d <= 0) {
        var pa = poisById[rt.from], pb = poisById[rt.to];
        d = (pa && pb) ? Math.max(120, Math.round(Math.hypot((pa.x || 0) - (pb.x || 0), (pa.y || 0) - (pb.y || 0)) * 1.4)) : 400;
      }
      var days = Number(rt.travel_days) > 0 ? Number(rt.travel_days) : Math.max(0.5, d / 260);
      var silver = rt.travel_cost_silver != null ? Math.max(0, Number(rt.travel_cost_silver) || 0) : Math.max(2, Math.round(days * 2.2));
      if (!adj[rt.from]) adj[rt.from] = [];
      adj[rt.from].push({ to: rt.to, li: d, days: days, silver: silver });
      if (rt.bidirectional !== false) {
        if (!adj[rt.to]) adj[rt.to] = [];
        adj[rt.to].push({ to: rt.from, li: d, days: days, silver: silver });
      }
    });
    ROUTE_CACHE = { wd: wd, poisById: poisById, adj: adj, distMemo: {} };
    return ROUTE_CACHE;
  }

  function shortestDistanceLi(fromId, toId, wd) {
    if (fromId === toId) return 0;
    var g = buildGraph(wd);
    if (!g) return 600;
    var key = fromId < toId ? fromId + "|" + toId : toId + "|" + fromId;
    if (g.distMemo[key] != null) return g.distMemo[key];
    // Dijkstra
    var dist = {};
    dist[fromId] = 0;
    var visited = {};
    var queue = [{ id: fromId, d: 0 }];
    while (queue.length) {
      queue.sort(function (a, b) { return a.d - b.d; });
      var cur = queue.shift();
      if (visited[cur.id]) continue;
      visited[cur.id] = true;
      if (cur.id === toId) {
        g.distMemo[key] = Math.round(cur.d);
        return g.distMemo[key];
      }
      var edges = g.adj[cur.id] || [];
      for (var i = 0; i < edges.length; i++) {
        var e = edges[i];
        var nd = cur.d + e.li;
        if (dist[e.to] == null || nd < dist[e.to]) {
          dist[e.to] = nd;
          queue.push({ id: e.to, d: nd });
        }
      }
    }
    var pa = g.poisById[fromId], pb = g.poisById[toId];
    var fallback = (pa && pb) ? Math.max(300, Math.round(Math.hypot((pa.x || 0) - (pb.x || 0), (pa.y || 0) - (pb.y || 0)) * 1.5)) : 1200;
    g.distMemo[key] = fallback;
    return fallback;
  }

  function getActiveEvents(day) {
    if (!DATA || !Array.isArray(DATA.marketEvents) || !DATA.marketEvents.length) return [];
    var period = Math.floor(Math.max(1, Number(day) || 1) / 3);
    var n = DATA.marketEvents.length;
    var i1 = (period * 3 + 1) % n;
    var i2 = (period * 5 + 3) % n;
    if (i2 === i1) i2 = (i1 + 1) % n;
    return [DATA.marketEvents[i1], DATA.marketEvents[i2]];
  }

  function isGoodSoldAtPoi(good, poi) {
    if (!good || !poi || good.smallWorldOnly) return false;
    if (good.originPois.indexOf(poi.id) >= 0) return true;
    if (good.originZone === poi.region_id) return true;
    return false;
  }

  function stockPeriodKey(poiId, goodId, day) {
    return poiId + ":" + goodId + ":" + Math.floor(Math.max(1, Number(day) || 1) / 3);
  }

  function getMaxStock(good, poi) {
    if (!isGoodSoldAtPoi(good, poi)) return 0;
    var isDirect = good.originPois.indexOf(poi.id) >= 0;
    var isHub = DATA && DATA.pricing && (DATA.pricing.hubPois || []).indexOf(poi.id) >= 0;
    var base = good.rarity === "稀世" ? 6 : good.rarity === "稀有" ? 10 : good.rarity === "精良" ? 16 : 24;
    if (isHub) base = Math.round(base * 1.4);
    return isDirect ? base : Math.max(4, Math.floor(base * 0.65));
  }

  function getRemainingStock(poiId, goodId, s, wd) {
    var g = buildGraph(wd);
    var poi = g && g.poisById[poiId];
    var good = getGood(goodId);
    if (!poi || !good) return 0;
    var maxS = getMaxStock(good, poi);
    if (maxS <= 0) return 0;
    var st = s || (gs() ? gs().get() : {});
    var ts = ensureTradeState(st);
    var key = stockPeriodKey(poiId, goodId, currentDay(st));
    var used = Number((ts.tradeMarket.stockUsed || {})[key]) || 0;
    return Math.max(0, maxS - used);
  }

  function getQuote(goodId, poiId, opts) {
    opts = opts || {};
    var wd = opts.worldData || worldData();
    var st = opts.state || (gs() ? gs().get() : {});
    var good = getGood(goodId);
    var g = buildGraph(wd);
    var poi = g && g.poisById[poiId];
    if (!good || !poi || !DATA) return null;

    var p = DATA.pricing;
    var day = opts.day != null ? opts.day : currentDay(st);
    var isDirectOrigin = good.originPois.indexOf(poi.id) >= 0;
    var isZoneOrigin = good.originZone === poi.region_id;
    var isDemand = good.demandZones.indexOf(poi.region_id) >= 0;
    var isHub = (p.hubPois || []).indexOf(poi.id) >= 0;

    var locMul = p.neutralZoneMul;
    var distLi = 0;

    if (good.smallWorldOnly) {
      locMul = isDemand ? (p.smallWorldGoodsRealWorldDemandMul + 0.10) : p.smallWorldGoodsRealWorldDemandMul;
      if (isHub) locMul += p.hubBonus;
      distLi = 0;
    } else {
      if (isDirectOrigin) locMul = p.originPoiMul;
      else if (isZoneOrigin) locMul = p.originZoneMul;
      else if (isDemand) locMul = p.demandZoneMul;
      if (isHub && !isDirectOrigin && !isZoneOrigin) locMul += p.hubBonus;

      if (!isDirectOrigin && good.originPois.length) {
        var minD = Infinity;
        for (var i = 0; i < good.originPois.length; i++) {
          var d = shortestDistanceLi(poi.id, good.originPois[i], wd);
          if (d < minD) minD = d;
        }
        distLi = Number.isFinite(minD) ? minD : 600;
      }
    }

    var distMul = 1 + Math.min(p.maxDistBonus, (distLi / p.distScaleLi) * p.maxDistBonus);
    if (!isDirectOrigin && /险|危/.test(String(poi.zone_safety || ""))) {
      distMul += p.hazardRouteBonus;
    }

    var ts = ensureTradeState(st);
    var satKey = poi.id + ":" + good.id;
    var sat = Number((ts.tradeMarket.saturation || {})[satKey]) || 0;
    var sdMul = Math.max(p.saturationMin, Math.min(p.saturationMax, 1 - p.saturationStep * sat));

    var evtMul = 1;
    var eventHit = null;
    var evts = getActiveEvents(day);
    for (var j = 0; j < evts.length; j++) {
      var ev = evts[j];
      if (ev.zones.indexOf(poi.region_id) >= 0 && ev.tags.indexOf(good.tag) >= 0) {
        evtMul *= ev.mul;
        eventHit = ev;
      }
    }

    var midPrice = good.basePrice * locMul * distMul * sdMul * evtMul;
    var taxDiscount = 0;
    if (!opts.ignoreDiscount && gs() && gs().getShopDiscount) {
      taxDiscount = Math.min(0.02, Math.max(0, (1 - gs().getShopDiscount()) * 0.15));
    }
    var halfEdge = Math.max(p.minSpreadAndTax, p.spreadRate + p.baseTaxRate - taxDiscount);

    var buyPrice = Math.max(2, Math.ceil(midPrice * (1 + halfEdge)));
    var sellPrice = Math.max(1, Math.floor(midPrice * (1 - halfEdge)));
    if (sellPrice >= buyPrice) sellPrice = Math.max(1, buyPrice - 1);

    var relRatio = midPrice / good.basePrice;
    var trend = relRatio >= 1.24 ? "up" : relRatio <= 0.88 ? "down" : "flat";
    var trendLabel = trend === "up" ? "▲ 紧俏" : trend === "down" ? "▼ 低洼" : "— 平稳";

    return {
      good: good,
      poiId: poi.id,
      midPrice: Math.round(midPrice * 10) / 10,
      buyPrice: buyPrice,
      sellPrice: sellPrice,
      distLi: distLi,
      isOrigin: isDirectOrigin || isZoneOrigin,
      isDirectOrigin: isDirectOrigin,
      isDemand: isDemand,
      canBuyHere: isGoodSoldAtPoi(good, poi),
      remainingStock: getRemainingStock(poi.id, good.id, st, wd),
      saturation: sat,
      eventHit: eventHit,
      trend: trend,
      trendLabel: trendLabel
    };
  }

  function buyGood(poiId, goodId, qty, opts) {
    opts = opts || {};
    qty = Math.max(1, Math.floor(Number(qty) || 1));
    var st = opts.state || (gs() ? gs().get() : null);
    if (!st || !DATA) return { ok: false, message: "商行数据尚未就绪" };
    decayMarketIfNeeded(opts.state);
    var q = getQuote(goodId, poiId, opts);
    if (!q || !q.canBuyHere) return { ok: false, message: "此地并无该特产货源" };
    if (q.remainingStock < qty) return { ok: false, message: "商行余货不足（仅余 " + q.remainingStock + " 份）" };
    if (!canFitItem(goodId, qty, st)) {
      return { ok: false, code: "OVER_CAPACITY", message: capacityMessage(goodId, qty, st) };
    }
    var totalCost = q.buyPrice * qty;
    if ((Number(st.silver) || 0) < totalCost) {
      return { ok: false, message: "银两不足（需 " + totalCost + " 两，现有 " + (st.silver || 0) + " 两）" };
    }

    var ts = ensureTradeState(st);
    var cargo = Object.assign({}, ts.tradeCargo);
    var cur = cargo[goodId] ? Object.assign({}, cargo[goodId]) : { qty: 0, avgCost: 0 };
    var nextQty = cur.qty + qty;
    cur.avgCost = Math.round(((cur.qty * cur.avgCost + totalCost) / nextQty) * 10) / 10;
    cur.qty = nextQty;
    cargo[goodId] = cur;

    var tm = Object.assign({}, ts.tradeMarket);
    tm.saturation = Object.assign({}, tm.saturation);
    tm.stockUsed = Object.assign({}, tm.stockUsed);
    var satKey = poiId + ":" + goodId;
    tm.saturation[satKey] = Math.round(((Number(tm.saturation[satKey]) || 0) - 0.6 * qty) * 100) / 100;
    var sKey = stockPeriodKey(poiId, goodId, opts.day != null ? opts.day : currentDay(st));
    tm.stockUsed[sKey] = (Number(tm.stockUsed[sKey]) || 0) + qty;

    if (opts.state) {
      opts.state.silver = (Number(opts.state.silver) || 0) - totalCost;
      opts.state.tradeCargo = cargo;
      opts.state.tradeMarket = tm;
    } else if (gs()) {
      gs().spendSilver(totalCost, "购入特产 " + q.good.name + "×" + qty);
      gs().set({ tradeCargo: cargo, tradeMarket: tm });
      gs().emit("inventory", { id: goodId, qty: nextQty, delta: qty });
    }
    return { ok: true, good: q.good, qty: qty, unitPrice: q.buyPrice, totalCost: totalCost, message: "已购入「" + q.good.name + "」×" + qty + "（花费 " + totalCost + " 两）" };
  }

  // Progressive levy on profitable sales; shared by city markets and small-world merchants.
  function getProfitLevy(st, profit, opts) {
    st = st || (gs() ? gs().get() : {}) || {};
    opts = opts || {};
    var cfg = DATA && DATA.pricing && DATA.pricing.profitLevy;
    if (!cfg) return { tax: 0, ledger: null };
    var realms = Object.keys(cfg.allowances);
    var realm = realms.find(function (r) { return String(st.realm || "蓄气").indexOf(r) >= 0; }) || realms[0];
    var allowance = cfg.allowances[realm];
    var day = currentDay(st);
    var period = Math.floor((Math.max(1, day) - 1) / cfg.periodDays);
    var prev = st.tradeMarket && st.tradeMarket.profitLevy;
    var gross = prev && prev.period === period ? Math.max(0, Number(prev.gross) || 0) : 0;
    var gain = Math.max(0, Number(profit) || 0);
    function total(g) {
      var mid = Math.min(Math.max(0, g - allowance), allowance);
      var high = Math.max(0, g - 2 * allowance);
      return Math.floor(mid * cfg.middleRate + high * cfg.highRate + 1e-9);
    }
    return {
      realm: realm,
      allowance: allowance,
      gross: gross,
      remaining: Math.max(0, allowance - gross),
      middleRate: cfg.middleRate,
      highRate: cfg.highRate,
      periodDays: cfg.periodDays,
      refreshIn: (period + 1) * cfg.periodDays - Math.max(1, day) + 1,
      tax: Math.max(0, total(gross + gain) - total(gross)),
      ledger: { period: period, gross: gross + gain }
    };
  }

  function levyInfoText(st) {
    var l = getProfitLevy(st, 0);
    if (!l.ledger) return "";
    return "行商盈税：本期剩余免征额度 " + l.remaining + " / " + l.allowance + " 两，" + l.refreshIn + " 日内刷新（每 " + l.periodDays +
      " 日，各地与小世界共用）。超出后的下一段 " + l.allowance + " 两征收 " + Math.round(l.middleRate * 100) +
      "%，再超出征收 " + Math.round(l.highRate * 100) + "%。";
  }

  function sellGood(poiId, goodId, qty, opts) {
    opts = opts || {};
    qty = Math.max(1, Math.floor(Number(qty) || 1));
    var st = opts.state || (gs() ? gs().get() : null);
    if (!st || !DATA) return { ok: false, message: "商行数据尚未就绪" };
    decayMarketIfNeeded(opts.state);
    var ts = ensureTradeState(st);
    var cur = ts.tradeCargo[goodId];
    if (!cur || cur.qty < qty) return { ok: false, message: "行囊中该特产数量不足" };
    var q = getQuote(goodId, poiId, opts);
    if (!q) return { ok: false, message: "无法评估此地市价" };

    // Calculate unit-by-unit or average saturation impact so dumping large stacks properly drops price
    var totalRevenue = 0;
    var satKey = poiId + ":" + goodId;
    var sat = Number((ts.tradeMarket.saturation || {})[satKey]) || 0;
    var p = DATA.pricing;
    var baseNoSat = q.sellPrice / Math.max(p.saturationMin, Math.min(p.saturationMax, 1 - p.saturationStep * sat));
    for (var i = 0; i < qty; i++) {
      var stepSd = Math.max(p.saturationMin, Math.min(p.saturationMax, 1 - p.saturationStep * (sat + i)));
      var stepPrice = Math.max(1, Math.floor(baseNoSat * stepSd));
      if (stepPrice >= q.buyPrice && i === 0) stepPrice = Math.max(1, q.buyPrice - 1);
      totalRevenue += stepPrice;
    }

    var costBasis = Math.round(cur.avgCost * qty);
    var levy = getProfitLevy(st, totalRevenue - costBasis, opts);
    totalRevenue = Math.max(0, totalRevenue - levy.tax);
    var profit = totalRevenue - costBasis;

    var cargo = Object.assign({}, ts.tradeCargo);
    if (cur.qty - qty <= 0) delete cargo[goodId];
    else cargo[goodId] = { qty: cur.qty - qty, avgCost: cur.avgCost };

    var tm = Object.assign({}, ts.tradeMarket);
    tm.saturation = Object.assign({}, tm.saturation);
    tm.saturation[satKey] = Math.round((sat + qty) * 100) / 100;
    if (levy.ledger) tm.profitLevy = levy.ledger;

    if (opts.state) {
      opts.state.silver = (Number(opts.state.silver) || 0) + totalRevenue;
      opts.state.tradeCargo = cargo;
      opts.state.tradeMarket = tm;
    } else if (gs()) {
      gs().addSilver(totalRevenue, "售出特产 " + q.good.name + "×" + qty);
      gs().set({ tradeCargo: cargo, tradeMarket: tm });
      gs().emit("inventory", { id: goodId, qty: cur.qty - qty, delta: -qty });
    }
    var sign = profit >= 0 ? "+" : "";
    return {
      ok: true,
      good: q.good,
      qty: qty,
      totalRevenue: totalRevenue,
      levy: levy.tax,
      profit: profit,
      message: "售出「" + q.good.name + "」×" + qty + "，得银 " + totalRevenue + " 两（盈亏 " + sign + profit + " 两" + (levy.tax ? "，已扣盈税 " + levy.tax + " 两" : "") + "）"
    };
  }

  function isExpansionShop(poiId) {
    var wd = worldData();
    var poi = wd && (wd.pois || []).find(function (p) { return p.id === poiId; });
    return !!(poi && (poi.plane || "real") === "real" && ["city", "clan", "imperial_city"].indexOf(poi.category) >= 0);
  }

  function upgradeBag(opts) {
    opts = opts || {};
    var st = opts.state || (gs() ? gs().get() : null);
    if (!st || !DATA) return { ok: false, message: "数据未就绪" };
    var next = getNextExpansion(st);
    if (!next) return { ok: false, message: "行囊已扩满（已用 " + capacityText(st) + "），无法继续购买" };
    if (!opts.state && (!isExpansionShop(st.currentPoiId) || (opts.poiId && opts.poiId !== st.currentPoiId))) {
      return { ok: false, message: "请到有坊市的城镇杂货铺购买「" + next.name + "」" };
    }
    if ((Number(st.silver) || 0) < next.price) {
      return { ok: false, message: "银两不足（需 " + next.price + " 两） · 行囊已用 " + capacityText(st) };
    }
    if (opts.state) {
      ensureTradeState(opts.state);
      opts.state.silver -= next.price;
      opts.state.bagExpansions = next.purchaseNumber;
    } else if (gs()) {
      ensureTradeState();
      gs().spendSilver(next.price, "购置 " + next.name);
      gs().set({ bagExpansions: next.purchaseNumber });
      gs().emit("inventory", { id: next.id, qty: 0, delta: 0 });
    }
    return { ok: true, expansion: next, price: next.price,
      message: "已购置「" + next.name + "」并立即生效 · 行囊已用 " + capacityText(opts.state || gs().get()) };
  }

  function expansionShop(poiId) {
    var st = gs().get();
    var next = getNextExpansion(st);
    var cfg = bagConfig();
    return {
      html: '<div class="trade-upgrade-card trade-expansion-shop"><div><strong>' + esc(cfg.item.name) + '</strong> <span class="orig-badge">同人原创</span>' +
        '<p>' + esc(cfg.item.desc) + '每次增加 ' + cfg.slotsPerExpansion + ' 格，购买后立即生效，不占格子，与境界无关。</p>' +
        '<p>行囊已用 <strong data-capacity>' + capacityText(st) + '</strong> · 已扩充 ' + expansionCount(st) + ' / ' + cfg.maxExpansions + ' 次</p></div></div>',
      choice: {
        expansionPurchase: true,
        label: "购置 · " + cfg.item.name + (next ? "" : "（行囊已达上限）"),
        icon: "shop",
        tag: next ? next.price + " 两 · +" + cfg.slotsPerExpansion + " 格" : "已达上限",
        disabled: !next || (Number(st.silver) || 0) < next.price,
        customRun: function () {
          var result = upgradeBag({ poiId: poiId });
          hud().toast(result.message);
          return result;
        }
      }
    };
  }

    // ---- Small World Merchant ----
  function getSmallWorldMerchant(missionId) {
    if (!DATA || !DATA.smallWorldMerchants) return null;
    return DATA.smallWorldMerchants[missionId] || null;
  }

  function getSmallWorldVisitState(missionId, s) {
    var st = s || (gs() ? gs().get() : {});
    var ts = ensureTradeState(st);
    var day = currentDay(st);
    var cfg = getSmallWorldMerchant(missionId);
    if (!cfg || !cfg.hasMerchant) return { available: false, soldCount: 0, boughtMap: {} };
    var rec = (ts.tradeMarket.swVisit || {})[missionId];
    var cd = Number(cfg.cooldownDays) || 5;
    if (!rec || day - Number(rec.resetDay || 0) >= cd) {
      return { available: true, resetDay: day, soldCount: 0, boughtMap: {} };
    }
    return {
      available: true,
      resetDay: Number(rec.resetDay),
      nextRefreshIn: Math.max(1, cd - (day - Number(rec.resetDay))),
      soldCount: Number(rec.soldCount) || 0,
      boughtMap: Object.assign({}, rec.boughtMap || {})
    };
  }

  function saveSmallWorldVisitState(missionId, visit, stateObj) {
    var st = stateObj || (gs() ? gs().get() : {});
    var ts = ensureTradeState(st);
    var tm = Object.assign({}, ts.tradeMarket);
    tm.swVisit = Object.assign({}, tm.swVisit);
    tm.swVisit[missionId] = visit;
    if (stateObj) stateObj.tradeMarket = tm;
    else if (gs()) gs().set({ tradeMarket: tm });
  }

  function buyFromSmallWorld(missionId, goodId, qty, opts) {
    opts = opts || {};
    qty = Math.max(1, Math.floor(Number(qty) || 1));
    var st = opts.state || (gs() ? gs().get() : null);
    var cfg = getSmallWorldMerchant(missionId);
    if (!cfg || !cfg.hasMerchant) return { ok: false, message: "此小世界无行商" };
    var offer = (cfg.sells || []).find(function (x) { return x.id === goodId; });
    var good = getGood(goodId);
    if (!offer || !good) return { ok: false, message: "此商人未售该奇珍" };
    var visit = getSmallWorldVisitState(missionId, st);
    var bought = Number(visit.boughtMap[goodId]) || 0;
    var left = Math.max(0, offer.stock - bought);
    if (left < qty) return { ok: false, message: "此界本周期余货已空（每 " + cfg.cooldownDays + " 日刷新）" };
    if (!canFitItem(goodId, qty, st)) {
      return { ok: false, code: "OVER_CAPACITY", message: capacityMessage(goodId, qty, st) };
    }
    var cost = offer.price * qty;
    if ((Number(st.silver) || 0) < cost) return { ok: false, message: "银两不足（需 " + cost + " 两）" };

    var ts = ensureTradeState(st);
    var cargo = Object.assign({}, ts.tradeCargo);
    var cur = cargo[goodId] ? Object.assign({}, cargo[goodId]) : { qty: 0, avgCost: 0 };
    var nextQty = cur.qty + qty;
    cur.avgCost = Math.round(((cur.qty * cur.avgCost + cost) / nextQty) * 10) / 10;
    cur.qty = nextQty;
    cargo[goodId] = cur;
    visit.boughtMap[goodId] = bought + qty;

    if (opts.state) {
      opts.state.silver -= cost;
      opts.state.tradeCargo = cargo;
      saveSmallWorldVisitState(missionId, visit, opts.state);
    } else if (gs()) {
      gs().spendSilver(cost, cfg.name + "购入 " + good.name);
      gs().set({ tradeCargo: cargo });
      saveSmallWorldVisitState(missionId, visit);
    }
    return { ok: true, good: good, qty: qty, cost: cost, message: "于「" + cfg.name + "」处购得「" + good.name + "」×" + qty + "（花费 " + cost + " 两）" };
  }

  function sellToSmallWorld(missionId, goodId, qty, opts) {
    opts = opts || {};
    qty = Math.max(1, Math.floor(Number(qty) || 1));
    var st = opts.state || (gs() ? gs().get() : null);
    var cfg = getSmallWorldMerchant(missionId);
    if (!cfg || !cfg.hasMerchant) return { ok: false, message: "此小世界无行商" };
    var good = getGood(goodId);
    if (!good || good.smallWorldOnly) return { ok: false, message: "此商只收真实界稀缺货品" };
    if (cfg.acceptedTags.indexOf(good.tag) < 0) return { ok: false, message: "此商对此类货物并无需求" };
    var ts = ensureTradeState(st);
    var cur = ts.tradeCargo[goodId];
    if (!cur || cur.qty < qty) return { ok: false, message: "行囊货物不足" };
    var visit = getSmallWorldVisitState(missionId, st);
    var capLeft = Math.max(0, cfg.maxBuyUnitsPerVisit - visit.soldCount);
    if (capLeft < qty) return { ok: false, message: "此商本周期收购额度仅余 " + capLeft + " 份（每 " + cfg.cooldownDays + " 日刷新）" };

    var unitPrice = Math.max(2, Math.floor(good.basePrice * cfg.buyPremiumMul));
    var rev = unitPrice * qty;
    var levy = getProfitLevy(st, rev - Math.round(cur.avgCost * qty), opts);
    rev = Math.max(0, rev - levy.tax);
    var profit = rev - Math.round(cur.avgCost * qty);

    var cargo = Object.assign({}, ts.tradeCargo);
    if (cur.qty - qty <= 0) delete cargo[goodId];
    else cargo[goodId] = { qty: cur.qty - qty, avgCost: cur.avgCost };
    visit.soldCount += qty;
    if (levy.ledger) {
      var levyMarket = Object.assign({}, ts.tradeMarket, { profitLevy: levy.ledger });
      if (opts.state) opts.state.tradeMarket = levyMarket;
      else if (gs()) gs().set({ tradeMarket: levyMarket });
    }

    if (opts.state) {
      opts.state.silver += rev;
      opts.state.tradeCargo = cargo;
      saveSmallWorldVisitState(missionId, visit, opts.state);
    } else if (gs()) {
      gs().addSilver(rev, cfg.name + "高价收购 " + good.name);
      gs().set({ tradeCargo: cargo });
      saveSmallWorldVisitState(missionId, visit);
    }
    var sign = profit >= 0 ? "+" : "";
    return { ok: true, good: good, qty: qty, revenue: rev, levy: levy.tax, profit: profit, message: "以跨界高价售予「" + cfg.name + "」" + good.name + "×" + qty + "，得银 " + rev + " 两（盈亏 " + sign + profit + " 两" + (levy.tax ? "，已扣盈税 " + levy.tax + " 两" : "") + "）" };
  }

  // ---- Road Cargo Bandit Risk ----
  function getTotalCargoUnits(s) {
    var cargo = (s && s.tradeCargo) || {};
    return Object.keys(cargo).reduce(function (acc, k) { return acc + (Number(cargo[k].qty) || 0); }, 0);
  }

  function getTotalCargoValue(s) {
    var cargo = (s && s.tradeCargo) || {};
    return Object.keys(cargo).reduce(function (acc, k) {
      var g = getGood(k);
      return acc + (Number(cargo[k].qty) || 0) * ((g && g.basePrice) || 20);
    }, 0);
  }

  function applyCargoLoss(ratio, s) {
    var st = s || (gs() ? gs().get() : {});
    var cargo = Object.assign({}, st.tradeCargo || {});
    var keys = Object.keys(cargo).filter(function (k) { return cargo[k] && cargo[k].qty > 0; });
    if (!keys.length) return { lost: [] };
    var lost = [];
    var totalToLose = Math.max(1, Math.min(3, Math.ceil(getTotalCargoUnits(st) * (ratio || 0.2))));
    for (var i = 0; i < totalToLose && keys.length; i++) {
      var k = keys[i % keys.length];
      if (!cargo[k] || cargo[k].qty <= 0) continue;
      cargo[k] = { qty: cargo[k].qty - 1, avgCost: cargo[k].avgCost };
      var g = getGood(k);
      lost.push((g && g.name) || k);
      if (cargo[k].qty <= 0) delete cargo[k];
    }
    if (!s && gs()) gs().set({ tradeCargo: cargo });
    else if (s) s.tradeCargo = cargo;
    return { lost: lost };
  }

  function maybePresentCargoHazard(poi, afterFn) {
    var st = gs() ? gs().get() : null;
    if (!st || !DATA || getTotalCargoUnits(st) <= 0) return false;
    var safety = String((poi && poi.zone_safety) || "");
    var zone = String((poi && poi.region_id) || "");
    var wildZone = /hanhai|steppe|south_wildlands|lingshan|east_sea|kunlun/.test(zone);
    var baseProb = /险|危/.test(safety) ? 0.18 : wildZone ? 0.14 : /安全/.test(safety) ? 0.05 : 0.09;
    if (Math.random() >= baseProb) return false;

    var val = getTotalCargoValue(st);
    var toll = Math.max(12, Math.round(val * 0.10));
    hud().openEventModal({
      badge: "商路截道 · 押货遇险",
      title: "绿林劫道，窥伺商货",
      body: "<p>行至「" + esc(poi.name) + "」近郊，一伙山匪窥见你随身满载特产，挥刀拦住去路。</p>" +
        "<p class='party-card-sub'>当前载货估值约 <strong>" + val + "</strong> 两 · 破财买路需 <strong>" + toll + "</strong> 两</p>",
      choices: [
        {
          label: "破财消灾（付买路钱 " + toll + " 两保货）",
          icon: "silver",
          tag: toll + " 两",
          disabled: (st.silver || 0) < toll,
          onClick: function () {
            gs().spendSilver(toll, "商路破财消灾");
            hud().toast("付银 " + toll + " 两，保住满囊商货");
            if (afterFn) afterFn();
          }
        },
        {
          label: "弃货突围（舍弃部分商货脱身）",
          icon: "footwork",
          tag: "损货 1~3 份",
          onClick: function () {
            var res = applyCargoLoss(0.2);
            hud().toast("突围脱身，遗失：" + (res.lost.join("、") || "少量货物"));
            if (afterFn) afterFn();
          }
        },
        {
          label: "拔兵护货（迎战劫道悍匪）",
          icon: "blade",
          tag: "实战 · 胜得赏银",
          onClick: function () {
            window.GameRouter.go("battle", {
              mode: "campaign",
              fieldId: poi.region_id === "zone_hanhai" ? "hanhai" : "shaolin",
              missionContext: { type: "cargo_bandit", poiId: poi.id },
              right: { name: "劫道悍匪头目", realm: st.realm || "蓄气", weaponKind: "blade", sparScale: 0.90 }
            });
          }
        }
      ]
    });
    return true;
  }

  // ---- UI: Real-World Specialty Market Modal ----
  function openMarketModal(poiId, onBack, activeTab) {
    ensureLoaded().then(function () {
      if (!DATA) return hud() && hud().toast("商行数据加载中，请稍候重试");
      decayMarketIfNeeded();
      var st = gs().get();
      var g = buildGraph();
      var poi = (g && g.poisById[poiId]) || (g && g.poisById[st.currentPoiId]);
      if (!poi) return;
      var tab = activeTab || "buy";
      var used = getUsedCapacity(st);
      var cap = getCapacity(st);
      var pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));

      var nextExpansion = getNextExpansion(st);
      var day = currentDay(st);
      var evts = getActiveEvents(day);
      var cargo = st.tradeCargo || {};

      var localBuyQuotes = DATA.goods
        .filter(function (item) { return isGoodSoldAtPoi(item, poi); })
        .map(function (item) { return getQuote(item.id, poi.id); })
        .filter(Boolean);

      var cargoKeys = Object.keys(cargo).filter(function (k) { return cargo[k] && cargo[k].qty > 0; });
      var sellQuotes = cargoKeys.map(function (k) {
        var q = getQuote(k, poi.id);
        return q ? { q: q, hold: cargo[k] } : null;
      }).filter(Boolean);

      var headerHtml =
        '<div class="trade-modal-wrap">' +
          '<div class="trade-summary-bar">' +
            '<div class="trade-stat"><span>银两</span><strong>' + (st.silver || 0) + ' 两</strong></div>' +
            '<div class="trade-stat trade-cap-stat">' +
              '<div class="trade-cap-row"><span>行囊已用</span><strong>' + used + ' / ' + cap + ' 格</strong></div>' +
              '<div class="trade-cap-track"><div class="trade-cap-fill' + (pct >= 90 ? " is-full" : "") + '" style="width:' + pct + '%"></div></div>' +
            '</div>' +
            '<div class="trade-stat"><span>行商周期</span><strong>第 ' + day + ' 日</strong></div>' +
          '</div>' +
          '<div class="trade-event-strip">' +
            evts.map(function (ev) { return '<span class="trade-evt-pill">【行情】' + esc(ev.title) + '：' + esc(ev.desc) + '</span>'; }).join("") +
          '</div>' +
          '<p class="trade-sw-note" data-profit-levy>' + esc(levyInfoText(st)) + '</p>' +
          '<div class="trade-tabs" role="tablist">' +
            '<button type="button" class="trade-tab' + (tab === "buy" ? " is-active" : "") + '" data-trade-tab="buy">本地进货（' + localBuyQuotes.length + '）</button>' +
            '<button type="button" class="trade-tab' + (tab === "sell" ? " is-active" : "") + '" data-trade-tab="sell">行囊出货（' + cargoKeys.length + '）</button>' +
            '<button type="button" class="trade-tab' + (tab === "bag" ? " is-active" : "") + '" data-trade-tab="bag">行囊说明与行情</button>' +
          '</div>';

      var bodyHtml = "";
      if (tab === "buy") {
        if (!localBuyQuotes.length) {
          bodyHtml = '<p class="trade-empty">此地偏僻，暂无本地特产可批，但可高价收购外地商货。</p>';
        } else {
          bodyHtml = '<div class="trade-list">' + localBuyQuotes.map(function (q) {
            var holdQty = (cargo[q.good.id] && cargo[q.good.id].qty) || 0;

            var maxAfford = Math.floor((st.silver || 0) / q.buyPrice);
            var maxFit = getMaxAddable(q.good.id, st);
            var maxBuy = Math.max(0, Math.min(q.remainingStock, maxAfford, maxFit));
            var overCap = q.remainingStock > 0 && maxAfford > 0 && maxFit <= 0;
            return '<article class="trade-row" data-good-id="' + esc(q.good.id) + '">' +
              '<div class="trade-row-main">' +
                '<div class="trade-row-head">' +
                  '<strong>' + esc(q.good.name) + '</strong>' +
                  '<span class="trade-badge">' + esc(q.good.rarity) + '</span>' +
                  '<span class="trade-badge mute">' + '每格叠 ' + getStackLimit(q.good.id) + ' 份</span>' +
                  '<span class="trade-trend is-' + q.trend + '">' + q.trendLabel + '</span>' +
                  (q.isDirectOrigin ? '<span class="trade-badge origin">直产低价</span>' : '') +
                '</div>' +
                '<p class="trade-row-desc">' + esc(q.good.desc) + '</p>' +
                '<div class="trade-row-meta">本地进价 <b>' + q.buyPrice + ' 两</b> · 余货 ' + q.remainingStock + ' · 已持 ' + holdQty + ' · 行囊已用 ' + capacityText(st) + '</div>' +
              '</div>' +
              '<div class="trade-row-actions">' +
                '<button type="button" class="btn-gold trade-btn" data-trade-buy="' + esc(q.good.id) + '" data-qty="1"' + (q.remainingStock < 1 || (st.silver || 0) < q.buyPrice ? " disabled" : "") + '>' + (overCap ? "已满" : "买 1") + '</button>' +
                '<button type="button" class="btn-ink trade-btn" data-trade-buy="' + esc(q.good.id) + '" data-qty="5"' + (maxBuy < 2 ? " disabled" : "") + '>买 5</button>' +
              '</div>' +
            '</article>';
          }).join("") + '</div>';
        }
      } else if (tab === "sell") {
        if (!sellQuotes.length) {
          bodyHtml = '<p class="trade-empty">行囊中暂无商货特产。可先在本地进货，押运至远方需求地赚取差价。</p>';
        } else {
          bodyHtml = '<div class="trade-list">' + sellQuotes.map(function (entry) {
            var q = entry.q, hold = entry.hold;
            var diff = q.sellPrice - hold.avgCost;
            var pctProfit = hold.avgCost > 0 ? Math.round((diff / hold.avgCost) * 100) : 0;
            var cls = diff > 0 ? "is-profit" : diff < 0 ? "is-loss" : "";
            return '<article class="trade-row" data-good-id="' + esc(q.good.id) + '">' +
              '<div class="trade-row-main">' +
                '<div class="trade-row-head">' +
                  '<strong>' + esc(q.good.name) + '</strong>' +
                  '<span class="trade-badge">持仓 ×' + hold.qty + ' · 本品 ' + slotsFor(q.good.id, hold.qty) + ' 格</span>' +
                  '<span class="trade-badge mute">行囊已用 ' + capacityText(st) + '</span>' +
                  '<span class="trade-trend is-' + q.trend + '">' + q.trendLabel + '</span>' +
                  (q.isDemand ? '<span class="trade-badge demand">需求高价</span>' : '') +
                  (q.good.smallWorldOnly ? '<span class="trade-badge sw">小世界奇珍</span>' : '') +
                '</div>' +
                '<div class="trade-row-meta">持仓均价 ' + hold.avgCost + ' 两 · 本地收价 <b>' + q.sellPrice + ' 两</b> · 单件 <span class="trade-pnl ' + cls + '">' + (diff >= 0 ? "+" : "") + Math.round(diff) + ' 两 (' + (pctProfit >= 0 ? "+" : "") + pctProfit + '%)</span></div>' +
              '</div>' +
              '<div class="trade-row-actions">' +
                '<button type="button" class="btn-gold trade-btn" data-trade-sell="' + esc(q.good.id) + '" data-qty="1">卖 1</button>' +
                '<button type="button" class="btn-crimson trade-btn" data-trade-sell="' + esc(q.good.id) + '" data-qty="' + hold.qty + '">全卖</button>' +
              '</div>' +
            '</article>';
          }).join("") + '</div>';
        }
      } else {
        var upgradeHtml = '<div class="trade-upgrade-card"><div><strong>行囊已用 ' + capacityText(st) + '</strong>' +
          '<p>' + (nextExpansion
            ? '有坊市的城镇杂货铺出售「' + esc(nextExpansion.name) + '」<span class="orig-badge">同人原创</span>，' + nextExpansion.price + ' 两，购买后增加 ' + bagConfig().slotsPerExpansion + ' 格。'
            : '行囊已扩充至上限。') + '</p></div></div>';
        var zoneNames = {};
        ((worldData() && worldData().regions) || []).forEach(function (r) { zoneNames[r.id] = r.name; });
        var guideHtml = '<div class="trade-guide-list">' + DATA.goods.slice(0, 14).map(function (item) {
          var dz = item.demandZones.map(function (z) { return zoneNames[z] || z; }).join("、");
          return '<div class="trade-guide-item"><span>' + esc(item.name) + '（基价 ' + item.basePrice + ' 两 · 每格叠 ' + getStackLimit(item.id) + ' 份）</span><small>高收地：' + esc(dz) + '</small></div>';
        }).join("") + '</div>';
        bodyHtml = upgradeHtml + '<h4 class="trade-subhead">江湖商路参考（跑商仅产银两，不产善功）</h4>' + guideHtml;
      }

      hud().openEventModal({
        badge: "特产商行 · " + poi.name,
        title: poi.name + " · 地域特产买卖",
        body: headerHtml + bodyHtml + "</div>",
        choices: onBack
          ? [{ label: "返回上一层", icon: "back", onClick: onBack }]
          : [{ label: "收起商行", icon: "back" }]
      });

      var modal = document.getElementById("eventModal");
      if (!modal) return;
      modal.querySelectorAll("[data-trade-tab]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          openMarketModal(poi.id, onBack, btn.dataset.tradeTab);
        });
      });
      modal.querySelectorAll("[data-trade-buy]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var res = buyGood(poi.id, btn.dataset.tradeBuy, Number(btn.dataset.qty) || 1);
          hud().toast(res.message);
          openMarketModal(poi.id, onBack, "buy");
        });
      });
      modal.querySelectorAll("[data-trade-sell]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var res = sellGood(poi.id, btn.dataset.tradeSell, Number(btn.dataset.qty) || 1);
          hud().toast(res.message);
          openMarketModal(poi.id, onBack, "sell");
        });
      });
    });
  }

  // ---- UI: Small World Merchant Modal ----
  function openSmallWorldMerchantModal(missionId, onBack) {
    ensureLoaded().then(function () {
      var cfg = getSmallWorldMerchant(missionId);
      if (!cfg) return hud() && hud().toast("此小世界暂无行商情报");
      if (!cfg.hasMerchant) {
        hud().openEventModal({
          badge: "诸天小世界 · 行商考据",
          title: "此界绝无行商",
          body: "<p>" + esc(cfg.reason) + "</p>",
          choices: [{ label: "返回小世界探索", icon: "back", onClick: onBack }]
        });
        return;
      }
      var st = gs().get();
      var used = getUsedCapacity(st);
      var cap = getCapacity(st);
      var visit = getSmallWorldVisitState(missionId, st);
      var capLeft = Math.max(0, cfg.maxBuyUnitsPerVisit - visit.soldCount);
      var cargo = st.tradeCargo || {};

      var sellsHtml = (cfg.sells || []).map(function (offer) {
        var g = getGood(offer.id);
        if (!g) return "";
        var left = Math.max(0, offer.stock - (Number(visit.boughtMap[offer.id]) || 0));
        return '<article class="trade-row">' +
          '<div class="trade-row-main">' +
            '<div class="trade-row-head"><strong>' + esc(g.name) + '</strong><span class="trade-badge sw">小世界奇珍</span><span class="trade-badge mute">' + '每格叠 ' + getStackLimit(g.id) + ' 份 · 行囊已用 ' + capacityText(st) + '</span></div>' +
            '<p class="trade-row-desc">' + esc(g.desc) + '</p>' +
            '<div class="trade-row-meta">售价 <b>' + offer.price + ' 两</b> · 本周期余货 ' + left + ' / ' + offer.stock + '</div>' +
          '</div>' +
          '<div class="trade-row-actions">' +
            '<button type="button" class="btn-gold trade-btn" data-sw-buy="' + esc(g.id) + '"' + (left < 1 ? " disabled" : "") + '>购入 1 份</button>' +
          '</div>' +
        '</article>';
      }).join("");

      var sellableKeys = Object.keys(cargo).filter(function (k) {
        var g = getGood(k);
        return cargo[k] && cargo[k].qty > 0 && g && !g.smallWorldOnly && cfg.acceptedTags.indexOf(g.tag) >= 0;
      });
      var buybackHtml = sellableKeys.length
        ? sellableKeys.map(function (k) {
            var g = getGood(k);
            var hold = cargo[k];
            var uPrice = Math.max(2, Math.floor(g.basePrice * cfg.buyPremiumMul));
            var diff = Math.round(uPrice - hold.avgCost);
            return '<article class="trade-row">' +
              '<div class="trade-row-main">' +
                '<div class="trade-row-head"><strong>' + esc(g.name) + '</strong><span class="trade-badge">持仓 ×' + hold.qty + '</span><span class="trade-badge demand">跨界 ' + Math.round(cfg.buyPremiumMul * 100) + '% 高收</span></div>' +
                '<div class="trade-row-meta">收购价 <b>' + uPrice + ' 两</b>（单件净赚 ' + (diff >= 0 ? "+" : "") + diff + ' 两）</div>' +
              '</div>' +
              '<div class="trade-row-actions">' +
                '<button type="button" class="btn-gold trade-btn" data-sw-sell="' + esc(k) + '"' + (capLeft < 1 ? " disabled" : "") + '>卖出 1 份</button>' +
              '</div>' +
            '</article>';
          }).join("")
        : '<p class="trade-empty">行囊中暂无此商急需的真实界特产（此商收购：' + esc(cfg.acceptedTags.join(" / ")) + '）。</p>';

      hud().openEventModal({
        badge: cfg.title,
        title: cfg.name,
        body: '<div class="trade-modal-wrap">' +
          '<p class="trade-sw-greet">「' + esc(cfg.greeting) + '」</p>' +
          '<div class="trade-summary-bar">' +
            '<div class="trade-stat"><span>银两</span><strong>' + (st.silver || 0) + ' 两</strong></div>' +
            '<div class="trade-stat"><span>行囊已用</span><strong>' + used + ' / ' + cap + ' 格</strong></div>' +
            '<div class="trade-stat"><span>本周期收购额度</span><strong>余 ' + capLeft + ' / ' + cfg.maxBuyUnitsPerVisit + ' 份</strong></div>' +
          '</div>' +
          '<h4 class="trade-subhead">此界奇珍（可带回真实界高价变现）</h4><div class="trade-list">' + sellsHtml + '</div>' +
          '<h4 class="trade-subhead">高价收购真实界特产</h4><p class="trade-sw-note" data-profit-levy>' + esc(levyInfoText(st)) + '</p><div class="trade-list">' + buybackHtml + '</div>' +
          '<p class="trade-sw-note">※ ' + esc(cfg.cantBringOutNote || "非商货类法则禁物不可带出小世界。") + '</p>' +
        '</div>',
        choices: [{ label: "返回小世界探索", icon: "back", onClick: onBack }]
      });

      var modal = document.getElementById("eventModal");
      if (!modal) return;
      modal.querySelectorAll("[data-sw-buy]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var res = buyFromSmallWorld(missionId, btn.dataset.swBuy, 1);
          hud().toast(res.message);
          openSmallWorldMerchantModal(missionId, onBack);
        });
      });
      modal.querySelectorAll("[data-sw-sell]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var res = sellToSmallWorld(missionId, btn.dataset.swSell, 1);
          hud().toast(res.message);
          openSmallWorldMerchantModal(missionId, onBack);
        });
      });
    });
  }

  var api = {
    loadData: loadData,
    ensureLoaded: ensureLoaded,
    getData: getData,
    ensureTradeState: ensureTradeState,
    decayMarketIfNeeded: decayMarketIfNeeded,
    expansionPrice: expansionPrice,
    getNextExpansion: getNextExpansion,
    getExpansionCount: expansionCount,
    expansionShop: expansionShop,
    isExpansionShop: isExpansionShop,
    getCapacity: getCapacity,
    getStackLimit: getStackLimit,
    slotsFor: slotsFor,
    capacityText: capacityText,
    capacityMessage: capacityMessage,
    checkFit: checkFit,
    getMaxAddable: getMaxAddable,
    preserveOverflow: preserveOverflow,
    claimPending: claimPending,
    getUsedCapacity: getUsedCapacity,
    getFreeCapacity: getFreeCapacity,
    canFitItem: canFitItem,
    getGood: getGood,
    getGoods: getGoods,
    shortestDistanceLi: shortestDistanceLi,
    getActiveEvents: getActiveEvents,
    isGoodSoldAtPoi: isGoodSoldAtPoi,
    getRemainingStock: getRemainingStock,
    getQuote: getQuote,
    buyGood: buyGood,
    sellGood: sellGood,
    getProfitLevy: getProfitLevy,
    upgradeBag: upgradeBag,
    getSmallWorldMerchant: getSmallWorldMerchant,
    getSmallWorldVisitState: getSmallWorldVisitState,
    buyFromSmallWorld: buyFromSmallWorld,
    sellToSmallWorld: sellToSmallWorld,
    getTotalCargoUnits: getTotalCargoUnits,
    getTotalCargoValue: getTotalCargoValue,
    applyCargoLoss: applyCargoLoss,
    maybePresentCargoHazard: maybePresentCargoHazard,
    openMarketModal: openMarketModal,
    openSmallWorldMerchantModal: openSmallWorldMerchantModal
  };

  if (typeof window !== "undefined") {
    window.GameTrade = api;
    ensureLoaded();
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
