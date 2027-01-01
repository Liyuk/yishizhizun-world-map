/* =========================================================
 * 游戏版专属 L2 内城扩展加载层（反派 / 左道据点）
 * 读取 data/game_interiors.json，只读叠加到 window.WORLD_DATA：
 *   - interior_maps：仅补充舆图中不存在的键，绝不覆盖原著内城
 *   - pois / routes：仅追加游戏专属据点（如 灭天门·魔师宫秘坛）
 * 不修改 web/data.js、舆图 index.html 与百科。
 * ========================================================= */
(function () {
  "use strict";

  var SOURCE = "../data/game_interiors.json";

  function loadSync() {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", SOURCE, false);
      xhr.send(null);
      // file:// 下 status 为 0，但 responseText 可用
      if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.responseText)) {
        return JSON.parse(xhr.responseText);
      }
    } catch (err) {
      console.warn("[GameInteriors] 读取 " + SOURCE + " 失败", err);
    }
    return null;
  }

  function merge(data) {
    var wd = window.WORLD_DATA;
    if (!wd || !data) return false;
    wd.interior_maps = wd.interior_maps || {};
    wd.pois = wd.pois || [];
    wd.routes = wd.routes || [];

    var ids = {};
    wd.pois.forEach(function (p) { ids[p.id] = p; });

    (data.game_pois || []).forEach(function (poi) {
      if (!poi || !poi.id || ids[poi.id]) return;
      var copy = JSON.parse(JSON.stringify(poi));
      copy.isGameOnly = true;
      wd.pois.push(copy);
      ids[copy.id] = copy;
    });

    (data.game_routes || []).forEach(function (rt) {
      if (!rt || !rt.id) return;
      if (wd.routes.some(function (r) { return r.id === rt.id; })) return;
      wd.routes.push(JSON.parse(JSON.stringify(rt)));
    });

    var maps = data.interior_maps || {};
    Object.keys(maps).forEach(function (poiId) {
      if (wd.interior_maps[poiId]) return; // 原著内城优先，只读不覆盖
      if (!ids[poiId]) return;
      wd.interior_maps[poiId] = JSON.parse(JSON.stringify(maps[poiId]));
    });

    (data.interior_flags || []).concat((data.game_pois || []).map(function (p) { return p.id; })).forEach(function (poiId) {
      if (ids[poiId] && wd.interior_maps[poiId]) ids[poiId].has_interior = true;
    });
    return true;
  }

  function applyLivingAnchors() {
    var data = window.GAME_INTERIORS_DATA;
    var anchors = window.GameServices && window.GameServices.L2_CUSTOM_ANCHORS;
    if (!data || !anchors) return;
    var maps = data.interior_maps || {};
    Object.keys(maps).forEach(function (poiId) {
      var list = maps[poiId].living_anchors;
      if (Array.isArray(list) && list.length && !anchors[poiId]) {
        anchors[poiId] = JSON.parse(JSON.stringify(list));
      }
    });
  }

  var loaded = loadSync();
  window.GAME_INTERIORS_DATA = loaded;
  window.GameInteriors = {
    data: loaded,
    merged: merge(loaded),
    applyLivingAnchors: applyLivingAnchors
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyLivingAnchors, { once: true });
  } else {
    applyLivingAnchors();
  }
})();
