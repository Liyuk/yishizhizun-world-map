(function () {
  "use strict";
  // 能力层：四玩法模块渐进解锁（纯逻辑，不碰 DOM；表现层只读本模块返回值）
  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  var INITIAL_IDS = [
    "orig_tech_reed_blade", "orig_tech_courtyard_staff", "orig_tech_pine_guard",
    "wp_ex_074", "wp_ex_068", "wp_ex_061", "wp_ex_069"
  ];
  var FEATURES = [
    { id: "curios", tab: "curios", label: "名物志", condition: "在 1-1 收录第一份武学图谱或神兵" },
    { id: "identity", tab: "identity", label: "身份职业", condition: "通关 1-2 少林风波、走出少林进入第二卷，或境界达到「开窍」" },
    { id: "factions", tab: "factions", label: "势力门派", condition: "走出少林进入第二卷，或境界达到「开窍」" },
    { id: "town", tab: "town", label: "置业派遣", condition: "进入第三卷或境界达到「外景」，且队伍中有至少 1 名正式队友" }
  ];
  var TAB_TO_FEATURE = {};
  FEATURES.forEach(function (f) { TAB_TO_FEATURE[f.tab] = f.id; });

  var listeners = [];
  var baselined = false;
  var restoring = false;
  var syncing = false;

  function gs() { return window.GameState; }
  function state() { return gs() && gs().get ? gs().get() : null; }

  function isDev() {
    try { return new URLSearchParams(window.location.search).get("dev") === "1"; } catch (e) { return false; }
  }

  function realmIdx(realm) {
    var i = REALM_ORDER.indexOf(String(realm || ""));
    return i < 0 ? 0 : i;
  }

  function segmentIndex(s) {
    var arc = s && s.arc;
    if (!arc || typeof arc !== "object") return 0;
    if (typeof arc.currentIndex === "number") return arc.currentIndex;
    var m = /^arc_(\d+)_(\d+)$/.exec(String(arc.currentSegmentId || ""));
    return m ? (Number(m[1]) - 1) * 2 + (Number(m[2]) - 1) : 0;
  }

  function volumeOf(s) {
    var idx = segmentIndex(s);
    var arc = s && s.arc;
    var id = arc && arc.currentSegmentId;
    var m = /^arc_(\d+)_/.exec(String(id || ""));
    if (m) return Number(m[1]);
    return idx < 2 ? 1 : idx < 3 ? 2 : idx < 6 ? 3 : idx < 9 ? 4 : 5;
  }

  function itemMeta(id) {
    var api = window.GameItems;
    if (!api || !api.getItem) return null;
    try { return api.getItem(id); } catch (e) { return null; }
  }

  function hasNonInitialGear(s) {
    var ids = [];
    (Array.isArray(s.inventory) ? s.inventory : []).forEach(function (row) { if (row && row.id) ids.push(row.id); });
    (Array.isArray(s.ownedIds) ? s.ownedIds : []).forEach(function (id) { if (id) ids.push(id); });
    var eq = s.equipment || {};
    Object.keys(eq).forEach(function (k) { if (eq[k]) ids.push(typeof eq[k] === "object" ? eq[k].id : eq[k]); });
    for (var i = 0; i < ids.length; i++) {
      var id = String(ids[i]);
      if (INITIAL_IDS.indexOf(id) >= 0) continue;
      var meta = itemMeta(id);
      var cat = meta ? meta.category : (id.indexOf("manual") === 0 || id.indexOf("mn_") === 0 ? "manual" : "");
      if (cat === "manual" || cat === "weapon") return true;
    }
    return false;
  }

  function hasTeammate(s) {
    var ids = Array.isArray(s.partyIds) ? s.partyIds : [];
    return ids.some(function (id) { return id && id !== s.protagonistId; });
  }

  function eligible(s, id) {
    if (!s) return false;
    var vol = volumeOf(s);
    var ri = realmIdx(s.realm);
    if (id === "curios") {
      var codex = s.arc && Array.isArray(s.arc.unlockedManualCodex) ? s.arc.unlockedManualCodex : [];
      return codex.length > 0 || hasNonInitialGear(s);
    }
    if (id === "identity" || id === "factions") return vol >= 2 || ri >= 1;
    if (id === "town") return (vol >= 3 || ri >= 2) && hasTeammate(s);
    return true;
  }

  function inGame(s) {
    return !!(s && (s.started === true || (s.arc && typeof s.arc === "object")));
  }

  function featureById(id) {
    for (var i = 0; i < FEATURES.length; i++) if (FEATURES[i].id === id) return FEATURES[i];
    return null;
  }

  /** 只读查询：返回某模块（或页签）的解锁状态 */
  function getFeature(idOrTab, s) {
    s = s || state();
    var id = TAB_TO_FEATURE[idOrTab] || idOrTab;
    var f = featureById(id);
    if (!f) return { id: id, gated: false, unlocked: true };
    var dev = isDev();
    var stored = s && s.unlockedFeatures && s.unlockedFeatures[id];
    var unlocked = dev || !!stored || eligible(s, id);
    return {
      id: f.id, tab: f.tab, label: f.label, gated: true, unlocked: unlocked, dev: dev,
      condition: f.condition,
      lockText: "需" + f.condition + "后解锁"
    };
  }

  function getTabLock(tab, s) {
    if (!TAB_TO_FEATURE[tab]) return { gated: false, unlocked: true };
    return getFeature(tab, s);
  }

  function listFeatures(s) {
    return FEATURES.map(function (f) { return getFeature(f.id, s); });
  }

  /** 记录新解锁并返回本次新解锁（需提示）的模块列表 */
  function sync(silent) {
    var g = gs();
    var s = state();
    if (!g || !s || !inGame(s) || syncing) return [];
    var stored = (s.unlockedFeatures && typeof s.unlockedFeatures === "object") ? s.unlockedFeatures : null;
    var firstTime = !stored;
    var next = Object.assign({}, stored || {});
    var fresh = [];
    FEATURES.forEach(function (f) {
      if (!next[f.id] && eligible(s, f.id)) {
        next[f.id] = true;
        fresh.push(f.id);
      }
    });
    var quiet = silent || restoring || firstTime || !baselined;
    baselined = true;
    if (firstTime || fresh.length) {
      syncing = true;
      try { g.set({ unlockedFeatures: next }); } finally { syncing = false; }
    }
    if (quiet || !fresh.length || isDev()) return [];
    var infos = fresh.map(function (id) { return getFeature(id, state()); });
    listeners.slice().forEach(function (fn) { try { fn(infos); } catch (e) {} });
    return infos;
  }

  function subscribeUnlock(fn) {
    if (typeof fn !== "function") return function () {};
    listeners.push(fn);
    return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  }

  function install() {
    var g = gs();
    if (!g || g.__featureUnlocksInstalled) return;
    g.__featureUnlocksInstalled = true;
    if (typeof g.restore === "function") {
      var origRestore = g.restore;
      g.restore = function () {
        restoring = true;
        try { return origRestore.apply(this, arguments); }
        finally { restoring = false; sync(true); }
      };
    }
    if (typeof g.subscribe === "function") g.subscribe(function () { sync(false); });
    sync(true);
  }

  window.GameFeatureUnlocks = {
    FEATURES: FEATURES,
    getFeature: getFeature,
    getTabLock: getTabLock,
    listFeatures: listFeatures,
    sync: sync,
    subscribeUnlock: subscribeUnlock,
    install: install,
    isDev: isDev
  };

  install();
})();
