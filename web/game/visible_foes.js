/* 大地图与 L2 内城明怪切磋系统：按日历确定性刷新、严格防 OOC、共用实体渲染接口 */
(function () {
  "use strict";

  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  var WEAPON_LABEL = { sword: "长剑", blade: "长刀", staff: "齐眉棍", fist: "拳掌" };

  var DATA = null;
  var READY = null;
  var activeRender = null;

  function gs() { return window.GameState || null; }
  function world() { return window.WORLD_DATA || { pois: [], routes: [], interior_maps: {} }; }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hashStr(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dayKeyOf(st) {
    var cal = st && st.calendar;
    if (cal && cal.year != null && cal.month != null && cal.day != null) {
      return cal.year + "-" + cal.month + "-" + cal.day;
    }
    return "d-" + ((st && st.day) || 1);
  }

  function realmIdxOf(st) {
    var i = REALM_ORDER.indexOf(String((st && st.realm) || "蓄气"));
    return i >= 0 ? i : 0;
  }

  function getDefeatedMap(st, dKey) {
    var all = (st && st.visibleFoesDefeated && typeof st.visibleFoesDefeated === "object")
      ? st.visibleFoesDefeated
      : {};
    var dayMap = all[dKey];
    return (dayMap && typeof dayMap === "object") ? dayMap : {};
  }

  function loadData() {
    if (READY) return READY;
    READY = fetch("../data/game_visible_foes.json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        if (json && json.l2Archetypes) {
          DATA = json;
          if (activeRender) {
            renderLayer(activeRender.map, activeRender.layerGroup, activeRender.context);
          }
        }
        return DATA;
      })
      .catch(function () { return DATA; });
    return READY;
  }

  function matchesAny(text, keywords) {
    if (!text || !Array.isArray(keywords)) return false;
    for (var i = 0; i < keywords.length; i++) {
      if (text.indexOf(keywords[i]) >= 0) return true;
    }
    return false;
  }

  function interiorOf(poiId) {
    var ims = world().interior_maps || {};
    if (Array.isArray(ims)) return ims.find(function (x) { return x && (x.poi_id === poiId || x.id === poiId); }) || null;
    return ims[poiId] || null;
  }

  function pickThemeForPoi(poi) {
    if (!poi) return "city";
    var blob = String(poi.id || "") + " " + String(poi.name || "") + " " + String(poi.faction || "");
    if (/shaolin|少林|金刚寺|慈安寺/.test(blob)) return "shaolin";
    if (/剑|xijiange|sixiushan|zhenwu|chunyang|yuhuang|huamei/.test(blob)) return "sword_sect";
    return "city";
  }

  function clamp01(v) {
    return Math.max(0.08, Math.min(0.92, v));
  }

  function buildL2Entities(poiId, st) {
    if (!DATA || !poiId) return [];
    var im = interiorOf(poiId);
    if (!im || !Array.isArray(im.buildings) || !im.buildings.length) return [];
    var poi = (world().pois || []).find(function (p) { return p.id === poiId; }) || { id: poiId, name: poiId };
    var dKey = dayKeyOf(st);
    var defeatedMap = getDefeatedMap(st, dKey);
    var rng = mulberry32(hashStr(dKey + "|L2|" + poiId));
    var pRealm = realmIdxOf(st);

    var override = DATA.l2Overrides && DATA.l2Overrides[poiId];
    var spots = [];
    var theme = override ? override.theme : pickThemeForPoi(poi);

    if (override && Array.isArray(override.spots)) {
      override.spots.forEach(function (sp) {
        var bd = im.buildings.find(function (b) { return b.id === sp.buildingId; });
        if (!bd) return;
        if (matchesAny(bd.name || "", DATA.l2ForbiddenKeywords)) return;
        spots.push({
          u: clamp01((Number(bd.u) || 0.5) + (sp.du || 0.05)),
          v: clamp01((Number(bd.v) || 0.5) + (sp.dv || 0.03)),
          zone: sp.zone || bd.name,
          buildingId: bd.id
        });
      });
    } else {
      im.buildings.forEach(function (bd, idx) {
        var name = String(bd.name || "");
        if (matchesAny(name, DATA.l2ForbiddenKeywords)) return;
        if (!matchesAny(name, DATA.l2AllowedKeywords)) return;
        var du = (idx % 2 === 0 ? 0.055 : -0.055);
        var dv = (idx % 3 === 0 ? 0.035 : -0.03);
        spots.push({
          u: clamp01((Number(bd.u) || 0.5) + du),
          v: clamp01((Number(bd.v) || 0.5) + dv),
          zone: name,
          buildingId: bd.id
        });
      });
    }

    if (!spots.length) return [];

    // Deterministic shuffle of spots & archetypes
    for (var i = spots.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = spots[i]; spots[i] = spots[j]; spots[j] = tmp;
    }

    var maxCount = Math.min(3, spots.length);
    var count = maxCount === 1 ? 1 : (1 + Math.floor(rng() * maxCount));
    if (poiId === "poi_shaolin" && spots.length >= 2) count = Math.max(2, count);

    var pool = ((DATA.l2Archetypes && DATA.l2Archetypes[theme]) || DATA.l2Archetypes.city || []).slice();
    for (var k = pool.length - 1; k > 0; k--) {
      var m = Math.floor(rng() * (k + 1));
      var t2 = pool[k]; pool[k] = pool[m]; pool[m] = t2;
    }

    var out = [];
    for (var idx2 = 0; idx2 < count; idx2++) {
      var sp2 = spots[idx2];
      var arch = pool[idx2 % pool.length];
      if (!arch) continue;
      var foeRealmIdx = Math.max(0, Math.min(REALM_ORDER.length - 1, pRealm + (Number(arch.realmOffset) || 0)));
      var foeKey = "L2:" + poiId + ":" + arch.id + ":" + sp2.buildingId;
      out.push({
        id: foeKey,
        kind: "visible_foe",
        scope: "L2",
        poiId: poiId,
        poiName: poi.name || poiId,
        u: sp2.u,
        v: sp2.v,
        zone: sp2.zone,
        name: arch.name,
        title: arch.title,
        weaponKind: arch.weaponKind || "sword",
        realmIdx: foeRealmIdx,
        realm: REALM_ORDER[foeRealmIdx],
        quote: arch.quote || "点到为止，请赐教。",
        battleMode: "free",
        noKarma: true,
        rewards: {
          silver: 14 + foeRealmIdx * 6,
          sectContrib: (poiId === st.sectId || (poiId === "poi_shaolin" && st.sectId === "fac_shaolin")) ? 10 : 0,
          merit: 10 + foeRealmIdx * 5,
          proficiency: 12 + foeRealmIdx * 4
        },
        defeated: Boolean(defeatedMap[foeKey])
      });
    }
    return out;
  }

  function buildL1Entities(st) {
    if (!DATA) return [];
    var dKey = dayKeyOf(st);
    var defeatedMap = getDefeatedMap(st, dKey);
    var rng = mulberry32(hashStr(dKey + "|L1_ROAMERS"));
    var pRealm = realmIdxOf(st);
    var pois = (world().pois || []).filter(function (p) { return p && p.plane === "real"; });
    var poiMap = {};
    pois.forEach(function (p) { poiMap[p.id] = p; });

    var candidates = (DATA.l1CandidatePois || []).filter(function (c) { return !!poiMap[c.poiId]; }).slice();
    for (var i = candidates.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = candidates[i]; candidates[i] = candidates[j]; candidates[j] = tmp;
    }

    var targetCount = Math.min(candidates.length, 4 + Math.floor(rng() * 3)); // 4-6 daily
    var out = [];
    for (var n = 0; n < targetCount; n++) {
      var c = candidates[n];
      var poi = poiMap[c.poiId];
      var pool = (DATA.l1Archetypes && DATA.l1Archetypes[c.theme]) || DATA.l1Archetypes.wanderer || [];
      if (!pool.length) continue;
      var arch = pool[Math.floor(rng() * pool.length)];
      var recRealmIdx = Math.max(Number(c.minRealmIdx) || 0, Math.min(REALM_ORDER.length - 1, pRealm + (rng() > 0.72 ? 1 : 0)));
      var foeKey = "L1:" + c.poiId + ":" + arch.id;
      out.push({
        id: foeKey,
        kind: "visible_foe",
        scope: "L1",
        poiId: c.poiId,
        poiName: poi.name,
        x: poi.x,
        y: poi.y,
        name: arch.name,
        title: arch.title,
        weaponKind: arch.weaponKind || "blade",
        realmIdx: recRealmIdx,
        realm: REALM_ORDER[recRealmIdx],
        quote: arch.quote || "既逢此路，不妨一战！",
        battleMode: arch.mode || "campaign",
        noKarma: arch.mode === "free",
        rewards: {
          silver: 22 + recRealmIdx * 10,
          sectContrib: 0,
          merit: 18 + recRealmIdx * 8,
          proficiency: 10 + recRealmIdx * 4
        },
        defeated: Boolean(defeatedMap[foeKey])
      });
    }
    return out;
  }

  function getEntitiesAt(poiId, opts) {
    var st = gs() ? gs().get() : null;
    if (!st) return [];
    var scope = (opts && opts.scope) || (poiId ? "L2" : "L1");
    if (scope === "L2") return buildL2Entities(poiId, st);
    var allL1 = buildL1Entities(st);
    return poiId ? allL1.filter(function (e) { return e.poiId === poiId; }) : allL1;
  }

  function isAdjacentOrHere(curPoiId, targetPoiId) {
    if (!curPoiId || !targetPoiId) return false;
    if (curPoiId === targetPoiId) return true;
    var routes = world().routes || [];
    for (var i = 0; i < routes.length; i++) {
      var rt = routes[i];
      if (!rt) continue;
      if ((rt.from === curPoiId && rt.to === targetPoiId) || (rt.to === curPoiId && rt.from === targetPoiId)) {
        return true;
      }
    }
    // Also allow if coordinates are within short range (e.g. nearby road node)
    var pois = world().pois || [];
    var a = pois.find(function (p) { return p.id === curPoiId; });
    var b = pois.find(function (p) { return p.id === targetPoiId; });
    if (a && b && Number.isFinite(a.x) && Number.isFinite(b.x)) {
      var dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist <= 320) return true;
    }
    return false;
  }

  function startVisibleFoeBattle(entity) {
    if (!entity || !window.GameRouter) return;
    window.GameRouter.go("battle", {
      mode: entity.battleMode === "campaign" ? "campaign" : "free",
      poiId: entity.poiId,
      foeName: entity.name,
      right: {
        name: entity.name,
        realm: entity.realm,
        weaponKind: entity.weaponKind,
        sparScale: entity.scope === "L2" ? 0.94 : 0.92
      },
      missionContext: {
        type: "visible_foe",
        scope: entity.scope,
        foeKey: entity.id,
        foeName: entity.name,
        poiId: entity.poiId,
        rewards: entity.rewards,
        noKarma: Boolean(entity.noKarma)
      }
    });
  }

  function openChallengeModal(entity, context) {
    if (!entity || !window.GameHUD || !window.GameHUD.openEventModal) return;
    var st = gs() ? gs().get() : null;
    var isL2 = entity.scope === "L2";
    var canFightNow = isL2 || isAdjacentOrHere(st && st.currentPoiId, entity.poiId);
    var weaponText = WEAPON_LABEL[entity.weaponKind] || "兵刃";
    var rewParts = [];
    if (entity.rewards.proficiency) rewParts.push("武学熟练 +" + entity.rewards.proficiency);
    if (entity.rewards.sectContrib) rewParts.push("门派贡献 +" + entity.rewards.sectContrib);
    if (entity.rewards.merit) rewParts.push("善功 +" + entity.rewards.merit);
    if (entity.rewards.silver) rewParts.push("银两 +" + entity.rewards.silver);

    var bodyHtml =
      '<div class="vf-modal-meta">' +
        '<span class="vf-meta-tag">' + esc(entity.title) + '</span>' +
        '<span class="vf-meta-tag">境界：' + esc(entity.realm) + '</span>' +
        '<span class="vf-meta-tag">兵刃：' + esc(weaponText) + '</span>' +
        (isL2 ? '<span class="vf-meta-tag is-safe">点到为止 · 不涨杀业</span>' : '<span class="vf-meta-tag">游荡明怪 · 可绕行</span>') +
      '</div>' +
      '<blockquote class="vf-quote">「' + esc(entity.quote) + '」</blockquote>' +
      '<p style="font-size:var(--fs-xs);color:rgba(237,227,207,0.78);margin:6px 0 0;">胜出所得：' + esc(rewParts.join(" · ")) +
      (isL2 ? "（战后气血全复）" : "（支持太吾式或斗地主模式）") + '</p>';

    var choices = [];
    if (entity.defeated) {
      choices.push({
        label: "今日已切磋过，改日再会",
        tag: "已切磋",
        onClick: function () {}
      });
    } else if (canFightNow) {
      choices.push({
        label: isL2 ? "抱拳迎战（切磋）" : "主动迎战",
        tag: isL2 ? "不涨杀业" : ("荐·" + entity.realm),
        onClick: function () { startVisibleFoeBattle(entity); }
      });
      choices.push({
        label: isL2 ? "拱手告辞" : "绕道避开",
        tag: "离开",
        onClick: function () {}
      });
    } else {
      choices.push({
        label: "前往「" + entity.poiName + "」方向",
        tag: "先赶路",
        onClick: function () {
          if (context && typeof context.selectPoi === "function") {
            context.selectPoi(entity.poiId, true);
          }
        }
      });
      choices.push({
        label: "暂不理会",
        tag: "绕开",
        onClick: function () {}
      });
    }

    window.GameHUD.openEventModal({
      badge: isL2 ? ("内城切磋 · " + (entity.zone || entity.poiName)) : ("官道明怪 · " + entity.poiName),
      title: entity.name + (entity.defeated ? "（已切磋）" : ""),
      body: bodyHtml,
      choices: choices
    });
  }

  function renderLayer(map, layerGroup, context) {
    if (!map || !layerGroup || !context) return;
    activeRender = { map: map, layerGroup: layerGroup, context: context };
    layerGroup.clearLayers();
    if (!DATA) {
      loadData();
      return;
    }
    var st = gs() ? gs().get() : null;
    if (!st || !window.L) return;

    var entities = context.viewMode === "L2"
      ? getEntitiesAt(context.poiId, { scope: "L2" })
      : getEntitiesAt(null, { scope: "L1" });

    entities.forEach(function (ent) {
      var latLng;
      if (ent.scope === "L2") {
        latLng = context.pxToLL(ent.u * context.subW, ent.v * context.subH);
      } else {
        // Offset slightly northeast of POI sprite so both POI & roamer are cleanly clickable
        latLng = context.pxToLL(Number(ent.x) + 34, Number(ent.y) - 24);
      }
      var sealText = ent.defeated ? "已切磋" : (ent.scope === "L2" ? "切磋" : "明怪");
      var realmBadge = ent.scope === "L1" ? ("荐·" + ent.realm) : ent.realm;
      var cls = "vf-pin" + (ent.scope === "L1" ? " is-l1" : " is-l2") + (ent.defeated ? " is-defeated" : "");
      var marker = window.L.marker(latLng, {
        interactive: true,
        keyboard: true,
        riseOnHover: true,
        title: ent.name + " · " + realmBadge + " · " + sealText,
        zIndexOffset: ent.scope === "L2" ? 560 : 620,
        icon: window.L.divIcon({
          className: "vf-marker-wrap",
          html:
            '<div class="' + cls + '" data-vf-id="' + esc(ent.id) + '" data-vf-scope="' + esc(ent.scope) + '" data-vf-poi="' + esc(ent.poiId || '') + '">' +
              '<div class="vf-pin-badge">' +
                '<span class="vf-pin-seal">' + esc(sealText) + '</span>' +
                '<span class="vf-pin-name">' + esc(ent.name) + '</span>' +
                '<span class="vf-pin-realm">' + esc(realmBadge) + '</span>' +
              '</div>' +
              '<span class="vf-pin-stem" aria-hidden="true"></span>' +
            '</div>',
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        })
      }).addTo(layerGroup);

      marker.on("click", function (ev) {
        if (window.L && window.L.DomEvent) window.L.DomEvent.stopPropagation(ev);
        if (window.GameAudio && window.GameAudio.play) window.GameAudio.play("click");
        openChallengeModal(ent, context);
      });
    });
  }

  function grantProficiency(amount) {
    var api = gs();
    if (!api || !amount) return "";
    var st = api.get();
    var eq = (st && st.equippedTechniques) || {};
    var target = eq.cuipo1 || eq.neigong || eq.cuipo2 || eq.huti || eq.qingling || eq.tiaoxi;
    if (!target) return "";
    var prof = Object.assign({}, st.techniqueProficiency || {});
    prof[target] = Math.min(100, (Number(prof[target]) || 0) + amount);
    api.set({ techniqueProficiency: prof });
    return target;
  }

  function onBattleEnd(missionContext, match) {
    if (!missionContext || missionContext.type !== "visible_foe" || !match || match.winner !== "left") return false;
    var api = gs();
    if (!api) return false;
    var st = api.get();
    var dKey = dayKeyOf(st);
    var defeatedAll = {};
    defeatedAll[dKey] = Object.assign({}, getDefeatedMap(st, dKey));
    defeatedAll[dKey][missionContext.foeKey] = true;

    var rew = missionContext.rewards || {};
    var patch = { visibleFoesDefeated: defeatedAll };
    if (rew.silver) patch.silver = (Number(st.silver) || 0) + Number(rew.silver);
    if (rew.merit) patch.merit = (Number(st.merit) || 0) + Number(rew.merit);
    if (rew.sectContrib) patch.sectContrib = (Number(st.sectContrib) || 0) + Number(rew.sectContrib);
    api.set(patch);

    var techName = grantProficiency(Number(rew.proficiency) || 10);
    if (window.GameAchievements && window.GameAchievements.recordVisibleFoeWin) {
      window.GameAchievements.recordVisibleFoeWin();
    }

    var parts = [];
    if (techName) parts.push(techName + "熟练 +" + (rew.proficiency || 10));
    if (rew.sectContrib) parts.push("门派贡献 +" + rew.sectContrib);
    if (rew.merit) parts.push("善功 +" + rew.merit);
    if (rew.silver) parts.push("银两 +" + rew.silver);
    if (window.GameHUD && window.GameHUD.toast) {
      var prefix = missionContext.scope === "L2" ? "切磋得胜（不涨杀业）· " : "击败游荡明怪 · ";
      window.GameHUD.toast(prefix + parts.join(" · "));
    }
    return true;
  }

  function init() {
    loadData();
  }

  window.GameVisibleFoes = {
    init: init,
    ready: loadData,
    getEntitiesAt: getEntitiesAt,
    renderLayer: renderLayer,
    openChallengeModal: openChallengeModal,
    onBattleEnd: onBattleEnd
  };
})();
