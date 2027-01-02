(function () {
  "use strict";

  const ROUTE_COLORS = {
    imperial_road: { color: "#5e3819", weight: 3.0, opacity: 0.85, dash: null },
    mountain_trail: { color: "#8c6239", weight: 2.0, opacity: 0.78, dash: "6,6" },
    river_waterway: { color: "#2f6c78", weight: 3.0, opacity: 0.82, dash: null },
    sea_route: { color: "#2a5270", weight: 2.4, opacity: 0.80, dash: "8,7" },
    dimensional_portal: { color: "#a82e24", weight: 1.8, opacity: 0.56, dash: "5,8" },
  };

  const ROUTE_TYPES = {
    imperial_road: ["官道", "road"],
    mountain_trail: ["山径", "footwork"],
    river_waterway: ["水路", "water"],
    sea_route: ["海路", "water"],
    dimensional_portal: ["跨界光脉", "portal"],
  };

  let root = null;
  let map = null;
  let overlayLayer = null;
  let routeLayer = null;
  let poiLayer = null;
  let fogLayer = null;
  let l2Layer = null;
  let foeLayer = null;
  let inited = false;
  let viewMode = "real";
  let selectedPoiId = null;
  let drawerOpen = false;
  let fittedReal = false;
  let enterTimer = 0;
  let interiorQuest;
  let motionUntil = 0;
  let travelUntil = 0;
  let lastMotionNotice = 0;

  function DATA() {
    return window.WORLD_DATA || { meta: {}, pois: [], routes: [], interior_maps: {} };
  }

  function meta() {
    const m = DATA().meta || {};
    return {
      W: m.canvas_width || 6144,
      H: m.canvas_height || 3456,
      MAX_ZOOM: m.max_zoom || 5,
    };
  }

  function proj() {
    const { MAX_ZOOM } = meta();
    const SCALE_FACTOR = 1 / Math.pow(2, MAX_ZOOM);
    return {
      SCALE_FACTOR,
      pxToLL: (x, y) => L.latLng(-y * SCALE_FACTOR, x * SCALE_FACTOR),
    };
  }

  const SUB_W = 4608;
  const SUB_H = 3456;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function poiById(id) {
    return (DATA().pois || []).find((p) => p.id === id) || null;
  }

  function interiorOf(id) {
    return (DATA().interior_maps || {})[id] || null;
  }

  function realPois() {
    return (DATA().pois || []).filter((p) => p.plane === "real");
  }

  function routePoints(rt) {
    if (Array.isArray(rt.points) && rt.points.length) return rt.points;
    if (Array.isArray(rt.waypoints) && rt.waypoints.length) return rt.waypoints;
    const a = poiById(rt.from);
    const b = poiById(rt.to);
    if (a && b) return [[a.x, a.y], [b.x, b.y]];
    return [];
  }

  function isRealRoute(rt) {
    if (rt.from_plane && rt.to_plane) return rt.from_plane === "real" && rt.to_plane === "real";
    const a = poiById(rt.from);
    const b = poiById(rt.to);
    return !!(a && b && a.plane === "real" && b.plane === "real");
  }

  function findCharByName(name) {
    const list = (window.WIKI_DATA && window.WIKI_DATA.characters) || [];
    return list.find((c) => c.name === name || (Array.isArray(c.aliases) && c.aliases.indexOf(name) >= 0)) || null;
  }

  function realRoutes() {
    return (DATA().routes || []).filter(isRealRoute);
  }

  function routeBetween(a, b) {
    return (DATA().routes || []).find((rt) =>
      (rt.from === a && rt.to === b) || (rt.bidirectional !== false && rt.from === b && rt.to === a)
    ) || null;
  }

  // distance_li is 0 on many routes in WORLD_DATA; derive it from the drawn path (or endpoints) so trips never show 0 里.
  function hopLi(rt) {
    const given = Number(rt.distance_li) || 0;
    if (given > 0) return given;
    const liPerPx = (DATA().meta && DATA().meta.li_per_px) || 2.1;
    const pts = Array.isArray(rt.waypoints) ? rt.waypoints.filter(pt => Array.isArray(pt)) : [];
    let px = 0;
    for (let i = 1; i < pts.length; i++) px += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (!px) {
      const a = poiById(rt.from), b = poiById(rt.to);
      if (a && b) px = Math.hypot((b.x || 0) - (a.x || 0), (b.y || 0) - (a.y || 0));
    }
    if (px > 0) return Math.max(1, Math.round(px * liPerPx));
    const days = Number(rt.travel_days);
    return Math.max(1, Math.round((Number.isFinite(days) && days > 0 ? days : 1) * 260));
  }

  function hopCost(rt) {
    const days = Number(rt.travel_days);
    const totalShichen = Number.isFinite(days) && days > 0 ? Math.max(1, Math.round(days * 12)) : 4;
    const silver = rt.travel_cost_silver != null
      ? Math.max(0, Math.round(Number(rt.travel_cost_silver) || 0))
      : Math.max(0, Math.round((rt.distance_li || 0) / 120));
    return { totalShichen, silver, li: hopLi(rt) };
  }

  function shortestPath(fromId, toId) {
    const adj = {};
    realRoutes().forEach((rt) => {
      if (!adj[rt.from]) adj[rt.from] = [];
      adj[rt.from].push(rt);
      if (rt.bidirectional !== false) {
        if (!adj[rt.to]) adj[rt.to] = [];
        adj[rt.to].push({
          from: rt.to,
          to: rt.from,
          travel_days: rt.travel_days,
          travel_cost_silver: rt.travel_cost_silver,
          distance_li: rt.distance_li,
          label: rt.label,
          type: rt.type,
        });
      }
    });
    const dist = { [fromId]: 0 };
    const prev = {};
    const hops = {};
    const queue = [fromId];
    while (queue.length) {
      queue.sort((a, b) => (dist[a] || 0) - (dist[b] || 0));
      const cur = queue.shift();
      if (cur === toId) break;
      (adj[cur] || []).forEach((rt) => {
        const cost = hopCost(rt);
        const next = (dist[cur] || 0) + cost.totalShichen;
        if (dist[rt.to] == null || next < dist[rt.to]) {
          dist[rt.to] = next;
          prev[rt.to] = cur;
          hops[rt.to] = { cost, type: rt.type };
          if (queue.indexOf(rt.to) < 0) queue.push(rt.to);
        }
      });
    }
    if (dist[toId] == null) return null;
    let totalShichen = 0;
    let silver = 0;
    let li = 0;
    let node = toId;
    const types = [];
    const nodes = [toId];
    while (node !== fromId) {
      const hop = hops[node];
      if (!hop) break;
      totalShichen += hop.cost.totalShichen;
      silver += hop.cost.silver;
      li += hop.cost.li;
      types.unshift(hop.type);
      node = prev[node];
      nodes.unshift(node);
    }
    return { totalShichen, silver, li, types: [...new Set(types)], path: nodes };
  }

  function routeCost(fromId, toId) {
    const from = poiById(fromId);
    const to = poiById(toId);
    const liPerPx = (DATA().meta && DATA().meta.li_per_px) || 2.1;
    if (!from || !to) return { totalShichen: 4, silver: 0, li: 0, types: [] };
    const direct = routeBetween(fromId, toId);
    if (direct) {
      const hop = hopCost(direct);
      return { ...hop, types: [direct.type], path: fromId === toId ? [fromId] : [fromId, toId] };
    }
    const path = shortestPath(fromId, toId);
    if (path) return path;
    const distPx = Math.hypot((to.x || 0) - (from.x || 0), (to.y || 0) - (from.y || 0));
    const li = Math.round(distPx * liPerPx);
    const totalShichen = Math.max(4, Math.round(li / 260 * 12));
    const silver = Math.max(0, Math.round(li / 140));
    return { totalShichen, silver, li, types: [], estimated: true };
  }

  function estimateTravel(fromId, toId) {
    const trip = routeCost(fromId, toId);
    const rf = window.GameState?.getTravelRationFactor ? window.GameState.getTravelRationFactor() : 1;
    const wx = window.GameWeather?.getTravelModifiers ? window.GameWeather.getTravelModifiers() : null;
    const totalShichen = wx ? Math.max(1, Math.round(trip.totalShichen * wx.timeMul)) : trip.totalShichen;
    const rawR = Math.max(1, Math.ceil(trip.totalShichen / 12));
    const effRf = rf * (wx ? wx.rationMul : 1);
    return { ...trip, baseShichen: trip.totalShichen, totalShichen, weather: wx, rations: Math.max(0, effRf > 1 ? Math.round(rawR * effRf) : Math.floor(rawR * effRf + (effRf >= 1 ? 0 : 0.49))) };
  }

  function tripPreview(trip, calendar) {
    const icons = window.GameIcons;
    const clock = window.GameCalendar;
    const types = trip.types.map((type) => {
      const [label, icon] = ROUTE_TYPES[type] || ["官道", "road"];
      return `<span>${icons.svg(icon)}${label}</span>`;
    });
    const food = window.GameState.getItemQty(window.GameEvents.FOOD_ID);
    return `<dl class="map-trip">
      <div><dt>总耗时</dt><dd>${clock.formatDuration(trip.totalShichen)}</dd></div>
      <div><dt>预计抵达</dt><dd>${clock.estimateArrival(calendar, trip.totalShichen).formatted}</dd></div>
      <div><dt>路网类型</dt><dd>${types.join(" · ") || `${icons.svg("compass")}${trip.estimated ? "距离估算" : "未知路网"}`} · ${trip.li} 里</dd></div>
      <div><dt>消耗</dt><dd>银两 ${trip.silver} 两 · 干粮 ${trip.rations} 份</dd></div>
      ${trip.weather && trip.weather.summary !== "行旅如常" ? `<div><dt>天色</dt><dd class="map-trip-weather${trip.weather.hazardous ? " is-harsh" : ""}">${trip.weather.name}（${trip.weather.summary}）${trip.weather.hazardNote ? " · " + trip.weather.hazardNote : ""}</dd></div>` : ""}
      ${food < trip.rations ? `<div><dt>缺粮</dt><dd class="delta-down">尚缺 ${trip.rations - food} 份，断粮将陷入「饥疲」（脚程变慢、暂停回血）</dd></div>` : ""}
    </dl>`;
  }

  function portraitOf(ch) {
    if (window.GameState && window.GameState.getPortraitUrl) return window.GameState.getPortraitUrl(ch);
    return (ch && ch.portrait) || "";
  }

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function state() {
    return window.GameState ? window.GameState.get() : {};
  }

  function ensureDom() {
    root = document.getElementById("scene-map");
    if (!root) return;
    if (root.querySelector("#gameMap")) return;
    root.innerHTML = `
      <div class="map-shell">
        <div id="gameMap"></div>
        <div class="weather-atmosphere" id="weatherAtmosphere" aria-hidden="true"></div>
        <div class="map-breadcrumb" id="mapBreadcrumb" hidden></div>
        <aside class="map-poi-drawer is-hidden" id="mapPoiDrawer"></aside>
      </div>
    `;
    root.addEventListener("click", onShellClick);
    root.addEventListener("keydown", event => {
      if (event.key === "Escape" && drawerOpen && !event.defaultPrevented) {
        drawerOpen = false;
        renderDrawer();
      }
    });
  }

  function fullBounds() {
    const { W, H } = meta();
    const { pxToLL } = proj();
    return L.latLngBounds(pxToLL(0, H), pxToLL(W, 0));
  }

  function l2Bounds() {
    const { pxToLL } = proj();
    return L.latLngBounds(pxToLL(0, SUB_H), pxToLL(SUB_W, 0));
  }


  /* =========================================================
   * Map zoom limits, zoom bar, and place-name LOD + overlap culling
   * ========================================================= */
  const MapZoomBar = L.Control.extend({
    options: { position: "bottomleft" },
    onAdd: function () {
      const box = L.DomUtil.create("div", "map-zoom-bar");
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", "地图缩放");
      box.innerHTML =
        '<button type="button" class="map-zoom-btn" data-zoom="in" title="放大（滚轮向上 / 双击 / +）" aria-label="放大">+</button>' +
        '<button type="button" class="map-zoom-btn" data-zoom="out" title="缩小（滚轮向下 / −）" aria-label="缩小">−</button>' +
        '<button type="button" class="map-zoom-btn map-zoom-home" data-zoom="home" title="居中：回到当前所在据点" aria-label="居中">◎</button>';
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.disableScrollPropagation(box);
      L.DomEvent.on(box, "dblclick", L.DomEvent.stopPropagation);
      box.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-zoom]");
        if (!btn || !map) return;
        const act = btn.dataset.zoom;
        if (act === "in") map.zoomIn(0.5);
        else if (act === "out") map.zoomOut(0.5);
        else recenterMap();
      });
      return box;
    },
  });

  // 足迹迷雾接管防看穿后，放宽真实界最远视距（全图铺满基准 + 0.5 档），可舒展俯瞰两三个大区与周边云海
  const LOCAL_ZOOM_BOOST = 0.5;

  function focusCurrentPoi(animate) {
    if (!map || viewMode !== "real") return;
    const s = state();
    const cur = poiById(s.currentPoiId) || poiById("poi_shaolin") || realPois()[0];
    const targetZoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom() + 0.15, map.getZoom()));
    if (cur) {
      map.setView(proj().pxToLL(cur.x, cur.y), targetZoom, { animate: Boolean(animate) });
    } else {
      map.setView(fullBounds().getCenter(), map.getMinZoom() + 0.15, { animate: Boolean(animate) });
    }
  }

  function recenterMap() {
    if (!map) return;
    if (viewMode === "L2") {
      const b = l2Bounds();
      map.setView(b.getCenter(), l2ZoomRange().initial, { animate: true });
    } else {
      const s = state();
      const cur = poiById(s.currentPoiId) || poiById("poi_shaolin") || realPois()[0];
      const z = Math.min(map.getMaxZoom(), map.getMinZoom() + 0.15);
      if (cur) map.setView(proj().pxToLL(cur.x, cur.y), z, { animate: true });
      else map.setView(fullBounds().getCenter(), z, { animate: true });
    }
  }

  const REAL_MAX_ZOOM = 5.4;
  const L2_DEFAULT_NATIVE = { w: 1152, h: 864 };
  const l2NativeSizes = new Map();
  const L2_LIVING_SPRITES = {
    yi: "../assets/v6_bespoke/sprites/bespoke_l2_gl_market.png",
    shi: "../assets/v6_bespoke/sprites/bespoke_l2_yd_tavern.png",
    zhu: "../assets/v6_bespoke/sprites/bespoke_poi_sw_shaohuashan_inn.png",
    xing: "../assets/v3/sprites/prop_road_teahouse.png"
  };

  function l2NativeSize() {
    const im = interiorOf(selectedPoiId);
    return (im && l2NativeSizes.get(im.image)) || L2_DEFAULT_NATIVE;
  }

  // Calculate independently: Leaflet's getBoundsZoom clamps to the previous view's limits.
  function l2ZoomRange() {
    const size = map.getSize();
    const { SCALE_FACTOR } = proj();
    const snap = map.options.zoomSnap || 0.05;
    const clean = z => Number(z.toFixed(4));
    const floor = z => clean(Math.floor(z / snap + 1e-9) * snap);
    const ceil = z => clean(Math.ceil(z / snap - 1e-9) * snap);
    const native = l2NativeSize();
    const baseW = SUB_W * SCALE_FACTOR;
    const baseH = SUB_H * SCALE_FACTOR;
    const nativeZoom = Math.min(Math.log2(native.w / baseW), Math.log2(native.h / baseH));
    const fit = floor(Math.min(
      Math.log2(Math.max(120, size.x - 56) / baseW),
      Math.log2(Math.max(120, size.y - 56) / baseH)
    ));
    const badge = ceil(Math.log2(640 / baseW));
    const max = Math.min(REAL_MAX_ZOOM, floor(nativeZoom + Math.log2(1.35)));
    const initial = Math.min(max, Math.max(badge, Math.min(fit, floor(nativeZoom))));
    // A small step farther out retains full-city context without crowding the badges.
    const min = Math.max(Math.min(initial, badge), clean(initial - 0.1));
    return { min, initial, max, fit };
  }

  function stopMapTransition() {
    // Finish pending Leaflet animations before changing view limits; map.stop() starts a new animated zoom.
    if (map._animatingZoom && typeof map._onZoomTransitionEnd === "function") map._onZoomTransitionEnd();
    if (typeof map._stop === "function") map._stop();
  }

  function applyZoomLimits(min, max) {
    if (map.getMinZoom() === min && map.getMaxZoom() === max) return;
    // Apply limit changes immediately so deferred animations cannot overwrite the new view.
    const animated = map._zoomAnimated;
    map._zoomAnimated = false;
    try {
      if (min <= map.getMinZoom()) {
        if (map.getMinZoom() !== min) map.setMinZoom(min);
        if (map.getMaxZoom() !== max) map.setMaxZoom(max);
      } else {
        if (map.getMaxZoom() !== max) map.setMaxZoom(max);
        if (map.getMinZoom() !== min) map.setMinZoom(min);
      }
    } finally {
      map._zoomAnimated = animated;
    }
  }

  /* 真实界 minZoom = max(全图铺满基准 + 0.5 档, 竖屏 coverFit)，既保留舆图尺度感，也不缩到露出界外白边。 */
  function syncZoomLimits() {
    if (!map) return;
    const size = map.getSize();
    if (!size.x || !size.y) return;
    let bounds;
    let fit;
    let fullFit;
    let coverFit = null;
    if (viewMode === "L2") {
      bounds = l2Bounds();
      const range = l2ZoomRange();
      const wasOverview = map.__l2InitialZoom != null && Math.abs(map.getZoom() - map.__l2InitialZoom) < 1e-6;
      applyZoomLimits(range.min, range.max);
      map.setMaxBounds(bounds.pad(0.04));
      if (wasOverview && map.__l2InitialZoom !== range.initial) {
        map.setView(bounds.getCenter(), range.initial, { animate: false });
      } else if (map.getZoom() < range.min - 1e-6) {
        map.setZoom(range.min, { animate: false });
      } else if (map.getZoom() > range.max + 1e-6) {
        map.setZoom(range.max, { animate: false });
      }
      map.__l2InitialZoom = range.initial;
      map.__fitZoom = range.min;
      map.__fullFitZoom = Math.round(range.fit * 1000) / 1000;
      return;
    } else {
      bounds = fullBounds();
      map.__l2InitialZoom = null;
      if (map.getMaxZoom() !== REAL_MAX_ZOOM) {
        applyZoomLimits(Math.min(map.getMinZoom(), REAL_MAX_ZOOM), REAL_MAX_ZOOM);
        map.__restoringRealZoom = true;
      }
      const { W, H } = meta();
      const { SCALE_FACTOR } = proj();
      const availW = Math.max(120, size.x - 36);
      const availH = Math.max(120, size.y - 36);
      const fitW = Math.log2(availW / (W * SCALE_FACTOR));
      const fitH = Math.log2(availH / (H * SCALE_FACTOR));
      fullFit = Math.min(fitW, fitH);
      // 覆盖约束：竖屏等窄高视口下，最小缩放不得低于「铺满整个视口高度/宽度」所需级别，防止上下露白边
      coverFit = Math.max(Math.log2(size.x / (W * SCALE_FACTOR)), Math.log2(size.y / (H * SCALE_FACTOR)));
      fit = Math.min(map.getMaxZoom() - 0.65, Math.max(fullFit + LOCAL_ZOOM_BOOST, coverFit));
    }
    const snap = map.options.zoomSnap || 1;
    fit = Math.round(fit / snap) * snap;
    // 覆盖级别向上取整到 zoomSnap，避免四舍五入向下后重新露出白边
    if (coverFit != null && fit < coverFit - 1e-9) fit = Math.ceil(coverFit / snap - 1e-9) * snap;
    if (map.__restoringRealZoom) {
      map.__restoringRealZoom = false;
      applyZoomLimits(fit, REAL_MAX_ZOOM);
    } else {
      map.setMinZoom(fit);
    }
    // 真实界边界不外扩：原先 pad(0.04) 允许拖到边缘时露出界外空白（竖屏最小缩放下尤为明显）
    map.setMaxBounds(viewMode === "L2" ? bounds.pad(0.04) : bounds);
    if (map.getZoom() < fit - 1e-6) map.setZoom(fit, { animate: false });
    map.__fitZoom = fit;
    map.__fullFitZoom = Math.round(fullFit * 1000) / 1000;
  }

  function syncZoomDataset() {
    if (!map || !root) return;
    const host = root.querySelector("#gameMap");
    if (!host) return;
    host.dataset.zoom = String(Math.round(map.getZoom() * 1000) / 1000);
    host.dataset.minZoom = String(Math.round(map.getMinZoom() * 1000) / 1000);
    host.dataset.fullFitZoom = String(map.__fullFitZoom != null ? map.__fullFitZoom : "");
    host.dataset.maxZoom = String(map.getMaxZoom());
  }

  function labelTierOf(p, questPoi) {
    const s = state();
    if (p.id === s.currentPoiId || p.id === questPoi || p.isPlayerTown) return 0;
    const hasL2 = !!(p.has_interior && interiorOf(p.id));
    if (hasL2 || (p.tier || 2) === 1) return 1;
    let townTier = null;
    try {
      const gt = window.GameTowns;
      const info = gt && gt.getTown ? gt.getTown(p.id, s) : null;
      townTier = info && info.tier;
    } catch (_) { townTier = null; }
    if (townTier === "wild_menu") return 3;
    if (townTier === "town_page" || townTier === "l2") return 2;
    if (["city", "imperial_city", "sect", "clan", "port", "pass"].includes(p.category)) return 2;
    return 3;
  }

  let labelRaf = 0;
  function scheduleLabelLayout() {
    if (labelRaf) return;
    labelRaf = window.requestAnimationFrame(() => {
      labelRaf = 0;
      layoutPoiLabels();
    });
  }

  function rectsOverlap(a, b, pad) {
    return !(a.right + pad <= b.left || b.right + pad <= a.left || a.bottom + pad <= b.top || b.bottom + pad <= a.top);
  }

  function layoutPoiLabels() {
    if (!map || !root || viewMode !== "real") return;
    const host = root.querySelector("#gameMap");
    if (!host) return;
    const markers = host.querySelectorAll(".leaflet-marker-icon[data-label-tier]");
    const markerCount = markers.length;
    if (!markerCount) return;
    const fit = typeof map.__fitZoom === "number" ? map.__fitZoom : map.getMinZoom();
    const rel = map.getZoom() - fit;
    // 方案 A 局部视野下 LOD 区间：远景 Tier 0/1，中景加 Tier 2，近景全开，同时做 3px 碰撞避让；未揭开云雾区隐藏次要地名
    const maxTier = rel < 0.30 ? 1 : rel < 0.70 ? 2 : 3;
    const nextBand = maxTier === 1 ? "far" : maxTier === 2 ? "mid" : "near";

    // Pass 1 (Pure READ): 一次性读取所有几何，零写入，彻底杜绝循环内强制同步回流（Layout Thrashing）
    const view = host.getBoundingClientRect();
    const items = [];
    const knownDots = [];
    for (let idx = 0; idx < markerCount; idx++) {
      const el = markers[idx];
      const dot = el.querySelector(".game-poi-known-dot");
      if (dot) knownDots.push({ el, rect: dot.getBoundingClientRect() });
      const label = el.querySelector(".game-poi-label");
      if (!label) continue;
      const fogState = el.dataset.fogState || "";
      const tier = Number(el.dataset.labelTier || 3);
      const raw = label.getBoundingClientRect();
      const ox = label.__ox || 0;
      const oy = label.__oy || 0;
      items.push({
        el, label, tier, idx,
        fogState,
        fogged: el.dataset.fogged === "1",
        knownOrder: Number(isKnownFogState(fogState)),
        ox, oy,
        rect: {
          left: raw.left - ox,
          right: raw.right - ox,
          top: raw.top - oy,
          bottom: raw.bottom - oy,
          width: raw.width,
          height: raw.height
        }
      });
    }

    // Pass 2 (Pure JS Math): 零 DOM 读写，纯内存计算 LOD、视口剔除与碰撞偏移
    items.sort((a, b) => (a.tier - b.tier) || (a.knownOrder - b.knownOrder) || (a.idx - b.idx));
    const placed = [];
    const decisions = new Array(items.length);
    let shown = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const knownLabel = it.fogState === "landmark" || it.fogState === "charted" || it.fogState === "frontier";
      if ((!knownLabel && it.fogged && it.tier >= 2) || (!knownLabel && it.tier > maxTier && it.tier !== 0)) {
        decisions[i] = { el: it.el, label: it.label, lod: true, culled: false, dx: 0, dy: 0, ox: it.ox, oy: it.oy };
        continue;
      }
      let r = it.rect;
      const inView = r.right > view.left && r.left < view.right && r.bottom > view.top && r.top < view.bottom;
      if (!inView) {
        decisions[i] = { el: it.el, label: it.label, lod: false, culled: false, dx: 0, dy: 0, ox: it.ox, oy: it.oy };
        continue;
      }
      let hit = false;
      let obstacles = placed;
      if (knownLabel) {
        obstacles = placed.slice();
        for (let k = 0; k < knownDots.length; k++) {
          if (knownDots[k].el !== it.el) obstacles.push(knownDots[k].rect);
        }
        for (let k = 0; k < obstacles.length; k++) {
          if (rectsOverlap(r, obstacles[k], 2)) { hit = true; break; }
        }
      } else {
        for (let k = 0; k < placed.length; k++) {
          if (rectsOverlap(r, placed[k], 3)) { hit = true; break; }
        }
      }
      let dxOut = 0;
      let dyOut = 0;
      if (hit) {
        const h = r.height + 3;
        const side = r.width / 2 + 16;
        const mid = -(r.height / 2 + 13);
        const offsets = [[0, -(h + 24)], [side, mid], [-side, mid], [0, h - 1],
          [side, 0], [-side, 0], [r.width * 0.3, 0], [-r.width * 0.3, 0],
          [r.width * 0.3, -(h + 24)], [-r.width * 0.3, -(h + 24)],
          [0, -(2 * h + 22)], [0, 2 * h - 2]];
        let best = null;
        for (let o = 0; o < offsets.length; o++) {
          const dx = offsets[o][0];
          const dy = offsets[o][1];
          const c = { left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy };
          if (c.left < view.left || c.right > view.right || c.top < view.top || c.bottom > view.bottom) continue;
          let overlap = 0;
          for (let k = 0; k < obstacles.length; k++) {
            const q = obstacles[k];
            const w = Math.min(c.right, q.right) - Math.max(c.left, q.left);
            const hh = Math.min(c.bottom, q.bottom) - Math.max(c.top, q.top);
            if (w > 0 && hh > 0) overlap += w * hh;
          }
          if (!best || overlap < best.overlap) best = { dx, dy, c, overlap };
          if (overlap === 0) {
            let nearHit = false;
            for (let k = 0; k < obstacles.length; k++) {
              if (rectsOverlap(c, obstacles[k], 2)) { nearHit = true; break; }
            }
            if (!nearHit) { best.overlap = 0; break; }
          }
        }
        if (best) {
          dxOut = Math.round(best.dx);
          dyOut = Math.round(best.dy);
          r = best.c;
        }
        hit = !knownLabel && it.tier !== 0 && best !== null && best.overlap > 0;
      }
      if (hit) {
        decisions[i] = { el: it.el, label: it.label, lod: false, culled: true, dx: 0, dy: 0, ox: it.ox, oy: it.oy };
        continue;
      }
      placed.push(r);
      shown += 1;
      decisions[i] = { el: it.el, label: it.label, lod: false, culled: false, dx: dxOut, dy: dyOut, ox: it.ox, oy: it.oy };
    }

    // Pass 3 (Pure Diff-Only WRITE): 只写真正发生变化的属性，最大限度减少 RecalcStyle
    if (host.dataset.labelBand !== nextBand) host.dataset.labelBand = nextBand;
    const shownStr = String(shown);
    if (host.dataset.visibleLabels !== shownStr) host.dataset.visibleLabels = shownStr;
    for (let i = 0; i < decisions.length; i++) {
      const d = decisions[i];
      const cl = d.el.classList;
      if (cl.contains("is-label-lod") !== d.lod) cl.toggle("is-label-lod", d.lod);
      if (cl.contains("is-label-culled") !== d.culled) cl.toggle("is-label-culled", d.culled);
      if (d.dx !== d.ox || d.dy !== d.oy) {
        if (d.dx === 0 && d.dy === 0) d.label.style.removeProperty("transform");
        else d.label.style.setProperty("transform", "translate(" + d.dx + "px," + d.dy + "px)", "important");
        d.label.__ox = d.dx;
        d.label.__oy = d.dy;
      }
    }
  }

  function ensureMap() {
    if (map || typeof L === "undefined") return;
    map = L.map("gameMap", {
      crs: L.CRS.Simple,
      minZoom: 0,
      maxZoom: 5.4,
      zoomSnap: 0.05,
      zoomDelta: 0.35,
      wheelPxPerZoomLevel: 90,
      attributionControl: false,
      zoomControl: false,
      scrollWheelZoom: true,
      // 触控板双指捏合到 min/max 边界时不再越界回弹，根治「卡缩放一抖一抖」
      bounceAtZoomLimits: false,
      doubleClickZoom: true,
      keyboard: true,
      touchZoom: true,
      maxBoundsViscosity: 1.0,
    });
    new MapZoomBar().addTo(map);
    // 键盘 +/-：Leaflet 只在地图容器获得焦点时响应；点过缩放钮或 HUD 后焦点不在地图上，这里在大地图场景激活时统一接管
    document.addEventListener("keydown", (ev) => {
      if (!map || !root || !root.classList.contains("is-active")) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.defaultPrevented) return;
      const t = ev.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (t === map.getContainer()) return;
      if (document.querySelector("dialog[open]") || document.querySelector(".title-screen.is-open")) return;
      const modal = document.getElementById("eventModal");
      if (modal && modal.getAttribute("aria-hidden") === "false") return;
      if (ev.key === "+" || ev.key === "=") { ev.preventDefault(); map.zoomIn(); }
      else if (ev.key === "-" || ev.key === "_") { ev.preventDefault(); map.zoomOut(); }
    });
    map.on("zoomend moveend viewreset resize", scheduleLabelLayout);
    map.on("movestart zoomstart move zoom", () => {
      motionUntil = performance.now() + 250;
      if (performance.now() - lastMotionNotice > 100) {
        lastMotionNotice = performance.now();
        window.GameHDAssets?.pauseInflight();
      }
    });
    map.on("moveend zoomend", () => {
      motionUntil = Math.min(motionUntil, Math.max(travelUntil, performance.now() + 80));
    });
    map.on("zoomend", syncZoomDataset);
    window.addEventListener("resize", () => {
      if (!map) return;
      window.setTimeout(() => {
        map.invalidateSize();
        syncZoomLimits();
        scheduleLabelLayout();
      }, 60);
    });
    overlayLayer = L.layerGroup().addTo(map);
    routeLayer = L.layerGroup().addTo(map);
    poiLayer = L.layerGroup().addTo(map);
    fogLayer = L.layerGroup().addTo(map);
    l2Layer = L.layerGroup().addTo(map);
    foeLayer = L.layerGroup().addTo(map);
    fittedReal = true;
    syncZoomLimits();
    const initPoi = poiById(state().currentPoiId) || poiById("poi_shaolin") || realPois()[0];
    const initZoom = Math.min(map.getMaxZoom(), map.getMinZoom() + 0.15);
    map.setView(initPoi ? proj().pxToLL(initPoi.x, initPoi.y) : fullBounds().getCenter(), initZoom, { animate: false });
    drawRealWorld();
    syncZoomDataset();
    scheduleLabelLayout();
  }

  function clearPlayLayers(opts) {
    if (overlayLayer) overlayLayer.clearLayers();
    if (routeLayer) routeLayer.clearLayers();
    if (poiLayer) poiLayer.clearLayers();
    // 真实界重绘时保留已挂载的云雾 SVG，避免销毁重建打断 0.9s 渐隐过渡
    if (fogLayer && !(opts && opts.keepFog)) fogLayer.clearLayers();
    if (l2Layer) l2Layer.clearLayers();
    if (foeLayer) foeLayer.clearLayers();
  }

  /* =========================================================
   * World Map Parity: Scheme A Gold Astrolabe Frame, Zone Calligraphy & 3 Plane Portals
   * ========================================================= */
  const PLANE_PORTALS = [
    {
      id: "heaven",
      name: "九重天",
      sub: "天界 · 凌霄玉虚",
      medallion: "../assets/v6_bespoke/portals/portal_heaven_medallion.png",
      requiredRealmIdx: 3,
      requiredRealmName: "法身",
      lore: "九重天乃上古天庭旧址，凌霄宝殿与三十三天残界悬于星海之上。非「法身」境凝聚法相、足以横渡虚空罡风者，贸然踏入必为天威所噬。",
      pos: (W, H) => [W * 0.06, H * 0.08]
    },
    {
      id: "cosmos",
      name: "诸天星海",
      sub: "十八小世界",
      medallion: "../assets/v6_bespoke/portals/portal_cosmos_medallion.png",
      requiredRealmIdx: 1,
      requiredRealmName: "开窍",
      lore: "诸天万界散落于无垠星海，唯凭六道轮回光柱敕令或「开窍」以上大修破界而入。可通过右下「六道轮回」光柱接取诸天小世界任务。",
      pos: (W, H) => [W * 0.85, H * 0.21]
    },
    {
      id: "underworld",
      name: "九幽地府",
      sub: "幽冥 · 生死轮回",
      medallion: "../assets/v6_bespoke/portals/portal_underworld_medallion.png",
      requiredRealmIdx: 2,
      requiredRealmName: "外景",
      lore: "九幽裂隙沉沦于真实界极渊之下，黄泉奈何、酆都鬼城与生死簿残韵皆藏于此。须臻「外景」交感天地，方能抵御九幽阴煞侵蚀。",
      pos: (W, H) => [W * 0.50, H * 0.95]
    }
  ];


  /* 诸天星海入口：复刻舆图原版「浑天仪轨·星海透镜」古铜齿轮 + 刻度星环边框（只读参照 web/app.js，不改舆图） */
  function buildCosmosBezelSvg() {
    const gearTeeth = [];
    for (let i = 0; i < 40; i++) {
      const deg = i * 9;
      gearTeeth.push('<rect x="117.6" y="4" width="4.8" height="' + (i % 5 === 0 ? 11 : 7) + '" rx="0.8" transform="rotate(' + deg + ' 120 120)" fill="' + (i % 5 === 0 ? "#e6be72" : "#9c7440") + '" stroke="#2c1d10" stroke-width="0.6"/>');
    }
    const ticks = [];
    for (let i = 0; i < 72; i++) {
      const deg = i * 5;
      const major = i % 6 === 0;
      ticks.push('<line x1="120" y1="' + (major ? 22 : 25) + '" x2="120" y2="30" transform="rotate(' + deg + ' 120 120)" stroke="' + (major ? "#9fd0ff" : "#d8b068") + '" stroke-width="' + (major ? 1.8 : 0.9) + '" opacity="' + (major ? 0.95 : 0.65) + '"/>');
    }
    return '<svg class="game-portal-bezel bezel-cosmos" viewBox="0 0 240 240" aria-hidden="true">' +
      '<defs><linearGradient id="gameBcBronze" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#f0cb82"/><stop offset="40%" stop-color="#9b6e35"/><stop offset="78%" stop-color="#5b3e1d"/><stop offset="100%" stop-color="#d2a458"/>' +
      '</linearGradient></defs>' +
      '<g class="astro-outer">' + gearTeeth.join("") +
      '<circle cx="120" cy="120" r="103" fill="none" stroke="url(#gameBcBronze)" stroke-width="8"/>' +
      '<circle cx="120" cy="120" r="107" fill="none" stroke="#f5dc9f" stroke-width="1.2" opacity="0.85"/>' +
      '<circle cx="120" cy="120" r="99" fill="none" stroke="#2d1f12" stroke-width="1.6"/></g>' +
      '<g class="astro-mid">' +
      '<circle cx="120" cy="120" r="94" fill="none" stroke="#182238" stroke-opacity="0.78" stroke-width="10"/>' +
      '<circle cx="120" cy="120" r="98" fill="none" stroke="url(#gameBcBronze)" stroke-width="1.5"/>' +
      '<circle cx="120" cy="120" r="89" fill="none" stroke="#85c1ff" stroke-width="1.2" stroke-dasharray="6 4 2 4" opacity="0.85"/>' +
      ticks.join("") + '</g>' +
      '<g class="astro-inner" fill="none">' +
      '<ellipse cx="120" cy="120" rx="82" ry="30" transform="rotate(28 120 120)" stroke="#8ec8ff" stroke-width="1" stroke-dasharray="5 5" opacity="0.62"/>' +
      '<ellipse cx="120" cy="120" rx="82" ry="30" transform="rotate(-34 120 120)" stroke="#d9b468" stroke-width="1" opacity="0.52"/>' +
      '<circle cx="120" cy="120" r="81" stroke="url(#gameBcBronze)" stroke-width="2" stroke-dasharray="16 8"/></g>' +
      '<g class="astro-static">' +
      '<polygon points="120,0 126,18 120,14 114,18" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>' +
      '<polygon points="120,240 126,222 120,226 114,222" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>' +
      '<polygon points="0,120 18,126 14,120 18,114" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>' +
      '<polygon points="240,120 222,126 226,120 222,114" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>' +
      '<circle cx="48" cy="48" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/>' +
      '<circle cx="192" cy="48" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/>' +
      '<circle cx="48" cy="192" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/>' +
      '<circle cx="192" cy="192" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/></g>' +
      '</svg>';
  }

  function buildGameAstrolabeFrameSvg(W, H) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("xmlns", ns);
    svg.setAttribute("viewBox", "-44 -44 " + (W + 88) + " " + (H + 88));
    svg.setAttribute("preserveAspectRatio", "none");
    let ticks = "";
    for (let x = 200; x < W; x += 200) {
      const major = x % 600 === 0;
      const len = major ? 18 : 10;
      const sw = major ? 2.4 : 1.4;
      ticks += '<line x1="' + x + '" y1="-16" x2="' + x + '" y2="' + (-16 + len) + '" stroke="#c9a35a" stroke-width="' + sw + '" opacity="0.65"/>';
      ticks += '<line x1="' + x + '" y1="' + (H + 16) + '" x2="' + x + '" y2="' + (H + 16 - len) + '" stroke="#c9a35a" stroke-width="' + sw + '" opacity="0.65"/>';
    }
    for (let y = 200; y < H; y += 200) {
      const major = y % 600 === 0;
      const len = major ? 18 : 10;
      const sw = major ? 2.4 : 1.4;
      ticks += '<line x1="-16" y1="' + y + '" x2="' + (-16 + len) + '" y2="' + y + '" stroke="#c9a35a" stroke-width="' + sw + '" opacity="0.65"/>';
      ticks += '<line x1="' + (W + 16) + '" y1="' + y + '" x2="' + (W + 16 - len) + '" y2="' + y + '" stroke="#c9a35a" stroke-width="' + sw + '" opacity="0.65"/>';
    }
    const corner = (tx, ty, sx, sy) =>
      '<g transform="translate(' + tx + ',' + ty + ') scale(' + sx + ',' + sy + ')">' +
      '<path d="M -28,-28 L 130,-28 L 116,-8 L -8,-8 L -8,116 L -28,130 Z" fill="#181c1a" stroke="#c9a35a" stroke-width="3"/>' +
      '<path d="M -14,-14 L 84,-14 L 74,-4 L -4,-4 L -4,74 L -14,84 Z" fill="none" stroke="#9e8048" stroke-width="1.6" opacity="0.85"/>' +
      '<circle cx="-12" cy="-12" r="9" fill="#222a26" stroke="#d8b979" stroke-width="2"/>' +
      '</g>';
    svg.innerHTML =
      '<rect x="-24" y="-24" width="' + (W + 48) + '" height="' + (H + 48) + '" fill="none" stroke="#181c1a" stroke-width="34"/>' +
      '<rect x="-36" y="-36" width="' + (W + 72) + '" height="' + (H + 72) + '" fill="none" stroke="#c9a35a" stroke-width="2.6" opacity="0.82"/>' +
      '<rect x="-8" y="-8" width="' + (W + 16) + '" height="' + (H + 16) + '" fill="none" stroke="#9e8048" stroke-width="2" opacity="0.72"/>' +
      '<rect x="6" y="6" width="' + (W - 12) + '" height="' + (H - 12) + '" fill="none" stroke="#c9a35a" stroke-width="1.2" stroke-dasharray="14 10" opacity="0.38"/>' +
      ticks +
      corner(0, 0, 1, 1) + corner(W, 0, -1, 1) + corner(0, H, 1, -1) + corner(W, H, -1, -1);
    return svg;
  }

  const PLANE_ART = {
    heaven: "../assets/v4/planes/plane_heaven.jpg",
    underworld: "../assets/v4/planes/plane_underworld.jpg",
    cosmos: "../assets/v4/planes/plane_multiverse_cosmos.jpg"
  };

  function openPlanePortalModal(portal) {
    const s = state();
    const realms = window.GameState?.REALMS || [];
    const curIdx = Number(s.realmIndex || 0);
    const curRealmName = realms[curIdx]?.name || "蓄气";
    const unlocked = curIdx >= portal.requiredRealmIdx;
    const planeArt = PLANE_ART[portal.id];
    const planeUrl = planeArt && window.GameHDAssets ? window.GameHDAssets.resolve(planeArt) : planeArt;
    const body =
      (planeUrl ? '<img class="plane-portal-art" src="' + esc(planeUrl) + '" alt="' + esc(portal.name) + '" />' : "") +
      "<p>" + esc(portal.lore) + "</p>" +
      '<p class="party-card-sub">当前境界：<strong>' + esc(curRealmName) + '</strong> · 破界门槛：<strong>' + esc(portal.requiredRealmName) + '</strong>（' + (unlocked ? "已达门槛" : "尚未圆满") + '）</p>';
    const choices = [];
    if (portal.id === "cosmos") {
      choices.push({
        label: "前往六道轮回光柱 · 接取诸天小世界敕令",
        icon: "portal",
        tag: "六道小世界",
        onClick() {
          window.GameHUD.closeEventModal();
          window.GameRouter.go("hub");
        }
      });
    }
    choices.push({
      label: "查览「" + portal.name + "」风物典故",
      icon: "scroll",
      tag: "界域纪略",
      onClick() {
        const regList = (DATA().regions || []).filter(r => r.plane === portal.id);
        const listHtml = regList.length
          ? '<ul class="service-stock">' + regList.slice(0, 6).map(r =>
              '<li><div class="service-item-copy"><strong>' + esc(r.name) + '</strong><small>' + esc((r.summary || r.subtitle || "诸天秘境").slice(0, 68)) + '</small></div></li>'
            ).join("") + '</ul>'
          : "<p>此界域隐于太虚云霭深处，待更高境界方可一窥全貌。</p>";
        window.GameHUD.openEventModal({
          variant: "services",
          badge: "界域纪略 · " + portal.sub,
          title: portal.name + " · 舆图残卷",
          body: "<p>" + esc(portal.lore) + "</p>" + listHtml,
          choices: [{ label: "合上残卷", icon: "back", onClick: () => window.GameHUD.closeEventModal() }]
        });
      }
    });
    if (!unlocked) {
      choices.push({
        label: "前往「功法突破」参悟破境",
        icon: "meditate",
        tag: "需至" + portal.requiredRealmName,
        onClick() {
          window.GameHUD.closeEventModal();
          window.GameRouter.go("codex", { tab: "cultivation" });
        }
      });
    }
    choices.push({ label: "退回真实界舆图", icon: "back", onClick: () => window.GameHUD.closeEventModal() });
    window.GameHUD.openEventModal({
      variant: "services",
      badge: (unlocked ? "界门感应" : "境界未及") + " · " + portal.sub,
      title: portal.name + "界门",
      body,
      choices
    });
  }

  function drawRealWorld() {
    if (!map) return;
    if (viewMode === "L2") stopMapTransition();
    viewMode = "real";
    if (root) root.classList.remove("is-l2-mode");
    window.GameTownView?.close?.();
    clearPlayLayers({ keepFog: true });
    const bounds = fullBounds();
    const { MAX_ZOOM } = meta();
    L.imageOverlay("../assets/v3/terrain/real_world_terrain_v3.jpg?v=703", bounds, { zIndex: 1 }).addTo(overlayLayer);
    L.tileLayer("../assets/tiles_webp/real/{z}/{x}/{y}.webp?v=703", {
      tileSize: 256,
      minZoom: 0,
      maxNativeZoom: MAX_ZOOM,
      maxZoom: 5.4,
      noWrap: true,
      bounds: bounds,
      keepBuffer: 6,
      updateWhenZooming: false,
      zIndex: 2,
    }).addTo(overlayLayer);

    const { pxToLL } = proj();
    const { W, H } = meta();

    // 乾坤仪轨仙金画框 (matte Scheme A champagne-gold border)
    L.svgOverlay(buildGameAstrolabeFrameSvg(W, H), bounds, {
      interactive: false,
      className: "game-astrolabe-frame",
      zIndex: 180
    }).addTo(overlayLayer);

    // Song-style zone calligraphy titles
    (DATA().regions || []).filter(r => r.plane === "real" && Array.isArray(r.zone_polygon) && r.zone_polygon.length >= 3).forEach(r => {
      const polyLL = r.zone_polygon.map(([u, v]) => pxToLL(W * u, H * v));
      L.polygon(polyLL, {
        color: "#6b4d2e", weight: 1.0, opacity: 0.16, dashArray: "6,8", fillOpacity: 0.01, interactive: false
      }).addTo(overlayLayer);
      const cx = polyLL.reduce((acc, a) => acc + a.lat, 0) / polyLL.length;
      const cy = polyLL.reduce((acc, a) => acc + a.lng, 0) / polyLL.length;
      L.marker(L.latLng(cx, cy), {
        interactive: false,
        icon: L.divIcon({
          className: "game-zone-title-wrap",
          html: '<div class="game-zone-calligraphy">' + esc(r.short_name || r.name) + '</div>',
          iconSize: null
        }),
        zIndexOffset: -120
      }).addTo(overlayLayer);
    });

    // 3 Plane Portal Medallions (九重天 / 诸天星海 / 九幽地府)
    PLANE_PORTALS.forEach(portal => {
      const [px, py] = portal.pos(W, H);
      const pm = L.marker(pxToLL(px, py), {
        riseOnHover: true,
        title: portal.name + " · " + portal.sub,
        zIndexOffset: 540,
        icon: L.divIcon({
          className: "game-portal-wrap",
          html: '<div class="game-portal-medallion is-' + portal.id + '" data-portal-id="' + portal.id + '">' +
            (portal.id === "cosmos" ? buildCosmosBezelSvg() : "") +
            (portal.id === "cosmos"
              ? '<div class="game-portal-lens"><img class="game-portal-img" src="' + esc(portal.medallion) + '" alt="' + esc(portal.name) + '" draggable="false" /></div>'
              : '<img class="game-portal-img" src="' + esc(portal.medallion) + '" alt="' + esc(portal.name) + '" draggable="false" />') +
            '<div class="game-portal-ribbon"><strong>' + esc(portal.name) + '</strong><small>' + esc(portal.sub) + '</small></div>' +
            '</div>',
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        })
      }).addTo(poiLayer);
      pm.on("click", e => {
        L.DomEvent.stopPropagation(e);
        window.GameAudio.play("click");
        openPlanePortalModal(portal);
      });
    });
    const fog = computeFogStates();
    const visibleRoadKeys = new Set(fog.roads.map((road) => road.index));
    (DATA().routes || []).forEach((rt, index) => {
      if (!isRealRoute(rt)) return;
      if (!fog.cleared && !visibleRoadKeys.has(index)) return;
      const pts = routePoints(rt);
      if (pts.length < 2) return;
      const st = ROUTE_COLORS[rt.type] || ROUTE_COLORS.imperial_road;
      const line = L.polyline(pts.map(([x, y]) => pxToLL(x, y)), {
        color: st.color,
        weight: st.weight,
        opacity: st.opacity,
        dashArray: st.dash,
      }).addTo(routeLayer);
      const lineEl = line.getElement && line.getElement();
      if (lineEl) {
        lineEl.setAttribute("data-road-from", rt.from);
        lineEl.setAttribute("data-road-to", rt.to);
      }
    });

    renderFootprintFog(W, H, bounds, fog);
    const questPoi = state().activeQuest && state().activeQuest.poiId;
    realPois().forEach((p) => {
      const fogState = fog.states[p.id] || "deep";
      if (fogState === "deep") {
        if (questPoi === p.id && !fog.cleared) addQuestFogBeacon(p, fog);
        return;
      }
      const isKnown = isKnownFogState(fogState);
      const isDirect = fogState === "frontier";
      const isFrontier = isKnown;
      const knownTag = fogState === "landmark" ? "天下名城 · 雾中" : fogState === "charted" ? "舆图已知" : "";
      const hasL2 = !!(p.has_interior && interiorOf(p.id));
      const isQuest = questPoi === p.id;
      const isHere = p.id === state().currentPoiId;
      const isMajor = hasL2 || (p.tier || 2) === 1 || isQuest || isHere || p.id === selectedPoiId;
      const spriteUrl = p.sprite ? esc(p.sprite) : "";
      const baseSz = Math.round(Math.max(36, Math.min(64, (hasL2 ? 52 : 40) * (p.sprite_scale || 1))));
      let html;
      if (isKnown) {
        html = '<div class="game-poi-marker is-frontier is-known is-' + fogState + '"><div class="game-poi-known-dot"></div><div class="game-poi-label is-frontier-label is-known-label">' +
          esc(p.name) + (fogState === "landmark" ? '<span class="game-poi-known-tag">' + knownTag + '</span>' : '') + '</div></div>';
      } else {
        const visualHtml = spriteUrl
          ? "<img class=\"game-poi-sprite\" src=\"" + spriteUrl + "\" alt=\"\" style=\"width:" + baseSz + "px;height:" + baseSz + "px\" loading=\"lazy\" />"
          : (p.isPlayerTown ? "<div class=\"game-poi-dot\">镇</div>" : "<div class=\"game-poi-dot\"></div>");
        const badgeHtml = isQuest
          ? "<span class=\"game-poi-badge is-quest-badge\">敕</span>"
          : isHere
            ? "<span class=\"game-poi-badge is-here-badge\">身</span>"
            : (p.isPlayerTown ? "<span class=\"game-poi-badge is-town-badge\">镇</span>" : "");
        html = "<div class=\"game-poi-marker" + (p.isPlayerTown ? " is-player-town" : "") + (spriteUrl ? " has-sprite" : "") + (hasL2 ? " has-l2" : "") + (isMajor ? " is-major" : " is-minor") + (isQuest ? " is-quest" : "") + (isHere ? " is-here" : "") + "\">" + badgeHtml + visualHtml + "<div class=\"game-poi-label\">" + esc(p.name) + (hasL2 ? "<span class=\"game-poi-l2-tag\">含内城</span>" : "") + "</div></div>";
      }
      const marker = L.marker(pxToLL(p.x, p.y), {
        riseOnHover: true,
        title: isKnown ? p.name + " · " + knownTag : p.name,
        icon: L.divIcon({
          className: "game-poi-icon",
          html: html,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: fogState === "landmark" ? 220 : isFrontier ? 120 : isQuest ? 900 : isHere ? 800 : hasL2 ? 500 : 250,
      }).addTo(poiLayer);
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        window.GameAudio.play("click");
        selectPoi(p.id, true);
      });
      const mel = marker.getElement();
      if (mel) {
        mel.dataset.poiId = p.id;
        mel.dataset.fogState = fogState;
        mel.dataset.fogged = isFrontier ? "1" : "0";
        mel.classList.toggle("is-frontier", isFrontier);
        if ((isFrontier || isDirect) && fogHintIds.has(p.id)) mel.classList.add("is-fog-hint");
        if (isDirect) mel.classList.add("is-direct");
        mel.dataset.labelTier = String(isKnown ? (fogState === "landmark" ? 1 : 1.5) : isDirect ? (isQuest ? 0 : 0.5) : labelTierOf(p, questPoi));
      }
    });
    syncZoomLimits();
    syncZoomDataset();
    scheduleLabelLayout();

    if (window.GameVisibleFoes && foeLayer) {
      window.GameVisibleFoes.renderLayer(map, foeLayer, { viewMode: "real", pxToLL, selectPoi });
    }
    applyFogToVisibleFoes(fog);
    renderChrome();
  }

  function drawL2(poiId) {
    const im = interiorOf(poiId);
    const poi = poiById(poiId);
    if (!im || !map) return;
    viewMode = "L2";
    if (root) root.classList.add("is-l2-mode");
    selectedPoiId = poiId;
    stopMapTransition();
    clearPlayLayers();
    const bounds = l2Bounds();
    const { pxToLL } = proj();
    const hd = window.GameHDAssets;
    const terrain = L.imageOverlay(hd ? hd.resolve(im.image) : im.image, bounds, { zIndex: 1, className: "l2-ground" });
    terrain.on("load", () => {
      if (viewMode !== "L2" || !overlayLayer.hasLayer(terrain)) return;
      const el = terrain.getElement();
      if (!el || !el.naturalWidth || !el.naturalHeight) return;
      const shownSrc = el.getAttribute("src");
      if (hd && !hd.isHD(shownSrc)) hd.remember(im.image, el.naturalWidth, el.naturalHeight);
      const size = hd ? hd.logicalSize(hd.isHD(shownSrc) ? shownSrc : im.image, el.naturalWidth, el.naturalHeight)
        : { w: el.naturalWidth, h: el.naturalHeight };
      const previous = l2NativeSize();
      l2NativeSizes.set(im.image, size);
      if (previous.w !== size.w || previous.h !== size.h) {
        syncZoomLimits();
        syncZoomDataset();
      }
    });
    terrain.addTo(overlayLayer);
    terrain.on("error", () => {
      const el = terrain.getElement();
      const src = el && el.getAttribute("src");
      if (hd && src && hd.isHD(src)) {
        hd.discard(src);
        terrain.setUrl(im.image);
      }
    });
    window.GameLoading?.bindLayer(terrain, im.image);
    drawInteriorPins(poi, im);
    if (window.GameVisibleFoes && foeLayer) {
      window.GameVisibleFoes.renderLayer(map, foeLayer, { viewMode: "L2", poiId, pxToLL, subW: SUB_W, subH: SUB_H, selectPoi });
    }
    map.__l2InitialZoom = null;
    syncZoomLimits();
    map.setView(bounds.getCenter(), l2ZoomRange().initial, { animate: false });
    syncZoomDataset();
    if (state().activeL2Id !== poiId) window.GameState.set({ activeL2Id: poiId });
    renderChrome();
  }

  function drawInteriorPins(poi, interior) {
    l2Layer.clearLayers();
    const { pxToLL } = proj();
    const quest = interiorQuest = state().activeQuest;
    const boss = quest?.poiId === poi.id && window.GameEvents.QUEST_BOSSES[quest.id];
    const services = window.GameServices.getServicesForPoi(poi);
    const svg = window.GameIcons.svg;
    for (const building of interior.buildings || []) {
      const target = quest?.poiId === poi.id && (building.id === boss?.buildingId ||
        building.id === quest.buildingId || (!boss?.buildingId && !quest.buildingId &&
          window.GameEvents.classifyService(poi, building) === "quest_boss"));
      const bossGate = building.id === "sl_cave";
      const arcNode = window.GameArc?.getActiveNodeForBuilding?.(poi.id, building.id) || null;
      const arcTracked = Boolean(arcNode && window.GameArc?.getStatus?.()?.arc?.trackedNodeId === arcNode.id);
      const customBuilding = window.GameServices.hasBuildingInteraction?.(poi, building);
      const service = services.find(item => item.id === window.GameServices.serviceForBuilding(poi, building));
      const interactive = target || Boolean(arcNode) || bossGate || Boolean(customBuilding) || Boolean(service);
      const tier = target || arcNode || bossGate ? "quest" : (customBuilding || service) ? "service" : "scenery";
      const glyph = tier === "quest" ? "sword" : (service?.icon || (customBuilding ? "scroll" : ""));
      const customHint = window.GameServices.buildingHint?.(poi, building);
      const hint = arcNode ? ("主线 · " + arcNode.title) : (target ? "查看敕令" : (customHint || (bossGate ? "探查禁地" : service?.hint)));
      const layerCls = "layer-" + esc(building.layer || "sect");
      const thumbHtml = building.sprite
        ? '<img loading="lazy" decoding="async" src="' + esc(building.sprite) + '" alt="' + esc(building.name) + '" draggable="false" />'
        : (glyph ? svg(glyph) : svg("map"));
      const marker = L.marker(pxToLL(building.u * SUB_W, building.v * SUB_H), {
        interactive, keyboard: interactive, riseOnHover: interactive,
        title: interactive ? building.name + " · " + hint : building.name,
        zIndexOffset: tier === "quest" ? 700 : (customBuilding || service) ? 300 : 120,
        icon: L.divIcon({
          className: "interior-icon" + (interactive ? "" : " is-scenery"),
          html: '<div class="interior-marker ' + layerCls + ' is-' + tier + (arcNode ? ' is-arc-node' : '') + (arcTracked ? ' is-arc-tracked' : '') + '" data-bldg-id="' + esc(building.id) + '">' + (arcNode ? '<span class="l2-arc-pill">主线</span>' : '') +
            '<div class="l2-orb-wrap"><div class="l2-orb">' + thumbHtml + '</div>' +
            (glyph ? '<span class="l2-orb-badge" aria-hidden="true">' + svg(glyph) + '</span>' : '') + '</div>' +
            '<span class="interior-name">' + esc(building.name) + '</span>' +
            (hint ? '<span class="interior-hint" aria-hidden="true">' + esc(hint) + '</span>' : '') + '</div>',
          iconSize: [0, 0], iconAnchor: [0, 0]
        })
      }).addTo(l2Layer);
      if (interactive) {
        marker.getElement().setAttribute("aria-label", building.name + " · " + hint);
        marker.getElement().dataset.bldgId = building.id;
        marker.on("click", () => {
          window.GameAudio.play("click");
          if (arcNode && window.GameArcUI?.openNodeEventModal) window.GameArcUI.openNodeEventModal(arcNode.id);
          else if (target) window.GameEvents.openServiceModal("quest_boss", poi, building);
          else if (window.GameServices.openBuildingInteraction?.(poi, building)) return;
          else if (service && !bossGate) window.GameServices.openService(poi, service.id);
          else openBuildingEvent(interior, building, poi);
        });
        marker.getElement().addEventListener("keydown", event => {
          if (event.code !== "Space") return;
          event.preventDefault();
          marker.fire("click");
        });
      }
    }

    // Custom Living Anchors (衣 / 食 / 住 / 行) — same painted medallions as interior buildings
    const customAnchors = window.GameServices.getCustomAnchors?.(poi.id) || [];
    for (const anchor of customAnchors) {
      const livingSprite = L2_LIVING_SPRITES[anchor.kind] || L2_LIVING_SPRITES.zhu;
      const marker = L.marker(pxToLL(anchor.u * SUB_W, anchor.v * SUB_H), {
        interactive: true, keyboard: true, riseOnHover: true,
        title: anchor.tag + " · " + anchor.name + " · " + anchor.hint,
        zIndexOffset: 520,
        icon: L.divIcon({
          className: "interior-icon is-living-anchor",
          html: '<div class="interior-marker living-orb-marker is-' + esc(anchor.kind) + '" data-living-id="' + esc(anchor.id) + '">' +
            '<div class="l2-orb-wrap"><div class="l2-orb"><img loading="lazy" decoding="async" src="' + esc(livingSprite) + '" alt="' + esc(anchor.name) + '" draggable="false" /></div>' +
            '<span class="l2-orb-badge living-orb-tag" aria-hidden="true">' + esc(anchor.tag) + '</span></div>' +
            '<span class="interior-name">' + esc(anchor.name) + '</span>' +
            (anchor.hint ? '<span class="interior-hint" aria-hidden="true">' + esc(anchor.hint) + '</span>' : '') + '</div>',
          iconSize: [0, 0], iconAnchor: [0, 0]
        })
      }).addTo(l2Layer);
      marker.getElement().setAttribute("aria-label", anchor.tag + " · " + anchor.name + " · " + anchor.hint);
      marker.getElement().dataset.livingId = anchor.id;
      marker.on("click", () => {
        window.GameAudio.play("click");
        window.GameServices.openCustomAnchor(poi, anchor);
      });
      marker.getElement().addEventListener("keydown", event => {
        if (event.code !== "Space") return;
        event.preventDefault();
        marker.fire("click");
      });
    }
  }

  function cleanDescription(value) {
    return String(value || "")
      .replace(/[（(]\s*双击步入\s*L[2][^）)]*[）)]|双击步入\s*L[2][^。；，）)]*内图/gi, "")
      .replace(/L[2]\s*建筑群内图|L[2]\s*内图/gi, "内城")
      .replace(/[（(]\s*\d+\s*次\s*\/\s*\d+\s*章\s*[）)]/g, "")
      .replace(/L[2]|P[O]I|\u592a\u543e|D[e]mo|Sl[i]ce/gi, "")
      .trim();
  }

  function resolveCanonResidents(poi) {
    if (!poi) return [];
    if (poi.id === "poi_shaolin") return ["空闻", "玄悲", "真慧", "真明", "真永"];
    const banned = /阿难|阿弥陀佛|元始天尊|魔佛|天帝|灵宝天尊|道德天尊|六道轮回之主|菩提古佛|妖皇|妖圣|陆压|东皇|伏皇|金皇|昊天/;
    const schools = { poi_xijiange: "洗剑阁", poi_huanhua: "浣花剑派" };
    const factionCorrections = { 苏无名: "洗剑阁", 戚夏: "大江帮" };
    const factions = (value) => String(value || "").split(/[／/、·]/).map(v => v.trim()).filter(Boolean);
    const local = factions(schools[poi.id] || poi.faction || poi.name);
    const names = new Set();
    for (const ch of window.WIKI_DATA?.characters || []) {
      if (!ch.name || banned.test(ch.name) || !factions(factionCorrections[ch.name] || ch.faction).some(f => local.includes(f))) continue;
      const key = /^(孟奇|苏孟|真定)$/.test(ch.name) ? "孟奇" : ch.name;
      names.add(key);
      if (names.size >= 6) break;
    }
    return Array.from(names);
  }

  function figureChips(names) {
    const list = Array.isArray(names) ? names.slice(0, 8) : [];
    if (!list.length) return `<span class="party-card-sub">暂无具名人物</span>`;
    return list.map((name) => {
      const ch = findCharByName(name);
      const src = ch ? portraitOf(ch) : (window.GameState ? window.GameState.getPortraitUrl(null) : "");
      return `<span class="fig-chip"><img src="${esc(src)}" alt="${esc(name)}" /><span>${esc(name)}</span></span>`;
    }).join("");
  }

  function renderDrawer() {
    const el = document.getElementById("mapPoiDrawer");
    if (!el) return;
    const poi = poiById(selectedPoiId);
    if (!drawerOpen || !poi || viewMode === "L2") {
      el.classList.add("is-hidden");
      return;
    }
    el.classList.remove("is-hidden");
    const s = state();
    const drawerFog = fogStateOf(poi.id);
    if (isKnownFogState(drawerFog)) {
      renderKnownFogDrawer(el, poi, s, drawerFog);
      return;
    }
    if (drawerFog === "frontier") {
      renderFrontierDrawer(el, poi, s);
      return;
    }
    if (drawerFog === "deep") {
      el.classList.add("is-hidden");
      el.innerHTML = "";
      return;
    }
    const here = s.currentPoiId === poi.id;
    const hasL2 = !!interiorOf(poi.id);
    const gt = window.GameTowns;
    if (gt && !gt.isLoaded()) gt.ensureLoaded().then(() => renderDrawer());
    const townInfo = gt && gt.isLoaded() ? gt.getTown(poi.id, s) : null;
    const hasTownPage = Boolean(!hasL2 && townInfo && townInfo.tier === "town_page");
    const isWildPoi = Boolean(!hasL2 && townInfo && townInfo.tier === "wild_menu");
    const services = window.GameServices.getServicesForPoi(poi);
    const trip = here ? null : estimateTravel(s.currentPoiId, poi.id);
    const travelLabel = here ? "已在此地" : "启程前往";
    el.innerHTML = `
      <div class="panel-head">
        <h3>${esc(poi.name)}</h3>
        <button type="button" class="btn-ink" data-act="close-drawer">收起</button>
      </div>
      <div class="panel-body">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${poi.faction ? `<span class="seal-tag gold">${esc(poi.faction)}</span>` : ""}
          ${poi.zone_safety ? `<span class="seal-tag jade">${esc(poi.zone_safety)}</span>` : ""}
          ${poi.recommended_realm ? `<span class="seal-tag">${esc(poi.recommended_realm)}</span>` : ""}
          ${hasL2 ? `<span class="seal-tag jade">含内城 · ${(interiorOf(poi.id)?.buildings?.length || 0)} 处</span>` : ""}
          ${hasTownPage ? `<span class="seal-tag jade">${esc(townInfo.archetype.label)} · 城镇页</span>` : ""}
          ${isWildPoi ? `<span class="seal-tag">${esc(townInfo.archetype.label)} · 遭遇 ${(townInfo.events || []).length} 处</span>` : ""}
        </div>
        <details class="poi-lore"><summary>风物考据</summary><p class="mission-desc">${esc(cleanDescription(poi.canon_note) || "真实界一处可踏足之地。")}</p></details>
        <div class="party-card-sub">服务：${esc(services.map(service => service.label).join(" · ") || "无")}</div>
        ${trip ? tripPreview(trip, s.calendar) : ""}
        <div class="map-poi-figures">${figureChips(resolveCanonResidents(poi))}</div>
        <button type="button" class="btn-gold" data-act="travel" ${here ? "disabled" : ""}>${window.GameIcons.svg("compass")} ${travelLabel}</button>
        ${!here && trip?.weather?.hazardous ? `<button type="button" class="btn-wait-weather" data-act="wait-weather">${window.GameWeather.svg(trip.weather.id)} 候天色转缓（4时辰）</button>` : ""}
        ${isWildPoi && townInfo.rumors?.[0] ? `<p class="town-wild-rumor-box"><span class="town-rumor-tag">${esc(townInfo.rumors[0].tag || "见闻")}</span>${esc(townInfo.rumors[0].text)}</p>` : ""}
        ${((services.length || isWildPoi) && !(hasTownPage && here)) ? `<button type="button" class="btn-gold" data-act="poi-services">${window.GameIcons.svg("scroll")} ${isWildPoi ? "探查与服务" : "据点服务"}</button>${here ? "" : ' <small class="service-lock-hint">抵达后方可使用</small>'}` : ""}
        ${hasTownPage ? (here ? `<button type="button" class="btn-crimson" data-act="enter-town">${window.GameIcons.svg("portal")} 步入城镇</button>` : `<button type="button" class="btn-ink is-l2-locked" disabled title="先启程抵达此地，方可步入城镇">${window.GameIcons.svg("portal")} 抵达后可入城镇</button>`) : ""}
        ${hasL2 ? (here ? `<button type="button" class="btn-crimson" data-act="enter-l2">${window.GameIcons.svg("portal")} 步入内城</button>` : `<button type="button" class="btn-ink is-l2-locked" disabled title="先启程抵达此地，方可步入内城">${window.GameIcons.svg("portal")} 抵达后可入内城</button>`) : ""}
      </div>
    `;
  }

  function renderBreadcrumb() {
    const el = document.getElementById("mapBreadcrumb");
    if (!el) return;
    if (viewMode !== "L2") {
      // 真实界视图：左下路径条始终显示当前所在据点（跳时抵达新起点后立即刷新，不留空）
      const here = poiById(state().currentPoiId);
      el.hidden = false;
      el.innerHTML = '<span>真实界</span><span>/</span><span>' + esc((here && here.name) || "江湖") + '</span>';
      return;
    }
    const poi = poiById(selectedPoiId);
    const im = interiorOf(selectedPoiId);
    el.hidden = false;
    el.innerHTML = `
      <button type="button" class="btn-ink" data-act="exit-l2">真实界</button>
      <span>/</span>
      <span>${esc((im && im.title) || (poi && poi.name) || "城池内图")}</span>
      <button type="button" class="btn-ink" data-act="open-gazetteer" style="margin-left:8px">风物志</button>
    `;
  }

  let breadcrumbMode = null;
  function renderChrome() {
    renderDrawer();
    renderBreadcrumb();
    syncLocationHud();
  }

  function interiorServicesPoi() {
    if (viewMode !== "L2") return null;
    const id = selectedPoiId || state().currentPoiId;
    return id && id === state().currentPoiId && window.GameServices.getServicesForPoi(poiById(id)).length ? id : null;
  }

  function syncLocationHud() {
    const current = viewMode + ":" + (interiorServicesPoi() || "");
    if (breadcrumbMode === current) return;
    breadcrumbMode = current;
    if (window.GameHUD && window.GameHUD.renderTopbar) window.GameHUD.renderTopbar();
  }

  function selectPoi(poiId, open) {
    if (viewMode === "real" && poiId && fogStateOf(poiId) === "deep") {
      // 深雾未探据点不可查看：任何入口（任务追踪、城镇跳转等）都只给方位提示
      hintDeepFogTarget(poiId);
      return;
    }
    selectedPoiId = poiId;
    drawerOpen = !!open;
    if (viewMode === "real") drawRealWorld();
    else renderChrome();
    if (open) flySoft(poiId);
  }

  function flySoft(poiId) {
    const p = poiById(poiId);
    if (!p || !map || viewMode !== "real") return;
    const { pxToLL } = proj();
    const target = Math.max(2.6, Math.min(3.3, map.getZoom() || 2.6));
    const zoom = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), target));
    travelUntil = performance.now() + 800;
    motionUntil = travelUntil;
    window.GameHDAssets?.pauseInflight();
    map.flyTo(pxToLL(p.x, p.y), zoom, { duration: 0.7 });
  }

  function flyToPoi(poiId, openDrawer) {
    ensureDom();
    ensureMap();
    if (!map) return;
    if (viewMode === "L2") return exitL2(poiId, openDrawer);
    if (poiId && fogStateOf(poiId) === "deep") {
      hintDeepFogTarget(poiId);
      return;
    }
    selectedPoiId = poiId;
    drawerOpen = !!openDrawer;
    map.invalidateSize();
    flySoft(poiId);
    if (viewMode === "real") drawRealWorld();
    renderChrome();
  }

  function executeTravel(poi, trip, routeType) {
    const s = state();
    const gameState = window.GameState;
    if (trip.silver > 0 && !gameState.spendSilver(trip.silver, "赶路盘缠")) {
      toast("银两不足，此程需 " + trip.silver + " 两");
      return;
    }
    const foodId = window.GameEvents.FOOD_ID;
    const packed = Math.min(trip.rations, gameState.getItemQty(foodId));
    if (packed > 0) gameState.removeItem(foodId, packed);
    let actualShichen = trip.totalShichen;
    if (packed < trip.rations) {
      actualShichen = Math.max(trip.totalShichen + 1, Math.round(trip.totalShichen * 1.35));
      gameState.set({ hungry: true });
      toast("干粮耗尽，陷入「饥疲」（脚程变慢、行旅禁回血，请就近据点补给）");
    } else if (s.hungry) {
      gameState.set({ hungry: false });
    }
    const prevPoiId = s.currentPoiId;
    const planned = Array.isArray(trip.path) && trip.path[0] === prevPoiId && trip.path[trip.path.length - 1] === poi.id
      ? trip.path
      : (routeCost(prevPoiId, poi.id).path || []);
    const elapsed = gameState.advanceTravelTime
      ? gameState.advanceTravelTime(actualShichen, prevPoiId, poi.id, planned)
      : gameState.advanceTime(actualShichen, "travel", { currentPoiId: poi.id });
    window.GameMissions.arrive(poi.id);
    if (window.EngineCore && window.EngineCore.plugins) {
      window.EngineCore.plugins.runHook("onTravel", { fromPoiId: prevPoiId, toPoiId: poi.id, poi: poi, shichen: actualShichen, silver: trip.silver, routeType: routeType || "imperial_road" });
      window.EngineCore.plugins.runHook("onEnterPoi", { poiId: poi.id, poi: poi, mode: "real" });
    }
    if (window.GameAchievements && window.GameAchievements.recordTravel) {
      const curWx = window.GameWeather && window.GameWeather.getCurrent ? window.GameWeather.getCurrent() : null;
      window.GameAchievements.recordTravel(poi.id, curWx && curWx.id);
    }
    toast("抵达「" + poi.name + "」 · " + window.GameCalendar.formatDuration(actualShichen));
    flyToPoi(poi.id, true);
    const encounter = () => {
      const events = window.GameEvents;
      const runNormal = () => events.presentRoadEncounter(events.rollRoadEncounter(poi, poi.zone_safety), poi);
      const runAfterCargo = () => {
        if (window.GameTravelEvents && window.GameTravelEvents.maybeTriggerTravelEvent) {
          window.GameTravelEvents.maybeTriggerTravelEvent(poi, routeType || "imperial_road", runNormal);
          return;
        }
        runNormal();
      };
      if (window.GameTrade && window.GameTrade.maybePresentCargoHazard && window.GameTrade.maybePresentCargoHazard(poi, runAfterCargo)) return;
      runAfterCargo();
    };
    if (elapsed.samsaraTrigger) window.GameEvents.presentSamsara(encounter);
    else encounter();
  }

  function travelHere() {
    const poi = poiById(selectedPoiId);
    if (!poi || !window.GameState) return;
    if (fogStateOf(poi.id) === "deep") {
      hintDeepFogTarget(poi.id);
      return;
    }
    const s = state();
    if (s.currentPoiId === poi.id) {
      toast("已在「" + poi.name + "」");
      return;
    }
    const baseTrip = estimateTravel(s.currentPoiId, poi.id);
    const fromPoi = poiById(s.currentPoiId);
    if (window.GameTravelEvents && window.GameTravelEvents.openRouteModal) {
      window.GameTravelEvents.openRouteModal(fromPoi, poi, baseTrip, (chosenTrip, routeType) => {
        executeTravel(poi, chosenTrip, routeType);
      });
      return;
    }
    executeTravel(poi, baseTrip, "imperial_road");
  }

  function enterL2(poiId) {
    const id = poiId || selectedPoiId;
    if (window.GameRelations && window.GameRelations.interceptEnterL2 && window.GameRelations.interceptEnterL2(id, () => _enterL2Core(id))) {
      return;
    }
    return _enterL2Core(id);
  }
  function _enterL2Core(id) {
    if (!interiorOf(id)) {
      toast("此地暂无内城图");
      return;
    }
    if (id !== state().currentPoiId) {
      toast("请先赶赴此地");
      return;
    }
    ensureDom();
    ensureMap();
    if (!map) return;
    drawerOpen = false;
    map.invalidateSize();
    drawL2(id);
    if (window.EngineCore && window.EngineCore.plugins) {
      window.EngineCore.plugins.runHook("onEnterPoi", { poiId: id, poi: poiById(id), mode: "l2" });
    }
    window.GameAudio.playWorld();
  }


  function focusL2Building(poiId, buildingId) {
    if (!map) return false;
    const pid = poiId || state().currentPoiId;
    if (!interiorOf(pid)) {
      flyToPoi(pid, true);
      return false;
    }
    if (viewMode !== "L2" || selectedPoiId !== pid) {
      enterL2(pid);
    } else {
      drawL2(pid);
    }
    const interior = interiorOf(pid);
    const bd = (interior && interior.buildings || []).find(b => b.id === buildingId);
    if (bd && Number.isFinite(bd.u) && Number.isFinite(bd.v)) {
      const ll = proj().pxToLL(bd.u * SUB_W, bd.v * SUB_H);
      if (ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng)) map.panTo(ll, { animate: false });
    }
    return true;
  }

  function exitL2(poiId = selectedPoiId || state().currentPoiId, openDrawer = true) {
    if (!map) return;
    if (viewMode === "L2") stopMapTransition();
    viewMode = "real";
    if (window.GameState) window.GameState.set({ activeL2Id: null });
    drawRealWorld();
    window.GameAudio.playWorld();
    map.invalidateSize();
    if (poiId && poiById(poiId)) { selectedPoiId = poiId; drawerOpen = !!openDrawer; focusCurrentPoi(false); renderChrome(); }
    else map.fitBounds(fullBounds(), { padding: [18, 18], animate: false });
  }

  function openBuildingEvent(im, bd, poi) {
    if (state().currentPoiId !== poi.id) return;
    if (window.GameEvents && window.GameEvents.openServiceModal) {
      const type = window.GameEvents.classifyService
        ? window.GameEvents.classifyService(poi, bd)
        : "explore";
      if (type !== "quest_boss") {
        const service = window.GameServices.serviceForBuilding(poi, bd);
        if (service && window.GameServices.openService(poi, service)) return;
      }
      window.GameEvents.openServiceModal(type, poi, bd);
      return;
    }
    if (!window.GameHUD) return;
    window.GameHUD.openEventModal({
      badge: "城内",
      title: bd.name,
      body: `<p>${esc(cleanDescription(bd.desc || im?.subtitle) || "城中一处可探之地。")}</p>`,
      choices: [{ label: "离开", tag: "", onClick: function () {} }],
    });
  }

  function onShellClick(ev) {
    if (ev.target.closest("[data-act='close-drawer']")) {
      drawerOpen = false;
      renderDrawer();
      return;
    }
    if (ev.target.closest("[data-act='poi-services']")) {
      window.GameServices.openPoiServices(selectedPoiId);
      return;
    }
    if (ev.target.closest("[data-act='travel']")) {
      travelHere();
      return;
    }
    if (ev.target.closest("[data-act='wait-weather']")) {
      const gs = window.GameState;
      if (gs && gs.advanceTime) {
        gs.advanceTime(4, "wait_weather");
        const cur = window.GameWeather?.getDef?.(gs.get().weather);
        toast("静候四时辰，当前天色：" + (cur ? cur.name : "如常"));
        renderDrawer();
        window.GameWeather?.syncAtmosphere?.();
      }
      return;
    }
    if (ev.target.closest("[data-act='enter-l2']")) {
      enterL2(selectedPoiId);
      return;
    }
    if (ev.target.closest("[data-act='enter-town']")) {
      window.GameAudio?.play?.("scroll");
      window.GameTownView?.open?.(selectedPoiId);
      return;
    }
    if (ev.target.closest("[data-act='open-gazetteer']")) {
      window.GameAudio?.play?.("click");
      window.GameTownView?.openGazetteer?.(selectedPoiId);
      return;
    }
    if (ev.target.closest("[data-act='exit-l2']")) {
      exitL2();
      return;
    }
  }

  function openCurrent() {
    const { scene, currentPoiId } = state();
    if (scene === "battle" || !currentPoiId) return;
    const servicePoi = interiorServicesPoi();
    if (servicePoi && window.GameServices.openPoiServices(servicePoi)) return;
    if (interiorOf(currentPoiId) && viewMode !== "L2") {
      window.GameAudio.play("scroll");
      enterL2(currentPoiId);
    } else if (window.GameTowns?.hasTownPage?.(currentPoiId) && !window.GameTownView?.isOpen?.()) {
      window.GameAudio.play("scroll");
      window.GameTownView.open(currentPoiId);
    } else if (!window.GameServices.openPoiServices(currentPoiId)) {
      flyToPoi(currentPoiId, true);
    }
  }

  function trackQuest() {
    const quest = state().activeQuest;
    if (state().scene !== "map" || !quest?.poiId) return;
    if (quest.poiId === state().currentPoiId && interiorOf(quest.poiId)) {
      if (viewMode !== "L2") enterL2(quest.poiId);
    } else flyToPoi(quest.poiId, true);
  }

  function onEnter(opts) {
    const cfg = opts || {};
    ensureDom();
    ensureMap();
    if (!map) return;
    window.clearTimeout(enterTimer);
    enterTimer = window.setTimeout(() => {
      if (state().scene !== "map") return;
      map.invalidateSize();
      if (cfg.poiId && interiorOf(cfg.poiId) && cfg.enterL2) {
        enterL2(cfg.poiId);
        return;
      }
      if (viewMode === "L2" && !cfg.poiId) {
        renderChrome();
        return;
      }
      if (viewMode === "L2" && cfg.poiId) exitL2();
      if (!fittedReal) {
        map.fitBounds(fullBounds(), { padding: [18, 18], animate: false });
        fittedReal = true;
      }
      if (viewMode === "real") drawRealWorld();
      if (cfg.poiId) flyToPoi(cfg.poiId, !!cfg.openDrawer);
      else renderChrome();
      if (cfg.travel && selectedPoiId === cfg.poiId && state().currentPoiId !== cfg.poiId) travelHere();
      map.invalidateSize();
    }, 40);
  }

  function init() {
    ensureDom();
    if (!inited) {
      inited = true;
      if (window.GameState && window.GameState.subscribe) {
        window.GameState.subscribe(() => {
          if (root && root.classList.contains("is-active") && map) {
            if (viewMode === "real") drawRealWorld();
            else {
              const quest = state().activeQuest;
              if (quest?.id !== interiorQuest?.id || quest?.poiId !== interiorQuest?.poiId ||
                quest?.buildingId !== interiorQuest?.buildingId) {
                drawInteriorPins(poiById(selectedPoiId), interiorOf(selectedPoiId));
              }
              renderChrome();
            }
          }
        });
      }
    }
  }

  /* =========================================================
   * 真实界足迹迷雾：全图默认青烟水墨云雾 + 沿已踏足城镇的出城道路开出羽化走廊
   * ========================================================= */
  const FOG_TOWN_RATIO = 0.035; // 已踏足与直达城镇的小圆半径，约占真实界画幅宽度 3.5%
  const FOG_ROAD_RATIO = 0.042; // 道路清晰走廊的总宽度（含羽化边缘），约占真实界画幅宽度 4.2%
  // 非一阶但天下闻名的城池：西凉城；南州州城为南荒唯一州城
  const EXTRA_FAMOUS_POIS = new Set(["poi_xiliang", "poi_nanzhou"]);
  function isFamousPoi(p) {
    return Boolean(p && p.plane === "real" && !p.isPlayerTown && (p.tier === 1 || EXTRA_FAMOUS_POIS.has(p.id)));
  }
  function isKnownFogState(st) {
    return st === "landmark" || st === "charted";
  }
  let fogHintIds = new Set();
  let fogAnimFrom = null;
  let lastFogSignature = "";

  function fogDevCleared() {
    return Boolean(window.GameState && window.GameState.isFogDevCleared && window.GameState.isFogDevCleared());
  }

  function exploredPoiList() {
    const gs = window.GameState;
    const list = gs && gs.getExploredPois ? gs.getExploredPois(state()) : [];
    const ids = list.filter((id) => { const p = poiById(id); return p && (!p.plane || p.plane === "real"); });
    if (!ids.length) {
      const cur = poiById(state().currentPoiId) || poiById("poi_shaolin");
      if (cur) ids.push(cur.id);
    }
    return ids;
  }

  function realAdjacency() {
    const adj = {};
    const ids = new Set(realPois().map((p) => p.id));
    realRoutes().forEach((rt) => {
      if (!ids.has(rt.from) || !ids.has(rt.to)) return;
      (adj[rt.from] = adj[rt.from] || new Set()).add(rt.to);
      if (rt.bidirectional !== false) (adj[rt.to] = adj[rt.to] || new Set()).add(rt.from);
    });
    return adj;
  }

  function fogGeometry(exploredIds) {
    const { W } = meta();
    const explored = new Set(exploredIds);
    const ids = new Set(realPois().map((p) => p.id));
    const frontier = new Set();
    const roads = [];
    (DATA().routes || []).forEach((rt, index) => {
      if (!isRealRoute(rt) || !ids.has(rt.from) || !ids.has(rt.to)) return;
      const forward = explored.has(rt.from);
      const backward = rt.bidirectional !== false && explored.has(rt.to);
      if (!forward && !backward) return;
      if (forward && !explored.has(rt.to)) frontier.add(rt.to);
      if (backward && !explored.has(rt.from)) frontier.add(rt.from);
      const pts = routePoints(rt);
      if (pts.length < 2) return;
      const d = pts.map((pt, i) => (i ? "L" : "M") + Number(pt[0]).toFixed(1) + " " + Number(pt[1]).toFixed(1)).join(" ");
      roads.push({ index, key: "road:" + index + ":" + rt.from + ">" + rt.to, d, from: rt.from, to: rt.to });
    });
    const circles = [];
    exploredIds.concat(Array.from(frontier)).forEach((id) => {
      const p = poiById(id);
      if (p) circles.push({ x: p.x, y: p.y, r: W * FOG_TOWN_RATIO, key: "town:" + id });
    });
    return { circles, roads, frontier };
  }

  function computeFogStates() {
    const exploredIds = exploredPoiList();
    const explored = new Set(exploredIds);
    const cleared = fogDevCleared();
    const { circles, roads, frontier } = fogGeometry(exploredIds);
    const ownedMaps = new Set(Array.isArray(state().ownedRegionMaps) ? state().ownedRegionMaps : []);
    const states = {};
    realPois().forEach((p) => {
      if (cleared || explored.has(p.id)) states[p.id] = "revealed";
      else if (frontier.has(p.id)) states[p.id] = "frontier";
      else if (isFamousPoi(p)) states[p.id] = "landmark";
      else if (ownedMaps.has(p.region_id)) states[p.id] = "charted";
      else states[p.id] = "deep";
    });
    return { exploredIds, circles, roads, frontier, states, cleared };
  }

  function fogStateOf(poiId) {
    if (viewMode !== "real" && !poiById(poiId)) return "revealed";
    const p = poiById(poiId);
    if (!p || (p.plane && p.plane !== "real")) return "revealed";
    return computeFogStates().states[poiId] || "deep";
  }

  // 深雾目标的引路邻站：沿路线图从目标回溯到最近的已点亮据点，取紧邻已点亮区域的那一站
  function frontierToward(targetId) {
    const fog = computeFogStates();
    const gs = window.GameState;
    const path = gs && gs.getRouteNodePath ? gs.getRouteNodePath(state().currentPoiId, targetId) : [];
    for (let i = 0; i < path.length; i++) {
      if (fog.states[path[i]] === "frontier") return path[i];
    }
    const adj = realAdjacency();
    const target = poiById(targetId);
    let best = null;
    realPois().forEach((p) => {
      if (fog.states[p.id] !== "frontier" || !target) return;
      const d = Math.hypot(p.x - target.x, p.y - target.y);
      if (!best || d < best.d) best = { d, id: p.id };
    });
    void adj;
    if (!best && target) {
      const known = path.find((id) => isKnownFogState(fog.states[id]));
      if (known) return known;
    }
    return best ? best.id : null;
  }

  function hintDeepFogTarget(poiId) {
    const next = frontierToward(poiId);
    fogHintIds = new Set(next ? [next] : []);
    toast("尚在迷雾深处，需沿官道逐站探明");
    if (viewMode === "real") drawRealWorld();
    if (next && map) {
      const p = poiById(next);
      if (p) map.panTo(proj().pxToLL(p.x, p.y), { animate: true, duration: 0.6 });
    }
  }

  function addQuestFogBeacon(p, fog) {
    const { pxToLL } = proj();
    const marker = L.marker(pxToLL(p.x, p.y), {
      title: "远方主线方位",
      zIndexOffset: 880,
      icon: L.divIcon({
        className: "game-poi-icon",
        html: "<div class=\"game-fog-beacon\"><span class=\"game-fog-beacon-ring\"></span><span class=\"game-fog-beacon-label\">远方主线</span></div>",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    }).addTo(poiLayer);
    marker.on("click", (e) => {
      L.DomEvent.stopPropagation(e);
      window.GameAudio.play("click");
      hintDeepFogTarget(p.id);
    });
    const mel = marker.getElement();
    if (mel) {
      mel.dataset.fogBeacon = p.id;
      mel.dataset.fogState = "beacon";
    }
    void fog;
  }

  const FOG_POI_CATEGORY = {
    imperial_city: "都城",
    city: "城邑",
    sect: "宗门",
    pass: "关隘",
    port: "港口",
    clan: "世家",
    dungeon: "秘境",
  };

  function renderFrontierDrawer(el, poi, s) {
    const trip = estimateTravel(s.currentPoiId, poi.id);
    const wx = trip.weather;
    const wxName = wx && (wx.name || wx.short) ? (wx.name || wx.short) : (window.GameWeather?.getDef?.(s.weather)?.name || "如常");
    const kind = poi.isPlayerTown ? "自建城镇" : (FOG_POI_CATEGORY[poi.category] || "据点");
    el.innerHTML = '<div class="panel-head">' +
      '<h3>' + esc(poi.name) + '</h3>' +
      '<button type="button" class="btn-ink" data-act="close-drawer">收起</button>' +
      '</div>' +
      '<div class="panel-body fog-frontier-body fog-direct-body">' +
      '<div class="fog-direct-tags">' +
        (poi.faction ? '<span class="seal-tag gold">' + esc(poi.faction) + '</span>' : '') +
        '<span class="seal-tag jade">' + esc(kind) + '</span>' +
      '</div>' +
      tripPreview(trip, s.calendar) +
      '<div class="party-card-sub">天色：' + esc(wxName) + '</div>' +
      '<button type="button" class="btn-gold" data-act="travel">' + window.GameIcons.svg("compass") + ' 启程前往</button>' +
      (trip?.weather?.hazardous ? '<button type="button" class="btn-wait-weather" data-act="wait-weather">' + window.GameWeather.svg(trip.weather.id) + ' 候天色转缓（4时辰）</button>' : '') +
      '</div>';
  }

  function renderKnownFogDrawer(el, poi, s, fogState) {
    const trip = estimateTravel(s.currentPoiId, poi.id);
    const wx = trip.weather;
    const wxName = wx && (wx.name || wx.short) ? (wx.name || wx.short) : (window.GameWeather?.getDef?.(s.weather)?.name || "如常");
    const food = window.GameState.getItemQty(window.GameEvents.FOOD_ID);
    const tag = fogState === "landmark" ? "天下名城 · 雾中" : "舆图已知 · 雾中";
    const desc = fogState === "landmark"
      ? "此地名闻天下，虽隔烟云，仍可循官道寻去。城中情形，须亲临方知。"
      : "州郡舆图已标出此地位置。雾色未散，亲身走到此处，方能看清周边山川。";
    el.innerHTML = '<div class="panel-head">' +
      '<h3>' + esc(poi.name) + '</h3>' +
      '<button type="button" class="btn-ink" data-act="close-drawer">收起</button>' +
      '</div>' +
      '<div class="panel-body fog-frontier-body fog-known-body">' +
      '<h4 class="fog-known-heading">远途寻路 <span class="seal-tag fog-frontier-tag">' + tag + '</span></h4>' +
      '<p class="mission-desc">' + desc + '</p>' +
      '<dl class="map-trip">' +
      '<div><dt>大致路程</dt><dd>' + esc(window.GameCalendar.formatDuration(trip.totalShichen)) + '</dd></div>' +
      '<div><dt>所需干粮</dt><dd>' + trip.rations + ' 份（现存 ' + food + ' 份）</dd></div>' +
      '<div><dt>盘缠</dt><dd>银两 ' + trip.silver + ' 两</dd></div>' +
      '<div><dt>天色</dt><dd class="map-trip-weather' + (wx && wx.hazardous ? ' is-harsh' : '') + '">' + esc(wxName) +
        (wx && wx.summary && wx.summary !== "行旅如常" ? '（' + esc(wx.summary) + '）' : '') + '</dd></div>' +
      (food < trip.rations ? '<div><dt>缺粮</dt><dd class="delta-down">尚缺 ' + (trip.rations - food) + ' 份，断粮将陷入「饥疲」</dd></div>' : '') +
      '</dl>' +
      '<button type="button" class="btn-gold" data-act="travel">' + window.GameIcons.svg("compass") + ' 启程前往</button>' +
      (wx && wx.hazardous ? '<button type="button" class="btn-wait-weather" data-act="wait-weather">' + window.GameWeather.svg(wx.id) + ' 候天色转缓（4时辰）</button>' : '') +
      '</div>';
  }

  function buildFootprintFogSvg(W, H) {
    const svgNS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs) => {
      const el = document.createElementNS(svgNS, tag);
      Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, String(v)));
      return el;
    };
    const svg = mk("svg", { viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "none", "aria-hidden": "true" });
    const defs = mk("defs");
    // 羽化圆：中心全透、边缘渐隐回雾
    const grad = mk("radialGradient", { id: "footprintHole", cx: "50%", cy: "50%", r: "50%" });
    [["0%", 1], ["52%", 1], ["72%", 0.82], ["86%", 0.42], ["100%", 0]].forEach(([o, a]) => {
      grad.appendChild(mk("stop", { offset: o, "stop-color": "#000", "stop-opacity": a }));
    });
    defs.appendChild(grad);
    const mask = mk("mask", { id: "footprintFogMask", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H });
    mask.appendChild(mk("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }));
    const holes = mk("g", { class: "footprint-holes" });
    mask.appendChild(holes);
    defs.appendChild(mask);

    const mist = mk("radialGradient", { id: "footprintMist", cx: "50%", cy: "50%", r: "50%" });
    mist.appendChild(mk("stop", { offset: "0%", "stop-color": "#c9d6cf", "stop-opacity": 0.16 }));
    mist.appendChild(mk("stop", { offset: "100%", "stop-color": "#c9d6cf", "stop-opacity": 0 }));
    defs.appendChild(mist);
    svg.appendChild(defs);

    const veil = mk("g", { class: "footprint-fog-veil", mask: "url(#footprintFogMask)" });
    veil.appendChild(mk("rect", { x: 0, y: 0, width: W, height: H, fill: "#7f918a", "fill-opacity": 0.88 }));
    veil.appendChild(mk("rect", { x: 0, y: 0, width: W, height: H, fill: "#1d2825", "fill-opacity": 0.34 }));
    // 云气团：确定性散布，柔和层次
    for (let i = 0; i < 46; i++) {
      const fx = ((i * 7919) % 1000) / 1000;
      const fy = ((i * 104729) % 997) / 997;
      const rr = 260 + ((i * 37) % 9) * 55;
      veil.appendChild(mk("ellipse", {
        cx: (fx * W).toFixed(1), cy: (fy * H).toFixed(1),
        rx: rr * 1.6, ry: rr * 0.9,
        fill: "url(#footprintMist)",
      }));
    }

    svg.appendChild(veil);
    return svg;
  }

  function paintFogHoles(svgEl, fog, animate, W) {
    const svgNS = "http://www.w3.org/2000/svg";
    const holes = svgEl.querySelector(".footprint-holes");
    if (!holes) return;
    const existing = new Map();
    holes.querySelectorAll("[data-hole]").forEach((el) => existing.set(el.getAttribute("data-hole"), el));
    const items = fog.roads.map((road) => ({ key: road.key, road }))
      .concat(fog.circles.map((c) => ({ key: c.key, circle: c })));
    const keep = new Set(items.map((it) => it.key));
    existing.forEach((el, key) => { if (!keep.has(key)) el.remove(); });
    const fragment = document.createDocumentFragment();
    items.forEach((it) => {
      const old = existing.get(it.key);
      if (old) return;
      let el;
      if (it.road) {
        el = document.createElementNS(svgNS, "g");
        el.setAttribute("class", "footprint-road");
        el.setAttribute("data-road-from", it.road.from);
        el.setAttribute("data-road-to", it.road.to);
        // 多层叠加描边形成羽化走廊，不用大面积滤镜，缩放拖动时保持贴合
        [[1, 0.14], [0.84, 0.28], [0.68, 0.52], [0.52, 1]].forEach(([scale, alpha]) => {
          const path = document.createElementNS(svgNS, "path");
          path.setAttribute("d", it.road.d);
          path.setAttribute("fill", "none");
          path.setAttribute("stroke", "#000");
          path.setAttribute("stroke-opacity", String(alpha));
          path.setAttribute("stroke-width", (W * FOG_ROAD_RATIO * scale).toFixed(1));
          path.setAttribute("stroke-linecap", "round");
          path.setAttribute("stroke-linejoin", "round");
          el.appendChild(path);
        });
      } else {
        const c = it.circle;
        el = document.createElementNS(svgNS, "circle");
        el.setAttribute("cx", c.x.toFixed(1));
        el.setAttribute("cy", c.y.toFixed(1));
        el.setAttribute("r", c.r.toFixed(1));
        el.setAttribute("fill", "url(#footprintHole)");
      }
      el.setAttribute("data-hole", it.key);
      if (animate) el.classList.add("is-fog-new");
      fragment.appendChild(el);
    });
    holes.appendChild(fragment);
  }

  function renderFootprintFog(W, H, bounds, fog) {
    if (!fogLayer || !map) return;
    const host = root && root.querySelector("#gameMap");
    if (fog.cleared) {
      fogLayer.clearLayers();
      lastFogSignature = "";
      if (host) {
        host.dataset.fogMode = "dev-clear";
        host.dataset.exploredPois = fog.exploredIds.join(",");
      }
      return;
    }
    let mounted = fogLayer.getLayers()[0];
    let svgEl = mounted && typeof mounted.getElement === "function" ? mounted.getElement() : null;
    if (!svgEl || !svgEl.querySelector(".footprint-holes")) {
      fogLayer.clearLayers();
      svgEl = buildFootprintFogSvg(W, H);
      L.svgOverlay(svgEl, bounds, { interactive: false, className: "game-ink-fog-overlay", zIndex: 210 }).addTo(fogLayer);
    }
    const sig = fog.exploredIds.slice().sort().join(",");
    const shapeSig = sig + "|" + fog.roads.map((r) => r.index).join(",") + "|" + fog.circles.map((c) => c.key).join(",");
    if (svgEl.__fogShapeSig !== shapeSig) {
      const animate = fogAnimFrom != null && fogAnimFrom !== sig;
      paintFogHoles(svgEl, fog, animate, W);
      svgEl.__fogShapeSig = shapeSig;
    }
    fogAnimFrom = sig;
    if (host) {
      host.dataset.fogMode = "footprint";
      host.dataset.fogRoads = String(fog.roads.length);
      host.dataset.exploredPois = fog.exploredIds.join(",");
      host.dataset.exploredCount = String(fog.exploredIds.length);
      const counts = { revealed: 0, frontier: 0, landmark: 0, charted: 0, deep: 0 };
      Object.values(fog.states).forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
      host.dataset.fogLandmark = String(counts.landmark);
      host.dataset.fogCharted = String(counts.charted);
      host.dataset.ownedRegionMaps = (Array.isArray(state().ownedRegionMaps) ? state().ownedRegionMaps : []).join(",");
      host.dataset.fogRevealed = String(counts.revealed);
      host.dataset.fogFrontier = String(counts.frontier);
      host.dataset.fogDeep = String(counts.deep);
    }
  }

  // 明怪同样受迷雾门禁：只在已点亮范围内现身，雾边与深雾中的明怪一律隐藏
  function applyFogToVisibleFoes(fog) {
    if (!foeLayer) return;
    foeLayer.eachLayer((layer) => {
      const el = typeof layer.getElement === "function" ? layer.getElement() : null;
      const pin = el && el.querySelector("[data-vf-poi]");
      if (!pin) return;
      const st = fog.cleared ? "revealed" : (fog.states[pin.dataset.vfPoi] || "deep");
      const hide = st !== "revealed";
      el.classList.toggle("is-fog-hidden", hide);
      el.style.pointerEvents = hide ? "none" : "";
      if (hide) el.setAttribute("aria-hidden", "true");
      else el.removeAttribute("aria-hidden");
    });
  }

  function refreshFog() {
    if (!map || !root || viewMode !== "real") return;
    drawRealWorld();
  }

  function refresh() { if (!map) return; if (viewMode === "real") drawRealWorld(); else if (selectedPoiId && interiorOf(selectedPoiId)) drawL2(selectedPoiId); }

  window.GameMap = {
    init,
    onEnter,
    isMoving: () => performance.now() < Math.max(motionUntil, travelUntil),
    refresh,
    refreshFog,
    focusCurrentPoi,
    selectPoi,
    flyToPoi,
    openCurrent,
    hasInteriorServices: () => Boolean(interiorServicesPoi()),
    trackQuest,
    enterL2,
    exitL2,
    focusL2Building,
    cleanDescription,
    resolveCanonResidents
  };
})();
