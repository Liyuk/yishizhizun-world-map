/* 《一世之尊》诸天万界交互式舆图志
 * - 三重垂直位面（九重天 / 真实界 WebP 瓦片 / 九幽地府）+ 诸天星海（18 个 4:3 满幅小世界）
 * - 8 卷防剧透进度条（同步裁剪地标、路线、星海与编年史）
 * - 28 座精绘 L2 城池/宗门内图（宋刻徽章钉 + 全显/精简印点切换）
 * - 陆/水/海/界门 Dijkstra 寻路、势力高亮、典籍百科联动与开发态编辑器
 */
(function () {
  "use strict";

  const DATA = window.WORLD_DATA;
  const W = DATA.meta.canvas_width;   // 6144
  const H = DATA.meta.canvas_height;  // 3456
  const SUB_W = 4608;                 // Unified 4:3 virtual width for SW & L2
  const SUB_H = 3456;                 // Matches H so default zoom matches planes
  const MAX_ZOOM = DATA.meta.max_zoom;
  const LI_PER_PX = DATA.meta.li_per_px;
  const SCALE_FACTOR = 1 / Math.pow(2, MAX_ZOOM);
  const pxToLL = (x, y) => L.latLng(-y * SCALE_FACTOR, x * SCALE_FACTOR);
  const llToPx = (ll) => ({ x: ll.lng / SCALE_FACTOR, y: -ll.lat / SCALE_FACTOR });

  const LAYER_LABELS = { city: "城池关隘", sect: "宗门圣地", clan: "世家府邸", ruin: "秘境遗迹" };
  const PLANE_LABELS = { real: "真实界", heaven: "九重天", underworld: "九幽地府", cosmos: "诸天星海" };
  const ROUTE_COLORS = {
    imperial_road: { color: "#5e3819", weight: 3.0, opacity: 0.85, dash: null },
    mountain_trail: { color: "#8c6239", weight: 2.0, opacity: 0.78, dash: "6,6" },
    river_waterway: { color: "#2f6c78", weight: 3.0, opacity: 0.82, dash: null },
    sea_route: { color: "#2a5270", weight: 2.4, opacity: 0.80, dash: "8,7" },
    dimensional_portal: { color: "#a82e24", weight: 1.8, opacity: 0.56, dash: "5,8" },
  };
  const ROUTE_NAMES = {
    imperial_road: "官道驿路", mountain_trail: "山径/界内", river_waterway: "江河水路",
    sea_route: "东海航线", dimensional_portal: "界门传送",
  };
  const REALM_RANK = { "全境界": 0, "蓄气": 1, "开窍": 2, "外景": 3, "法身": 4, "传说": 5, "造化": 6, "彼岸": 7 };

  const regionMap = new Map(DATA.regions.map((r) => [r.id, r]));
  const poiMap = new Map(DATA.pois.map((p) => [p.id, p]));
  const swDimMap = new Map();
  ((DATA.assets && DATA.assets.small_world_bgs) || []).forEach((b) => {
    const dim = { width: b.width, height: b.height };
    if (b.id) swDimMap.set(b.id, dim);
    if (b.path) {
      const fstem = b.path.split("/").pop().replace(/\.[^.]+$/, "");
      swDimMap.set(fstem, dim);
    }
  });
  const shendu = poiMap.get("poi_shendu");
  const fullBounds = L.latLngBounds(pxToLL(0, H), pxToLL(W, 0));
  const straddleBounds = L.latLngBounds(pxToLL(-340, H + 340), pxToLL(W + 340, -280));

  const REALM_PORTAL_META = {
    heaven: { name: "九重天", sub: "天界 · 凌霄玉虚", img: "../assets/v4/planes/plane_heaven.jpg", medallion: "../assets/v6_bespoke/portals/portal_heaven_medallion.png?v=826", cls: "orb-heaven", lineColor: "#e6c36a" },
    real: { name: "真实界", sub: "主大陆 · 归返", img: "../assets/v3/terrain/real_world_terrain_v3.jpg", cls: "orb-real", lineColor: "#c9a35a" },
    cosmos: { name: "诸天星海", sub: "十八小世界", img: "../assets/v6_bespoke/portals/portal_cosmos_medallion.png?v=826", cls: "orb-cosmos", lineColor: "#7ab4f5" },
    underworld: { name: "九幽地府", sub: "幽冥 · 生死轮回", img: "../assets/v4/planes/plane_underworld.jpg", medallion: "../assets/v6_bespoke/portals/portal_underworld_medallion.png?v=826", cls: "orb-underworld", lineColor: "#d65b4f" },
  };

  // Bidirectional adjacency for Dijkstra
  const adj = new Map();
  DATA.pois.forEach((p) => adj.set(p.id, []));
  DATA.routes.forEach((rt) => {
    if (!adj.has(rt.from) || !adj.has(rt.to)) return;
    adj.get(rt.from).push({ to: rt.to, rt });
    adj.get(rt.to).push({ to: rt.from, rt });
  });

  const ASSET_VER = "831";
  const VOL_STORAGE_KEY = "yszz_vol";
  const SEAL_STORAGE_KEY = "yszz_seals_v1";
  const FEATURES = window.YSZZ_FEATURES || { loreQuotes: {}, samsaraMissions: [], karmaWeave: {} };
  const LORE_QUOTES = FEATURES.loreQuotes || {};
  const SAMSARA_MISSIONS = FEATURES.samsaraMissions || [];
  const SAMSARA_AFFIXES = FEATURES.samsaraAffixes || [];
  const SAMSARA_TRIGGERS = FEATURES.samsaraHiddenTriggers || [];
  const SAMSARA_HISTORY_KEY = "yszz_samsara_history_v1";
  let sealTimer = null;
  let sealFilter = "all";
  let currentMission = null;
  let currentAffixes = [];
  let currentChoiceIdx = -1;
  let currentTwist = null;
  let missionForceUnseal = false;
  let samsaraView = "lobby"; // "lobby" | "browse" | "card"
  let samsaraBrowseQuery = "";

  function loadSamsaraHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(SAMSARA_HISTORY_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }
  function pushSamsaraHistory(entry) {
    try {
      const hist = loadSamsaraHistory();
      hist.unshift({ ...entry, ts: Date.now() });
      localStorage.setItem(SAMSARA_HISTORY_KEY, JSON.stringify(hist.slice(0, 10)));
    } catch (_) {}
  }
  function rollAffixesForMission(m) {
    if (!SAMSARA_AFFIXES.length) return [];
    const want = (m.difficulty === "死亡" || m.difficulty === "终极") ? 2 : (Math.random() < 0.7 ? 2 : 1);
    const out = [];
    const used = new Set();
    if (m.difficulty === "死亡" || m.difficulty === "终极") {
      const dangers = SAMSARA_AFFIXES.filter((a) => a.tone === "danger");
      if (dangers.length) {
        const d = dangers[Math.floor(Math.random() * dangers.length)];
        out.push(d); used.add(d.id);
      }
    }
    let guard = 0;
    while (out.length < want && guard < 20) {
      guard += 1;
      const cand = SAMSARA_AFFIXES[Math.floor(Math.random() * SAMSARA_AFFIXES.length)];
      if (!used.has(cand.id)) { out.push(cand); used.add(cand.id); }
    }
    return out;
  }
  function matchHiddenTrigger() {
    const hist = loadSamsaraHistory();
    if (!hist.length || !SAMSARA_TRIGGERS.length) return null;
    for (const tr of SAMSARA_TRIGGERS) {
      if (tr.requireKind) {
        const c = hist.filter((h) => h.kind === tr.requireKind || h.difficulty === tr.requireKind).length;
        if (c >= (tr.minCount || 1)) return tr;
      } else if (tr.minRuns && hist.length >= tr.minRuns) {
        return tr;
      }
    }
    return null;
  }
  function getChoicesForMission(m) {
    if (Array.isArray(m.choices) && m.choices.length === 3) return m.choices;
    const w = m.worldName || "此界";
    return [
      { label: "奇袭破局 · 冒死争甲上", grade: "甲上", delta: "善功加成 +40%", outcome: `你于「${w}」剑走偏锋，虽触动暗险却抢先截获核心机缘，评价跃升甲上。` },
      { label: "循规蹈矩 · 稳健收官", grade: "甲", delta: "标准善功结算", outcome: `严格遵循禁制与队友配合，在「${w}」有惊无险完成主线任务。` },
      { label: "留有余地 · 换取退路", grade: "乙", delta: "善功 -15% / 风险降低", outcome: `你在关键处果断收敛锋芒，虽收益略减，却平安带走全部底牌。` },
    ];
  }

  function loadSeals() {
    try {
      const raw = localStorage.getItem(SEAL_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) { return {}; }
  }
  function saveSeals(seals) {
    try { localStorage.setItem(SEAL_STORAGE_KEY, JSON.stringify(seals)); } catch (_) {}
  }
  function updateSealBadge() {
    const n = Object.keys(loadSeals()).length;
    const badge = document.getElementById("sealCountBadge");
    if (badge) badge.textContent = String(n);
    const menuCnt = document.getElementById("sealMenuCount");
    if (menuCnt) menuCnt.textContent = `${n} 枚印玺`;
  }
  function showSealToast(msg) {
    const el = document.getElementById("sealToast");
    const txt = document.getElementById("sealToastText");
    if (!el || !txt) return;
    txt.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(sealTimer);
    sealTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }
  function recordSeal(id, name, type = "poi") {
    if (!id || !name) return;
    const seals = loadSeals();
    if (seals[id]) return;
    seals[id] = { ts: Date.now(), name, type };
    saveSeals(seals);
    updateSealBadge();
    showSealToast(`印玺入册：${name} · 已集 ${Object.keys(seals).length} 枚`);
  }
  function getLoreQuoteHtml(id, asTooltip = false) {
    const q = LORE_QUOTES[id];
    if (!q || !q.text) return "";
    const locked = activeVolume < (q.minVol || 1);
    const body = locked ? "此地风物，尚未入卷" : q.text;
    if (asTooltip) {
      return `<span class="tooltip-lore${locked ? " is-locked" : ""}">「${escapeHtml(body)}」</span>`;
    }
    return `<div class="poi-lore-quote${locked ? " is-locked" : ""}">「${escapeHtml(body)}」${locked ? ` <small>（卷${q.minVol}启封）</small>` : ""}</div>`;
  }
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function getInitialVolume() {
    try {
      const qv = new URLSearchParams(location.search).get("vol");
      if (qv) {
        const n = parseInt(qv, 10);
        if (Number.isFinite(n) && n >= 1 && n <= 8) return n;
      }
      const sv = localStorage.getItem(VOL_STORAGE_KEY);
      if (sv) {
        const n = parseInt(sv, 10);
        if (Number.isFinite(n) && n >= 1 && n <= 8) return n;
      }
    } catch (_) {}
    return 8;
  }
  function wikiHref(hash = "") {
    return `wiki.html?v=${ASSET_VER}&vol=${activeVolume}${hash}`;
  }
  function refreshWikiLinks() {
    document.querySelectorAll('[data-wiki-link="1"]').forEach((a) => {
      const raw = a.getAttribute("href") || "";
      const hashIdx = raw.indexOf("#");
      const h = hashIdx >= 0 ? raw.slice(hashIdx) : "";
      a.setAttribute("href", wikiHref(h));
    });
  }
  function displayPoiName(p) {
    if (!p) return "";
    if (p.id === "poi_changle" && activeVolume < 7) return "长乐（北周皇都）";
    return p.name || "";
  }

  // State
  const VOLUME_TO_ERA = { 1: "era_1", 2: "era_1", 3: "era_1", 4: "era_2", 5: "era_3", 6: "era_3", 7: "era_4", 8: "era_5" };
  const VOLUME_NAMES = ["", "卷一", "卷二", "卷三", "卷四", "卷五", "卷六", "卷七", "卷八"];
  let currentPlane = "real"; // real | heaven | underworld | cosmos
  let activePlaneBgKey = null;
  let activeVolume = getInitialVolume();
  let currentEra = VOLUME_TO_ERA[activeVolume];
  let viewMode = "PLANE"; // PLANE | SW | L2
  let activeSwId = null;
  let curSwW = SUB_W;
  let curSwH = SUB_H;
  let activeInteriorId = null;
  let highlightSpriteKey = null;
  let editorMode = false;
  const DEFAULT_STOPS = ["poi_shaolin", "poi_liushaji", "poi_jingangsi"];
  let routeStops = DEFAULT_STOPS.slice();
  let routeStrategy = "fastest";
  let playerRealm = "外景";
  let travelerTimer = null;
  let journeyActive = false;
  let journeyPaused = false;
  let journeyPanelOpen = false;
  let journeyIdx = 0;
  let journeyVolFilter = 0; // 0 = 全部已解锁
  let journeySpeed = 1; // 1 | 1.5 | 0.7
  let journeyStopTimer = null;

  function parsePoiVolume(str) {
    const txt = String(str || "");
    if (!txt.trim()) return 8;
    if (/番外/.test(txt)) return 8;
    const m = /第(\d+)卷/.exec(txt);
    if (!m) return 8;
    const v = parseInt(m[1], 10);
    return Number.isFinite(v) && v >= 1 ? Math.min(8, v) : 8;
  }

  function isPoiVisible(p) {
    if (!p) return false;
    return parsePoiVolume(p.first_chapter) <= activeVolume;
  }

  function syncHash(hash) {
    try {
      if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
    } catch (_) {}
  }

  function updateLayerCounts() {
    const counts = { city: 0, sect: 0, clan: 0, ruin: 0 };
    DATA.pois.forEach((p) => {
      if (!isPoiVisible(p)) return;
      if (counts[p.building_layer] !== undefined) counts[p.building_layer] += 1;
    });
    document.getElementById("cntCity").textContent = `(${counts.city})`;
    document.getElementById("cntSect").textContent = `(${counts.sect})`;
    document.getElementById("cntClan").textContent = `(${counts.clan})`;
    document.getElementById("cntRuin").textContent = `(${counts.ruin})`;
    document.getElementById("cntProps").textContent = `(${DATA.layer_counts.props})`;
  }

  function setVolume(vol, silent = false) {
    activeVolume = Math.max(1, Math.min(8, Number(vol) || 8));
    currentEra = VOLUME_TO_ERA[activeVolume] || "era_5";
    try { localStorage.setItem(VOL_STORAGE_KEY, String(activeVolume)); } catch (_) {}
    const era = DATA.eras.find((e) => e.id === currentEra);
    document.querySelectorAll("#volumeBar .vol-node").forEach((btn) => {
      const bv = Number(btn.dataset.vol);
      btn.classList.toggle("active", bv === activeVolume);
      btn.classList.toggle("reached", bv < activeVolume);
    });
    const eraTag = document.getElementById("eraTag");
    if (eraTag) eraTag.textContent = era ? era.label : "";
    refreshWikiLinks();
    updateLayerCounts();
    if (!silent && era) showStatus(`${VOLUME_NAMES[activeVolume]} · ${era.label}：${era.desc}`);
    if (viewMode === "PLANE") {
      renderPlane();
      if (activeFactionId) applyFactionVisuals(activeFactionId, false);
    } else if (viewMode === "SW" && activeSwId) {
      enterSmallWorld(activeSwId, false, journeyPanelOpen);
    } else if (viewMode === "L2" && activeInteriorId) {
      enterL2(activeInteriorId);
    }
    if (journeyPanelOpen) {
      if (journeyVolFilter > activeVolume) journeyVolFilter = 0;
      const list = getJourneyStops();
      if (journeyIdx >= list.length) journeyIdx = Math.max(0, list.length - 1);
      showJourneyPanel();
      if (viewMode === "PLANE" && currentPlane === "real") drawJourneyTrail(list, journeyIdx);
    }
  }

  const map = L.map("map", {
    crs: L.CRS.Simple, minZoom: 0, maxZoom: 4.6,
    zoomSnap: 0.05, zoomDelta: 0.35, attributionControl: false, doubleClickZoom: false,
  });

  const planeOverlay = L.layerGroup().addTo(map);
  const layerRealmPortals = L.layerGroup().addTo(map);
  const layerL2Plan = L.layerGroup().addTo(map);
  const layerZones = L.layerGroup().addTo(map);
  const layerRoutes = L.layerGroup().addTo(map);
  const layerPortals = L.layerGroup().addTo(map);
  const layerProps = L.layerGroup().addTo(map);
  const layerCities = L.layerGroup().addTo(map);
  const layerSects = L.layerGroup().addTo(map);
  const layerClans = L.layerGroup().addTo(map);
  const layerRuins = L.layerGroup().addTo(map);
  const layerNavPath = L.layerGroup().addTo(map);
  const layerSelection = L.layerGroup().addTo(map);
  const layerTraveler = L.layerGroup().addTo(map);
  const B_GROUPS = { city: layerCities, sect: layerSects, clan: layerClans, ruin: layerRuins };

  document.getElementById("cntCity").textContent = `(${DATA.layer_counts.city})`;
  document.getElementById("cntSect").textContent = `(${DATA.layer_counts.sect})`;
  document.getElementById("cntClan").textContent = `(${DATA.layer_counts.clan})`;
  document.getElementById("cntRuin").textContent = `(${DATA.layer_counts.ruin})`;
  document.getElementById("cntProps").textContent = `(${DATA.layer_counts.props})`;

  const scrollPanel = document.getElementById("scrollPanel");
  const panelBody = document.getElementById("panelBody");
  function openPanel(tab) {
    scrollPanel.classList.remove("collapsed");
    document.querySelectorAll(".ptab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  }
  let selectedNodeId = null;
  let l2PinMode = "full";
  let l2BaseZoom = 3.5;
  let loaderTimer = null;
  const prefetchSet = new Set();
  function showMapLoader(msg = "展卷中…") {
    const el = document.getElementById("mapLoader");
    const txt = document.getElementById("mapLoaderText");
    if (txt) txt.textContent = msg;
    if (el) el.classList.remove("hidden");
    clearTimeout(loaderTimer);
    loaderTimer = setTimeout(hideMapLoader, 3500);
  }
  function hideMapLoader() {
    clearTimeout(loaderTimer);
    const el = document.getElementById("mapLoader");
    if (el) el.classList.add("hidden");
  }
  function prefetchImg(url) {
    if (!url || prefetchSet.has(url)) return;
    prefetchSet.add(url);
    const i = new Image();
    i.decoding = "async";
    i.src = url;
  }
  function attachFadeOverlay(overlay, onDone) {
    overlay.once("add", () => {
      const el = overlay.getElement();
      if (el && !el.complete) el.classList.add("img-loading");
    });
    const finish = () => {
      const el = overlay.getElement();
      if (el) el.classList.remove("img-loading");
      hideMapLoader();
      if (onDone) onDone();
    };
    overlay.once("load", finish);
    overlay.once("error", finish);
  }
  const IS_DEV_MODE = new URLSearchParams(location.search).get("dev") === "1" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if (!IS_DEV_MODE) {
    ["btnEditor", "btnAssets"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
    const assetsTab = document.querySelector('.ptab[data-tab="assets"]');
    if (assetsTab) assetsTab.style.display = "none";
  }

  function openAssetLightbox({ src, title, meta = "", path = "", spriteId = "" }) {
    const modal = document.getElementById("assetLightbox");
    const img = document.getElementById("lbImg");
    const titleEl = document.getElementById("lbTitle");
    const metaEl = document.getElementById("lbMeta");
    const pathEl = document.getElementById("lbPath");
    const hlBtn = document.getElementById("lbHighlightBtn");
    if (!modal || !img) return;
    titleEl.textContent = title || "资产预览";
    metaEl.textContent = meta;
    pathEl.textContent = path || src;
    img.onload = () => {
      if (img.naturalWidth && !meta.includes("×")) {
        metaEl.textContent = meta ? `${meta} · ${img.naturalWidth}×${img.naturalHeight}` : `${img.naturalWidth}×${img.naturalHeight}`;
      }
    };
    img.src = src;
    if (hlBtn) {
      hlBtn.classList.toggle("hidden", !spriteId);
      hlBtn.onclick = spriteId ? () => {
        highlightSpriteKey = spriteId;
        showStatus(`已在全图高亮使用模型「${spriteId}」的据点`);
        renderPlane();
        closeAssetLightbox();
      } : null;
    }
    modal.classList.remove("hidden");
  }
  function closeAssetLightbox() {
    const modal = document.getElementById("assetLightbox");
    if (modal) modal.classList.add("hidden");
  }
  const lbModal = document.getElementById("assetLightbox");
  if (lbModal) {
    lbModal.addEventListener("click", (e) => { if (e.target === lbModal) closeAssetLightbox(); });
    document.getElementById("btnCloseLightbox")?.addEventListener("click", closeAssetLightbox);
    document.getElementById("lbCloseBtn")?.addEventListener("click", closeAssetLightbox);
  }
  function setSelectedNode(id) {
    selectedNodeId = id || null;
    document.querySelectorAll(".bldg-node.is-selected, .l2-pin.is-selected").forEach((el) => el.classList.remove("is-selected"));
    if (!id) return;
    const esc = (window.CSS && CSS.escape) ? CSS.escape(id) : id;
    const el = document.querySelector(`.bldg-node[data-poi-id="${esc}"]`) || document.querySelector(`.l2-pin[data-node-id="${esc}"]`);
    if (el) el.classList.add("is-selected");
  }
  function closePanel() { scrollPanel.classList.add("collapsed"); layerSelection.clearLayers(); setSelectedNode(null); }

  function focusOnPoint(x, y, forceFly = false, zoomFloor = 3.2) {
    layerSelection.clearLayers();
    L.marker(pxToLL(x, y), {
      interactive: false,
      icon: L.divIcon({
        className: "jump-icon-wrap",
        html: `<div class="selected-beacon"><span class="beacon-ring"></span><span class="beacon-ring r2"></span><span class="beacon-core"></span></div>`,
        iconSize: null,
      }),
      zIndexOffset: 200,
    }).addTo(layerSelection);

    const ll = pxToLL(x, y);
    const drawerW = scrollPanel.classList.contains("collapsed") ? 0 : 368;
    const sz = map.getSize();
    const pt = map.latLngToContainerPoint(ll);
    const inSafeBox = pt.x >= 44 && pt.x <= sz.x - drawerW - 36 && pt.y >= 44 && pt.y <= sz.y - 68;

    // Never jump or zoom into empty space when the clicked POI is already comfortably visible!
    if (!forceFly && inSafeBox) return;

    const targetZ = forceFly ? Math.max(map.getZoom(), zoomFloor) : map.getZoom();
    const pxPerScreen = Math.pow(2, MAX_ZOOM - targetZ);
    const offsetX = drawerW ? 184 * pxPerScreen : 0;
    const dest = pxToLL(x + offsetX, y);
    if (forceFly) map.flyTo(dest, targetZ, { duration: 0.45 });
    else map.panTo(dest, { animate: true, duration: 0.35 });
  }

  function spriteUrlForEra(p) {
    const st = (p.era_overrides && p.era_overrides[currentEra]) || "normal";
    // Bespoke v6 sprites don't have separate v4/variants PNGs; rely on CSS tinting (.state-damaged / .state-sealed) so zero 404s occur!
    if (st === "normal" || (p.sprite_key || "").startsWith("bespoke_")) return { url: p.sprite, state: st };
    return { url: `../assets/v4/variants/${st}/${p.sprite_key}.png`, state: st };
  }

  function clearLayers(keepSelection = false) {
    Object.values(B_GROUPS).forEach((g) => g.clearLayers());
    layerRealmPortals.clearLayers();
    layerL2Plan.clearLayers();
    layerProps.clearLayers();
    layerZones.clearLayers();
    layerRoutes.clearLayers();
    layerPortals.clearLayers();
    if (!keepSelection) layerSelection.clearLayers();
  }

  function buildAstrolabeFrameSvg() {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("overflow", "visible");
    svg.setAttribute("aria-hidden", "true");
    svg.style.pointerEvents = "none";
    svg.style.overflow = "visible";

    // Build repeating celestial degree tick marks & 28-mansion/Bagua rail markers
    const topBotTicks = [];
    for (let x = 160; x <= W - 160; x += 64) {
      const major = (x - 160) % 256 === 0;
      const len = major ? 18 : 9;
      const sw = major ? 4 : 2;
      const col = major ? "#f3d589" : "#b88d48";
      topBotTicks.push(`<line x1="${x}" y1="${-28}" x2="${x}" y2="${-28 + len}" stroke="${col}" stroke-width="${sw}" opacity="${major ? 0.92 : 0.62}"/>`);
      topBotTicks.push(`<line x1="${x}" y1="${H + 28}" x2="${x}" y2="${H + 28 - len}" stroke="${col}" stroke-width="${sw}" opacity="${major ? 0.92 : 0.62}"/>`);
      if (major && x > 320 && x < W - 320) {
        topBotTicks.push(`<circle cx="${x}" cy="${-38}" r="4.5" fill="#70c8ad" stroke="#f3d589" stroke-width="1.8" opacity="0.88"/>`);
        topBotTicks.push(`<circle cx="${x}" cy="${H + 38}" r="4.5" fill="#70c8ad" stroke="#f3d589" stroke-width="1.8" opacity="0.88"/>`);
      }
    }
    const sideTicks = [];
    for (let y = 160; y <= H - 160; y += 64) {
      const major = (y - 160) % 256 === 0;
      const len = major ? 18 : 9;
      const sw = major ? 4 : 2;
      const col = major ? "#f3d589" : "#b88d48";
      sideTicks.push(`<line x1="${-28}" y1="${y}" x2="${-28 + len}" y2="${y}" stroke="${col}" stroke-width="${sw}" opacity="${major ? 0.92 : 0.62}"/>`);
      sideTicks.push(`<line x1="${W + 28}" y1="${y}" x2="${W + 28 - len}" y2="${y}" stroke="${col}" stroke-width="${sw}" opacity="${major ? 0.92 : 0.62}"/>`);
      if (major && y > 320 && y < H - 320) {
        sideTicks.push(`<circle cx="${-38}" cy="${y}" r="4.5" fill="#70c8ad" stroke="#f3d589" stroke-width="1.8" opacity="0.88"/>`);
        sideTicks.push(`<circle cx="${W + 38}" cy="${y}" r="4.5" fill="#70c8ad" stroke="#f3d589" stroke-width="1.8" opacity="0.88"/>`);
      }
    }

    // Golden constellation star-lines (二十八星宿) along all 4 outer bronze rails
    const constellations = [];
    const addStarChain = (pts) => {
      const d = pts.map(([px, py]) => `${px},${py}`).join(" ");
      constellations.push(`<polyline points="${d}" fill="none" stroke="#e9c46d" stroke-width="2.2" opacity="0.72"/>`);
      pts.forEach(([px, py], i) => {
        const big = i % 2 === 0;
        constellations.push(`<circle cx="${px}" cy="${py}" r="${big ? 6 : 4}" fill="#fff3c6" stroke="#c89a40" stroke-width="1.4" opacity="${big ? 0.95 : 0.82}"/>`);
        if (big) constellations.push(`<circle cx="${px}" cy="${py}" r="11" fill="#ffe696" opacity="0.22"/>`);
      });
    };
    const hOffsets = [460, 1080, 1740, 2360, 3560, 4180, 4840, 5460];
    hOffsets.forEach((sx, idx) => {
      const wave = idx % 2 === 0 ? [0, -11, 5, -7, 9] : [8, -8, 10, -5, 2];
      addStarChain(wave.map((dy, i) => [sx + i * 74, -26 + dy]));
      addStarChain(wave.map((dy, i) => [sx + i * 74, H + 26 - dy]));
    });
    const vOffsets = [420, 1020, 2060, 2660];
    vOffsets.forEach((sy, idx) => {
      const wave = idx % 2 === 0 ? [0, -10, 6, -6, 8] : [7, -9, 9, -4, 1];
      addStarChain(wave.map((dx, i) => [-26 + dx, sy + i * 76]));
      addStarChain(wave.map((dx, i) => [W + 26 - dx, sy + i * 76]));
    });

    const cornerBracket = (cx, cy, sx, sy) => `
      <g transform="translate(${cx},${cy}) scale(${sx},${sy})">
        <!-- Heavy mechanical bronze corner flange -->
        <path d="M -52,-52 L 240,-52 L 266,-26 L 266,4 L 22,4 L 4,22 L 4,266 L -26,266 L -52,240 Z"
              fill="url(#frameBronze)" stroke="#f0cc79" stroke-width="4" stroke-linejoin="round"/>
        <!-- Inner recessed gilded bevel plate -->
        <path d="M -38,-38 L 220,-38 L 242,-16 L 14,-16 L -16,14 L -16,242 L -38,220 Z"
              fill="#22160c" fill-opacity="0.72" stroke="url(#frameGold)" stroke-width="2.6"/>
        <!-- Auspicious cloud (祥云) scroll filigree -->
        <path d="M 38,-22 C 62,-44 96,-34 108,-16 C 122,-32 152,-30 166,-14"
              fill="none" stroke="#f4d68c" stroke-width="3.2" stroke-linecap="round" opacity="0.9"/>
        <path d="M -22,38 C -44,62 -34,96 -16,108 C -32,122 -30,152 -14,166"
              fill="none" stroke="#f4d68c" stroke-width="3.2" stroke-linecap="round" opacity="0.9"/>
        <!-- Corner celestial hinge medallion & jade cabochon -->
        <circle cx="-18" cy="-18" r="30" fill="url(#frameBronze)" stroke="#f7dc94" stroke-width="4"/>
        <circle cx="-18" cy="-18" r="20" fill="none" stroke="#c89e4e" stroke-width="2" stroke-dasharray="5 4"/>
        <circle cx="-18" cy="-18" r="12" fill="url(#frameJade)" stroke="#f8e3a8" stroke-width="2.5"/>
        <circle cx="-22" cy="-22" r="3.5" fill="#d9fff0" opacity="0.82"/>
        <!-- Rivets -->
        <circle cx="52" cy="-40" r="4" fill="#f7dc94" stroke="#3c2612" stroke-width="1.5"/>
        <circle cx="198" cy="-40" r="4" fill="#f7dc94" stroke="#3c2612" stroke-width="1.5"/>
        <circle cx="-40" cy="52" r="4" fill="#f7dc94" stroke="#3c2612" stroke-width="1.5"/>
        <circle cx="-40" cy="198" r="4" fill="#f7dc94" stroke="#3c2612" stroke-width="1.5"/>
      </g>`;

    const edgeClasp = (x, y, rot, col) => `
      <g transform="translate(${x},${y}) rotate(${rot})">
        <path d="M -180,-34 L 180,-34 L 154,8 L -154,8 Z" fill="url(#frameBronze)" stroke="${col}" stroke-width="3.2"/>
        <path d="M -126,-24 L 126,-24 L 106,0 L -106,0 Z" fill="#1e140c" fill-opacity="0.72" stroke="${col}" stroke-width="1.8" opacity="0.9"/>
        <circle cx="-132" cy="-14" r="5" fill="${col}"/>
        <circle cx="132" cy="-14" r="5" fill="${col}"/>
      </g>`;

    svg.innerHTML = `
      <defs>
        <linearGradient id="frameBronze" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#2c1d11"/>
          <stop offset="28%" stop-color="#75552d"/>
          <stop offset="52%" stop-color="#b08a49"/>
          <stop offset="76%" stop-color="#5d4020"/>
          <stop offset="100%" stop-color="#291a0f"/>
        </linearGradient>
        <linearGradient id="frameGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#8e6426"/>
          <stop offset="25%" stop-color="#f2d282"/>
          <stop offset="50%" stop-color="#fff2c4"/>
          <stop offset="75%" stop-color="#dfb562"/>
          <stop offset="100%" stop-color="#8e6426"/>
        </linearGradient>
        <radialGradient id="frameJade" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#9be8ce"/>
          <stop offset="48%" stop-color="#3c8d75"/>
          <stop offset="100%" stop-color="#194438"/>
        </radialGradient>
      </defs>
      <!-- Outer drop bevel & heavy antique bronze frame -->
      <rect x="-46" y="-46" width="${W + 92}" height="${H + 92}" rx="8" fill="none" stroke="#180f08" stroke-width="24" opacity="0.88"/>
      <rect x="-26" y="-26" width="${W + 52}" height="${H + 52}" rx="4" fill="none" stroke="url(#frameBronze)" stroke-width="46"/>
      <!-- Recessed dark-bronze coordinate channel -->
      <rect x="-26" y="-26" width="${W + 52}" height="${H + 52}" fill="none" stroke="#23160c" stroke-width="22" opacity="0.72"/>
      <!-- Engraved astrolabe degree ring rails -->
      <rect x="-38" y="-38" width="${W + 76}" height="${H + 76}" fill="none" stroke="url(#frameGold)" stroke-width="3.6" opacity="0.92"/>
      <rect x="-14" y="-14" width="${W + 28}" height="${H + 28}" fill="none" stroke="#c79e52" stroke-width="2" stroke-dasharray="14 8" opacity="0.72"/>
      <!-- Inner crisp gilded hairline bordering original map canvas -->
      <rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#f0cd7e" stroke-width="5" opacity="0.96"/>
      <rect x="6" y="6" width="${W - 12}" height="${H - 12}" fill="none" stroke="#3c2612" stroke-width="3" opacity="0.65"/>
      <!-- Repeating degree ticks, jade studs & golden constellation star-lines -->
      <g>${topBotTicks.join("")}${sideTicks.join("")}</g>
      <g>${constellations.join("")}</g>
      <!-- Mid-edge celestial meridian clasps -->
      ${edgeClasp(W * 0.5, -18, 0, "#f0cd7e")}
      ${edgeClasp(W * 0.5, H + 18, 180, "#e25d4e")}
      ${edgeClasp(-18, H * 0.5, -90, "#f0cd7e")}
      ${edgeClasp(W + 18, H * 0.5, 90, "#8ac4ff")}
      <!-- Four heavy mechanical bronze & jade corner brackets -->
      ${cornerBracket(0, 0, 1, 1)}
      ${cornerBracket(W, 0, -1, 1)}
      ${cornerBracket(0, H, 1, -1)}
      ${cornerBracket(W, H, -1, -1)}
    `;
    return svg;
  }

  function buildPortalBezelSvg(pk) {
    if (pk === "heaven") {
      // 玄门大阵·通天结界：金玉双环 + 八卦卦象 + 祥云符纹
      const trigrams = ["☰", "☱", "☲", "☳", "☴", "☵", "☶", "☷"];
      const trigramNodes = trigrams.map((g, i) => {
        const a = (i * 45 - 90) * Math.PI / 180;
        const x = (120 + Math.cos(a) * 97).toFixed(1);
        const y = (120 + Math.sin(a) * 97).toFixed(1);
        return `<text x="${x}" y="${y}" transform="rotate(${i * 45} ${x} ${y})" text-anchor="middle" dominant-baseline="central" font-size="13.5" font-weight="700" fill="#fff0be" stroke="#5b3e14" stroke-width="0.6" opacity="0.96">${g}</text>`;
      }).join("");
      const lotusStuds = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) =>
        `<polygon points="120,27 124,35 120,41 116,35" transform="rotate(${deg} 120 120)" fill="${deg % 90 === 0 ? "#85e3c6" : "#f7db8f"}" stroke="#3b260c" stroke-width="0.9"/>`
      ).join("");
      return `<svg class="portal-astrolabe bezel-heaven" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <linearGradient id="bhGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4c8"/><stop offset="45%" stop-color="#e3b659"/><stop offset="100%" stop-color="#7c551c"/>
          </linearGradient>
          <linearGradient id="bhJade" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#aef4dc"/><stop offset="50%" stop-color="#459d82"/><stop offset="100%" stop-color="#1e4d3f"/>
          </linearGradient>
        </defs>
        <!-- Outer rotating Bagua golden-jade seal ring -->
        <g class="astro-outer">
          <circle cx="120" cy="120" r="108" fill="none" stroke="url(#bhGold)" stroke-width="2.2" stroke-dasharray="14 6 3 6" opacity="0.88"/>
          <circle cx="120" cy="120" r="97" fill="none" stroke="#1e3c34" stroke-opacity="0.72" stroke-width="17"/>
          <circle cx="120" cy="120" r="105.5" fill="none" stroke="url(#bhJade)" stroke-width="2.2"/>
          <circle cx="120" cy="120" r="88.5" fill="none" stroke="url(#bhGold)" stroke-width="2.4"/>
          ${trigramNodes}
        </g>
        <!-- Counter-rotating inner cloud-scroll & lotus-diamond ring -->
        <g class="astro-inner">
          <circle cx="120" cy="120" r="82" fill="none" stroke="#f7e2a2" stroke-width="1.3" stroke-dasharray="5 5" opacity="0.85"/>
          <circle cx="120" cy="120" r="78" fill="none" stroke="url(#bhJade)" stroke-width="1.6" opacity="0.75"/>
          ${lotusStuds}
        </g>
        <!-- Static cardinal celestial anchors -->
        <g class="astro-static" fill="none" stroke="url(#bhGold)">
          <polygon points="120,2 126,15 114,15" fill="#fff0be" stroke="#5b3e14" stroke-width="1"/>
          <polygon points="120,238 126,225 114,225" fill="#fff0be" stroke="#5b3e14" stroke-width="1"/>
          <polygon points="2,120 15,126 15,114" fill="#fff0be" stroke="#5b3e14" stroke-width="1"/>
          <polygon points="238,120 225,126 225,114" fill="#fff0be" stroke="#5b3e14" stroke-width="1"/>
        </g>
      </svg>`;
    }

    if (pk === "cosmos") {
      // 浑天仪轨·星海透镜：古铜齿轮 + 刻度星环 + 浑天经纬指针
      const gearTeeth = [];
      for (let i = 0; i < 40; i++) {
        const deg = i * 9;
        gearTeeth.push(`<rect x="117.6" y="4" width="4.8" height="${i % 5 === 0 ? 11 : 7}" rx="0.8" transform="rotate(${deg} 120 120)" fill="${i % 5 === 0 ? "#e6be72" : "#9c7440"}" stroke="#2c1d10" stroke-width="0.6"/>`);
      }
      const ticks = [];
      for (let i = 0; i < 72; i++) {
        const deg = i * 5;
        const major = i % 6 === 0;
        ticks.push(`<line x1="120" y1="${major ? 22 : 25}" x2="120" y2="30" transform="rotate(${deg} 120 120)" stroke="${major ? "#9fd0ff" : "#d8b068"}" stroke-width="${major ? 1.8 : 0.9}" opacity="${major ? 0.95 : 0.65}"/>`);
      }
      return `<svg class="portal-astrolabe bezel-cosmos" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <linearGradient id="bcBronze" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f0cb82"/><stop offset="40%" stop-color="#9b6e35"/><stop offset="78%" stop-color="#5b3e1d"/><stop offset="100%" stop-color="#d2a458"/>
          </linearGradient>
        </defs>
        <!-- Outer clockwork bronze gear teeth ring -->
        <g class="astro-outer">
          ${gearTeeth.join("")}
          <circle cx="120" cy="120" r="103" fill="none" stroke="url(#bcBronze)" stroke-width="8"/>
          <circle cx="120" cy="120" r="107" fill="none" stroke="#f5dc9f" stroke-width="1.2" opacity="0.85"/>
          <circle cx="120" cy="120" r="99" fill="none" stroke="#2d1f12" stroke-width="1.6"/>
        </g>
        <!-- Mid degree-notch ring & constellation markers -->
        <g class="astro-mid">
          <circle cx="120" cy="120" r="94" fill="none" stroke="#182238" stroke-opacity="0.78" stroke-width="10"/>
          <circle cx="120" cy="120" r="98" fill="none" stroke="url(#bcBronze)" stroke-width="1.5"/>
          <circle cx="120" cy="120" r="89" fill="none" stroke="#85c1ff" stroke-width="1.2" stroke-dasharray="6 4 2 4" opacity="0.85"/>
          ${ticks.join("")}
        </g>
        <!-- Inner counter-rotating oblique armillary meridian arcs -->
        <g class="astro-inner" fill="none">
          <ellipse cx="120" cy="120" rx="82" ry="30" transform="rotate(28 120 120)" stroke="#8ec8ff" stroke-width="1" stroke-dasharray="5 5" opacity="0.62"/>
          <ellipse cx="120" cy="120" rx="82" ry="30" transform="rotate(-34 120 120)" stroke="#d9b468" stroke-width="1" opacity="0.52"/>
          <circle cx="120" cy="120" r="81" stroke="url(#bcBronze)" stroke-width="2" stroke-dasharray="16 8"/>
        </g>
        <!-- Static cardinal astrolabe pointers & star jewels -->
        <g class="astro-static">
          <polygon points="120,0 126,18 120,14 114,18" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>
          <polygon points="120,240 126,222 120,226 114,222" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>
          <polygon points="0,120 18,126 14,120 18,114" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>
          <polygon points="240,120 222,126 226,120 222,114" fill="#9fd0ff" stroke="#1b2b4a" stroke-width="1"/>
          <circle cx="48" cy="48" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/>
          <circle cx="192" cy="48" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/>
          <circle cx="48" cy="192" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/>
          <circle cx="192" cy="192" r="4" fill="#a8d4ff" stroke="#2c1d10" stroke-width="1.2"/>
        </g>
      </svg>`;
    }

    if (pk === "underworld") {
      // 幽冥封印·九幽大阵：乌铁棘刺 + 血红符文 + 镇压断链
      const spikes = [];
      for (let i = 0; i < 12; i++) {
        const deg = i * 30;
        const len = i % 2 === 0 ? 18 : 11;
        spikes.push(`<polygon points="120,${18 - len} 126,22 120,28 114,22" transform="rotate(${deg} 120 120)" fill="url(#buIron)" stroke="#e05344" stroke-width="${i % 2 === 0 ? 1.1 : 0.7}"/>`);
      }
      const runes = ["幽", "冥", "煞", "狱", "轮", "劫", "鬼", "封"];
      const runeNodes = runes.map((ch, i) => {
        const a = (i * 45 - 90) * Math.PI / 180;
        const x = (120 + Math.cos(a) * 96).toFixed(1);
        const y = (120 + Math.sin(a) * 96).toFixed(1);
        return `<text x="${x}" y="${y}" transform="rotate(${i * 45} ${x} ${y})" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="800" fill="#ff7362" opacity="0.95">${ch}</text>`;
      }).join("");
      return `<svg class="portal-astrolabe bezel-underworld" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <linearGradient id="buIron" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#5a433d"/><stop offset="45%" stop-color="#261918"/><stop offset="100%" stop-color="#120b0b"/>
          </linearGradient>
        </defs>
        <!-- Outer rotating dark-iron & glowing crimson rune ring -->
        <g class="astro-outer">
          ${spikes.join("")}
          <circle cx="120" cy="120" r="96" fill="none" stroke="url(#buIron)" stroke-width="18"/>
          <circle cx="120" cy="120" r="105" fill="none" stroke="#c83d30" stroke-width="2" stroke-dasharray="18 6"/>
          <circle cx="120" cy="120" r="87" fill="none" stroke="#e45344" stroke-width="1.8"/>
          ${runeNodes}
        </g>
        <!-- Counter-rotating jagged seal arc -->
        <g class="astro-inner" fill="none">
          <circle cx="120" cy="120" r="80" stroke="#ff5c4a" stroke-width="1.6" stroke-dasharray="10 8 2 6" opacity="0.86"/>
          <circle cx="120" cy="120" r="76" stroke="#6e1f1c" stroke-width="2.4" opacity="0.85"/>
        </g>
        <!-- Static iron ritual anchors -->
        <g class="astro-static">
          <circle cx="120" cy="12" r="4" fill="#ff6a56" stroke="#1e0d0c" stroke-width="1.2"/>
          <circle cx="120" cy="228" r="4" fill="#ff6a56" stroke="#1e0d0c" stroke-width="1.2"/>
          <circle cx="12" cy="120" r="4" fill="#ff6a56" stroke="#1e0d0c" stroke-width="1.2"/>
          <circle cx="228" cy="120" r="4" fill="#ff6a56" stroke="#1e0d0c" stroke-width="1.2"/>
        </g>
      </svg>`;
    }

    // Default / Return to Real World bezel
    return `<svg class="portal-astrolabe bezel-real" viewBox="0 0 240 240" aria-hidden="true">
      <g class="astro-outer" fill="none">
        <circle cx="120" cy="120" r="103" stroke="#e6c373" stroke-width="3" stroke-dasharray="14 6 3 6" opacity="0.9"/>
        <circle cx="120" cy="120" r="95" stroke="#8a622e" stroke-width="8" opacity="0.78"/>
        <circle cx="120" cy="120" r="89" stroke="#f6dfa0" stroke-width="1.6"/>
      </g>
      <g class="astro-inner" fill="none">
        <circle cx="120" cy="120" r="81" stroke="#64be9f" stroke-width="1.4" stroke-dasharray="6 6" opacity="0.82"/>
      </g>
    </svg>`;
  }

  function buildPortalAuraSvg(pk) {
    const col = pk === "underworld" ? "#ff6854" : "#f6dc90";
    const sub = pk === "underworld" ? "#d23f32" : "#78d4b8";
    return `<svg class="portal-astrolabe portal-aura-svg bezel-${pk}" viewBox="0 0 240 240" aria-hidden="true">
      <g class="astro-outer" fill="none">
        <circle cx="120" cy="120" r="113" stroke="${col}" stroke-width="1.4" stroke-dasharray="14 10 3 10" opacity="0.72"/>
        <circle cx="120" cy="120" r="108" stroke="${sub}" stroke-width="0.9" stroke-dasharray="4 14" opacity="0.58"/>
        <circle cx="120" cy="7" r="2.8" fill="${col}" opacity="0.92"/>
        <circle cx="120" cy="233" r="2.8" fill="${col}" opacity="0.92"/>
        <circle cx="7" cy="120" r="2.8" fill="${col}" opacity="0.92"/>
        <circle cx="233" cy="120" r="2.8" fill="${col}" opacity="0.92"/>
      </g>
    </svg>`;
  }

  function renderRealmPortals() {
    layerRealmPortals.clearLayers();
    // 乾坤仪轨仙金画框：multi-layered antique bronze, gilded gold & jade astrolabe border
    L.svgOverlay(buildAstrolabeFrameSvg(), fullBounds, {
      interactive: false,
      className: "map-astrolabe-frame",
      zIndex: 390,
    }).addTo(layerRealmPortals);

    // Three corner/edge integrated celestial portals
    const SLOTS = {
      heaven: [-60, -20],             // 左上角侵蚀切入：九重天
      cosmos: [W + 60, -20],          // 右上角侵蚀切入：诸天星海
      underworld: [W * 0.50, H + 40], // 正下方裂隙涌入：九幽地府
    };
    const items = currentPlane === "real"
      ? [{ plane: "heaven", pos: SLOTS.heaven }, { plane: "cosmos", pos: SLOTS.cosmos }, { plane: "underworld", pos: SLOTS.underworld }]
      : Object.keys(SLOTS).map((pk) => ({ plane: pk === currentPlane ? "real" : pk, pos: SLOTS[pk] }));
    const orbSz = Math.round(Math.max(96, Math.min(168, 126 * Math.pow(1.14, map.getZoom() - 2.1))));
    items.forEach(({ plane: pk, pos: [ox, oy] }) => {
      const meta = REALM_PORTAL_META[pk];
      const useMed = !!meta.medallion;
      const medSz = Math.round(orbSz * 1.36);
      const wrapSz = useMed ? medSz + 26 : orbSz + 46;
      const innerHtml = useMed
        ? `${buildPortalAuraSvg(pk)}
           <div class="portal-medallion-wrap" style="width:${medSz}px;height:${medSz}px;">
             <img class="portal-medallion-img" src="${meta.medallion}" alt="${meta.name}" draggable="false"/>
           </div>`
        : `${buildPortalBezelSvg(pk)}
           <div class="portal-frame" style="width:${orbSz}px;height:${orbSz}px;">
             <img src="${meta.img}" alt="${meta.name}" draggable="false"/>
           </div>`;
      const m = L.marker(pxToLL(ox, oy), {
        icon: L.divIcon({
          className: "zone-title-wrap",
          html: `<div class="wow-portal ${meta.cls}${useMed ? " has-medallion" : ""}" style="width:${wrapSz}px;height:${wrapSz}px;">
            <span class="portal-rift-breach"></span>
            <span class="portal-vortex"></span>
            ${innerHtml}
            <div class="portal-ribbon"><strong>${meta.name}</strong><small>${meta.sub}</small></div>
          </div>`,
          iconSize: null,
        }),
        zIndexOffset: 540,
      }).addTo(layerRealmPortals);
      m.on("click", (e) => { L.DomEvent.stopPropagation(e); switchPlane(pk); });
    });
  }

  function spriteSize(scale, z) {
    if (viewMode === "L2") return Math.round(Math.max(48, Math.min(128, 76 * (scale || 1) * Math.pow(1.18, z - 2))));
    if (viewMode === "SW") return Math.round(Math.max(42, Math.min(116, 66 * (scale || 1) * Math.pow(1.18, z - 2))));
    if (z <= 2.0) return Math.round(Math.max(28, 36 * (scale || 1)));
    if (z <= 2.65) return Math.round(Math.max(34, 44 * (scale || 1)));
    if (z <= 3.5) return Math.round(Math.max(42, 56 * (scale || 1)));
    return Math.round(Math.max(46, 66 * (scale || 1)));
  }

  function isCosmosRegionVisible(r) {
    if (!r || r.plane !== "cosmos") return true;
    if (r.id === "multiverse_samsara" || r.id === "multiverse_dungeons") return true;
    return DATA.pois.some((p) => p.region_id === r.id && isPoiVisible(p));
  }

  function updateHud() {
    document.getElementById("planeBadge").textContent = PLANE_LABELS[currentPlane] || "真实界";
    const isSubView = viewMode === "L2" || viewMode === "SW";
    const l2Expanded = isSubView && (l2PinMode === "full" || map.getZoom() >= l2BaseZoom + 0.5);
    document.body.className = `plane-${currentPlane}`
      + (document.getElementById("chkLayerLabels").checked ? "" : " hide-labels")
      + (isSubView ? (l2Expanded ? " l2-expanded" : " l2-compact") : "")
      + (viewMode === "PLANE" && currentPlane === "real" && map.getZoom() <= 2.65 ? " zoom-overview" : "");
    const l2ModeBtn = document.getElementById("btnL2Mode");
    if (l2ModeBtn) {
      l2ModeBtn.classList.toggle("hidden", !isSubView);
      l2ModeBtn.textContent = l2PinMode === "compact" ? "标注：精简" : "标注：全显";
      l2ModeBtn.classList.toggle("ghost", l2PinMode === "compact");
    }
    const z = map.getZoom();
    document.getElementById("lodBadge").textContent =
      viewMode === "L2" ? "L2 内图" : viewMode === "SW" ? "小世界" : z >= 4.5 ? "近景" : z > 2.0 ? "详图" : "总图";
    const bt = document.getElementById("breadcrumbText");
    const backBtn = document.getElementById("btnStepBack");
    const homeBtn = document.getElementById("btnHome");
    if (viewMode === "PLANE") {
      if (currentPlane === "cosmos") {
        const allSw = DATA.regions.filter((r) => r.layer === "small_world");
        const visSw = allSw.filter((r) => isCosmosRegionVisible(r)).length;
        bt.textContent = `诸天星海 · 已解锁 ${visSw}/${allSw.length} 小世界 · ${VOLUME_NAMES[activeVolume]}`;
      } else {
        bt.textContent = `${PLANE_LABELS[currentPlane]} · ${VOLUME_NAMES[activeVolume]} · ${DATA.eras.find((e) => e.id === currentEra)?.label || ""}`;
      }
      backBtn.classList.toggle("hidden", currentPlane === "real");
      homeBtn.classList.add("hidden");
    } else if (viewMode === "SW") {
      bt.textContent = `诸天星海 › ${regionMap.get(activeSwId)?.name || activeSwId}`;
      backBtn.classList.remove("hidden"); homeBtn.classList.remove("hidden");
    } else {
      bt.textContent = `${PLANE_LABELS[currentPlane]} › ${DATA.interior_maps[activeInteriorId]?.title || ""}`;
      backBtn.classList.remove("hidden"); homeBtn.classList.remove("hidden");
    }
  }

  function updateScale() {
    const lbl = document.getElementById("scaleLabel");
    if (currentPlane === "cosmos" || viewMode === "SW") { lbl.textContent = "独立界域"; return; }
    if (viewMode === "L2") { lbl.textContent = "内图 · 约 200 丈"; return; }
    const raw = Math.pow(2, MAX_ZOOM - map.getZoom()) * 100 * LI_PER_PX;
    const steps = [50, 100, 200, 300, 500, 1000, 1500, 2000, 3000];
    lbl.textContent = `${steps.find((s) => s >= raw * 0.65) || 3000} 里`;
  }

  function updateZoomStyles() {
    const z = map.getZoom();
    const isRealPlane = viewMode === "PLANE" && currentPlane === "real";
    document.body.classList.toggle("zoom-overview", isRealPlane && z <= 2.65);
    document.querySelectorAll(".bldg-node").forEach((node) => {
      const sc = parseFloat(node.dataset.scale || "1") || 1;
      const tier = Number(node.dataset.tier || 2);
      const isHub = node.dataset.hub === "1";
      const sz = spriteSize(sc, z);
      const img = node.querySelector(".bldg-sprite");
      if (img) { img.style.width = `${sz}px`; img.style.height = `${sz}px`; }
      node.classList.toggle("lod-hidden", isRealPlane && z <= 2.0 && tier !== 1);
      node.classList.toggle("label-hover-only", isRealPlane && z < 3.0 && !isHub && tier !== 1);
    });
    requestAnimationFrame(declutterPlaneLabels);
  }

  function declutterPlaneLabels() {
    const nodes = Array.from(document.querySelectorAll(".bldg-node"));
    nodes.forEach((n) => n.classList.remove("label-collided"));
    if (viewMode !== "PLANE" || map.getZoom() >= 4.2) return;
    const candidates = nodes.filter((n) => !n.classList.contains("lod-hidden") && !n.classList.contains("label-hover-only"));
    candidates.sort((a, b) => {
      const aHub = a.dataset.hub === "1" ? 0 : 1;
      const bHub = b.dataset.hub === "1" ? 0 : 1;
      if (aHub !== bHub) return aHub - bHub;
      const aTier = Number(a.dataset.tier || 2) === 1 ? 0 : 1;
      const bTier = Number(b.dataset.tier || 2) === 1 ? 0 : 1;
      return aTier - bTier;
    });
    const pad = 4;
    const placed = [];
    for (const node of candidates) {
      const lbl = node.querySelector(".bldg-label");
      if (!lbl) continue;
      const r = lbl.getBoundingClientRect();
      if (!r || r.width === 0 || r.height === 0) continue;
      const box = { l: r.left - pad, r: r.right + pad, t: r.top - pad, b: r.bottom + pad };
      let hit = false;
      for (const p of placed) {
        if (!(box.r < p.l || box.l > p.r || box.b < p.t || box.t > p.b)) {
          hit = true;
          break;
        }
      }
      if (hit) {
        node.classList.add("label-collided");
      } else {
        placed.push(box);
      }
    }
  }

  function resolveNearestSpritePoiId(fallbackId, origEvent) {
    if (origEvent && origEvent.target && origEvent.target.closest && origEvent.target.closest(".bldg-label")) {
      return fallbackId;
    }
    if (!origEvent || typeof origEvent.clientX !== "number") return fallbackId;
    const cx = origEvent.clientX, cy = origEvent.clientY;
    let bestId = fallbackId, bestDist = Infinity;
    document.querySelectorAll(".bldg-node:not(.lod-hidden)").forEach((node) => {
      const sprite = node.querySelector(".bldg-sprite");
      if (!sprite) return;
      const r = sprite.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const d = Math.hypot(cx - (r.left + r.width / 2), cy - (r.top + r.height / 2));
      const limit = Math.max(48, r.width * 0.72);
      if (d <= limit && d < bestDist) {
        bestDist = d;
        bestId = node.dataset.poiId || fallbackId;
      }
    });
    return bestId;
  }

  function addPoiSprite(group, p, szScale = 1.0, customOnClick = null) {
    const { url: rawUrl, state } = spriteUrlForEra(p);
    const url = rawUrl && !rawUrl.includes("?") ? `${rawUrl}?v=${ASSET_VER}` : rawUrl;
    const pLabel = displayPoiName(p);
    const hubBoost = p.has_interior ? 1.12 : 1.0;
    const effScale = (p.sprite_scale || 1) * szScale * hubBoost;
    const z = map.getZoom();
    const sz = spriteSize(effScale, z);
    const stCls = state !== "normal" ? ` state-${state}` : "";
    const intCls = p.has_interior ? " has-interior is-l2-hub" : "";
    const isRealPlane = viewMode === "PLANE" && currentPlane === "real";
    const lodHiddenCls = (isRealPlane && z <= 2.0 && (p.tier || 2) !== 1) ? " lod-hidden" : "";
    const hoverOnlyCls = (isRealPlane && z < 3.0 && !p.has_interior && (p.tier || 2) !== 1) ? " label-hover-only" : "";
    const hlCls = highlightSpriteKey ? (p.sprite_key === highlightSpriteKey ? " asset-hl" : " asset-dim") : "";
    const stTag = state === "damaged" ? " [毁]" : state === "sealed" ? " [封]" : "";
    const hubLabel = (p.id === "poi_shendu" || p.id === "poi_changle") ? "皇都"
      : (p.building_layer === "clan") ? "世家"
      : (p.building_layer === "sect" || p.building_layer === "ruin") ? "宗门"
      : "主城";
    const hubBadge = p.has_interior ? `<em class="l2-tag">${hubLabel}</em>` : "";
    const fallbackSrc = escapeHtml(p.sprite || "");
    const m = L.marker(pxToLL(p.x, p.y), {
      draggable: editorMode,
      riseOnHover: true,
      riseOffset: 1600,
      icon: L.divIcon({
        className: "bldg-icon-wrap",
        html: `<div class="bldg-node${stCls}${intCls}${lodHiddenCls}${hoverOnlyCls}${hlCls}" data-poi-id="${escapeHtml(p.id)}" data-scale="${effScale.toFixed(3)}" data-tier="${p.tier || 2}" data-hub="${p.has_interior ? 1 : 0}"><img class="bldg-sprite" loading="lazy" decoding="async" src="${escapeHtml(url)}" onerror="this.onerror=null;this.src='${fallbackSrc}'" style="width:${sz}px;height:${sz}px;" draggable="false"/><span class="bldg-label">${hubBadge}${escapeHtml(pLabel)}${stTag}</span></div>`,
        iconSize: null,
      }),
      zIndexOffset: (p.tier === 1 ? 400 : 250) + (p.has_interior ? 120 : 0) + (p.sprite_key === highlightSpriteKey ? 600 : 0),
    });
    const tipMeta = [LAYER_LABELS[p.building_layer] || "地标", p.first_chapter || ""].filter(Boolean).join(" · ");
    m.bindTooltip(`<strong>${escapeHtml(pLabel)}</strong>${stTag}<br/><span style="color:#c8b694;font-size:10px;">${escapeHtml(tipMeta)}${p.has_interior ? " · 双击入内图" : ""}</span>${getLoreQuoteHtml(p.id, true)}`, {
      direction: "top", offset: [0, -Math.round(sz * 0.45)], className: "atlas-tooltip",
    });
    m.on("click", (e) => {
      L.DomEvent.stopPropagation(e);
      if (customOnClick) customOnClick();
      else showPoiDetail(resolveNearestSpritePoiId(p.id, e.originalEvent));
    });
    m.on("mouseover", () => { if (p.has_interior && DATA.interior_maps[p.id]) prefetchImg(`${DATA.interior_maps[p.id].image}?v=${ASSET_VER}`); });
    m.on("dblclick", (e) => {
      L.DomEvent.stopPropagation(e);
      const tid = resolveNearestSpritePoiId(p.id, e.originalEvent);
      const tp = poiMap.get(tid);
      if (tp && tp.has_interior) enterL2(tp.id);
    });
    m.on("dragend", (e) => {
      const np = llToPx(e.target.getLatLng());
      p.x = Math.round(np.x); p.y = Math.round(np.y);
      showStatus(`编辑器：已移动「${p.name}」至 (${p.x}, ${p.y})，可在总纲导出 JSON`);
    });
    m.addTo(group);
  }

  function renderPlane(isZoomOnly = false) {
    clearLayers(isZoomOnly);
    const z = map.getZoom();

    if (!isZoomOnly || activePlaneBgKey !== currentPlane) {
      planeOverlay.clearLayers();
      if (currentPlane === "real") {
        // Aligned 1:1 base image prevents blank flashes while 256px WebP tiles decode during zoom!
        L.imageOverlay("../assets/v3/terrain/real_world_terrain_v3.jpg?v=703", fullBounds, { zIndex: 1 }).addTo(planeOverlay);
        L.tileLayer("../assets/tiles_webp/real/{z}/{x}/{y}.webp?v=703", {
          tileSize: 256, minZoom: 0, maxNativeZoom: MAX_ZOOM, maxZoom: 4.6,
          noWrap: true, bounds: fullBounds, keepBuffer: 6, updateWhenZooming: false, zIndex: 2,
        }).addTo(planeOverlay);
      } else {
        const bg = currentPlane === "heaven"
          ? "../assets/v4/planes/plane_heaven.jpg"
          : currentPlane === "underworld"
            ? "../assets/v4/planes/plane_underworld.jpg"
            : "../assets/v4/planes/plane_multiverse_cosmos.jpg";
        showMapLoader("展卷中…");
        const ov = L.imageOverlay(bg, fullBounds).addTo(planeOverlay);
        attachFadeOverlay(ov);
      }
      activePlaneBgKey = currentPlane;
    }

    // Independent WoW Star Sea mode (volume-gated against spoilers)!
    if (currentPlane === "cosmos") {
      const cosmosRegs = DATA.regions.filter((r) => r.plane === "cosmos" && isCosmosRegionVisible(r));
      // Orbital zone header labels (volume-gated against late-book spoilers)
      [
        ["第一星域 · 六道轮回任务群", 0.21, 0.11],
        ["第二星域 · 轮回中枢与大千历史", 0.50, 0.08],
        [activeVolume >= 6 ? "第三星域 · 彼岸道场与高阶秘境" : "第三星域 · 高阶秘境与古道场", 0.80, 0.11],
      ].forEach(([txt, u, v]) => {
        L.marker(pxToLL(W * u, H * v), {
          icon: L.divIcon({ className: "zone-title-wrap", html: `<div class="zone-title-pill">${txt}</div>`, iconSize: null }),
        }).addTo(layerZones);
      });
      // Star link lines from Samsara hub to each small world
      const hub = regionMap.get("multiverse_samsara");
      const hx = W * (hub?.cosmos_uv?.[0] || 0.5), hy = H * (hub?.cosmos_uv?.[1] || 0.48);
      cosmosRegs.forEach((r) => {
        const [u, v] = r.cosmos_uv || [0.5, 0.5];
        const rx = W * u, ry = H * v;
        if (r.id !== "multiverse_samsara") {
          L.polyline([pxToLL(hx, hy), pxToLL(rx, ry)], { color: "#8cb4e6", weight: 1.5, opacity: 0.3, dashArray: "6,8" }).addTo(layerPortals);
        }
        const img = r.image_file_override.startsWith("../") ? r.image_file_override : `../assets/regions/${r.image_file_override}`;
        const m = L.marker(pxToLL(rx, ry), {
          icon: L.divIcon({
            className: "zone-title-wrap",
            html: `<div class="cosmos-star${r.layer === "small_world" ? " sw" : ""}"><img src="${img}" alt="${r.name}"/><span>${r.short_name || r.name}</span></div>`,
            iconSize: null,
          }),
          zIndexOffset: 300,
        }).addTo(layerZones);
        m.on("mouseover", () => {
          if (r.image_file_override) {
            const u = r.image_file_override.startsWith("../") ? r.image_file_override : `../assets/regions/${r.image_file_override}`;
            prefetchImg(`${u}${u.includes("?") ? "&" : "?"}v=${ASSET_VER}`);
          }
        });
        m.on("click", () => enterSmallWorld(r.id));
      });
      renderRealmPortals();
      updateHud(); updateScale();
      return;
    }

    // Real-world zone calligraphy titles (soft borderless Song-dynasty cartography)
    if (currentPlane === "real") {
      DATA.regions.filter((r) => r.plane === "real" && r.zone_polygon).forEach((r) => {
        const polyLL = r.zone_polygon.map(([u, v]) => pxToLL(W * u, H * v));
        L.polygon(polyLL, { color: "#6b4d2e", weight: 1.1, opacity: 0.16, dashArray: "6,8", fillOpacity: 0.01, interactive: false }).addTo(layerZones);
        const cx = polyLL.reduce((s, a) => s + a.lat, 0) / polyLL.length;
        const cy = polyLL.reduce((s, a) => s + a.lng, 0) / polyLL.length;
        L.marker(L.latLng(cx, cy), {
          interactive: false,
          icon: L.divIcon({ className: "zone-title-wrap", html: `<div class="zone-calligraphy">${r.short_name}</div>`, iconSize: null }),
          zIndexOffset: -120,
        }).addTo(layerZones);
      });
    }

    // Environmental Props (289+ live LOD-tagged sprites!)
    const pSzBase = z <= 2 ? 32 : z <= 3.5 ? 46 : 64;
    DATA.props.filter((pr) => pr.plane === currentPlane && (z > 2.0 || (pr.lod || 0) === 0)).forEach((pr) => {
      const sz = Math.round(pSzBase * (pr.scale || 0.6));
      L.marker(pxToLL(pr.x, pr.y), {
        interactive: false,
        icon: L.divIcon({
          className: "prop-icon-wrap",
          html: `<img class="prop-sprite" src="${pr.sprite}" style="width:${sz}px;height:${sz}px;"/>`,
          iconSize: null,
        }),
        zIndexOffset: -40,
      }).addTo(layerProps);
    });

    // Routes on this plane (volume-aware: show only when both endpoints are revealed)
    DATA.routes.forEach((rt) => {
      if (rt.from_plane !== currentPlane || rt.to_plane !== currentPlane) return;
      const fp = poiMap.get(rt.from), tp = poiMap.get(rt.to);
      if (fp && tp && (!isPoiVisible(fp) || !isPoiVisible(tp))) return;
      const st = ROUTE_COLORS[rt.type] || ROUTE_COLORS.imperial_road;
      const grp = rt.type === "dimensional_portal" ? layerPortals : layerRoutes;
      L.polyline(rt.waypoints.map(([x, y]) => pxToLL(x, y)), {
        color: st.color, weight: st.weight, opacity: st.opacity, dashArray: st.dash,
      }).bindTooltip(`${ROUTE_NAMES[rt.type]} · ${rt.label}${rt.distance_li ? `（${rt.distance_li}里）` : ""}`, { sticky: true, className: "atlas-tooltip" }).addTo(grp);
    });

    // POIs (render ALL visible POIs once; LOD visibility & label decluttering happen in-place in updateZoomStyles!)
    DATA.pois.filter((p) => p.plane === currentPlane && isPoiVisible(p)).forEach((p) => {
      addPoiSprite(B_GROUPS[p.building_layer] || layerCities, p);
    });

    renderRealmPortals();
    updateHud(); updateScale();
  }

  function enterSmallWorld(rid, skipHash = false, skipPanel = false) {
    const r = regionMap.get(rid);
    if (!r) return;
    viewMode = "SW"; activeSwId = rid; activePlaneBgKey = null;
    if (!skipHash) syncHash(`#/sw/${rid}`);
    setSelectedNode(null);
    clearLayers(); planeOverlay.clearLayers(); layerNavPath.clearLayers();
    const img = r.image_file_override.startsWith("../") ? r.image_file_override : `../assets/regions/${r.image_file_override}`;
    const stem = img.split("/").pop().replace(/\.[^.]+$/, "");
    const imgUrl = `${img}${img.includes("?") ? "&" : "?"}v=${ASSET_VER}`;
    const dim = swDimMap.get(stem) || { width: 4, height: 3 };
    const swH = SUB_H;
    const swW = Math.round(swH * (dim.width / dim.height));
    curSwW = swW; curSwH = swH;
    const b = L.latLngBounds(pxToLL(0, swH), pxToLL(swW, 0));
    showMapLoader("展卷中…");
    const overlay = L.imageOverlay(imgUrl, b).addTo(planeOverlay);
    attachFadeOverlay(overlay);
    const allRPois = DATA.pois.filter((p) => p.region_id === rid);
    const rPois = allRPois.filter((p) => isPoiVisible(p));
    const pIds = new Set(rPois.map((p) => p.id));

    const renderSwContents = (cw, ch) => {
      Object.values(B_GROUPS).forEach((g) => g.clearLayers());
      layerRealmPortals.clearLayers();
      layerProps.clearLayers();
      layerRoutes.clearLayers();
      const cb = L.latLngBounds(pxToLL(0, ch), pxToLL(cw, 0));
      L.rectangle(cb, { color: "#c9a35a", weight: 2, opacity: 0.75, fill: false, interactive: false }).addTo(layerRealmPortals);
      ((DATA.sw_props && DATA.sw_props[rid]) || []).forEach((pr) => {
        const sz = Math.round(62 * (pr.scale || 0.56));
        L.marker(pxToLL(pr.u * cw, pr.v * ch), {
          interactive: false,
          icon: L.divIcon({ className: "prop-icon-wrap", html: `<img class="prop-sprite" src="${pr.sprite}" style="width:${sz}px;height:${sz}px;"/>`, iconSize: null }),
          zIndexOffset: -30,
        }).addTo(layerProps);
      });
      DATA.routes.filter((rt) => pIds.has(rt.from) && pIds.has(rt.to)).forEach((rt) => {
        const a = poiMap.get(rt.from), b2 = poiMap.get(rt.to);
        L.polyline([pxToLL((a.local_x || 0.5) * cw, (a.local_y || 0.5) * ch), pxToLL((b2.local_x || 0.5) * cw, (b2.local_y || 0.5) * ch)], {
          color: "#f0d79c", weight: 2.5, dashArray: "6,6",
        }).addTo(layerRoutes);
      });
      rPois.forEach((p, idx) => {
        const safeId = p.id;
        const isSel = selectedNodeId === safeId;
        const layerCls = `layer-${p.building_layer || "city"}`;
        const keyCls = idx < 2 ? " l2-key" : "";
        const m = L.marker(pxToLL((p.local_x || 0.5) * cw, (p.local_y || 0.5) * ch), {
          riseOnHover: true,
          riseOffset: 1200,
          icon: L.divIcon({
            className: "l2-pin-wrap",
            html: `<div class="l2-pin ${layerCls}${keyCls}${isSel ? " is-selected" : ""}" data-node-id="${safeId}">
              <div class="l2-pin-orb-wrap"><div class="l2-pin-orb"><img loading="lazy" decoding="async" src="${p.sprite}" alt="${p.name}" draggable="false"/></div></div>
              <div class="l2-pin-label">${p.name}</div>
            </div>`,
            iconSize: null,
          }),
          zIndexOffset: isSel ? 900 : (idx < 2 ? 460 : 420),
        }).addTo(B_GROUPS[p.building_layer] || layerCities);
        m.on("click", (e) => { L.DomEvent.stopPropagation(e); showPoiDetail(p.id); });
      });
    };

    renderSwContents(swW, swH);
    map.fitBounds(b, { padding: [26, 26], animate: false });
    l2BaseZoom = map.getZoom();
    if (!swDimMap.has(stem)) {
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalWidth > 0 && probe.naturalHeight > 0 && viewMode === "SW" && activeSwId === rid) {
          const nw = Math.round(SUB_H * (probe.naturalWidth / probe.naturalHeight));
          if (nw !== curSwW) {
            curSwW = nw;
            const nb = L.latLngBounds(pxToLL(0, SUB_H), pxToLL(nw, 0));
            overlay.setBounds(nb);
            renderSwContents(nw, SUB_H);
            map.fitBounds(nb, { padding: [26, 26], animate: false });
            l2BaseZoom = map.getZoom();
            updateHud();
          }
        }
      };
      probe.src = imgUrl;
    }
    updateHud(); updateScale();
    if (!skipPanel) showRegionDetail(rid);
    if (isCosmosRegionVisible(r)) recordSeal(r.id, r.name, "sw");
  }

  function enterL2(poiId, skipHash = false) {
    const im = DATA.interior_maps[poiId];
    if (!im) return;
    const owner = poiMap.get(poiId);
    if (owner && owner.plane) currentPlane = owner.plane;
    if (owner && isPoiVisible(owner)) recordSeal(owner.id, displayPoiName(owner), "poi");
    viewMode = "L2"; activeInteriorId = poiId; activePlaneBgKey = null;
    if (!skipHash) syncHash(`#/l2/${poiId}`);
    setSelectedNode(null);
    clearLayers(); planeOverlay.clearLayers(); layerNavPath.clearLayers();
    const b = L.latLngBounds(pxToLL(0, SUB_H), pxToLL(SUB_W, 0));
    showMapLoader("展卷中…");
    const l2ImgUrl = `${im.image}${im.image.includes("?") ? "&" : "?"}v=${ASSET_VER}`;
    const l2Ov = L.imageOverlay(l2ImgUrl, b).addTo(planeOverlay);
    attachFadeOverlay(l2Ov);
    map.fitBounds(b, { padding: [14, 14], animate: false });
    l2BaseZoom = map.getZoom();
    const visBuildings = im.buildings.filter((bd) => parsePoiVolume(bd.first_chapter) <= activeVolume);
    visBuildings.forEach((bd, idx) => {
      const safeId = bd.id;
      const isSel = selectedNodeId === safeId;
      const layerCls = `layer-${bd.layer || "city"}`;
      const keyCls = idx < 2 ? " l2-key" : "";
      const m = L.marker(pxToLL(bd.u * SUB_W, bd.v * SUB_H), {
        riseOnHover: true,
        riseOffset: 1200,
        icon: L.divIcon({
          className: "l2-pin-wrap",
          html: `<div class="l2-pin ${layerCls}${keyCls}${isSel ? " is-selected" : ""}" data-node-id="${escapeHtml(safeId)}">
            <div class="l2-pin-orb-wrap"><div class="l2-pin-orb"><img loading="lazy" decoding="async" src="${escapeHtml(bd.sprite)}" alt="${escapeHtml(bd.name)}" draggable="false"/></div></div>
            <div class="l2-pin-label">${escapeHtml(bd.name)}</div>
          </div>`,
          iconSize: null,
        }),
        zIndexOffset: isSel ? 900 : (idx < 2 ? 460 : 420),
      }).addTo(B_GROUPS[bd.layer] || layerSects);
      m.on("click", (e) => { L.DomEvent.stopPropagation(e); showInteriorBuildingDetail(im, bd); });
    });
    updateHud(); updateScale();
    showInteriorOverview(im);
  }

  function switchPlane(plane, skipHash = false, keepJourney = false) {
    stopTraveler();
    if (!keepJourney) {
      stopJourney();
      layerNavPath.clearLayers();
    }
    viewMode = "PLANE"; activeSwId = null; activeInteriorId = null;
    currentPlane = plane;
    if (!skipHash) syncHash(`#/plane/${plane}`);
    map.fitBounds(straddleBounds, { padding: [22, 22], animate: false });
    renderPlane();
  }

  // ---- Dijkstra Courier Routing + Playable Sandbox Traveler ----
  function computeRoute(s, e, strat) {
    if (!poiMap.has(s) || !poiMap.has(e) || s === e) return null;
    const dist = new Map([[s, 0]]), prev = new Map(), vis = new Set(), pq = [{ id: s, w: 0 }];
    while (pq.length) {
      pq.sort((a, b) => a.w - b.w);
      const { id: u, w } = pq.shift();
      if (vis.has(u)) continue; vis.add(u);
      if (u === e) break;
      for (const ed of (adj.get(u) || [])) {
        const t = ed.rt.type;
        if (strat === "land_only" && t !== "imperial_road" && t !== "mountain_trail") continue;
        if (strat === "fastest" && t === "dimensional_portal") continue;
        if ((REALM_RANK[ed.rt.min_realm || "蓄气"] || 0) > (REALM_RANK[playerRealm] || 3)) continue;
        const c = t === "dimensional_portal" ? 0.5 : Math.max(0.2, ed.rt.travel_days || 1);
        if (w + c < (dist.get(ed.to) ?? Infinity)) { dist.set(ed.to, w + c); prev.set(ed.to, { from: u, rt: ed.rt }); pq.push({ id: ed.to, w: w + c }); }
      }
    }
    if (!prev.has(e)) return null;
    const hops = []; let cur = e;
    while (cur !== s) { const st = prev.get(cur); hops.unshift({ from: st.from, to: cur, rt: st.rt }); cur = st.from; }
    return hops;
  }

  function stopTraveler() {
    if (travelerTimer) { clearInterval(travelerTimer); travelerTimer = null; }
    layerTraveler.clearLayers();
  }

  function computeMultiRoute(stops, strat) {
    if (!stops || stops.length < 2) return { hops: null, error: "至少需要设定起点与终点。" };
    const allHops = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i], b = stops[i + 1];
      const aName = poiMap.get(a)?.name || a;
      const bName = poiMap.get(b)?.name || b;
      if (a === b) return { hops: null, error: `第 ${i + 1} 段起终点相同（${aName}），请调整途径点。` };
      const leg = computeRoute(a, b, strat);
      if (!leg) return { hops: null, error: `第 ${i + 1} 段（${aName} → ${bName}）当前策略/境界无法直达，请调整境界或策略。` };
      allHops.push(...leg);
    }
    return { hops: allHops, error: null };
  }

  const SUMENG_STANDEE_URL = "../assets/v6_bespoke/sprites/char_sumeng_standee.png";
  const SUMENG_TOKEN_HTML = `<span class="traveler-pedestal"></span><img class="traveler-standee" src="${SUMENG_STANDEE_URL}?v=${ASSET_VER}" alt="苏孟" draggable="false"/>`;
  const BOAT_SVG = `<svg viewBox="0 0 36 36" width="32" height="32" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 6 L18 22 L28 19 Z" fill="#f6ecd4" stroke="#5b3b1e" stroke-width="1.4"/>
    <path d="M16 9 L16 22 L9 19 Z" fill="#e9d8b5" stroke="#5b3b1e" stroke-width="1.2"/>
    <path d="M5 23 L31 23 L27 29 L9 29 Z" fill="#7d4a26" stroke="#2c1a0e" stroke-width="1.5"/>
    <path d="M4 31 Q10 29 18 31 T32 31" fill="none" stroke="#8fd3e6" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;

  function animateTraveler(hops) {
    stopTraveler();
    const steps = [];
    hops.forEach((h) => {
      const a = poiMap.get(h.from), b = poiMap.get(h.to);
      if (a.plane === "real" && b.plane === "real") {
        const wps = h.rt.from === h.from ? h.rt.waypoints : [...h.rt.waypoints].reverse();
        const isBoat = h.rt.type === "river_waterway" || h.rt.type === "sea_route";
        for (let k = 0; k < wps.length - 1; k++) {
          const [x0, y0] = wps[k], [x1, y1] = wps[k + 1];
          for (let sub = 0; sub < 3; sub++) {
            const t = sub / 3;
            steps.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, dx: x1 - x0, isBoat });
          }
        }
        const last = wps[wps.length - 1];
        steps.push({ x: last[0], y: last[1], dx: 1, isBoat });
      }
    });
    if (!steps.length) { showStatus("当前路线无真实界地面路段可供游历演示。"); return; }
    let i = 0;
    let curBoat = null;
    const renderTok = (st) => {
      const facing = st.dx < -0.5 ? " facing-left" : "";
      const boatCls = st.isBoat ? " is-boat" : "";
      return `<div class="traveler-avatar${boatCls}${facing}">${st.isBoat ? BOAT_SVG : SUMENG_TOKEN_HTML}</div>`;
    };
    const tok = L.marker(pxToLL(steps[0].x, steps[0].y), {
      icon: L.divIcon({ className: "jump-icon-wrap", html: renderTok(steps[0]), iconSize: null }),
      zIndexOffset: 999,
    }).addTo(layerTraveler);
    curBoat = steps[0].isBoat;
    let curLeft = steps[0].dx < -0.5;
    travelerTimer = setInterval(() => {
      i++;
      if (i >= steps.length) { clearInterval(travelerTimer); travelerTimer = null; showStatus("游历行者已沿全部途径点抵达终点！"); return; }
      const st = steps[i];
      tok.setLatLng(pxToLL(st.x, st.y));
      const left = st.dx < -0.5;
      if (st.isBoat !== curBoat || left !== curLeft) {
        curBoat = st.isBoat;
        curLeft = left;
        tok.setIcon(L.divIcon({ className: "jump-icon-wrap", html: renderTok(st), iconSize: null }));
      }
    }, 45);
  }

  function renderNavPath(hops, stops) {
    layerNavPath.clearLayers();
    if (!hops) return;
    if (currentPlane !== "real" || viewMode !== "PLANE") switchPlane("real");
    const allLL = [];
    hops.forEach((h) => {
      const a = poiMap.get(h.from), b = poiMap.get(h.to);
      if (a.plane !== "real" || b.plane !== "real") return;
      const wps = (h.rt.from === h.from ? h.rt.waypoints : [...h.rt.waypoints].reverse()).map(([x, y]) => pxToLL(x, y));
      allLL.push(...wps);
      L.polyline(wps, { color: "#1a1109", weight: 7, opacity: 0.55 }).addTo(layerNavPath);
      L.polyline(wps, { color: "#ffd24d", weight: 3.5, dashArray: "12,12", className: "nav-route-flow" }).addTo(layerNavPath);
    });
    // Distinct ordered stop badges: 起 / 经1 / 经2 ... / 终
    (stops || []).forEach((sid, idx) => {
      const p = poiMap.get(sid);
      if (!p || p.plane !== "real") return;
      const isStart = idx === 0;
      const isEnd = idx === stops.length - 1;
      const cls = isStart ? "start" : isEnd ? "end" : "via";
      const lbl = isStart ? "起" : isEnd ? "终" : `经${idx}`;
      L.marker(pxToLL(p.x, p.y), {
        icon: L.divIcon({ className: "jump-icon-wrap", html: `<div class="nav-stop-badge ${cls}">${lbl}</div>`, iconSize: null }),
        zIndexOffset: isStart || isEnd ? 920 : 905,
      }).addTo(layerNavPath);
    });
    if (allLL.length) map.fitBounds(L.latLngBounds(allLL), { padding: [80, 80], maxZoom: 4 });
  }

  function showRoutePanel(auto = true) {
    openPanel("route");
    const sortedPois = DATA.pois.filter((p) => isPoiVisible(p)).slice().sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    const buildOpts = (selId) => sortedPois.map((p) => `<option value="${escapeHtml(p.id)}"${p.id === selId ? " selected" : ""}>${escapeHtml(displayPoiName(p))}（${PLANE_LABELS[p.plane]}）</option>`).join("");
    const result = auto ? computeMultiRoute(routeStops, routeStrategy) : { hops: null, error: null };
    const hops = result.hops;
    if (auto) {
      if (hops) renderNavPath(hops, routeStops);
      else layerNavPath.clearLayers();
    }
    const totalLi = hops ? hops.reduce((s, h) => s + (h.rt.distance_li || 0), 0) : 0;
    const totalDays = hops ? hops.reduce((s, h) => s + (h.rt.travel_days || 0), 0).toFixed(1) : 0;
    const totalSilver = hops ? hops.reduce((s, h) => s + (h.rt.travel_cost_silver || 0), 0) : 0;

    const stopRows = routeStops.map((sid, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === routeStops.length - 1;
      const tagCls = isStart ? "start" : isEnd ? "end" : "via";
      const tagTxt = isStart ? "起" : isEnd ? "终" : `经${idx}`;
      return `<div class="stop-row">
        <span class="stop-tag ${tagCls}">${tagTxt}</span>
        <select class="stop-sel" data-idx="${idx}">${buildOpts(sid)}</select>
        <button class="stop-act" data-move="${idx}" data-dir="-1" title="上移"${idx === 0 ? " disabled" : ""}>↑</button>
        <button class="stop-act" data-move="${idx}" data-dir="1" title="下移"${idx === routeStops.length - 1 ? " disabled" : ""}>↓</button>
        <button class="stop-act del" data-del="${idx}" title="移除"${routeStops.length <= 2 ? " disabled" : ""}>×</button>
      </div>`;
    }).join("");

    panelBody.innerHTML = `
      <h2 class="d-title">车夫驿站 · 多站寻路</h2>
      <div class="route-form">
        <label>行程节点（支持添加多个途经点 / 目的地）</label>
        <div class="stop-list">${stopRows}</div>
        <div class="btn-row" style="margin:4px 0 2px;">
          <button class="p-btn dark" id="btnAddStop">+ 添加途经点</button>
          <button class="p-btn dark" id="btnResetRoute">重置路线</button>
        </div>
        <label>策略</label><select id="selStrat"><option value="fastest">综合最快（官道+水路+海路）</option><option value="land_only">纯陆路官道</option><option value="portal">含跨界传送（界门/轮回）</option></select>
        <label>当前角色境界</label><select id="selRealm"><option value="蓄气">蓄气境</option><option value="开窍">开窍境</option><option value="外景">外景境</option><option value="法身">法身境</option><option value="传说">传说境</option></select>
        <div class="btn-row"><button class="p-btn" id="btnGoRoute">规划并高亮</button><button class="p-btn jade" id="btnWalk">沙盒游历出发</button></div>
      </div>
      ${hops ? `<div class="route-summary"><div class="rs-box"><strong>${totalLi} 里</strong><span>里程</span></div><div class="rs-box"><strong>${totalDays} 日</strong><span>耗时</span></div><div class="rs-box"><strong>${totalSilver} 两</strong><span>路费</span></div></div><div class="card-list">${hops.map((h, i) => `<div class="hop-item"><span class="hop-idx">${i + 1}</span><div><strong>${poiMap.get(h.from).name} → ${poiMap.get(h.to).name}</strong><br/><span style="color:var(--ivory-muted);">${ROUTE_NAMES[h.rt.type]} · ${h.rt.distance_li}里 · ${h.rt.travel_cost_silver}两</span></div></div>`).join("")}</div>` : result.error ? `<div class="d-sub" style="color:#ff9e94;">${result.error}</div>` : `<div class="d-sub">已重置，点击「规划并高亮」重新计算多站路线。</div>`}
    `;

    document.getElementById("selStrat").value = routeStrategy;
    document.getElementById("selRealm").value = playerRealm;

    panelBody.querySelectorAll(".stop-sel").forEach((el) => {
      el.onchange = () => { routeStops[Number(el.dataset.idx)] = el.value; };
    });
    panelBody.querySelectorAll("[data-move]").forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.dataset.move), d = Number(btn.dataset.dir), j = i + d;
        if (j < 0 || j >= routeStops.length) return;
        const tmp = routeStops[i]; routeStops[i] = routeStops[j]; routeStops[j] = tmp;
        showRoutePanel(true);
      };
    });
    panelBody.querySelectorAll("[data-del]").forEach((btn) => {
      btn.onclick = () => {
        if (routeStops.length <= 2) return;
        routeStops.splice(Number(btn.dataset.del), 1);
        showRoutePanel(true);
      };
    });
    document.getElementById("btnAddStop").onclick = () => {
      const candidates = ["poi_yuhai", "poi_shendu", "poi_changle", "poi_langya", "poi_yumen"];
      const next = candidates.find((id) => poiMap.has(id) && !routeStops.includes(id))
        || DATA.pois.find((p) => p.plane === "real" && !routeStops.includes(p.id))?.id
        || routeStops[routeStops.length - 1];
      routeStops.splice(Math.max(1, routeStops.length - 1), 0, next);
      showRoutePanel(false);
    };
    document.getElementById("btnResetRoute").onclick = () => {
      stopTraveler();
      layerNavPath.clearLayers();
      routeStops = DEFAULT_STOPS.slice();
      routeStrategy = "fastest";
      playerRealm = "外景";
      showStatus("已重置寻路路线与游历行者");
      showRoutePanel(false);
    };
    document.getElementById("btnGoRoute").onclick = () => {
      routeStrategy = document.getElementById("selStrat").value;
      playerRealm = document.getElementById("selRealm").value;
      showRoutePanel(true);
    };
    document.getElementById("btnWalk").onclick = () => {
      routeStrategy = document.getElementById("selStrat").value;
      playerRealm = document.getElementById("selRealm").value;
      const res = computeMultiRoute(routeStops, routeStrategy);
      if (res.hops) { renderNavPath(res.hops, routeStops); animateTraveler(res.hops); }
      else showStatus(res.error || "请先规划有效路线");
    };
  }

  function showPoiDetail(pid, skipHash = false, forceFly = false) {
    const p = poiMap.get(pid); if (!p) return;
    if (!isPoiVisible(p)) {
      const needVol = parsePoiVolume(p.first_chapter);
      showStatus(`「${p.name}」初见于第${needVol}卷，当前进度（${VOLUME_NAMES[activeVolume]}）已防剧透隐藏。`);
      return;
    }
    if (viewMode === "PLANE" && p.plane && p.plane !== currentPlane) {
      switchPlane(p.plane, true);
    }
    openPanel("detail");
    setSelectedNode(pid);
    recordSeal(p.id, displayPoiName(p), "poi");
    if (!skipHash) syncHash(`#/poi/${pid}`);
    if (viewMode === "SW" && p.region_id === activeSwId) {
      focusOnPoint((p.local_x || 0.5) * curSwW, (p.local_y || 0.5) * curSwH, forceFly, 2.5);
    } else if (viewMode === "PLANE" && p.plane === currentPlane) {
      focusOnPoint(p.x, p.y, forceFly, 3.2);
    }
    const { url, state } = spriteUrlForEra(p);
    const fallbackSrc = escapeHtml(p.sprite || "");
    const pLabel = displayPoiName(p);
    const reg = regionMap.get(p.region_id);
    const distLi = (p.plane === "real" && shendu) ? Math.round(Math.hypot(p.x - shendu.x, p.y - shendu.y) * LI_PER_PX) : null;
    const visLoot = (p.loot || []).filter((l) => parsePoiVolume(l.source) <= activeVolume);
    const lootHtml = visLoot.map((l) => `<div class="mini-card"><div><div class="mc-title">${escapeHtml(l.name)}</div><div class="mc-desc">${escapeHtml(l.kind)} · ${escapeHtml(l.realm)} · ${escapeHtml(l.source)}</div></div></div>`).join("");

    // Matching factions & sects from DATA.factions
    const facHits = (DATA.factions || []).filter((f) => {
      if ((f.hq_poi || f.hq_poi_id) === p.id) return true;
      const fn = (f.name || "").replace(/[·（(].*$/, "");
      return fn.length >= 2 && (`${p.name} ${p.faction || ""} ${p.canon_note || ""}`).includes(fn);
    });
    const facHtml = facHits.slice(0, 4).map((f) => `<div class="mini-card"><div><div class="mc-title">${escapeHtml(f.name)}</div><div class="mc-desc">${escapeHtml(f.alignment || f.camp || "势力")}${f.leader ? ` · 代表：${escapeHtml(f.leader)}` : ""}${f.summary ? ` · ${escapeHtml(f.summary)}` : ""}</div></div></div>`).join("");

    // Direct connected routes / neighbors
    const edges = (adj.get(p.id) || []).filter((e) => {
      const np = poiMap.get(e.to);
      return np && isPoiVisible(np);
    });
    const edgeHtml = edges.slice(0, 8).map((e) => {
      const np = poiMap.get(e.to);
      const rt = e.rt;
      const meta = [ROUTE_NAMES[rt.type] || "路线", rt.distance_li ? `${rt.distance_li} 里` : "", rt.travel_days ? `${rt.travel_days} 日` : ""].filter(Boolean).join(" · ");
      return `<div class="mini-card" data-jump-poi="${escapeHtml(np.id)}"><img class="thumb" src="${escapeHtml(np.sprite)}" onerror="this.style.display='none'"/><div><div class="mc-title">${escapeHtml(displayPoiName(np))}</div><div class="mc-desc">${escapeHtml(meta)}</div></div></div>`;
    }).join("");

    // Era state transitions (only up to current activeVolume)
    const ERA_MAX_VOL = { era_1: 3, era_2: 4, era_3: 6, era_4: 7, era_5: 8 };
    const eraMap = new Map(DATA.eras.map((e) => [e.id, e.label]));
    const eraChips = Object.entries(p.era_overrides || {})
      .filter(([eid, st]) => st !== "normal" && (ERA_MAX_VOL[eid] || 8) <= activeVolume)
      .map(([eid, st]) => `<span class="era-state-chip ${st}">${escapeHtml(eraMap.get(eid) || eid)}：${st === "sealed" ? "封印/蛰伏" : "损毁/变迁"}</span>`)
      .join("");

    // Structured non-verbatim Chronicle built from metadata (zero raw novel text!)
    const chron = [];
    if (p.first_chapter) {
      chron.push({ vol: p.first_chapter, text: `初见记载：${p.canon_note || pLabel}` });
    }
    (p.chapter_events || []).filter((ev) => ev.volume <= activeVolume).forEach((ev) => {
      chron.push({ vol: `第${ev.volume}卷 · ${ev.chapter}`, text: `典籍频现（${ev.hits} 处记载）` });
    });
    visLoot.forEach((l) => {
      chron.push({ vol: l.source || p.first_chapter || "典籍", text: `涉录「${l.name}」（${l.kind} · ${l.realm}）` });
    });
    if (p.has_interior && DATA.interior_maps[p.id]) {
      const im = DATA.interior_maps[p.id];
      im.buildings.filter((bd) => parsePoiVolume(bd.first_chapter) <= activeVolume).slice(0, 4).forEach((bd) => {
        chron.push({ vol: bd.first_chapter || "内图", text: `${bd.name}：${bd.desc}` });
      });
    }
    const chronHtml = chron.map((c) => `<div class="chronicle-item"><span class="chronicle-vol">${escapeHtml(c.vol)}</span><span class="chronicle-note">${escapeHtml(c.text)}</span></div>`).join("");
    const mentionsHtml = p.mentions ? `<span class="mentions-badge">全书 ${p.mentions} 次提及</span>` : "";
    const figuresHtml = (p.key_figures && p.key_figures.length)
      ? `<div class="d-section"><h3>原著关联人物（${p.key_figures.length}）${activeVolume < 8 ? ` <small style="font-weight:400;color:#8a6a44;">（部分后期人物详见卷八）</small>` : ""}</h3><div class="figure-chip-row">${(activeVolume < 8 ? p.key_figures.slice(0, 6) : p.key_figures).map((fn) => `<a class="figure-chip" href="${wikiHref(`#/char/${encodeURIComponent(fn)}`)}" title="查看「${escapeHtml(fn)}」人物Wiki与足迹">${escapeHtml(fn)}</a>`).join("")}</div></div>`
      : "";
    const cxA = (window.CODEX_DATA && window.CODEX_DATA.arsenal) || { weapons: [], manuals: [] };
    const cxWeapons = cxA.weapons.filter((w) => w.poi_id === pid && (activeVolume >= 8 || !w.vol || w.vol <= activeVolume));
    const cxManuals = cxA.manuals.filter((m) => m.poi_id === pid && (activeVolume >= 8 || !m.vol || m.vol <= activeVolume));
    const cxTotal = cxWeapons.length + cxManuals.length;
    const codexArsenalHtml = cxTotal
      ? `<div class="d-section"><h3>关联神兵与绝学（${cxTotal}）</h3><div class="figure-chip-row">${cxWeapons.map((w) => `<a class="figure-chip" href="${wikiHref(`#/arsenal/${encodeURIComponent(w.name)}`)}" title="${escapeHtml(w.tier)} · ${escapeHtml(w.title)}">${w.tier === "彼岸奇物" ? "✦" : "⚔"} ${escapeHtml(w.name)}</a>`).join("")}${cxManuals.map((m) => `<a class="figure-chip" href="${wikiHref(`#/arsenal/${encodeURIComponent(m.name)}`)}" title="${escapeHtml(m.school)} · ${escapeHtml(m.tier)}">📜 ${escapeHtml(m.name)}</a>`).join("")}</div></div>`
      : "";

    panelBody.innerHTML = `
      <div class="dossier-card">
        <div class="dossier-stamp">档 · ${escapeHtml(pLabel)}</div>
        <div class="sprite-pedestal"><img src="${escapeHtml(url)}" onerror="this.onerror=null;this.src='${fallbackSrc}'" alt="${escapeHtml(pLabel)}"/><div><h2 class="d-title">${escapeHtml(pLabel)}</h2><div style="font-size:11px;color:#5a4128;">${LAYER_LABELS[p.building_layer] || "地标"} · ${escapeHtml(p.first_chapter || "")}${mentionsHtml}${state !== "normal" ? ` · 当前态：${state}` : ""}</div></div></div>
        <div class="d-badges"><span class="badge cinnabar">${p.recommended_realm}</span><span class="badge gold">${p.zone_safety}</span>${(p.services || []).map((s) => `<span class="badge jade">${s}</span>`).join("")}</div>
        ${getLoreQuoteHtml(p.id, false)}
        <p class="dossier-dropcap">${p.canon_note || ""}</p>
        <div class="dossier-meta-grid">
          <strong>所属域界</strong><span>${reg ? reg.name : PLANE_LABELS[p.plane] || ""}</span>
          ${distLi !== null ? `<strong>距神都</strong><span>${p.id === "poi_shendu" ? "天下中枢（0 里）" : `约 ${distLi} 里`} ｜ 坐标 (${Math.round(p.x)}, ${Math.round(p.y)})</span>` : `<strong>所在位面</strong><span>${PLANE_LABELS[p.plane] || "独立界域"}</span>`}
          ${p.faction ? `<strong>归属势力</strong><span>${p.faction}</span>` : ""}
        </div>
        ${reg && reg.summary ? `<p class="dossier-reg-desc">${reg.summary}</p>` : ""}
      </div>
      <div class="btn-row"><button class="p-btn dark" id="btnF">设为起点</button><button class="p-btn dark" id="btnV">+ 途经点</button><button class="p-btn" id="btnT">设为终点</button></div>
      <div class="btn-row">
        ${p.has_interior ? `<button class="p-btn jade" id="btnL2">步入 L2 精细内图</button>` : ""}
        <button class="p-btn dark" id="btnFlyTo">缩放聚焦</button>
        <button class="p-btn dark" id="btnCopyLink">复制链接</button>
      </div>
      ${eraChips ? `<div class="d-section"><h3>世局变迁</h3><div class="era-chip-row">${eraChips}</div></div>` : ""}
      ${figuresHtml}
      ${codexArsenalHtml}
      ${facHtml ? `<div class="d-section"><h3>关联势力与传承</h3><div class="card-list">${facHtml}</div></div>` : ""}
      ${edgeHtml ? `<div class="d-section"><h3>四通八达 · 直连路线（${edges.length}）</h3><div class="card-list">${edgeHtml}</div></div>` : ""}
      ${chronHtml ? `<div class="d-section"><h3>卷章编年史（至${VOLUME_NAMES[activeVolume]}）</h3><div class="chronicle-list">${chronHtml}</div></div>` : ""}
      ${lootHtml ? `<div class="d-section"><h3>此处产出功法 / 神兵</h3><div class="card-list">${lootHtml}</div></div>` : ""}
    `;
    panelBody.querySelectorAll("[data-jump-poi]").forEach((el) => {
      el.onclick = () => showPoiDetail(el.dataset.jumpPoi, false, false);
    });
    document.getElementById("btnF").onclick = () => { routeStops[0] = pid; showRoutePanel(false); };
    document.getElementById("btnV").onclick = () => {
      routeStops.splice(Math.max(1, routeStops.length - 1), 0, pid);
      showRoutePanel(true);
    };
    document.getElementById("btnT").onclick = () => { routeStops[routeStops.length - 1] = pid; showRoutePanel(true); };
    document.getElementById("btnFlyTo").onclick = () => {
      if (viewMode === "SW" && p.region_id === activeSwId) focusOnPoint((p.local_x || 0.5) * curSwW, (p.local_y || 0.5) * curSwH, true, 2.8);
      else focusOnPoint(p.x, p.y, true, 3.6);
    };
    document.getElementById("btnCopyLink").onclick = () => {
      const link = `${location.origin}${location.pathname}#/poi/${pid}`;
      navigator.clipboard?.writeText(link).catch(() => {});
      showStatus(`已复制直达链接：#/poi/${pid}`);
    };
    const b2 = document.getElementById("btnL2");
    if (b2) b2.onclick = () => enterL2(pid);
  }

  function showRegionDetail(rid) {
    const r = regionMap.get(rid); if (!r) return;
    openPanel("detail");
    const rPois = DATA.pois.filter((p) => p.region_id === rid && isPoiVisible(p));
    const rFiguresHtml = (r.key_figures && r.key_figures.length)
      ? `<div class="d-section"><h3>原著关联人物（${r.key_figures.length}）</h3><div class="figure-chip-row">${(activeVolume < 8 ? r.key_figures.slice(0, 6) : r.key_figures).map((fn) => `<a class="figure-chip" href="${wikiHref(`#/char/${encodeURIComponent(fn)}`)}" title="查看「${escapeHtml(fn)}」人物Wiki与足迹">${escapeHtml(fn)}</a>`).join("")}</div></div>`
      : "";
    panelBody.innerHTML = `<h2 class="d-title">${escapeHtml(r.name)}</h2><div class="d-sub">${escapeHtml(r.subtitle || "")}</div>${getLoreQuoteHtml(r.id, false)}<p>${escapeHtml(r.summary)}</p>${rFiguresHtml}<div class="d-section"><h3>域内据点（${rPois.length}）</h3><div class="card-list">${rPois.map((p) => `<div class="mini-card" data-p="${escapeHtml(p.id)}"><img class="thumb" src="${escapeHtml(p.sprite)}"/><div><div class="mc-title">${escapeHtml(displayPoiName(p))}</div><div class="mc-desc">${escapeHtml(p.first_chapter)}</div></div></div>`).join("")}</div></div>`;
    panelBody.querySelectorAll("[data-p]").forEach((el) => { el.onclick = () => showPoiDetail(el.dataset.p); });
  }

  function showInteriorOverview(im) {
    openPanel("detail");
    const visBldgs = im.buildings.filter((bd) => parsePoiVolume(bd.first_chapter) <= activeVolume);
    panelBody.innerHTML = `<h2 class="d-title">${escapeHtml(im.title)}</h2><div class="d-sub">${escapeHtml(im.subtitle)}</div><div class="d-section"><h3>独立建筑群（${visBldgs.length}/${im.buildings.length} 栋）</h3><div class="card-list">${visBldgs.map((bd) => `<div class="mini-card" data-bd="${escapeHtml(bd.id)}"><img class="thumb" src="${escapeHtml(bd.sprite)}"/><div><div class="mc-title">${escapeHtml(bd.name)}</div><div class="mc-desc">${escapeHtml(bd.first_chapter)}</div></div></div>`).join("")}</div></div>`;
    panelBody.querySelectorAll("[data-bd]").forEach((el) => { el.onclick = () => { const bd = im.buildings.find((x) => x.id === el.dataset.bd); if (bd) showInteriorBuildingDetail(im, bd); }; });
  }

  function showInteriorBuildingDetail(im, bd, forceFly = false) {
    openPanel("detail");
    setSelectedNode(bd.id);
    if (viewMode === "L2") focusOnPoint(bd.u * SUB_W, bd.v * SUB_H, forceFly, 2.8);
    const mentionsHtml = bd.mentions ? `<span class="mentions-badge">全书 ${bd.mentions} 次提及</span>` : "";
    const figuresHtml = (bd.key_figures && bd.key_figures.length)
      ? `<div class="d-section"><h3>原著关联人物（${bd.key_figures.length}）</h3><div class="figure-chip-row">${(activeVolume < 8 ? bd.key_figures.slice(0, 6) : bd.key_figures).map((fn) => `<a class="figure-chip" href="${wikiHref(`#/char/${encodeURIComponent(fn)}`)}" title="查看「${escapeHtml(fn)}」人物Wiki与足迹">${escapeHtml(fn)}</a>`).join("")}</div></div>`
      : "";
    const evs = (bd.chapter_events || []).filter((ev) => ev.volume <= activeVolume);
    const evHtml = evs.length
      ? `<div class="d-section"><h3>相关卷章索引（至${VOLUME_NAMES[activeVolume]}）</h3><div class="chronicle-list">${evs.map((ev) => `<div class="chronicle-item"><span class="chronicle-vol">第${ev.volume}卷 · ${ev.chapter}</span><span class="chronicle-note">典籍频现（${ev.hits} 处）</span></div>`).join("")}</div></div>`
      : "";
    panelBody.innerHTML = `<div class="dossier-card"><div class="dossier-stamp">内图 · ${bd.name}</div><div class="sprite-pedestal"><img src="${bd.sprite}" alt="${bd.name}"/><div><h2 class="d-title">${bd.name}</h2><div style="font-size:11px;color:#5a4128;">${bd.first_chapter || ""}${mentionsHtml}</div></div></div><p class="dossier-dropcap">${bd.desc || ""}</p></div><div class="btn-row"><button class="p-btn dark" id="btnFlyL2">缩放聚焦</button><button class="p-btn dark" id="bBack">← 返回建筑群清单</button></div>${figuresHtml}${evHtml}`;
    document.getElementById("btnFlyL2").onclick = () => focusOnPoint(bd.u * SUB_W, bd.v * SUB_H, true, 3.2);
    document.getElementById("bBack").onclick = () => showInteriorOverview(im);
  }

  function showSmallWorldsPanel() {
    openPanel("worlds");
    const allSws = DATA.regions.filter((r) => r.layer === "small_world");
    const sws = allSws.filter((r) => isCosmosRegionVisible(r));
    panelBody.innerHTML = `<h2 class="d-title">原著小世界（已解锁 ${sws.length}/${allSws.length}）</h2><div class="btn-row"><button class="p-btn" id="btnGoCosmos">✦ 打开诸天星海总图</button></div><div class="card-list">${sws.map((sw) => `<div class="mini-card" data-sw="${sw.id}"><div><div class="mc-title">${sw.name}</div><div class="mc-desc">${sw.entry_type} · ${sw.subtitle}</div></div></div>`).join("")}</div>`;
    document.getElementById("btnGoCosmos").onclick = () => switchPlane("cosmos");
    panelBody.querySelectorAll("[data-sw]").forEach((el) => { el.onclick = () => enterSmallWorld(el.dataset.sw); });
  }

  async function showAssetsPanel(filter = "sprite") {
    openPanel("assets");
    if (!DATA.assets) {
      panelBody.innerHTML = `<h2 class="d-title">手绘原画资产库</h2><div class="d-sub">正在按需加载资产清单…</div>`;
      try {
        const res = await fetch(`asset_manifest.json?v=${ASSET_VER}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        DATA.assets = await res.json();
      } catch (err) {
        panelBody.innerHTML = `<h2 class="d-title">手绘原画资产库</h2><div class="d-sub">资产清单加载失败（${err.message || "网络错误"}）。</div>`;
        return;
      }
    }
    const A = DATA.assets; if (!A) return;
    const S = A.summary;
    const uBadge = (x) => (x.unused || x.used_count === 0) ? ` <span class="badge-unused">未使用</span>` : "";
    const uCls = (x) => (x.unused || x.used_count === 0) ? " is-unused" : "";
    const chipDefs = [
      ["sprite", `手绘精灵 (${S.active_sprite_count ?? S.sprite_count}/${S.sprite_count})`],
      ["terrain", `地形/位面 (${S.active_terrain_count ?? S.terrain_and_plane_count}/${S.terrain_and_plane_count})`],
      ["sw", `小世界画卷 (${S.active_sw_count ?? S.small_world_bg_count}/${S.small_world_bg_count})`],
      ["data", `数据库 (${S.data_bundle_count})`],
    ];
    if ((S.bespoke_queued || 0) > 0) chipDefs.splice(3, 0, ["queue", `待独绘 (${S.bespoke_queued})`]);
    const chips = chipDefs.map(([k, l]) => `<button class="chip${filter === k ? " active" : ""}" data-af="${k}">${l}</button>`).join("");
    let html = "";
    if (filter === "sprite") {
      html = `<div class="asset-grid">${A.sprites.map((sp) => `<div class="asset-card${uCls(sp)}" data-hl="${sp.unused ? "" : sp.id}" data-preview-src="${sp.path}" data-preview-title="${sp.name}${sp.unused ? "（未使用）" : ""}" data-preview-meta="${sp.scope} · ${sp.unused ? "未使用" : `引用 ${sp.used_count} 次`}" title="点击查看大图预览"><img src="${sp.path}" loading="lazy" decoding="async"/><div class="ac-name">${sp.name}${uBadge(sp)}</div><div class="ac-meta">${sp.scope} · ${sp.unused ? "未使用" : `引用 ${sp.used_count}`}</div></div>`).join("")}</div>`;
    } else if (filter === "terrain") {
      html = `<div class="card-list">${A.terrains.map((t) => `<div class="mini-card${uCls(t)}" data-preview-src="${t.path}" data-preview-title="${t.name}${t.unused ? "（未使用）" : ""}" data-preview-meta="${t.width}×${t.height} · ${t.scope}" title="点击查看大图预览"><img class="thumb" src="${t.path}" loading="lazy" decoding="async" style="width:54px;height:36px;object-fit:cover;"/><div><div class="mc-title">${t.name}${uBadge(t)}</div><div class="mc-desc">${t.width}×${t.height} · ${t.scope}</div></div></div>`).join("")}</div>`;
    } else if (filter === "sw") {
      html = `<div class="card-list">${(A.small_world_bgs || []).map((t) => `<div class="mini-card${uCls(t)}" data-preview-src="${t.path}" data-preview-title="${t.name}${t.unused ? "（未使用）" : ""}" data-preview-meta="${t.width}×${t.height} · ${t.scope}" title="点击查看大图预览"><img class="thumb" src="${t.path}" loading="lazy" decoding="async" style="width:54px;height:36px;object-fit:cover;"/><div><div class="mc-title">${t.name}${uBadge(t)}</div><div class="mc-desc">${t.width}×${t.height} · ${t.scope}</div></div></div>`).join("")}</div>`;
    } else if (filter === "queue") {
      const qList = (A.bespoke_queue || []).slice(0, 80);
      html = `<div class="d-sub">已独绘 <strong>${S.bespoke_done || 0}</strong> 项，待独绘 <strong>${S.bespoke_queued || 0}</strong> 项（共 ${S.bespoke_total || 0} 项）。</div><div class="card-list">${qList.map((q) => `<div class="mini-card"><div><div class="mc-title">${q.name} ${q.status === "queued" ? "<span style='color:#d9a84c;'>[待独绘]</span>" : "<span style='color:#6ab598;'>[已独绘]</span>"}</div><div class="mc-desc">${q.region} · ${q.first_chapter || q.batch}</div></div></div>`).join("")}</div>`;
    } else {
      html = `<div class="card-list">${A.data_bundles.map((d) => `<div class="mini-card"><div><div class="mc-title">${d.name}</div><div class="mc-desc">${d.id}.${d.format.toLowerCase()} · ${Math.round(d.bytes / 1024)}KB</div></div></div>`).join("")}</div>`;
    }
    panelBody.innerHTML = `<h2 class="d-title">手绘原画资产库</h2><div class="d-sub">在用精灵 <strong>${S.active_sprite_count ?? S.sprite_count}</strong>/${S.sprite_count} · 在用底图 <strong>${S.active_terrain_count ?? S.terrain_and_plane_count}</strong>/${S.terrain_and_plane_count} · 在用画卷 <strong>${S.active_sw_count ?? S.small_world_bg_count}</strong>/${S.small_world_bg_count}（旧版资源已标记「未使用」并排至末尾，点击可放大预览）</div><div class="chip-row">${chips}</div>${html}`;
    panelBody.querySelectorAll("[data-af]").forEach((b) => { b.onclick = () => showAssetsPanel(b.dataset.af); });
    panelBody.querySelectorAll("[data-preview-src]").forEach((el) => {
      el.onclick = () => openAssetLightbox({
        src: el.dataset.previewSrc,
        title: el.dataset.previewTitle,
        meta: el.dataset.previewMeta,
        path: el.dataset.previewSrc,
        spriteId: el.dataset.hl || "",
      });
    });
  }

  function showCodexPanel() {
    openPanel("detail");
    const l2Arr = Object.values(DATA.interior_maps);
    const capitals = l2Arr.filter((im) => {
      const p = poiMap.get(im.poi_id);
      return p && p.building_layer === "city";
    });
    const clans = l2Arr.filter((im) => {
      const p = poiMap.get(im.poi_id);
      return p && p.building_layer === "clan";
    });
    const sects = l2Arr.filter((im) => !capitals.includes(im) && !clans.includes(im));
    const card = (im) => `<div class="mini-card" data-l2="${im.poi_id}"><img class="thumb" src="${im.buildings[0].sprite}"/><div><div class="mc-title">${im.title}</div><div class="mc-desc">${im.buildings.length} 栋独立建筑</div></div></div>`;
    const S = DATA.assets?.summary || DATA.assets_summary || {};
    const exportBtnHtml = IS_DEV_MODE ? `<div class="btn-row"><button class="p-btn dark" id="btnExportCoords">导出当前坐标 JSON</button></div>` : "";
    panelBody.innerHTML = `<h2 class="d-title">舆图总纲 · 四级舆图体系</h2><div class="d-badges"><span class="badge cinnabar">${S.active_sprite_count || S.sprite_count || 473} 独绘精灵</span><span class="badge jade">${l2Arr.length} 座 L2 内图</span><span class="badge gold">18 处小世界</span></div>${exportBtnHtml}<div class="d-section"><h3>皇都与区域主城（${capitals.length}）</h3><div class="card-list">${capitals.map(card).join("")}</div></div><div class="d-section"><h3>顶尖世家与名港（${clans.length}）</h3><div class="card-list">${clans.map(card).join("")}</div></div><div class="d-section"><h3>核心宗门圣地（${sects.length}）</h3><div class="card-list">${sects.map(card).join("")}</div></div>`;
    panelBody.querySelectorAll("[data-l2]").forEach((el) => { el.onclick = () => enterL2(el.dataset.l2); });
    const expBtn = document.getElementById("btnExportCoords");
    if (expBtn) expBtn.onclick = () => {
      const blob = new Blob([JSON.stringify(DATA.pois.map((p) => ({ id: p.id, name: p.name, plane: p.plane, x: p.x, y: p.y })), null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "yishizhizun_pois.json"; a.click();
    };
  }

  function showStatus(txt) {
    document.getElementById("statusBannerText").textContent = txt;
    document.getElementById("statusBanner").classList.remove("hidden");
  }

  // Events: Unified 8-Volume Reading & Era Bar
  document.querySelectorAll("#volumeBar .vol-node").forEach((b) => {
    b.onclick = () => setVolume(Number(b.dataset.vol), false);
  });
  document.getElementById("btnRoute").onclick = () => showRoutePanel(true);
  document.getElementById("btnAssets").onclick = () => showAssetsPanel("sprite");
  document.getElementById("btnOverview").onclick = () => {
    document.getElementById("layerPopover")?.classList.add("hidden");
    showCodexPanel();
  };
  document.getElementById("btnLayers").onclick = () => document.getElementById("layerPopover").classList.toggle("hidden");
  document.getElementById("btnClosePopover").onclick = () => document.getElementById("layerPopover").classList.add("hidden");
  document.getElementById("btnEditor").onclick = (e) => {
    editorMode = !editorMode;
    e.currentTarget.classList.toggle("active", editorMode);
    showStatus(editorMode ? "编辑模式已开启：可拖拽任意建筑图标微调坐标" : "已退出编辑模式");
    if (viewMode === "PLANE") renderPlane();
  };
  document.getElementById("btnReset").onclick = () => { stopTraveler(); stopJourney(); layerNavPath.clearLayers(); switchPlane("real"); };
  document.getElementById("btnHome").onclick = () => { switchPlane("real"); };
  const btnL2Mode = document.getElementById("btnL2Mode");
  if (btnL2Mode) btnL2Mode.onclick = () => { l2PinMode = l2PinMode === "compact" ? "full" : "compact"; updateHud(); };

  // Touch-friendly dropdown toggles for topbar menus (游历玩法 / 典籍百科)
  const menuWraps = Array.from(document.querySelectorAll(".wiki-menu-wrap"));
  if (menuWraps.length) {
    const closeAllMenus = (except = null) => {
      menuWraps.forEach((w) => {
        if (w === except) return;
        w.classList.remove("is-open");
        w.querySelector(".wiki-trigger")?.setAttribute("aria-expanded", "false");
      });
    };
    menuWraps.forEach((wrap) => {
      const trigger = wrap.querySelector(".wiki-trigger");
      if (!trigger) return;
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !wrap.classList.contains("is-open");
        closeAllMenus(willOpen ? wrap : null);
        wrap.classList.toggle("is-open", willOpen);
        trigger.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) document.getElementById("layerPopover")?.classList.add("hidden");
      });
      wrap.querySelectorAll(".wiki-dropdown button.wd-item, .wiki-dropdown a.wd-item").forEach((item) => {
        item.addEventListener("click", () => closeAllMenus());
      });
    });
    document.addEventListener("click", (e) => {
      if (!menuWraps.some((w) => w.contains(e.target))) closeAllMenus();
    });
  }

  // ---- 孟奇足迹漫游 (87-Stop Canon-Aligned Vol-by-Vol + Small World Internal Beats!) ----
  const MENGQI_JOURNEY = [
    // 卷一（14 站）
    { id: "poi_shaolin", kind: "poi", vol: 1, chapter: "第1卷第1章", persona: "真定·少林杂役僧", realm: "凡人/蓄气", title: "少林剃度", sub: "苏子远穿越为杂役僧真定，百日筑基入武僧院" },
    { id: "poi_sw_yinhuangbao_tunnel", kind: "sw_poi", swId: "sw_yinhuangbao", vol: 1, chapter: "第1卷第9章", persona: "真定", realm: "蓄气", title: "隐皇堡·地下甬道", sub: "初入六道轮回，探查机关暗道" },
    { id: "poi_sw_yinhuangbao_fork", kind: "sw_poi", swId: "sw_yinhuangbao", vol: 1, chapter: "第1卷第11章", persona: "真定", realm: "蓄气", title: "隐皇堡·分岔石室", sub: "破毒气陷阱，解救麻良翰等人" },
    { id: "poi_sw_yinhuangbao_hut", kind: "sw_poi", swId: "sw_yinhuangbao", vol: 1, chapter: "第1卷第14章", persona: "真定", realm: "蓄气", title: "隐皇堡·汇合石屋", sub: "清景遇袭惊变，生死一线稳住阵脚" },
    { id: "poi_sw_yinhuangbao_palace", kind: "sw_poi", swId: "sw_yinhuangbao", vol: 1, chapter: "第1卷第16章", persona: "真定", realm: "蓄气", title: "隐皇堡·仿皇宫大殿", sub: "合击斩杀毒兽与堡主，首战生还" },
    { id: "poi_sw_shaohuashan_tea", kind: "sw_poi", swId: "sw_shaohuashan", vol: 1, chapter: "第1卷第28章", persona: "真定", realm: "蓄气", title: "少华山·官道茶铺", sub: "夜林遇袭突围夺马，驰援少华山" },
    { id: "poi_sw_shaohuashan_guanhe", kind: "sw_poi", swId: "sw_shaohuashan", vol: 1, chapter: "第1卷第31章", persona: "真定", realm: "蓄气", title: "少华山·关河镇口", sub: "与张远山联手诛杀“镇河洛”关浩然" },
    { id: "poi_sw_shaohuashan_hall", kind: "sw_poi", swId: "sw_shaohuashan", vol: 1, chapter: "第1卷第33章", persona: "真定", realm: "蓄气", title: "少华山·大雄宝殿", sub: "百变书生偷袭心寂方丈，朵儿察破山门" },
    { id: "poi_sw_shaohuashan_cave", kind: "sw_poi", swId: "sw_shaohuashan", vol: 1, chapter: "第1卷第38章", persona: "真定", realm: "蓄气", title: "少华山·赤石密道", sub: "探密道见阿难梵文与“情义善仁，莫入此门”" },
    { id: "poi_sw_shaohuashan_tower", kind: "sw_poi", swId: "sw_shaohuashan", vol: 1, chapter: "第1卷第41章", persona: "真定", realm: "开窍", title: "少华山·七层舍利塔", sub: "心寂舍身废朵儿察左臂，小队绝境过关" },
    { id: "poi_sw_shier_xiangshen_boat", kind: "sw_poi", swId: "sw_shier_xiangshen", vol: 1, chapter: "第1卷第57章", persona: "真定", realm: "开窍", title: "十二相神·大江楼船", sub: "斩“申猴”，卷入天定城连环悬案" },
    { id: "poi_sw_shier_xiangshen_tianding", kind: "sw_poi", swId: "sw_shier_xiangshen", vol: 1, chapter: "第1卷第60章", persona: "真定", realm: "开窍", title: "天定城·水门与城主府", sub: "潜查地牢冰窖与雪神宫线索" },
    { id: "poi_sw_shier_xiangshen_qiuchan", kind: "sw_poi", swId: "sw_shier_xiangshen", vol: 1, chapter: "第1卷第67章", persona: "真定", realm: "开窍", title: "天定城·秋蝉堂与大悲寺", sub: "解救白衣剑神洛青，破十二相神局" },
    { id: "poi_maoling", kind: "poi", vol: 1, chapter: "第1卷末", persona: "真定", realm: "开窍", title: "茂陵·东阳别府", sub: "初下少室山历练，卷入江东暗流" },
    // 卷二（11 站）
    { id: "poi_yumenguan", kind: "poi", vol: 2, chapter: "第2卷第1章", persona: "狂刀苏孟", realm: "开窍", title: "西出玉门关", sub: "还俗易名苏孟，孤身踏入西域死亡瀚海" },
    { id: "poi_liushaji", kind: "poi", vol: 2, chapter: "第2卷第1章", persona: "狂刀苏孟", realm: "开窍", title: "流沙集", sub: "大漠驿站初露锋芒，结交江湖豪客" },
    { id: "poi_sw_shenghuoshan_fengyun", kind: "sw_poi", swId: "sw_shenghuoshan", vol: 2, chapter: "第2卷第11章", persona: "苏孟", realm: "开窍", title: "魔坟世界·风云庄", sub: "正道四大门派集结，随队奔赴圣火山" },
    { id: "poi_sw_shenghuoshan_desert_temple", kind: "sw_poi", swId: "sw_shenghuoshan", vol: 2, chapter: "第2卷第15章", persona: "苏孟", realm: "开窍", title: "魔坟世界·魔主神庙", sub: "破三头六臂神像机关，步入地底魔坟" },
    { id: "poi_sw_shenghuoshan_black_peak", kind: "sw_poi", swId: "sw_shenghuoshan", vol: 2, chapter: "第2卷第22章", persona: "苏孟", realm: "开窍", title: "魔坟世界·九霄神雷黑峰", sub: "见魔主残躯与“你来迟了”遗言" },
    { id: "poi_sw_shenghuoshan_gold_palace", kind: "sw_poi", swId: "sw_shenghuoshan", vol: 2, chapter: "第2卷第25章", persona: "苏孟", realm: "开窍", title: "魔坟世界·绝顶金殿", sub: "破重叠石门幻境，窥见天庭界碑" },
    { id: "poi_sw_shier_xiangshen_ningcheng", kind: "sw_poi", swId: "sw_shier_xiangshen", vol: 2, chapter: "第2卷第31章", persona: "苏孟", realm: "开窍", title: "重返十二相神·宁城", sub: "持轮回符再临，东行购《易经》战车婉秀" },
    { id: "poi_sw_shier_xiangshen_changhua", kind: "sw_poi", swId: "sw_shier_xiangshen", vol: 2, chapter: "第2卷第34章", persona: "苏孟", realm: "开窍", title: "长华寺藏经阁", sub: "得圆蒙留信“灵山何处寻？”，广场斩盖远" },
    { id: "poi_bomi", kind: "poi", vol: 2, chapter: "第2卷第41章", persona: "雷刀狂僧", realm: "开窍", title: "播密·无忧谷", sub: "西域密宗与瀚海势力暗流交锋" },
    { id: "poi_yuhai", kind: "poi", vol: 2, chapter: "第2卷第45章", persona: "雷刀狂僧", realm: "开窍", title: "瀚海鱼海（小江东）", sub: "大漠绿洲繁华重镇，扬名西域" },
    { id: "poi_xieling", kind: "poi", vol: 2, chapter: "第2卷第45章", persona: "雷刀狂僧", realm: "半步外景", title: "邪岭（库尔扎山）", sub: "绝境连战破局，“雷刀狂僧”威震瀚海" },
    // 卷三（18 站）
    { id: "poi_xiliang", kind: "poi", vol: 3, chapter: "第3卷第2章", persona: "雷刀狂僧", realm: "半步外景", title: "西凉城（司马氏）", sub: "东归中原，周旋西北世家" },
    { id: "poi_sw_jianhuang_yuexi", kind: "sw_poi", swId: "sw_jianhuang", vol: 3, chapter: "第3卷第16章", persona: "苏孟", realm: "半步外景", title: "大安朝·越西山神庙", sub: "护送陆观起步，斩郑家四凶与剑将军" },
    { id: "poi_sw_jianhuang_peishui", kind: "sw_poi", swId: "sw_jianhuang", vol: 3, chapter: "第3卷第22章", persona: "苏孟", realm: "半步外景", title: "大安朝·裴水渡口", sub: "初遇“邪君”关颖，暗潮渐起" },
    { id: "poi_sw_jianhuang_capital", kind: "sw_poi", swId: "sw_jianhuang", vol: 3, chapter: "第3卷第27章", persona: "苏孟", realm: "半步外景", title: "大安朝·大安京师", sub: "周旋太子与四皇子夺嫡棋局" },
    { id: "poi_sw_jianhuang_zijige", kind: "sw_poi", swId: "sw_jianhuang", vol: 3, chapter: "第3卷第39章", persona: "苏孟", realm: "外景", title: "大安朝·紫极阁", sub: "决杀邪君关颖，吸收天外陨晶破境" },
    { id: "poi_yedu", kind: "poi", vol: 3, chapter: "第3卷第47章", persona: "人榜苏孟", realm: "外景", title: "邺都（桓州府）", sub: "查探大晋北境风波，登临人榜高位" },
    { id: "poi_xijiange", kind: "poi", vol: 3, chapter: "第3卷", persona: "人榜苏孟", realm: "外景", title: "华洲北·洗剑阁", sub: "会友江芷微，论剑天下英杰" },
    { id: "poi_langya", kind: "poi", vol: 3, chapter: "第3卷第17章", persona: "人榜苏孟", realm: "外景", title: "琅琊（余湖阮氏）", sub: "探访顶尖世家，与阮玉书、王思远交锋" },
    { id: "poi_sw_xiyou_lingshan_old_temple", kind: "sw_poi", swId: "sw_xiyou_lingshan", vol: 3, chapter: "第3卷第91章", persona: "苏孟", realm: "外景", title: "西游灵山·残破大雷音寺", sub: "凭匾额与小玉佛叩开灵山死亡任务" },
    { id: "poi_sw_xiyou_lingshan_lingyundu", kind: "sw_poi", swId: "sw_xiyou_lingshan", vol: 3, chapter: "第3卷第102章", persona: "苏孟", realm: "外景", title: "西游灵山·凌云渡", sub: "以匾额渡河，全员褪去肉体凡胎" },
    { id: "poi_sw_xiyou_lingshan_golden_staff", kind: "sw_poi", swId: "sw_xiyou_lingshan", vol: 3, chapter: "第3卷第104章", persona: "苏孟", realm: "外景", title: "西游灵山·破碎石门与金箍棒", sub: "窥见大圣与妖神镇压遗迹" },
    { id: "poi_sw_xiyou_lingshan_daxiong", kind: "sw_poi", swId: "sw_xiyou_lingshan", vol: 3, chapter: "第3卷第107章", persona: "苏孟", realm: "外景", title: "西游灵山·半塌大雄宝殿", sub: "反杀奔波儿灞，夺得“佛前青灯”" },
    { id: "poi_guangling", kind: "poi", vol: 3, chapter: "第3卷第124章", persona: "人榜第一·苏孟", realm: "外景", title: "广陵（江东王氏）", sub: "会江东王氏俊杰，搅动江东风云" },
    { id: "poi_shendu", kind: "poi", vol: 3, chapter: "第3卷", persona: "苏孟", realm: "外景", title: "神都（大晋皇城）", sub: "入中原中枢，与高览结义、直面魔教暗流" },
    { id: "poi_sw_zhenwu_tomb_valley", kind: "sw_poi", swId: "sw_zhenwu_tomb", vol: 3, chapter: "第3卷第139章", persona: "苏孟", realm: "外景", title: "真武疑冢·九乡红河谷", sub: "深入九乡崇山，踏入真武疑冢前哨" },
    { id: "poi_sw_zhenwu_tomb_bridge", kind: "sw_poi", swId: "sw_zhenwu_tomb", vol: 3, chapter: "第3卷第140章", persona: "苏孟", realm: "外景", title: "真武疑冢·生死铁索桥", sub: "见“过者死，出者生”古碑" },
    { id: "poi_sw_zhenwu_tomb_dragon_altar", kind: "sw_poi", swId: "sw_zhenwu_tomb", vol: 3, chapter: "第3卷第144章", persona: "苏孟", realm: "外景", title: "真武疑冢·镇龙台", sub: "观真武大帝生平九憾石刻" },
    { id: "poi_sw_zhenwu_tomb_coffin", kind: "sw_poi", swId: "sw_zhenwu_tomb", vol: 3, chapter: "第3卷第145章", persona: "苏孟", realm: "外景", title: "真武疑冢·九龙铜棺", sub: "悟“斩一丝恶念替死”，惊见雷神壁画" },
    // 卷四（17 站）
    { id: "poi_sw_biyougong_plaza", kind: "sw_poi", swId: "sw_biyougong", vol: 4, chapter: "第4卷第3章", persona: "仙迹·元皇", realm: "外景", title: "碧游天·仙迹坊", sub: "正式加入「仙迹」，获代号「元皇」" },
    { id: "poi_sw_biyougong_biyou", kind: "sw_poi", swId: "sw_biyougong", vol: 4, chapter: "第4卷第70章", persona: "仙迹·元皇", realm: "外景", title: "碧游天·碧游宫正殿", sub: "拜会冲和与仙迹总坛，探第十入口" },
    { id: "poi_sw_biyougong_qiaoxia", kind: "sw_poi", swId: "sw_biyougong", vol: 4, chapter: "第4卷第73章", persona: "仙迹·元皇", realm: "外景", title: "碧游天·侨夏州新海城", sub: "渡仙见愁赴海外，探大青根九重封印" },
    { id: "poi_wangchaoshi", kind: "poi", vol: 4, chapter: "第4卷第80章", persona: "苏孟 / 元皇", realm: "外景", title: "东海望潮石", sub: "海外群雄拍卖盛会，机缘与杀机并存" },
    { id: "poi_peijing", kind: "poi", vol: 4, chapter: "第4卷第156章", persona: "苏孟 / 元皇", realm: "外景", title: "陪京（曹氏祖宅）", sub: "斡旋南北朝堂，洞察大晋北周暗战" },
    { id: "poi_sw_xiyou_tianting_five_finger", kind: "sw_poi", swId: "sw_xiyou_tianting", vol: 4, chapter: "第4卷第165章", persona: "元皇", realm: "外景宗师", title: "天庭碎片·五指山入口", sub: "潜入太古天庭碎片秘境" },
    { id: "poi_sw_xiyou_tianting_south_gate", kind: "sw_poi", swId: "sw_xiyou_tianting", vol: 4, chapter: "第4卷第166章", persona: "元皇", realm: "外景宗师", title: "天庭碎片·南天门残骸", sub: "闯破败天门，战守桥银甲天兵" },
    { id: "poi_sw_xiyou_tianting_tianhe", kind: "sw_poi", swId: "sw_xiyou_tianting", vol: 4, chapter: "第4卷第168章", persona: "元皇", realm: "外景宗师", title: "天庭碎片·天河白云长桥", sub: "探天蓬浮岛兵营与黄金战车" },
    { id: "poi_sw_xiyou_tianting_gaolao", kind: "sw_poi", swId: "sw_xiyou_tianting", vol: 4, chapter: "第4卷第176章", persona: "元皇", realm: "外景宗师", title: "天庭碎片·高老庄藏书阁", sub: "星空跃迁脱险，拾得《道德经》" },
    { id: "poi_sw_shenmo_nujiang_wudi", kind: "sw_poi", swId: "sw_shenmo_nujiang", vol: 4, chapter: "第4卷第216章", persona: "元皇", realm: "外景宗师", title: "怒江神魔界·武帝城客栈", sub: "降临探查神魔乱世局势" },
    { id: "poi_sw_shenmo_nujiang_south_army", kind: "sw_poi", swId: "sw_shenmo_nujiang", vol: 4, chapter: "第4卷第219章", persona: "元皇", realm: "外景宗师", title: "怒江神魔界·南岸义军", sub: "联手镇世天王杜怀伤共抗邪魔" },
    { id: "poi_sw_shenmo_nujiang_river", kind: "sw_poi", swId: "sw_shenmo_nujiang", vol: 4, chapter: "第4卷第234章", persona: "元皇", realm: "半步法身", title: "怒江神魔界·决战怒江", sub: "跨界一剑斩断通天之路，放逐神魔" },
    { id: "poi_jinzhang", kind: "poi", vol: 4, chapter: "第4卷第264章", persona: "苏孟 / 元皇", realm: "半步法身", title: "古纳河金帐王庭", sub: "深入苍茫草原，直面金帐大汗古尔多" },
    { id: "poi_haiyan", kind: "poi", vol: 4, chapter: "第4卷第291章", persona: "苏孟 / 元皇", realm: "半步法身", title: "东海海眼·妖皇殿", sub: "探秘太古妖圣遗迹，见证上古因果" },
    { id: "poi_sw_lanruo_heishan_lanruo", kind: "sw_poi", swId: "sw_lanruo_heishan", vol: 4, chapter: "第4卷第320章", persona: "苏孟", realm: "半步法身", title: "兰若世界·兰若寺乱葬岗", sub: "助燕赤霞、宁采臣抗衡树妖姥姥" },
    { id: "poi_sw_lanruo_heishan_blood_eye", kind: "sw_poi", swId: "sw_lanruo_heishan", vol: 4, chapter: "第4卷第335章", persona: "苏孟", realm: "半步法身", title: "兰若世界·鬼村血海眼", sub: "直面黑山老妖真实巨尸魔身" },
    { id: "poi_sw_lanruo_heishan_modern", kind: "sw_poi", swId: "sw_lanruo_heishan", vol: 4, chapter: "第4卷第338章", persona: "苏孟", realm: "半步法身", title: "兰若世界·苍穹游戏公司", sub: "惊见平行现代界与《黑山老妖》源头" },
    // 卷五（5 站）
    { id: "poi_licheng", kind: "poi", vol: 5, chapter: "第5卷第1章", persona: "苏孟 / 元皇", realm: "半步法身→法身", title: "黎城·孤岭破庙", sub: "先死后生破茧悟道，重塑自我证道法身" },
    { id: "poi_sw_xiyou_lingshan_summit", kind: "sw_poi", swId: "sw_xiyou_lingshan", vol: 5, chapter: "第5卷第21章", persona: "元皇", realm: "法身", title: "西游灵山·峰顶万佛大阵", sub: "再临灵山绝顶，直面魔佛阿难真身" },
    { id: "poi_sw_fengshen_xiyou_stars", kind: "sw_poi", swId: "sw_fengshen_xiyou", vol: 5, chapter: "第5卷第24章", persona: "元皇", realm: "法身", title: "封神世界·无垠星空", sub: "斩过去未来，证就「不灭元始身」" },
    { id: "poi_sixiushan", kind: "poi", vol: 5, chapter: "第5卷", persona: "元皇", realm: "法身", title: "四秀山·浣花剑派", sub: "再聚齐正言，布局正邪决战" },
    { id: "poi_lingshan_ruin", kind: "poi", vol: 5, chapter: "第5卷", persona: "元皇", realm: "法身", title: "西极·灵山坠落遗迹", sub: "感应佛门古遗蜕，因果直指末劫" },
    // 卷六（5 站）
    { id: "poi_sw_sunv_peak", kind: "sw_poi", swId: "sw_sunv_xianjie", vol: 6, chapter: "第6卷第10章", persona: "元皇", realm: "法身→传说", title: "素女仙界·玄女冰峰", sub: "探太阴玄女秘印与上古因果" },
    { id: "poi_sw_fusang_tree", kind: "sw_poi", swId: "sw_fusang_yaojie", vol: 6, chapter: "第6卷第20章", persona: "元皇", realm: "传说", title: "扶桑古树界·扶桑本体", sub: "登临妖族星域神树主干" },
    { id: "poi_sw_fusang_canopy", kind: "sw_poi", swId: "sw_fusang_yaojie", vol: 6, chapter: "第6卷第40章", persona: "元皇", realm: "传说", title: "扶桑古树界·树冠妖圣宫殿", sub: "与群妖大圣、妖皇旧部博弈" },
    { id: "poi_huamei", kind: "poi", vol: 6, chapter: "第6卷", persona: "玉虚宫主", realm: "传说", title: "北周·画眉山庄", sub: "大周一统前夜，落子北境棋局" },
    { id: "poi_yuhuang", kind: "poi", vol: 6, chapter: "第6卷", persona: "玉虚宫主", realm: "传说", title: "玉皇山·玄天宗", sub: "宗门风波与人皇之争交汇" },
    // 卷七（10 站）
    { id: "poi_yuxugong", kind: "poi", vol: 7, chapter: "第7卷第1章", persona: "玉虚宫主", realm: "传说→造化", title: "昆仑·玉虚宫", sub: "重立玉虚道统，成真实界与诸天中枢" },
    { id: "poi_ganzhou", kind: "poi", vol: 7, chapter: "第7卷第23章", persona: "玉虚宫主", realm: "造化", title: "甘州·渊海缺口", sub: "九幽魔潮倾泻，镇压末劫前线" },
    { id: "poi_sw_zhixu_qingwei_qingwei", kind: "sw_poi", swId: "sw_zhixu_qingwei", vol: 7, chapter: "第7卷第32章", persona: "玉虚宫主", realm: "造化", title: "清微界·彼岸古战场", sub: "窥见元始与灵宝打破过去未来之痕" },
    { id: "poi_sw_zhixu_qingwei_truth", kind: "sw_poi", swId: "sw_zhixu_qingwei", vol: 7, chapter: "第7卷第47章", persona: "玉虚宫主", realm: "造化", title: "止虚山·真理与术数门", sub: "闯外道六师先天术数考验" },
    { id: "poi_sw_zhixu_qingwei_ice_wall", kind: "sw_poi", swId: "sw_zhixu_qingwei", vol: 7, chapter: "第7卷第50章", persona: "玉虚宫主", realm: "造化", title: "止虚山·冰晶墙与宿命河", sub: "以变数搅乱宿命渡河寻踪" },
    { id: "poi_u_huangquan", kind: "poi", vol: 7, chapter: "第7卷第73章", persona: "玉虚宫主", realm: "造化", title: "九幽·黄泉与石庙", sub: "下探九幽魔域，直面魔佛与黄泉暗局" },
    { id: "poi_u_origin", kind: "poi", vol: 7, chapter: "第7卷第73章", persona: "玉虚宫主", realm: "造化", title: "九幽·生死原点", sub: "破生死之秘，夺取末劫先机" },
    { id: "poi_h_tianlao", kind: "poi", vol: 7, chapter: "第7卷第135章", persona: "玉虚宫主", realm: "造化", title: "九重天·仙界天牢", sub: "直面轮回磨盘与天庭旧秘" },
    { id: "poi_h_jianmu", kind: "poi", vol: 7, chapter: "第7卷第145章", persona: "玉虚宫主", realm: "造化", title: "九重天·建木之巅", sub: "登天庭至高处，与三清、天帝共弈末劫" },
    { id: "poi_changle", kind: "poi", vol: 7, chapter: "第7卷", persona: "玉虚宫主", realm: "造化", title: "北周长乐·封天台", sub: "末劫暗涌，与诸方巨头争锋封天台" },
    // 卷八（7 站）
    { id: "poi_changmendao", kind: "poi", vol: 8, chapter: "第8卷第4章", persona: "玉虚宫主", realm: "造化圆满", title: "东海长门岛（大周新都）", sub: "见证人道皇朝迁都新局" },
    { id: "poi_sw_zhenkong_white_lotus", kind: "sw_poi", swId: "sw_zhenkong", vol: 8, chapter: "第8卷第12章", persona: "玉虚宫主→元始", realm: "半步彼岸", title: "真空家乡·白莲圣殿", sub: "直面无生老母（金皇）与顾小桑净土棋局" },
    { id: "poi_sw_zhenkong_hell_merge", kind: "sw_poi", swId: "sw_zhenkong", vol: 8, chapter: "第8卷第12章", persona: "元始天尊", realm: "彼岸", title: "真空家乡·混沌阴曹域", sub: "封神榜镇压阴曹地府融入真空家乡" },
    { id: "poi_sw_fengshen_xiyou_qishan", kind: "sw_poi", swId: "sw_fengshen_xiyou", vol: 8, chapter: "第8卷第27章", persona: "元始天尊", realm: "彼岸", title: "封神世界·岐山封神台", sub: "封神榜显化与天帝重置历史终局" },
    { id: "poi_sw_zhenkong_liuhun", kind: "sw_poi", swId: "sw_zhenkong", vol: 8, chapter: "第8卷第47章", persona: "元始天尊", realm: "彼岸", title: "真空家乡·六魂幡台", sub: "末日决战破金皇六魂幡绝命反击" },
    { id: "poi_yuxugong", kind: "poi", vol: 8, chapter: "第8卷终局", persona: "元始天尊", realm: "元始道果", title: "昆仑玉虚·证道元始", sub: "逆斩魔佛、收束诸果之因，开辟新纪元" },
    { id: "poi_me_city", kind: "sw_poi", swId: "multiverse_earth", vol: 8, chapter: "第8卷第22章", persona: "元始天尊", realm: "元始道果", title: "地球现代·紫霄宫", sub: "遥呼最初穿越锚点，一世为尊闭环" },
  ];

  function getJourneyStops() {
    return MENGQI_JOURNEY.filter((st) => {
      if (st.vol > activeVolume) return false;
      if (journeyVolFilter > 0 && st.vol !== journeyVolFilter) return false;
      if (st.kind === "sw_poi") return regionMap.has(st.swId) && poiMap.has(st.id);
      return st.kind === "sw" ? regionMap.has(st.id) : poiMap.has(st.id);
    });
  }
  function journeyPlaneTag(st) {
    if (st.kind === "sw_poi") {
      const r = regionMap.get(st.swId);
      return r ? `界内 · ${r.short_name || r.name}` : "小世界";
    }
    if (st.kind === "sw") return "小世界";
    const p = poiMap.get(st.id);
    return (p && PLANE_LABELS[p.plane]) || "真实界";
  }
  function drawSwJourneyTrail(stops, swId, activeIdx) {
    layerNavPath.clearLayers();
    const swStops = stops
      .map((st, idx) => ({ st, idx, p: (st.kind === "sw_poi" && st.swId === swId) ? poiMap.get(st.id) : null }))
      .filter((x) => x.p);
    if (!swStops.length) return;
    if (swStops.length >= 2) {
      const allPts = swStops.map((x) => pxToLL((x.p.local_x || 0.5) * curSwW, (x.p.local_y || 0.5) * curSwH));
      L.polyline(allPts, { color: "#1a1109", weight: 5, opacity: 0.25 }).addTo(layerNavPath);
      L.polyline(allPts, { color: "#e6c36a", weight: 2.4, opacity: 0.5, dashArray: "6,8" }).addTo(layerNavPath);
    }
    const passedPts = swStops.filter((x) => x.idx <= activeIdx).map((x) => pxToLL((x.p.local_x || 0.5) * curSwW, (x.p.local_y || 0.5) * curSwH));
    if (passedPts.length >= 2) {
      L.polyline(passedPts, { color: "#1a1109", weight: 6, opacity: 0.48 }).addTo(layerNavPath);
      L.polyline(passedPts, { color: "#ffd24d", weight: 3.2, dashArray: "10,10", className: "nav-route-flow" }).addTo(layerNavPath);
    }
    swStops.forEach(({ idx, p }) => {
      const isCur = idx === activeIdx;
      const isDone = idx < activeIdx;
      L.marker(pxToLL((p.local_x || 0.5) * curSwW, (p.local_y || 0.5) * curSwH), {
        interactive: false,
        icon: L.divIcon({
          className: "jump-icon-wrap",
          html: `<div class="journey-pin-num${isCur ? " is-cur" : isDone ? " is-done" : ""}">${idx + 1}</div>`,
          iconSize: null,
        }),
        zIndexOffset: isCur ? 930 : 880,
      }).addTo(layerNavPath);
    });
  }
  function drawJourneyTrail(stops, activeIdx) {
    layerNavPath.clearLayers();
    const realStops = stops
      .map((st, idx) => ({ st, idx, p: st.kind === "poi" ? poiMap.get(st.id) : null }))
      .filter((x) => x.p && x.p.plane === "real");
    if (!realStops.length) return;
    if (realStops.length >= 2) {
      const allPts = realStops.map((x) => pxToLL(x.p.x, x.p.y));
      L.polyline(allPts, { color: "#1a1109", weight: 5, opacity: 0.25 }).addTo(layerNavPath);
      L.polyline(allPts, { color: "#c9a35a", weight: 2.2, opacity: 0.45, dashArray: "6,8" }).addTo(layerNavPath);
    }
    const passedPts = realStops.filter((x) => x.idx <= activeIdx).map((x) => pxToLL(x.p.x, x.p.y));
    if (passedPts.length >= 2) {
      L.polyline(passedPts, { color: "#1a1109", weight: 6, opacity: 0.48 }).addTo(layerNavPath);
      L.polyline(passedPts, { color: "#ffd24d", weight: 3.2, dashArray: "10,10", className: "nav-route-flow" }).addTo(layerNavPath);
    }
    realStops.forEach(({ idx, p }) => {
      const isCur = idx === activeIdx;
      const isDone = idx < activeIdx;
      L.marker(pxToLL(p.x, p.y), {
        interactive: false,
        icon: L.divIcon({
          className: "jump-icon-wrap",
          html: `<div class="journey-pin-num${isCur ? " is-cur" : isDone ? " is-done" : ""}">${idx + 1}</div>`,
          iconSize: null,
        }),
        zIndexOffset: isCur ? 930 : 880,
      }).addTo(layerNavPath);
    });
  }
  function updateJourneyToast(stops, idx) {
    const toast = document.getElementById("journeyToast");
    if (!toast) return;
    if (!stops.length) { toast.classList.add("hidden"); return; }
    const st = stops[idx];
    const tEl = document.getElementById("journeyStageTitle");
    const sEl = document.getElementById("journeyStageSub");
    const pBtn = document.getElementById("btnJourneyPause");
    if (tEl) tEl.textContent = `${idx + 1}/${stops.length} · ${st.chapter || VOLUME_NAMES[st.vol]} · ${st.persona || ""} · ${st.title}`;
    if (sEl) sEl.textContent = `${st.realm} · ${journeyPlaneTag(st)} · ${st.sub}`;
    if (pBtn) pBtn.textContent = journeyPaused ? "▶" : "⏸";
    toast.classList.remove("hidden");
  }
  function highlightJourneyPanelItem(idx) {
    panelBody.querySelectorAll(".journey-item").forEach((el) => {
      const active = Number(el.dataset.jidx) === idx;
      el.classList.toggle("is-active", active);
      if (active) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    const jpPlay = document.getElementById("btnJpPlay");
    if (jpPlay) jpPlay.textContent = journeyActive && !journeyPaused ? "⏸ 暂停" : "▶ 播放";
  }
  function scheduleNextJourneyStep() {
    if (journeyStopTimer) { clearTimeout(journeyStopTimer); journeyStopTimer = null; }
    if (!journeyActive || journeyPaused) return;
    const ms = Math.round(2800 / journeySpeed);
    journeyStopTimer = setTimeout(() => {
      if (!journeyActive || journeyPaused) return;
      const stops = getJourneyStops();
      if (journeyIdx + 1 >= stops.length) {
        journeyActive = false;
        journeyPaused = true;
        const pBtn = document.getElementById("btnJourneyPause");
        if (pBtn) pBtn.textContent = "▶";
        const jpPlay = document.getElementById("btnJpPlay");
        if (jpPlay) jpPlay.textContent = "▶ 重播";
        showStatus(`孟奇足迹漫游已播完（共 ${stops.length} 站）`);
        return;
      }
      goToJourneyStep(journeyIdx + 1, true);
    }, ms);
  }
  function goToJourneyStep(idx, autoAdvance = false) {
    const stops = getJourneyStops();
    if (!stops.length) return;
    journeyIdx = ((idx % stops.length) + stops.length) % stops.length;
    const st = stops[journeyIdx];
    stopTraveler();
    if (st.kind === "sw_poi") {
      if (viewMode !== "SW" || activeSwId !== st.swId) {
        enterSmallWorld(st.swId, true, true);
      }
      const p = poiMap.get(st.id);
      if (p) {
        drawSwJourneyTrail(stops, st.swId, journeyIdx);
        const sx = (p.local_x || 0.5) * curSwW;
        const sy = (p.local_y || 0.5) * curSwH;
        setSelectedNode(p.id);
        L.marker(pxToLL(sx, sy), {
          icon: L.divIcon({ className: "jump-icon-wrap", html: `<div class="traveler-avatar">${SUMENG_TOKEN_HTML}</div>`, iconSize: null }),
          zIndexOffset: 999,
        }).addTo(layerTraveler);
        map.flyTo(pxToLL(sx, sy), Math.max(2.0, map.getZoom()), { duration: 0.7 });
      }
    } else if (st.kind === "sw") {
      enterSmallWorld(st.id, true, true);
    } else {
      const p = poiMap.get(st.id);
      if (p) {
        const targetPlane = p.plane || "real";
        if (viewMode !== "PLANE" || currentPlane !== targetPlane) {
          switchPlane(targetPlane, true, true);
        }
        if (targetPlane === "real") drawJourneyTrail(stops, journeyIdx);
        else layerNavPath.clearLayers();
        setSelectedNode(p.id);
        L.marker(pxToLL(p.x, p.y), {
          icon: L.divIcon({ className: "jump-icon-wrap", html: `<div class="traveler-avatar">${SUMENG_TOKEN_HTML}</div>`, iconSize: null }),
          zIndexOffset: 999,
        }).addTo(layerTraveler);
        map.flyTo(pxToLL(p.x, p.y), Math.max(2.6, Math.min(3.3, map.getZoom())), { duration: 0.75 });
      }
    }
    updateJourneyToast(stops, journeyIdx);
    if (journeyPanelOpen) highlightJourneyPanelItem(journeyIdx);
    if (autoAdvance && journeyActive && !journeyPaused) scheduleNextJourneyStep();
  }
  function showJourneyPanel() {
    journeyPanelOpen = true;
    openPanel("detail");
    const stops = getJourneyStops();
    const volBtns = [`<button class="chip${journeyVolFilter === 0 ? " active" : ""}" data-jv="0" type="button">全部 (${MENGQI_JOURNEY.filter((s) => s.vol <= activeVolume).length})</button>`];
    for (let v = 1; v <= activeVolume; v++) {
      const cnt = MENGQI_JOURNEY.filter((s) => s.vol === v).length;
      volBtns.push(`<button class="chip${journeyVolFilter === v ? " active" : ""}" data-jv="${v}" type="button">${VOLUME_NAMES[v]} (${cnt})</button>`);
    }
    const listHtml = stops.map((st, idx) => `
      <div class="journey-item${st.kind === "sw_poi" ? " is-sub" : ""}${idx === journeyIdx ? " is-active" : ""}" data-jidx="${idx}">
        <span class="ji-num">${idx + 1}</span>
        <div class="ji-body">
          <div class="ji-title">${st.kind === "sw_poi" ? "↳ " : ""}${escapeHtml(st.title)}</div>
          <div class="ji-meta"><span class="ji-tag">${escapeHtml(st.chapter || VOLUME_NAMES[st.vol])}</span><span class="ji-tag persona">${escapeHtml(st.persona || "")}</span><span class="ji-tag realm">${escapeHtml(st.realm)}</span><span class="ji-tag plane">${escapeHtml(journeyPlaneTag(st))}</span></div>
          <div class="ji-sub">${escapeHtml(st.sub)}</div>
        </div>
      </div>`).join("");
    panelBody.innerHTML = `
      <div class="journey-panel">
        <h2 class="d-title">孟奇全书足迹漫游</h2>
        <div class="d-sub">已解锁至 <strong>${VOLUME_NAMES[activeVolume]}</strong> · 当前显示 <strong>${stops.length}</strong> 站（支持真实界 / 九重天 / 九幽 / 小世界跨界连播）</div>
        <div class="journey-ctrl-bar">
          <button class="p-btn dark" id="btnJpPrev" type="button" title="上一站">⏮</button>
          <button class="p-btn" id="btnJpPlay" type="button">${journeyActive && !journeyPaused ? "⏸ 暂停" : "▶ 播放"}</button>
          <button class="p-btn dark" id="btnJpNext" type="button" title="下一站">⏭</button>
          <button class="p-btn dark" id="btnJpSpeed" type="button" title="切换倍速">${journeySpeed}x</button>
          <button class="p-btn dark" id="btnJpStop" type="button" title="结束漫游">停止</button>
        </div>
        <div class="chip-row journey-vol-bar">${volBtns.join("")}</div>
        <div class="journey-list">${listHtml}</div>
      </div>`;
    panelBody.querySelectorAll("[data-jv]").forEach((b) => {
      b.onclick = () => {
        journeyVolFilter = Number(b.dataset.jv);
        journeyIdx = 0;
        showJourneyPanel();
        goToJourneyStep(0, journeyActive && !journeyPaused);
      };
    });
    panelBody.querySelectorAll(".journey-item").forEach((el) => {
      el.onclick = () => {
        const idx = Number(el.dataset.jidx);
        journeyActive = true;
        journeyPaused = true;
        goToJourneyStep(idx, false);
        highlightJourneyPanelItem(idx);
      };
    });
    document.getElementById("btnJpPrev").onclick = () => { journeyActive = true; goToJourneyStep(journeyIdx - 1, false); };
    document.getElementById("btnJpNext").onclick = () => { journeyActive = true; goToJourneyStep(journeyIdx + 1, false); };
    document.getElementById("btnJpPlay").onclick = () => toggleJourneyPause(true);
    document.getElementById("btnJpSpeed").onclick = () => cycleJourneySpeed();
    document.getElementById("btnJpStop").onclick = () => { stopJourney(); layerNavPath.clearLayers(); closePanel(); };
  }
  function toggleJourneyPause(fromPanel = false) {
    const stops = getJourneyStops();
    if (!stops.length) return;
    if (!journeyActive) {
      journeyActive = true;
      journeyPaused = false;
      if (journeyIdx >= stops.length - 1) journeyIdx = 0;
      goToJourneyStep(journeyIdx, true);
    } else {
      journeyPaused = !journeyPaused;
      if (journeyPaused) {
        if (journeyStopTimer) { clearTimeout(journeyStopTimer); journeyStopTimer = null; }
      } else {
        scheduleNextJourneyStep();
      }
      updateJourneyToast(stops, journeyIdx);
      if (journeyPanelOpen || fromPanel) highlightJourneyPanelItem(journeyIdx);
    }
    syncJourneyBtnState(journeyActive);
  }
  function syncJourneyBtnState(active) {
    const btn = document.getElementById("btnJourney");
    if (btn) btn.classList.toggle("active", active);
    const playBtn = document.getElementById("btnPlayMenu");
    if (playBtn) playBtn.classList.toggle("active", active);
    const hint = document.getElementById("journeyStateHint");
    if (hint) hint.textContent = active ? "漫游中…" : "87站漫游";
  }
  function cycleJourneySpeed() {
    journeySpeed = journeySpeed === 1 ? 1.5 : journeySpeed === 1.5 ? 0.7 : 1;
    const spBtn = document.getElementById("btnJpSpeed");
    if (spBtn) spBtn.textContent = `${journeySpeed}x`;
    if (journeyActive && !journeyPaused) scheduleNextJourneyStep();
  }
  function stopJourney() {
    journeyActive = false;
    journeyPaused = false;
    if (journeyStopTimer) { clearTimeout(journeyStopTimer); journeyStopTimer = null; }
    const toast = document.getElementById("journeyToast");
    if (toast) toast.classList.add("hidden");
    syncJourneyBtnState(false);
  }
  function startJourney() {
    const stops = getJourneyStops();
    if (!stops.length) { showStatus("当前卷次暂无可回放节点。"); return; }
    journeyActive = true;
    journeyPaused = false;
    journeyIdx = 0;
    syncJourneyBtnState(true);
    showJourneyPanel();
    goToJourneyStep(0, true);
  }
  const btnJourney = document.getElementById("btnJourney");
  if (btnJourney) btnJourney.onclick = () => {
    if (journeyPanelOpen && !scrollPanel.classList.contains("collapsed")) {
      stopJourney();
      journeyPanelOpen = false;
      layerNavPath.clearLayers();
      closePanel();
    } else {
      startJourney();
    }
  };
  document.getElementById("btnJourneyPrev")?.addEventListener("click", () => { journeyActive = true; goToJourneyStep(journeyIdx - 1, false); });
  document.getElementById("btnJourneyPause")?.addEventListener("click", () => toggleJourneyPause(false));
  document.getElementById("btnJourneyNext")?.addEventListener("click", () => { journeyActive = true; goToJourneyStep(journeyIdx + 1, false); });
  document.getElementById("btnStopJourney")?.addEventListener("click", () => { stopJourney(); layerNavPath.clearLayers(); });
  document.getElementById("btnStepBack").onclick = () => {
    if (viewMode === "SW") switchPlane("cosmos");
    else switchPlane(currentPlane === "cosmos" ? "real" : currentPlane);
  };
  document.getElementById("btnClosePanel").onclick = closePanel;
  let activeFactionId = null;
  function clearFactionHighlight() {
    activeFactionId = null;
    document.querySelectorAll(".bldg-node.faction-hl, .bldg-node.faction-dim").forEach((el) => {
      el.classList.remove("faction-hl", "faction-dim");
    });
    layerSelection.clearLayers();
  }
  function showFactionsPanel() {
    openPanel("detail");
    const F = (window.CODEX_DATA && window.CODEX_DATA.factions) || [];
    panelBody.innerHTML = `<h2 class="d-title">势力版图高亮（${F.length}）</h2>
      <p style="font-size:12px;color:#5a4128;margin:4px 0 10px;">点击任意势力即可在世界地图上高亮其全部据点。</p>
      <div class="btn-row"><button class="p-btn dark" id="btnClrFac">清除高亮</button><a class="p-btn" href="wiki.html?v=${ASSET_VER}#/factions" style="text-decoration:none;display:inline-flex;align-items:center;">打开势力图鉴 ↗</a></div>
      <div class="card-list">${F.map((f) => `<div class="mini-card" data-fac="${f.id}"><div><div class="mc-title"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${f.color};margin-right:6px;"></span>${f.name}</div><div class="mc-desc">${f.camp} · ${f.pois.length} 处据点</div></div></div>`).join("")}</div>`;
    document.getElementById("btnClrFac").onclick = () => clearFactionHighlight();
    panelBody.querySelectorAll("[data-fac]").forEach((el) => {
      el.onclick = () => highlightFaction(el.dataset.fac);
    });
  }
  function applyFactionVisuals(fid, fitMap = true) {
    const F = (window.CODEX_DATA && window.CODEX_DATA.factions) || [];
    const fac = F.find((x) => x.id === fid);
    if (!fac) return;
    const idSet = new Set(fac.poi_ids || []);
    layerSelection.clearLayers();
    const fitPts = [];
    document.querySelectorAll(".bldg-node[data-poi-id]").forEach((el) => {
      const pid = el.dataset.poiId;
      if (idSet.has(pid)) {
        el.classList.add("faction-hl");
        el.classList.remove("faction-dim");
        const p = poiMap.get(pid);
        if (p && p.plane === "real" && isPoiVisible(p)) {
          fitPts.push(pxToLL(p.x, p.y));
          L.marker(pxToLL(p.x, p.y), {
            interactive: false,
            icon: L.divIcon({
              className: "jump-icon-wrap",
              html: `<div class="selected-beacon"><span class="beacon-ring"></span><span class="beacon-core"></span></div>`,
              iconSize: null,
            }),
            zIndexOffset: 200,
          }).addTo(layerSelection);
        }
      } else {
        el.classList.remove("faction-hl");
        el.classList.add("faction-dim");
      }
    });
    if (fitMap && fitPts.length) map.fitBounds(L.latLngBounds(fitPts), { padding: [90, 90], maxZoom: 3.4, animate: true });
  }
  function highlightFaction(fid, skipHash = false) {
    const F = (window.CODEX_DATA && window.CODEX_DATA.factions) || [];
    const fac = F.find((x) => x.id === fid);
    if (!fac) return;
    activeFactionId = fid;
    if (!skipHash) syncHash(`#/faction/${fid}`);
    if (viewMode !== "PLANE" || currentPlane !== "real") switchPlane("real", true);
    applyFactionVisuals(fid, true);
    openPanel("detail");
    const membersHtml = (fac.members || []).map((n) => `<a class="figure-chip" href="${wikiHref(`#/char/${encodeURIComponent(n)}`)}">${escapeHtml(n)}</a>`).join("");
    const poisHtml = (fac.pois || []).map((p) => `<div class="mini-card" data-fpoi="${escapeHtml(p.id)}"><div><div class="mc-title">⌖ ${escapeHtml(p.name)}</div><div class="mc-desc">${PLANE_LABELS[p.plane] || escapeHtml(p.plane)}</div></div></div>`).join("");
    panelBody.innerHTML = `<div class="dossier-card"><div class="dossier-stamp">势力 · ${fac.camp}</div><h2 class="d-title"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${fac.color};margin-right:7px;"></span>${fac.name}</h2><div style="font-size:11.5px;color:#5a4128;margin-bottom:6px;">领袖/代表：${fac.leader} ｜ ${fac.era_arc}</div><p class="dossier-dropcap">${fac.desc}</p></div>
      <div class="btn-row"><button class="p-btn dark" id="btnClrFac2">清除高亮</button><button class="p-btn dark" id="btnFacBack">← 全部势力</button></div>
      <div class="d-section"><h3>核心人物</h3><div class="figure-chip-row">${membersHtml}</div></div>
      <div class="d-section"><h3>下辖据点（${fac.pois.length}）</h3><div class="card-list">${poisHtml}</div></div>`;
    document.getElementById("btnClrFac2").onclick = () => { clearFactionHighlight(); showFactionsPanel(); };
    document.getElementById("btnFacBack").onclick = () => showFactionsPanel();
    panelBody.querySelectorAll("[data-fpoi]").forEach((el) => {
      el.onclick = () => {
        const p = poiMap.get(el.dataset.fpoi);
        if (!p) return;
        if (p.plane === "cosmos") enterSmallWorld(p.region_id);
        else switchPlane(p.plane);
        showPoiDetail(p.id, false, true);
      };
    });
  }

  document.getElementById("btnClearStatus").onclick = () => { highlightSpriteKey = null; clearFactionHighlight(); document.getElementById("statusBanner").classList.add("hidden"); if (viewMode === "PLANE") renderPlane(); };
  const btnFactions = document.getElementById("btnFactions");
  if (btnFactions) btnFactions.onclick = () => {
    document.getElementById("layerPopover")?.classList.add("hidden");
    showFactionsPanel();
  };
  document.querySelectorAll(".ptab").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.tab === "route") showRoutePanel(false);
      else if (b.dataset.tab === "worlds") showSmallWorldsPanel();
      else if (b.dataset.tab === "assets") showAssetsPanel("sprite");
      else openPanel("detail");
    };
  });

  [["chkLayerCity", layerCities], ["chkLayerSect", layerSects], ["chkLayerClan", layerClans], ["chkLayerRuin", layerRuins], ["chkLayerProps", layerProps], ["chkLayerRoutes", layerRoutes], ["chkLayerPortals", layerPortals], ["chkLayerZones", layerZones]].forEach(([id, grp]) => {
    document.getElementById(id).onchange = (e) => { if (e.target.checked) map.addLayer(grp); else map.removeLayer(grp); };
  });
  document.getElementById("chkLayerLabels").onchange = (e) => document.body.classList.toggle("hide-labels", !e.target.checked);

  // Cross-level Search (cities, sects, L2 interior buildings, small worlds, manuals/weapons!)
  const si = document.getElementById("searchInput"), sr = document.getElementById("searchResults");
  si.addEventListener("input", () => {
    const q = si.value.trim().toLowerCase(); if (!q) { sr.classList.add("hidden"); return; }
    const hits = [];
    DATA.pois.forEach((p) => {
      if (!isPoiVisible(p)) return;
      if (p.name.toLowerCase().includes(q) || (p.canon_note || "").toLowerCase().includes(q)) {
        hits.push({ kind: "poi", id: p.id, title: p.name, tag: PLANE_LABELS[p.plane], sub: false });
      }
    });
    Object.values(DATA.interior_maps).forEach((im) => {
      const owner = poiMap.get(im.poi_id);
      if (owner && !isPoiVisible(owner)) return;
      const shortTitle = (im.title.split("·")[1] || im.title).replace(/全图$/, "");
      im.buildings.forEach((bd) => {
        if (parsePoiVolume(bd.first_chapter) > activeVolume) return;
        if (bd.name.toLowerCase().includes(q) || (bd.desc || "").toLowerCase().includes(q)) {
          hits.push({ kind: "l2b", id: im.poi_id, bid: bd.id, title: `↳ ${shortTitle} — ${bd.name}`, tag: "L2建筑", sub: true });
        }
      });
    });
    DATA.regions.forEach((r) => {
      if (r.plane === "cosmos" && !isCosmosRegionVisible(r)) return;
      if (r.name.toLowerCase().includes(q)) hits.push({ kind: "reg", id: r.id, title: r.name, tag: r.layer === "small_world" ? "小世界" : "域界", sub: false });
    });
    DATA.loot_and_manuals.forEach((l) => {
      if (parsePoiVolume(l.source) > activeVolume) return;
      if (l.name.toLowerCase().includes(q)) hits.push({ kind: "poi", id: l.poi_id, title: `${l.name}`, tag: l.kind, sub: false });
    });
    const cxS = (window.CODEX_DATA && window.CODEX_DATA.arsenal) || { weapons: [], manuals: [] };
    cxS.weapons.forEach((w) => {
      if (w.poi_id && w.name.toLowerCase().includes(q) && !hits.some((h) => h.title === w.name)) {
        hits.push({ kind: "poi", id: w.poi_id, title: w.name, tag: w.tier, sub: false });
      }
    });
    cxS.manuals.forEach((m) => {
      if (m.poi_id && m.name.toLowerCase().includes(q) && !hits.some((h) => h.title === m.name)) {
        hits.push({ kind: "poi", id: m.poi_id, title: m.name, tag: m.school, sub: false });
      }
    });
    sr.innerHTML = hits.length
      ? hits.slice(0, 20).map((h) => `<div class="sr-item${h.sub ? " sub" : ""}" data-k="${escapeHtml(h.kind)}" data-id="${escapeHtml(h.id)}"${h.bid ? ` data-bid="${escapeHtml(h.bid)}"` : ""}><span>${escapeHtml(h.title)}</span><span class="sr-tag">${escapeHtml(h.tag)}</span></div>`).join("")
      : `<div class="sr-item">无匹配</div>`;
    sr.querySelectorAll("[data-id]").forEach((el) => {
      el.onclick = () => {
        sr.classList.add("hidden"); si.value = "";
        if (el.dataset.k === "reg") { const r = regionMap.get(el.dataset.id); r.plane === "cosmos" ? enterSmallWorld(r.id) : switchPlane(r.plane); }
        else if (el.dataset.k === "l2b") {
          const im = DATA.interior_maps[el.dataset.id];
          if (im) {
            enterL2(im.poi_id);
            const bd = im.buildings.find((x) => x.id === el.dataset.bid);
            if (bd) showInteriorBuildingDetail(im, bd);
          }
        } else {
          const p = poiMap.get(el.dataset.id);
          if (p) { p.plane === "cosmos" ? enterSmallWorld(p.region_id) : switchPlane(p.plane); showPoiDetail(p.id, false, true); }
        }
      };
    });
    sr.classList.remove("hidden");
  });

  function applyHash() {
    let h = "";
    try { h = decodeURIComponent(window.location.hash || ""); } catch (_) { return false; }
    if (h.startsWith("#/l2/")) {
      const pid = h.slice(5);
      const owner = poiMap.get(pid);
      if (DATA.interior_maps[pid] && (!owner || isPoiVisible(owner))) { enterL2(pid, true); return true; }
    } else if (h.startsWith("#/sw/")) {
      const rid = h.slice(5);
      const r = regionMap.get(rid);
      if (r && (r.plane !== "cosmos" || isCosmosRegionVisible(r))) { enterSmallWorld(rid, true); return true; }
    } else if (h.startsWith("#/plane/")) {
      const pk = h.slice(8);
      if (PLANE_LABELS[pk]) { switchPlane(pk, true); return true; }
    } else if (h.startsWith("#/faction/")) {
      const fid = h.slice(10);
      highlightFaction(fid, true);
      return true;
    } else if (h.startsWith("#/poi/")) {
      const pid = h.slice(6);
      const p = poiMap.get(pid);
      if (p && isPoiVisible(p)) {
        if (p.plane === "cosmos") enterSmallWorld(p.region_id, true);
        else switchPlane(p.plane, true);
        showPoiDetail(pid, true);
        return true;
      }
    }
    return false;
  }
  window.addEventListener("hashchange", () => applyHash());

  map.on("mousemove", (e) => {
    const px = llToPx(e.latlng);
    document.getElementById("cursorReadout").textContent = currentPlane === "real" && viewMode === "PLANE"
      ? `(${Math.round(px.x)}, ${Math.round(px.y)}) ｜ 距神都 ${Math.round(Math.hypot(px.x - shendu.x, px.y - shendu.y) * LI_PER_PX)} 里`
      : `${PLANE_LABELS[currentPlane]} · 独立界域`;
  });
  map.on("contextmenu", (e) => { L.DomEvent.preventDefault(e); if (viewMode !== "PLANE" || currentPlane !== "real") document.getElementById("btnStepBack").click(); });
  map.on("zoomend", () => { updateScale(); updateHud(); updateZoomStyles(); });
  map.on("moveend", () => { requestAnimationFrame(declutterPlaneLabels); });
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.key === "Escape") {
      const sbm = document.getElementById("sealBookModal");
      if (sbm && !sbm.classList.contains("hidden")) { sbm.classList.add("hidden"); return; }
      const sm = document.getElementById("samsaraModal");
      if (sm && !sm.classList.contains("hidden")) { sm.classList.add("hidden"); return; }
      const lb = document.getElementById("assetLightbox");
      if (lb && !lb.classList.contains("hidden")) { closeAssetLightbox(); return; }
      closePanel();
      document.getElementById("layerPopover").classList.add("hidden");
    }
    if (e.key === "m" || e.key === "M") document.getElementById("btnReset").click();
  });

  // ── Feature 1: Seal Book Collection Modal + PNG Export ──
  function sealShortChars(name) {
    const clean = String(name || "").replace(/[·（）()【】\s—-]/g, "");
    return clean.slice(0, 4) || "印";
  }
  function getUnlockedSealItems() {
    const items = [];
    DATA.regions.forEach((r) => {
      if (r.layer === "small_world") {
        if (isCosmosRegionVisible(r)) {
          items.push({ id: r.id, name: r.name, type: "sw", regionId: r.id, regionName: "诸天小世界（18 界）" });
        }
        return;
      }
      DATA.pois.filter((p) => p.region_id === r.id && isPoiVisible(p)).forEach((p) => {
        items.push({ id: p.id, name: displayPoiName(p), type: "poi", regionId: r.id, regionName: r.name });
      });
    });
    return items;
  }
  function renderSealBook() {
    const body = document.getElementById("sealBookBody");
    const meta = document.getElementById("sealBookMeta");
    if (!body) return;
    const seals = loadSeals();
    const allItems = getUnlockedSealItems();
    const earnedCount = allItems.filter((it) => !!seals[it.id]).length;
    const totalCount = allItems.length || 1;
    const pct = Math.round((earnedCount / totalCount) * 100);
    if (meta) meta.textContent = `当前进度：${VOLUME_NAMES[activeVolume]} · 已钤印 ${earnedCount} / ${totalCount} 枚（${pct}%）`;

    const filtered = allItems.filter((it) => {
      if (sealFilter === "earned") return !!seals[it.id];
      if (sealFilter === "missing") return !seals[it.id];
      return true;
    });
    const groups = new Map();
    filtered.forEach((it) => {
      if (!groups.has(it.regionName)) groups.set(it.regionName, []);
      groups.get(it.regionName).push(it);
    });
    let html = `
      <div class="seal-progress-wrap">
        <div class="seal-progress-top">
          <span><strong>游历进度：</strong>${earnedCount} / ${totalCount} 枚</span>
          <span>${pct}%</span>
        </div>
        <div class="seal-bar-track"><div class="seal-bar-fill" style="width:${pct}%"></div></div>
      </div>
      <div class="seal-filter-row">
        <button class="seal-filter-btn ${sealFilter === "all" ? "active" : ""}" data-sf="all" type="button">全部 (${allItems.length})</button>
        <button class="seal-filter-btn ${sealFilter === "earned" ? "active" : ""}" data-sf="earned" type="button">已集 (${earnedCount})</button>
        <button class="seal-filter-btn ${sealFilter === "missing" ? "active" : ""}" data-sf="missing" type="button">未集 (${allItems.length - earnedCount})</button>
      </div>
    `;
    if (!groups.size) {
      html += `<div class="st-locked"><p>当前筛选条件下暂无印玺。去地图上多逛几座城池或小世界吧！</p></div>`;
    } else {
      groups.forEach((list, rName) => {
        const gEarned = list.filter((it) => !!seals[it.id]).length;
        html += `<div class="seal-region-sec"><div class="seal-region-head"><span>${escapeHtml(rName)}</span><small>${gEarned} / ${list.length}</small></div><div class="seal-grid">`;
        list.forEach((it) => {
          const earned = !!seals[it.id];
          const sc = sealShortChars(it.name);
          html += `<button class="seal-tile${earned ? " is-earned" : ""}" data-seal-id="${escapeHtml(it.id)}" data-seal-type="${it.type}" type="button" title="${escapeHtml(it.name)}（${earned ? "已钤印，点击前往" : "未游历，点击前往"}）">
            <span class="seal-square">${escapeHtml(sc.slice(0, 2))}<br/>${escapeHtml(sc.slice(2, 4) || "印")}</span>
            <span class="seal-tile-name">${escapeHtml(it.name)}</span>
          </button>`;
        });
        html += `</div></div>`;
      });
    }
    body.innerHTML = html;
    body.querySelectorAll("[data-sf]").forEach((b) => {
      b.onclick = () => { sealFilter = b.dataset.sf; renderSealBook(); };
    });
    body.querySelectorAll("[data-seal-id]").forEach((b) => {
      b.onclick = () => {
        document.getElementById("sealBookModal").classList.add("hidden");
        const id = b.dataset.sealId;
        if (b.dataset.sealType === "sw") {
          enterSmallWorld(id);
        } else {
          const p = poiMap.get(id);
          if (p) {
            if (p.plane === "cosmos") enterSmallWorld(p.region_id);
            else switchPlane(p.plane);
            showPoiDetail(p.id, false, true);
          }
        }
      };
    });
  }
  function exportSealBookPng() {
    const seals = loadSeals();
    const allItems = getUnlockedSealItems();
    const earned = allItems.filter((it) => !!seals[it.id]);
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 800;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(600, 380, 60, 600, 400, 760);
    grad.addColorStop(0, "#f2e5c6"); grad.addColorStop(1, "#cbb184");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1200, 800);
    ctx.strokeStyle = "#8f2319"; ctx.lineWidth = 4; ctx.strokeRect(24, 24, 1152, 752);
    ctx.strokeStyle = "#a67d37"; ctx.lineWidth = 1.5; ctx.strokeRect(34, 34, 1132, 732);
    ctx.fillStyle = "#2b1d12"; ctx.font = "bold 40px 'Songti SC', serif"; ctx.textAlign = "center";
    ctx.fillText("《一世之尊》诸天游历印谱", 600, 96);
    ctx.fillStyle = "#6e4e2e"; ctx.font = "20px 'Songti SC', serif";
    ctx.fillText(`阅读进度：${VOLUME_NAMES[activeVolume]} ｜ 已集 ${earned.length} / ${allItems.length} 枚`, 600, 134);
    const cols = 10, startX = 95, startY = 186, gapX = 104, gapY = 112;
    const shown = earned.slice(0, 40);
    if (!shown.length) {
      ctx.fillStyle = "#7a5c3c"; ctx.font = "24px 'Songti SC', serif";
      ctx.fillText("尚未钤印任何城池，快去探索真实界与诸天小世界吧", 600, 410);
    } else {
      shown.forEach((it, i) => {
        const cx = startX + (i % cols) * gapX;
        const cy = startY + Math.floor(i / cols) * gapY;
        ctx.fillStyle = "#9e2920"; ctx.fillRect(cx, cy, 68, 68);
        ctx.strokeStyle = "#f2d68a"; ctx.lineWidth = 2; ctx.strokeRect(cx + 3, cy + 3, 62, 62);
        const sc = sealShortChars(it.name);
        ctx.fillStyle = "#fff4d6"; ctx.font = "bold 18px 'Songti SC', serif";
        ctx.fillText(sc.slice(0, 2), cx + 34, cy + 30);
        ctx.fillText(sc.slice(2, 4) || "印", cx + 34, cy + 54);
        ctx.fillStyle = "#3a2717"; ctx.font = "12px 'Songti SC', serif";
        ctx.fillText(it.name.slice(0, 6), cx + 34, cy + 88);
      });
      if (earned.length > shown.length) {
        ctx.fillStyle = "#6e4e2e"; ctx.font = "16px 'Songti SC', serif";
        ctx.fillText(`……另已收录 ${earned.length - shown.length} 枚印玺`, 600, 668);
      }
    }
    ctx.fillStyle = "#6e4e2e"; ctx.font = "15px serif";
    ctx.fillText("liyuk.github.io/yishizhizun-world-map", 600, 742);
    const a = document.createElement("a");
    a.download = "yszz-seal-book.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
    showSealToast("已导出「游历印谱」PNG");
  }

  // ── Feature 2: Samsara Mission Card Modal + Deep Link + PNG Export ──
  function drawCjkWrapped(ctx, text, x, y, maxW, lineH, maxLines = 4) {
    const chars = Array.from(String(text || ""));
    let line = "", lines = [];
    for (const ch of chars) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line); line = ch;
        if (lines.length >= maxLines) break;
      } else line = test;
    }
    if (line && lines.length < maxLines) lines.push(line);
    lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
    return y + lines.length * lineH;
  }
  const REALM_BUCKETS = [
    { key: "蓄气开窍", label: "蓄气 / 开窍", minVol: 1 },
    { key: "外景", label: "外景", minVol: 2 },
    { key: "法身", label: "法身", minVol: 5 },
    { key: "传说彼岸", label: "传说 / 造化 / 彼岸", minVol: 6 },
  ];
  function getUnlockedMissions() {
    return SAMSARA_MISSIONS.filter((m) => m.vol <= activeVolume);
  }
  function syncSamsaraRealmSelect() {
    const sel = document.getElementById("samsaraRealmFilter");
    if (!sel) return;
    const prev = sel.value || "all";
    const unlocked = getUnlockedMissions();
    const opts = [{ key: "all", label: `全部已解锁 (${unlocked.length})`, count: unlocked.length, minVol: 1 }];
    REALM_BUCKETS.forEach((b) => {
      const cnt = unlocked.filter((m) => m.realmTag === b.key).length;
      opts.push({
        key: b.key,
        label: cnt > 0 ? `${b.label} (${cnt})` : `${b.label} (0 · 卷${b.minVol}解锁)`,
        count: cnt,
        minVol: b.minVol,
      });
    });
    sel.innerHTML = opts.map((o) =>
      `<option value="${escapeHtml(o.key)}"${o.key !== "all" && o.count === 0 ? " disabled" : ""}>${escapeHtml(o.label)}</option>`
    ).join("");
    const keepValid = opts.some((o) => o.key === prev && (o.key === "all" || o.count > 0));
    sel.value = keepValid ? prev : "all";
  }
  function getFilteredMissions() {
    const rf = document.getElementById("samsaraRealmFilter")?.value || "all";
    const unlocked = getUnlockedMissions();
    return rf === "all" ? unlocked : unlocked.filter((m) => m.realmTag === rf);
  }
  function renderSamsaraFooter(show) {
    const footer = document.getElementById("samsaraFooter");
    if (footer) footer.classList.toggle("hidden", !show);
  }
  function renderSamsaraLobby() {
    samsaraView = "lobby";
    syncSamsaraRealmSelect();
    renderSamsaraFooter(false);
    const area = document.getElementById("samsaraCardArea");
    if (!area) return;
    const unlocked = getUnlockedMissions();
    const pool = getFilteredMissions();
    const rf = document.getElementById("samsaraRealmFilter")?.value || "all";
    const rfText = rf === "all" ? "全部境界" : rf;
    const histLen = loadSamsaraHistory().length;
    area.innerHTML = `
      <div class="samsara-lobby">
        <div class="sl-wheel">轮回</div>
        <h3 class="sl-title">六道轮回空间 · 殿前抽签</h3>
        <p class="sl-voice">「白光将散，任务将启。每张任务令将随机附加 1–2 条六道异常词缀与三选一抉择分支（一令三判）。」</p>
        <div class="sl-pool-bar">
          当前进度：<strong>${VOLUME_NAMES[activeVolume]}</strong> ｜ 已解锁 <strong>${unlocked.length}</strong> / ${SAMSARA_MISSIONS.length} 项 ｜ 当前池（${escapeHtml(rfText)}）：<strong>${pool.length}</strong> 项 ｜ 已历 <strong>${histLen}</strong> 劫
        </div>
        <div class="sl-actions">
          <button id="btnLobbyDraw" class="p-btn" type="button"${pool.length ? "" : " disabled"}>✦ 殿前抽签 · 抽取任务</button>
          <button id="btnLobbyBrowse" class="p-btn dark" type="button"${unlocked.length ? "" : " disabled"}>浏览已解锁任务库 (${unlocked.length})</button>
        </div>
      </div>`;
    const bd = document.getElementById("btnLobbyDraw");
    if (bd) bd.onclick = pickRandomMission;
    const bb = document.getElementById("btnLobbyBrowse");
    if (bb) bb.onclick = renderSamsaraBrowse;
  }
  function renderSamsaraBrowse() {
    samsaraView = "browse";
    syncSamsaraRealmSelect();
    renderSamsaraFooter(false);
    const area = document.getElementById("samsaraCardArea");
    if (!area) return;
    const pool = getFilteredMissions();
    const q = samsaraBrowseQuery.trim().toLowerCase();
    const list = q
      ? pool.filter((m) => `${m.title} ${m.worldName} ${m.objective} ${m.difficulty}`.toLowerCase().includes(q))
      : pool;
    area.innerHTML = `
      <div class="samsara-browse-bar">
        <button id="btnBrowseBack" class="p-btn dark" type="button">← 返回抽签广场</button>
        <input id="samsaraBrowseSearch" class="samsara-browse-search" type="search" placeholder="筛选任务名 / 小世界 / 难度…" value="${escapeHtml(samsaraBrowseQuery)}" />
        <small style="color:var(--ivory-muted);">共 ${list.length} 项</small>
      </div>
      <div class="samsara-browse-list">
        ${list.length ? list.map((m) => `
          <button class="sb-item" data-pick-mission="${escapeHtml(m.id)}" type="button">
            <div>
              <div class="sb-title">${escapeHtml(m.title)}</div>
              <div class="sb-meta">${escapeHtml(m.worldName)} ｜ 卷${m.vol} ｜ ${escapeHtml(m.realmTag)}</div>
            </div>
            <span class="sb-diff st-diff d-${escapeHtml(m.difficulty)}" style="transform:none;">${escapeHtml(m.difficulty)}</span>
          </button>`).join("") : `<div class="st-locked"><p>暂无符合条件的已解锁任务。</p></div>`}
      </div>`;
    const back = document.getElementById("btnBrowseBack");
    if (back) back.onclick = renderSamsaraLobby;
    const inp = document.getElementById("samsaraBrowseSearch");
    if (inp) {
      inp.oninput = () => { samsaraBrowseQuery = inp.value; renderSamsaraBrowse(); };
      if (samsaraBrowseQuery) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
    area.querySelectorAll("[data-pick-mission]").forEach((b) => {
      b.onclick = () => {
        const hit = SAMSARA_MISSIONS.find((m) => m.id === b.dataset.pickMission);
        if (hit) {
          currentMission = hit;
          currentAffixes = rollAffixesForMission(hit);
          currentChoiceIdx = -1;
          currentTwist = matchHiddenTrigger();
          missionForceUnseal = false;
          renderSamsaraCard();
        }
      };
    });
  }
  function pickRandomMission() {
    syncSamsaraRealmSelect();
    const pool = getFilteredMissions();
    if (!pool.length) { showSealToast("当前境界暂无已解锁任务"); renderSamsaraLobby(); return; }
    const candidates = pool.length > 1 && currentMission ? pool.filter((m) => m.id !== currentMission.id) : pool;
    currentMission = candidates[Math.floor(Math.random() * candidates.length)];
    currentAffixes = rollAffixesForMission(currentMission);
    currentChoiceIdx = -1;
    currentTwist = matchHiddenTrigger();
    missionForceUnseal = false;
    renderSamsaraCard();
  }
  function renderSamsaraCard() {
    samsaraView = "card";
    syncSamsaraRealmSelect();
    const area = document.getElementById("samsaraCardArea");
    const btnGoto = document.getElementById("btnMissionGoto");
    const btnCopy = document.getElementById("btnMissionCopyLink");
    const btnPng = document.getElementById("btnExportMissionPng");
    if (!area || !currentMission) { renderSamsaraLobby(); return; }
    renderSamsaraFooter(true);
    const m = currentMission;
    const locked = m.vol > activeVolume && !missionForceUnseal;
    if (btnGoto) btnGoto.disabled = locked;
    if (btnCopy) btnCopy.disabled = locked;
    if (btnPng) btnPng.disabled = locked;
    if (locked) {
      area.innerHTML = `<div class="samsara-tablet st-locked">
        <h3>⚠ 天机封存 · 第 ${m.vol} 卷任务</h3>
        <p>该任务涉及第 ${m.vol} 卷剧情，当前进度（${VOLUME_NAMES[activeVolume]}）已自动防剧透遮蔽。</p>
        <button id="btnUnsealMission" class="p-btn" type="button">提前启封此任务</button>
      </div>`;
      const ub = document.getElementById("btnUnsealMission");
      if (ub) ub.onclick = () => { missionForceUnseal = true; renderSamsaraCard(); };
      return;
    }
    const mates = (m.teammates || []).map((t) =>
      `<a class="figure-chip" href="${wikiHref(`#/char/${encodeURIComponent(t.name)}`)}" target="_blank" rel="noopener" title="新窗口查看 ${escapeHtml(t.name)} 人物档案">${escapeHtml(t.name)} <small>(${escapeHtml(t.realm)})</small></a>`
    ).join("");
    const affixHtml = (currentAffixes || []).length
      ? `<div class="st-affix-row">${currentAffixes.map((a) => `<span class="st-affix t-${escapeHtml(a.tone)}" title="${escapeHtml(a.desc)}">◈ ${escapeHtml(a.name)}</span>`).join("")}</div>`
      : "";
    const twistHtml = currentTwist
      ? `<div class="st-twist-banner"><strong>✦ ${escapeHtml(currentTwist.title)}：</strong>${escapeHtml(currentTwist.text)}</div>`
      : "";
    const choices = getChoicesForMission(m);
    const picked = currentChoiceIdx >= 0 ? choices[currentChoiceIdx] : null;
    const kindLabel = m.kind ? ` ｜ 类型：${escapeHtml(m.kind)}` : "";
    area.innerHTML = `
      <div class="samsara-tablet">
        ${twistHtml}
        <div class="st-top">
          <div>
            <div class="st-voice">${escapeHtml(m.voiceLine || "")}</div>
            <h3 class="st-title">${escapeHtml(m.title)}</h3>
            <div class="st-meta">世界：${escapeHtml(m.worldName)} ｜ 卷${m.vol} ｜ 境界：${escapeHtml(m.realmTag)}${kindLabel}</div>
          </div>
          <span class="st-diff d-${escapeHtml(m.difficulty)}">${escapeHtml(m.difficulty)}</span>
        </div>
        ${affixHtml}
        <div class="st-row"><h4>主线目标</h4><p>${escapeHtml(m.objective)}</p></div>
        <div class="st-row is-danger"><h4>轮回禁制</h4><p>${escapeHtml(m.taboo)}</p></div>
        <div class="st-row"><h4>推荐小队（新标签打开档案）</h4><div class="figure-chip-row">${mates}</div></div>
        <div class="st-row">
          <h4>一令三判 · 你的抉择</h4>
          <div class="st-choices">
            ${choices.map((ch, idx) => `<button class="st-choice-btn${currentChoiceIdx === idx ? " is-picked" : ""}" data-choice-idx="${idx}" type="button">${escapeHtml(ch.label)}</button>`).join("")}
          </div>
          ${picked ? `<div class="st-verdict"><strong>【评价：${escapeHtml(picked.grade)}】${escapeHtml(picked.delta)}</strong> — ${escapeHtml(picked.outcome)}</div>` : ""}
        </div>
        <div class="st-split">
          <div class="st-row"><h4>善功奖励</h4><p>${escapeHtml(m.reward)}</p></div>
          <div class="st-row is-danger"><h4>失败代价</h4><p>${escapeHtml(m.penalty)}</p></div>
        </div>
      </div>`;
    area.querySelectorAll("[data-choice-idx]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.choiceIdx);
        currentChoiceIdx = idx;
        pushSamsaraHistory({ id: m.id, kind: m.kind || "探索", difficulty: m.difficulty, choice: choices[idx]?.grade || "甲" });
        renderSamsaraCard();
      };
    });
  }
  function openSamsaraModal(missionId = null) {
    const modal = document.getElementById("samsaraModal");
    if (!modal) return;
    modal.classList.remove("hidden");
    if (missionId) {
      const hit = SAMSARA_MISSIONS.find((m) => m.id === missionId);
      if (hit) {
        currentMission = hit;
        currentAffixes = rollAffixesForMission(hit);
        currentChoiceIdx = -1;
        currentTwist = matchHiddenTrigger();
        missionForceUnseal = false;
        renderSamsaraCard();
        return;
      }
    }
    renderSamsaraLobby();
  }
  function exportMissionPng() {
    if (!currentMission) return;
    const m = currentMission;
    const c = document.createElement("canvas");
    c.width = 900; c.height = 1120;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#120c08"; ctx.fillRect(0, 0, 900, 1120);
    // Decorative Samsara ring
    ctx.strokeStyle = "rgba(201,163,90,0.16)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(450, 220, 160, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(450, 220, 132, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#c9a35a"; ctx.lineWidth = 3; ctx.strokeRect(28, 28, 844, 1064);
    ctx.strokeStyle = "rgba(240,215,156,0.35)"; ctx.lineWidth = 1; ctx.strokeRect(42, 42, 816, 1036);
    ctx.textAlign = "center";
    ctx.fillStyle = "#c9a35a"; ctx.font = "22px 'Songti SC', serif";
    ctx.fillText("六道轮回空间 · 任务令", 450, 102);
    ctx.fillStyle = "#f4d892"; ctx.font = "italic 20px 'Songti SC', serif";
    ctx.fillText(m.voiceLine || "", 450, 148);
    ctx.fillStyle = "#fbf0d8"; ctx.font = "bold 46px 'Songti SC', serif";
    ctx.fillText(m.title, 450, 228);
    ctx.fillStyle = "#c8b694"; ctx.font = "20px 'Songti SC', serif";
    ctx.fillText(`${m.worldName}  ｜  卷${m.vol}  ｜  ${m.difficulty}级  ｜  ${m.realmTag}`, 450, 272);
    ctx.textAlign = "left";
    let y = 340;
    const drawBox = (label, body, danger = false) => {
      ctx.fillStyle = danger ? "rgba(168,46,36,0.18)" : "rgba(255,245,220,0.06)";
      ctx.fillRect(72, y, 756, 136);
      ctx.strokeStyle = danger ? "rgba(214,91,79,0.55)" : "rgba(201,163,90,0.35)";
      ctx.lineWidth = 1.5; ctx.strokeRect(72, y, 756, 136);
      ctx.fillStyle = danger ? "#ffaaa0" : "#f0d79c"; ctx.font = "bold 18px 'Songti SC', serif";
      ctx.fillText(label, 96, y + 32);
      ctx.fillStyle = "#f5e9cf"; ctx.font = "21px 'Songti SC', serif";
      drawCjkWrapped(ctx, body, 96, y + 66, 708, 30, 2);
      y += 156;
    };
    drawBox("主线目标", m.objective);
    drawBox("轮回禁制", m.taboo, true);
    drawBox("推荐小队", (m.teammates || []).map((t) => `${t.name}(${t.realm})`).join("  ·  "));
    drawBox("善功奖励", m.reward);
    drawBox("失败代价", m.penalty, true);
    ctx.textAlign = "center"; ctx.fillStyle = "#9e865c"; ctx.font = "16px serif";
    ctx.fillText("liyuk.github.io/yishizhizun-world-map", 450, 1054);
    const a = document.createElement("a");
    a.download = `yszz-mission-${m.id}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    showSealToast("已导出轮回任务卡 PNG");
  }

  // Bind Feature 1 & 2 buttons
  const btnSealBook = document.getElementById("btnSealBook");
  if (btnSealBook) btnSealBook.onclick = () => { renderSealBook(); document.getElementById("sealBookModal").classList.remove("hidden"); };
  ["btnCloseSealBook", "btnCloseSealBook2"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => document.getElementById("sealBookModal").classList.add("hidden");
  });
  const btnResetSeals = document.getElementById("btnResetSeals");
  if (btnResetSeals) btnResetSeals.onclick = () => {
    if (!confirm("确定清空全部已收集的印玺记录吗？")) return;
    saveSeals({}); updateSealBadge(); renderSealBook();
  };
  const btnExportSealPng = document.getElementById("btnExportSealPng");
  if (btnExportSealPng) btnExportSealPng.onclick = exportSealBookPng;

  const btnSamsara = document.getElementById("btnSamsara");
  if (btnSamsara) btnSamsara.onclick = () => openSamsaraModal();
  const btnCloseSamsara = document.getElementById("btnCloseSamsara");
  if (btnCloseSamsara) btnCloseSamsara.onclick = () => document.getElementById("samsaraModal").classList.add("hidden");
  const btnSamsaraBrowse = document.getElementById("btnSamsaraBrowse");
  if (btnSamsaraBrowse) btnSamsaraBrowse.onclick = renderSamsaraBrowse;
  const btnSamsaraBack = document.getElementById("btnSamsaraBack");
  if (btnSamsaraBack) btnSamsaraBack.onclick = renderSamsaraLobby;
  const samsaraRealmFilter = document.getElementById("samsaraRealmFilter");
  if (samsaraRealmFilter) samsaraRealmFilter.onchange = () => {
    if (samsaraView === "browse") renderSamsaraBrowse();
    else if (samsaraView === "lobby") renderSamsaraLobby();
  };
  const btnDrawMission = document.getElementById("btnDrawMission");
  if (btnDrawMission) btnDrawMission.onclick = pickRandomMission;
  const btnMissionGoto = document.getElementById("btnMissionGoto");
  if (btnMissionGoto) btnMissionGoto.onclick = () => {
    if (!currentMission) return;
    document.getElementById("samsaraModal").classList.add("hidden");
    if (currentMission.targetType === "sw") {
      enterSmallWorld(currentMission.targetId);
    } else {
      const p = poiMap.get(currentMission.targetId);
      if (p) {
        if (p.plane === "cosmos") enterSmallWorld(p.region_id);
        else switchPlane(p.plane);
        showPoiDetail(p.id, false, true);
      }
    }
  };
  const btnMissionCopyLink = document.getElementById("btnMissionCopyLink");
  if (btnMissionCopyLink) btnMissionCopyLink.onclick = () => {
    if (!currentMission) return;
    const url = `${location.origin}${location.pathname}?mission=${encodeURIComponent(currentMission.id)}&vol=${activeVolume}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showSealToast("已复制任务深链");
  };
  const btnExportMissionPng = document.getElementById("btnExportMissionPng");
  if (btnExportMissionPng) btnExportMissionPng.onclick = exportMissionPng;
  ["sealBookModal", "samsaraModal"].forEach((mid) => {
    const mEl = document.getElementById(mid);
    if (mEl) mEl.addEventListener("click", (e) => { if (e.target === mEl) mEl.classList.add("hidden"); });
  });

  // Global Quick-Search Modal (Cmd/Ctrl + K)
  (function initMapCmdK() {
    let overlay = null;
    let selIdx = 0;
    let results = [];
    const buildIndex = () => {
      const items = [];
      (DATA.pois || []).forEach((p) => {
        items.push({ kind: "地点", label: p.name, sub: `${p.region_name || p.plane} · ${p.first_chapter || ""}`, run: () => { if (p.plane === "cosmos") enterSmallWorld(p.region_id); else switchPlane(p.plane); showPoiDetail(p.id, false, true); } });
      });
      Object.values(DATA.interior_maps || {}).forEach((im) => {
        (im.buildings || []).forEach((b) => {
          items.push({ kind: "L2建筑", label: b.name, sub: im.title, run: () => { enterL2(im.poi_id); } });
        });
      });
      (DATA.factions || []).forEach((f) => {
        items.push({ kind: "势力", label: f.name, sub: `${(f.poi_ids || []).length} 处据点`, run: () => { if (typeof highlightFaction === "function") highlightFaction(f.id); } });
      });
      return items;
    };
    const renderList = (ul) => {
      if (!results.length) { ul.innerHTML = `<div class="cmdk-empty">未找到匹配结果</div>`; return; }
      ul.innerHTML = results.map((it, i) => `<div class="cmdk-item${i === selIdx ? " active" : ""}" data-ci="${i}"><span class="cmdk-kind">${it.kind}</span><span class="cmdk-label">${it.label}</span><span class="cmdk-sub">${it.sub}</span></div>`).join("");
      ul.querySelectorAll(".cmdk-item").forEach((el) => {
        el.onclick = () => { const it = results[parseInt(el.dataset.ci, 10)]; close(); if (it) it.run(); };
      });
    };
    const close = () => { if (overlay) overlay.classList.remove("open"); };
    const open = () => {
      if (!overlay) {
        const all = buildIndex();
        overlay = document.createElement("div");
        overlay.id = "cmdkOverlay";
        overlay.className = "cmdk-overlay";
        overlay.innerHTML = `<div class="cmdk-box" role="dialog" aria-modal="true"><input class="cmdk-input" type="text" placeholder="速查地点、L2 建筑、势力… (ESC 关闭)" /><div class="cmdk-list"></div></div>`;
        document.body.appendChild(overlay);
        const inp = overlay.querySelector(".cmdk-input");
        const ul = overlay.querySelector(".cmdk-list");
        const update = () => {
          const q = inp.value.trim().toLowerCase();
          results = (q ? all.filter((it) => it.label.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q)) : all).slice(0, 12);
          selIdx = 0;
          renderList(ul);
        };
        inp.addEventListener("input", update);
        inp.addEventListener("keydown", (e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); selIdx = Math.min(results.length - 1, selIdx + 1); renderList(ul); }
          else if (e.key === "ArrowUp") { e.preventDefault(); selIdx = Math.max(0, selIdx - 1); renderList(ul); }
          else if (e.key === "Enter" && results[selIdx]) { e.preventDefault(); const it = results[selIdx]; close(); it.run(); }
        });
        overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
        overlay._update = update;
        overlay._inp = inp;
      }
      overlay.classList.add("open");
      overlay._inp.value = "";
      overlay._update();
      overlay._inp.focus();
    };
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (overlay && overlay.classList.contains("open")) close(); else open(); }
      else if (e.key === "Escape" && overlay && overlay.classList.contains("open")) close();
    });
  })();

  // Boot! Antique silk-mounted scroll + WebP tile pyramid + Unified 8-Volume Bar + Hash deep link
  updateSealBadge();
  map.fitBounds(straddleBounds, { padding: [22, 22], animate: false });
  setVolume(activeVolume, true);
  if (!applyHash()) renderPlane();
  try {
    const qMission = new URLSearchParams(location.search).get("mission");
    if (qMission) openSamsaraModal(qMission);
  } catch (_) {}
})();
