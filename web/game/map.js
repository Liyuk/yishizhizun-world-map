(function () {
  "use strict";

  const ROUTE_COLORS = {
    imperial_road: { color: "#5e3819", weight: 3.0, opacity: 0.85, dash: null },
    mountain_trail: { color: "#8c6239", weight: 2.0, opacity: 0.78, dash: "6,6" },
    river_waterway: { color: "#2f6c78", weight: 3.0, opacity: 0.82, dash: null },
    sea_route: { color: "#2a5270", weight: 2.4, opacity: 0.80, dash: "8,7" },
    dimensional_portal: { color: "#a82e24", weight: 1.8, opacity: 0.56, dash: "5,8" },
  };

  let root = null;
  let map = null;
  let overlayLayer = null;
  let routeLayer = null;
  let poiLayer = null;
  let l2Layer = null;
  let inited = false;
  let viewMode = "real";
  let selectedPoiId = null;
  let drawerOpen = false;
  let fittedReal = false;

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

  function ensureLeafletFix() {
    if (document.getElementById("gameMapLeafletFix")) return;
    const st = document.createElement("style");
    st.id = "gameMapLeafletFix";
    st.textContent = ".game-poi-icon,.l2-bldg-icon{background:transparent!important;border:none!important;}";
    document.head.appendChild(st);
  }

  function ensureDom() {
    root = document.getElementById("scene-map");
    if (!root) return;
    if (root.querySelector("#gameMap")) return;
    root.innerHTML = `
      <div class="map-shell">
        <div id="gameMap"></div>
        <div class="map-breadcrumb" id="mapBreadcrumb" hidden></div>
        <aside class="map-quest-float" id="mapQuestFloat"></aside>
        <aside class="map-poi-drawer is-hidden" id="mapPoiDrawer"></aside>
      </div>
    `;
    root.addEventListener("click", onShellClick);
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

  function ensureMap() {
    if (map || typeof L === "undefined") return;
    const { MAX_ZOOM } = meta();
    ensureLeafletFix();
    map = L.map("gameMap", {
      crs: L.CRS.Simple,
      minZoom: 0,
      maxZoom: 4.6,
      zoomSnap: 0.05,
      zoomDelta: 0.35,
      attributionControl: false,
      doubleClickZoom: false,
    });
    overlayLayer = L.layerGroup().addTo(map);
    routeLayer = L.layerGroup().addTo(map);
    poiLayer = L.layerGroup().addTo(map);
    l2Layer = L.layerGroup().addTo(map);
    map.fitBounds(fullBounds(), { padding: [18, 18], animate: false });
    fittedReal = true;
    drawRealWorld();
    void MAX_ZOOM;
  }

  function clearPlayLayers() {
    if (overlayLayer) overlayLayer.clearLayers();
    if (routeLayer) routeLayer.clearLayers();
    if (poiLayer) poiLayer.clearLayers();
    if (l2Layer) l2Layer.clearLayers();
  }

  function drawRealWorld() {
    if (!map) return;
    viewMode = "real";
    clearPlayLayers();
    const bounds = fullBounds();
    const { MAX_ZOOM } = meta();
    L.imageOverlay("../assets/v3/terrain/real_world_terrain_v3.jpg?v=703", bounds, { zIndex: 1 }).addTo(overlayLayer);
    L.tileLayer("../assets/tiles_webp/real/{z}/{x}/{y}.webp?v=703", {
      tileSize: 256,
      minZoom: 0,
      maxNativeZoom: MAX_ZOOM,
      maxZoom: 4.6,
      noWrap: true,
      bounds: bounds,
      keepBuffer: 6,
      updateWhenZooming: false,
      zIndex: 2,
    }).addTo(overlayLayer);

    const { pxToLL } = proj();
    (DATA().routes || []).forEach((rt) => {
      if (!isRealRoute(rt)) return;
      const pts = routePoints(rt);
      if (pts.length < 2) return;
      const st = ROUTE_COLORS[rt.type] || ROUTE_COLORS.imperial_road;
      L.polyline(pts.map(([x, y]) => pxToLL(x, y)), {
        color: st.color,
        weight: st.weight,
        opacity: st.opacity,
        dashArray: st.dash,
      }).addTo(routeLayer);
    });

    const questPoi = state().activeQuest && state().activeQuest.poiId;
    realPois().forEach((p) => {
      const hasL2 = !!(p.has_interior && interiorOf(p.id));
      const isQuest = questPoi === p.id;
      const showLabel = hasL2 || isQuest || p.id === selectedPoiId;
      const marker = L.marker(pxToLL(p.x, p.y), {
        riseOnHover: true,
        icon: L.divIcon({
          className: "game-poi-icon",
          html: `<div class="game-poi-marker${hasL2 ? " has-l2" : ""}${isQuest ? " is-quest" : ""}">
            <div class="game-poi-dot"></div>
            ${showLabel ? `<div class="game-poi-label">${esc(p.name)}</div>` : ""}
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isQuest ? 800 : hasL2 ? 400 : 200,
      }).addTo(poiLayer);
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        selectPoi(p.id, true);
      });
    });

    renderChrome();
  }

  function drawL2(poiId) {
    const im = interiorOf(poiId);
    const poi = poiById(poiId);
    if (!im || !map) return;
    viewMode = "L2";
    selectedPoiId = poiId;
    clearPlayLayers();
    const bounds = l2Bounds();
    const { pxToLL } = proj();
    L.imageOverlay(im.image, bounds, { zIndex: 1 }).addTo(overlayLayer);
    (im.buildings || []).forEach((bd) => {
      const marker = L.marker(pxToLL(bd.u * SUB_W, bd.v * SUB_H), {
        riseOnHover: true,
        icon: L.divIcon({
          className: "l2-bldg-icon",
          html: `<div class="l2-bldg-marker" style="transform:translate(-50%,-50%)">
            <div class="l2-bldg-pin"></div>
            <div class="l2-bldg-tag">${esc(bd.name)}</div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(l2Layer);
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        openBuildingEvent(im, bd, poi);
      });
    });
    map.fitBounds(bounds, { padding: [14, 14], animate: false });
    if (window.GameState) window.GameState.set({ activeL2Id: poiId, currentPoiId: poiId });
    renderChrome();
  }

  function renderQuestFloat() {
    const el = document.getElementById("mapQuestFloat");
    if (!el) return;
    const quest = state().activeQuest;
    if (!quest) {
      el.innerHTML = `<h4>任务追踪</h4><p>尚未接取六道敕令。可回轮回广场领取人间道任务。</p>`;
      return;
    }
    const poi = poiById(quest.poiId);
    el.innerHTML = `
      <h4>${esc(quest.title || "当前敕令")}</h4>
      <p>${esc(quest.desc || "赶赴目标地点，完成六道敕令。")}</p>
      <div class="mission-foot">
        <span>${esc((poi && poi.name) || quest.poiName || quest.poiId || "")}</span>
        ${quest.poiId ? `<button type="button" class="btn-gold" data-act="track-quest">追踪</button>` : ""}
      </div>
    `;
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
    const here = s.currentPoiId === poi.id;
    const hasL2 = !!interiorOf(poi.id);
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
        </div>
        <p class="mission-desc">${esc(poi.canon_note || "真实界一处可踏足之地。")}</p>
        <div class="party-card-sub">服务：${esc((poi.services || []).join(" · ") || "无")}</div>
        <div class="map-poi-figures">${figureChips(poi.key_figures)}</div>
        <button type="button" class="btn-gold" data-act="travel" ${here ? "disabled" : ""}>${here ? "已在此地" : "赶赴此地（-1 时辰）"}</button>
        ${hasL2 ? `<button type="button" class="btn-crimson" data-act="enter-l2">步入城内 / L2 探索</button>` : ""}
      </div>
    `;
  }

  function renderBreadcrumb() {
    const el = document.getElementById("mapBreadcrumb");
    if (!el) return;
    if (viewMode !== "L2") {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    const poi = poiById(selectedPoiId);
    const im = interiorOf(selectedPoiId);
    el.hidden = false;
    el.innerHTML = `
      <button type="button" class="btn-ink" data-act="exit-l2">真实界</button>
      <span>/</span>
      <span>${esc((im && im.title) || (poi && poi.name) || "城池内图")}</span>
    `;
  }

  function renderChrome() {
    renderQuestFloat();
    renderDrawer();
    renderBreadcrumb();
  }

  function selectPoi(poiId, open) {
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
    map.flyTo(pxToLL(p.x, p.y), Math.max(2.6, Math.min(3.3, map.getZoom() || 2.6)), { duration: 0.7 });
  }

  function flyToPoi(poiId, openDrawer) {
    ensureDom();
    ensureMap();
    if (!map) return;
    if (viewMode === "L2") {
      viewMode = "real";
      drawRealWorld();
      map.fitBounds(fullBounds(), { padding: [18, 18], animate: false });
    }
    selectedPoiId = poiId;
    drawerOpen = !!openDrawer;
    map.invalidateSize();
    flySoft(poiId);
    if (viewMode === "real") drawRealWorld();
    renderChrome();
  }

  function travelHere() {
    const poi = poiById(selectedPoiId);
    if (!poi || !window.GameState) return;
    const s = state();
    if (s.currentPoiId === poi.id) {
      toast("已在「" + poi.name + "」");
      return;
    }
    if ((s.shichen || 0) < 1) {
      toast("时辰已尽，无法继续赶路");
      return;
    }
    window.GameState.consumeShichen(1);
    window.GameState.set({ currentPoiId: poi.id });
    toast("抵达「" + poi.name + "」，耗去一时辰");
    flyToPoi(poi.id, true);
  }

  function enterL2(poiId) {
    const id = poiId || selectedPoiId;
    if (!interiorOf(id)) {
      toast("此地暂无内城图");
      return;
    }
    ensureDom();
    ensureMap();
    if (!map) return;
    drawerOpen = false;
    map.invalidateSize();
    drawL2(id);
  }

  function exitL2() {
    if (!map) return;
    const keep = selectedPoiId || state().currentPoiId;
    viewMode = "real";
    if (window.GameState) window.GameState.set({ activeL2Id: null });
    drawRealWorld();
    map.invalidateSize();
    if (keep) flyToPoi(keep, true);
    else map.fitBounds(fullBounds(), { padding: [18, 18], animate: false });
  }

  function pickSparringId(names) {
    const s = state();
    const party = new Set(s.partyIds || []);
    const list = Array.isArray(names) ? names : [];
    for (let i = 0; i < list.length; i++) {
      const ch = findCharByName(list[i]);
      if (ch && ch.id !== s.protagonistId && !party.has(ch.id)) return ch.id;
    }
    for (let i = 0; i < list.length; i++) {
      const ch = findCharByName(list[i]);
      if (ch && ch.id !== s.protagonistId) return ch.id;
    }
    const fallback = ((window.WIKI_DATA && window.WIKI_DATA.characters) || []).find((c) => c.portrait && c.id !== s.protagonistId);
    return fallback ? fallback.id : s.protagonistId;
  }

  function openBuildingEvent(im, bd, poi) {
    if (!window.GameHUD) return;
    const figs = (bd.key_figures && bd.key_figures.length) ? bd.key_figures : ((poi && poi.key_figures) || []);
    window.GameHUD.openEventModal({
      badge: "城内",
      title: bd.name,
      body: `<p>${esc(bd.desc || im.subtitle || "城中一处可探之地。")}</p><p class="party-card-sub">${esc((im && im.title) || "")}</p>`,
      choices: [
        {
          label: "打探情报",
          tag: "+善功",
          onClick: function () {
            if (window.GameState && window.GameState.addMerit) window.GameState.addMerit(28, "打探情报");
            else toast("探得一则江湖消息");
          },
        },
        {
          label: "疗伤调息",
          tag: "恢复",
          onClick: function () {
            if (!window.GameState) return;
            const s = state();
            window.GameState.set({ outerHp: s.outerMax, innerHp: s.innerMax });
            if (window.GameFX) window.GameFX.play("guard", { text: "调息" });
            toast("气血真气已复");
          },
        },
        {
          label: "切磋演武",
          tag: "战斗",
          onClick: function () {
            const s = state();
            const rightId = pickSparringId(figs);
            if (window.GameState && window.GameState.set) {
              window.GameState.set({
                battle: Object.assign({}, s.battle || {}, { leftId: s.protagonistId, rightId: rightId }),
              });
            }
            if (window.GameBattle && window.GameBattle.setFighters) {
              window.GameBattle.setFighters(s.protagonistId, rightId);
            }
            if (window.GameRouter) window.GameRouter.go("battle", { leftId: s.protagonistId, rightId: rightId });
          },
        },
      ],
    });
  }

  function onShellClick(ev) {
    if (ev.target.closest("[data-act='close-drawer']")) {
      drawerOpen = false;
      renderDrawer();
      return;
    }
    if (ev.target.closest("[data-act='travel']")) {
      travelHere();
      return;
    }
    if (ev.target.closest("[data-act='enter-l2']")) {
      enterL2(selectedPoiId);
      return;
    }
    if (ev.target.closest("[data-act='exit-l2']")) {
      exitL2();
      return;
    }
    if (ev.target.closest("[data-act='track-quest']")) {
      const quest = state().activeQuest;
      if (quest && quest.poiId) flyToPoi(quest.poiId, true);
    }
  }

  function onEnter(opts) {
    const cfg = opts || {};
    ensureDom();
    ensureMap();
    if (!map) return;
    window.setTimeout(() => {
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
            else renderChrome();
          }
        });
      }
    }
  }

  window.GameMap = {
    init,
    onEnter,
    flyToPoi,
    enterL2,
    exitL2,
  };
})();
