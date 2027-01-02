(function () {
  "use strict";

  var DATA = null;
  var activeSubTab = "overview";
  var selectedSiteId = null;
  var customTownName = "";
  var pluginRegistered = false;
  var offlineChecked = false;

  function loadSync() {
    if (DATA) return DATA;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", "../data/game_town.json", false);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        DATA = JSON.parse(xhr.responseText);
      }
    } catch (_) {
      DATA = null;
    }
    if (!DATA) {
      DATA = {
        unlock: { requireVol1: true, minSilver: 280 },
        townLevels: [{ level: 1, title: "初立草镇", minTotalBuildingLv: 0, maxDispatches: 1, vaultScale: 1.0 }],
        vaultCaps: { silver: 420, merit: 240, herbs: 12, materials: 12 },
        offline: { enabledByDefault: true, realMinutesPerGameDay: 30, maxOfflineDays: 7 },
        sites: [],
        buildings: [],
        l2Interior: { image: "../assets/v3/terrain/l2_shaolin_ground.jpg", subtitle: "同人原创 · 玩家自建领地" },
        sectUpgradePreview: { title: "开宗立派（后期预留）", lockedReason: "", desc: "" }
      };
    }
    return DATA;
  }

  function gs() { return window.GameState; }
  function st() { return gs() ? gs().get() : null; }
  function hud() { return window.GameHUD; }
  function esc(v) { return hud() && hud().escapeHtml ? hud().escapeHtml(v) : String(v == null ? "" : v); }

  function currentDay() {
    var s = st();
    if (!s) return 1;
    if (window.GameCalendar && window.GameCalendar.dayNumber && s.calendar) {
      return Math.max(1, window.GameCalendar.dayNumber(s.calendar));
    }
    return Math.max(1, Math.floor((Number(s.timeShichen) || 0) / 12) + 1);
  }

  function defaultTownState() {
    return {
      owned: false,
      siteId: null,
      name: "",
      level: 0,
      purchasedDay: 0,
      buildings: { training: 0, herbary: 0, smithy: 0, escort: 0, inn: 0, post: 0 },
      upgrades: {},
      vault: { silver: 0, merit: 0, herbs: 0, materials: 0, items: {} },
      residents: [],
      lastProcessedDay: 0,
      lastOfflineTs: Date.now(),
      offlineEnabled: true,
      banditEvents: 0
    };
  }

  function ensureTownState() {
    var s = st();
    if (!s) return defaultTownState();
    var t = s.town && typeof s.town === "object" ? Object.assign(defaultTownState(), s.town) : defaultTownState();
    t.buildings = Object.assign({ training: 0, herbary: 0, smithy: 0, escort: 0, inn: 0, post: 0 }, t.buildings || {});
    t.upgrades = Object.assign({}, t.upgrades || {});
    t.vault = Object.assign({ silver: 0, merit: 0, herbs: 0, materials: 0, items: {} }, t.vault || {});
    if (!Array.isArray(t.residents)) t.residents = [];
    if (typeof t.offlineEnabled !== "boolean") t.offlineEnabled = true;
    if (!s.town) gs().set({ town: t });
    return t;
  }

  function saveTownState(nextTown) {
    if (!gs()) return;
    gs().set({ town: nextTown });
  }

  function getSite(siteId) {
    var cfg = loadSync();
    return (cfg.sites || []).find(function (s) { return s.id === siteId; }) || null;
  }

  function getBuildingDef(bid) {
    var cfg = loadSync();
    return (cfg.buildings || []).find(function (b) { return b.id === bid; }) || null;
  }

  function computeTownLevelRow(town) {
    var cfg = loadSync();
    var blds = (town && town.buildings) || {};
    var totalLv = Object.keys(blds).reduce(function (acc, k) { return acc + (Number(blds[k]) || 0); }, 0);
    var row = cfg.townLevels[0] || { level: 1, title: "初立草镇", minTotalBuildingLv: 0, maxDispatches: 1, vaultScale: 1.0 };
    (cfg.townLevels || []).forEach(function (r) {
      if (totalLv >= r.minTotalBuildingLv) row = r;
    });
    return { row: row, totalLv: totalLv };
  }

  function computeVaultCaps(town) {
    var cfg = loadSync();
    var lvInfo = computeTownLevelRow(town);
    var site = getSite(town && town.siteId);
    var postLv = Number(town && town.buildings && town.buildings.post) || 0;
    var postDef = getBuildingDef("post");
    var postBonus = postLv > 0 && postDef && postDef.levels[postLv - 1] ? (Number(postDef.levels[postLv - 1].vaultCapBonus) || 0) : 0;
    var siteBonus = site && site.perks ? (Number(site.perks.vaultCapBonus) || 0) : 0;
    var mult = lvInfo.row.vaultScale * (1 + siteBonus + postBonus);
    return {
      silver: Math.round((cfg.vaultCaps.silver || 420) * mult),
      merit: Math.round((cfg.vaultCaps.merit || 240) * mult),
      herbs: Math.round((cfg.vaultCaps.herbs || 12) * mult),
      materials: Math.round((cfg.vaultCaps.materials || 12) * mult)
    };
  }

  function checkUnlockEligibility(siteId) {
    var s = st();
    var cfg = loadSync();
    if (!s) return { ok: false, checks: [] };
    var hist = s.missionHistory || {};
    var flags = s.storyFlags || {};
    var vol1Done = Boolean(hist.m_shaolin_05 || hist.m_hanhai_01 || flags["vol1:completed"] || Number(s.storyStage) >= 2);
    var realmOrder = (gs().realmOrder) || ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
    var rIdx = realmOrder.indexOf(s.realm || "蓄气");
    if (rIdx < 0) rIdx = 0;
    var acupoints = Number(s.acupointCount) || (Array.isArray(s.acupoints) ? s.acupoints.length : Object.keys(s.acupoints || {}).length);
    var realmReady = rIdx >= 1 || acupoints >= 10 || Boolean(flags["town:realm_ready"]);
    // 无参调用（如出少林引导）按所有候选地契的最低门槛判定（洛西荒峪镇 280 两），而非默认第一处 420 两
    var site = getSite(siteId);
    if (!site && !siteId) {
      var candidates = (cfg.sites || []).filter(function (x) { return x && isFinite(Number(x.price)); });
      candidates.forEach(function (x) { if (!site || Number(x.price) < Number(site.price)) site = x; });
    }
    if (!site) site = cfg.sites && cfg.sites[0];
    var price = site ? Number(site.price) : (cfg.unlock.minSilver || 280);
    var silverOk = (Number(s.silver) || 0) >= price;
    return {
      ok: vol1Done && realmReady && silverOk,
      vol1Done: vol1Done,
      realmReady: realmReady,
      silverOk: silverOk,
      price: price,
      checks: [
        { label: "完成卷一主线（少林卷）", ok: vol1Done },
        { label: "蓄气圆满或已入开窍以上", ok: realmReady },
        { label: "备齐地契银两（" + price + " 两）", ok: silverOk }
      ]
    };
  }

  function injectTownIntoWorldData() {
    var wd = window.WORLD_DATA;
    if (!wd) return false;
    var t = ensureTownState();
    wd.pois = wd.pois || [];
    wd.routes = wd.routes || [];
    wd.interior_maps = wd.interior_maps || {};

    // Remove stale player-town entries first (supports loading another save slot cleanly)
    wd.pois = wd.pois.filter(function (p) { return !p || !p.isPlayerTown; });
    wd.routes = wd.routes.filter(function (r) { return !r || !r.isPlayerTownRoute; });
    Object.keys(wd.interior_maps).forEach(function (k) {
      if (wd.interior_maps[k] && wd.interior_maps[k].isPlayerTown) delete wd.interior_maps[k];
    });

    if (!t.owned || !t.siteId) return false;
    var site = getSite(t.siteId);
    if (!site) return false;
    var cfg = loadSync();
    var poiId = site.poiId || ("poi_player_town_" + site.id);
    var townName = t.name || site.defaultPlayerName || site.name;

    var townPoi = {
      id: poiId,
      name: townName,
      region: site.region || "zone_zhongzhou",
      region_id: site.region || "zone_zhongzhou",
      plane: "real",
      tier: 1,
      x: site.x,
      y: site.y,
      has_interior: true,
      isGameOnly: true,
      isOriginal: true,
      isPlayerTown: true,
      faction: townName + "（自建领地 · 同人原创）",
      desc: site.desc + "（同人原创 · 玩家自建领地）"
    };
    wd.pois.push(townPoi);

    (site.connects || []).forEach(function (targetId, idx) {
      wd.routes.push({
        id: "rt_player_town_" + idx + "_" + targetId,
        from: poiId,
        to: targetId,
        type: "road",
        isPlayerTownRoute: true
      });
    });

    var buildings = (cfg.buildings || []).map(function (b) {
      var lv = Number(t.buildings && t.buildings[b.id]) || 0;
      return {
        id: "town_bld_" + b.id,
        townBuildingId: b.id,
        name: b.name + "（" + (lv > 0 ? lv + "级" : "未建") + "）",
        layer: "city",
        u: b.u,
        v: b.v,
        desc: b.desc,
        isPlayerTownBuilding: true
      };
    });

    wd.interior_maps[poiId] = {
      title: townName + " · 领地全图",
      subtitle: (cfg.l2Interior && cfg.l2Interior.subtitle) || "同人原创 · 玩家自建领地",
      image: (cfg.l2Interior && cfg.l2Interior.image) || "../assets/v3/terrain/l2_shaolin_ground.jpg",
      isPlayerTown: true,
      isOriginal: true,
      buildings: buildings
    };

    if (window.GameMap && window.GameMap.refresh) {
      try { window.GameMap.refresh(); } catch (_) {}
    }
    return true;
  }

  function buyTown(siteId, playerName) {
    var t = ensureTownState();
    if (t.owned) return { ok: false, message: "名下已置有镇业，暂不可重复置办。" };
    var site = getSite(siteId);
    if (!site) return { ok: false, message: "未择定有效选址。" };
    var elig = checkUnlockEligibility(site.id);
    if (!elig.ok) {
      var missing = elig.checks.filter(function (c) { return !c.ok; }).map(function (c) { return c.label; }).join("、");
      return { ok: false, message: "尚未满足置业条件：" + missing };
    }
    var price = Number(site.price) || 280;
    gs().addSilver(-price, "置办镇业：" + site.name);
    var finalName = (typeof playerName === "string" && playerName.trim()) ? playerName.trim().slice(0, 12) : (site.defaultPlayerName || site.name);
    var day = currentDay();
    t.owned = true;
    t.siteId = site.id;
    t.name = finalName;
    t.level = 1;
    t.purchasedDay = day;
    t.lastProcessedDay = day;
    t.lastOfflineTs = Date.now();
    // 建镇即附带 1 级飞鸽驿站，人在野外亦可远程收取与派遣
    t.buildings.post = Math.max(1, Number(t.buildings.post) || 0);
    saveTownState(t);
    injectTownIntoWorldData();
    if (hud() && hud().toast) hud().toast("地契已立：「" + finalName + "」已绘入游戏舆图，并启飞鸽驿站。");
    return { ok: true, town: t, poiId: site.poiId };
  }

  function upgradeBuilding(bid) {
    var t = ensureTownState();
    if (!t.owned) return { ok: false, message: "尚未置办镇业。" };
    var bDef = getBuildingDef(bid);
    if (!bDef) return { ok: false, message: "未知建筑位。" };
    var curLv = Number(t.buildings[bid]) || 0;
    if (curLv >= 3) return { ok: false, message: bDef.name + "已达 3 级满级。" };
    if (t.upgrades && t.upgrades[bid]) return { ok: false, message: bDef.name + "正在兴建中。" };
    var nextDef = bDef.levels[curLv];
    var s = st();
    if ((Number(s.silver) || 0) < (Number(nextDef.silver) || 0)) {
      return { ok: false, message: "银两不足，需 " + nextDef.silver + " 两。" };
    }
    if ((Number(t.vault.materials) || 0) < (Number(nextDef.materials) || 0)) {
      return { ok: false, message: "驿站锻材不足，需 " + nextDef.materials + " 份（可由铁匠铺或探索产出）。" };
    }
    gs().addSilver(-(Number(nextDef.silver) || 0), "兴建 " + bDef.name + " Lv" + (curLv + 1));
    t.vault.materials = Math.max(0, (Number(t.vault.materials) || 0) - (Number(nextDef.materials) || 0));
    var day = currentDay();
    var buildDays = Math.max(1, Number(nextDef.days) || 1);
    t.upgrades[bid] = { targetLevel: curLv + 1, startDay: day, completeDay: day + buildDays };
    saveTownState(t);
    if (hud() && hud().toast) hud().toast("动工兴建「" + bDef.name + "」" + (curLv + 1) + "级，预计 " + buildDays + " 日竣工。");
    return { ok: true, completeDay: day + buildDays };
  }

  function getMaxResidents(town) {
    var innLv = Number(town && town.buildings && town.buildings.inn) || 0;
    var innDef = getBuildingDef("inn");
    return innLv > 0 && innDef && innDef.levels[innLv - 1] ? (Number(innDef.levels[innLv - 1].maxResidents) || 0) : 0;
  }

  function getBlockedNameSet() {
    var rel = window.GameRelations && window.GameRelations.cfg;
    var list = (rel && Array.isArray(rel.blockedNames)) ? rel.blockedNames : [];
    var set = {};
    list.forEach(function (n) { set[n] = true; });
    return set;
  }

  function listEligibleResidentCandidates() {
    var s = st();
    var t = ensureTownState();
    var wiki = (window.WIKI_DATA && window.WIKI_DATA.characters) || [];
    var blocked = getBlockedNameSet();
    var party = new Set(Array.isArray(s && s.partyIds) ? s.partyIds : []);
    var settled = new Set(t.residents || []);
    var relMap = (s && s.relations) || {};
    var out = [];
    wiki.forEach(function (ch) {
      if (!ch || !ch.id || !ch.name) return;
      if (party.has(ch.id) || settled.has(ch.id)) return;
      if (blocked[ch.name]) return;
      var realm = String(ch.realm || ch.highest_realm || "");
      if (/彼岸|造化|传说/.test(realm)) return;
      var relRec = relMap[ch.id];
      var aff = relRec ? (Number(relRec.affinity) || 0) : 0;
      if (aff >= 10 || (s && s.companions && s.companions[ch.id])) {
        out.push({ id: ch.id, name: ch.name, faction: ch.faction || "江湖散人", affinity: aff });
      }
    });
    // Fallback: offer 3 low-tier Shaolin/Jianghu acquaintances if player hasn't raised affinities yet
    if (out.length < 3) {
      wiki.slice(0, 60).forEach(function (ch) {
        if (out.length >= 6) return;
        if (!ch || !ch.id || !ch.name || party.has(ch.id) || settled.has(ch.id) || blocked[ch.name]) return;
        if (/彼岸|造化|传说|法身/.test(String(ch.realm || ch.highest_realm || ""))) return;
        if (out.some(function (x) { return x.id === ch.id; })) return;
        out.push({ id: ch.id, name: ch.name, faction: ch.faction || "江湖游侠", affinity: 0 });
      });
    }
    return out.slice(0, 8);
  }

  function inviteResident(charId) {
    var t = ensureTownState();
    if (!t.owned) return { ok: false, message: "尚未置办镇业。" };
    var cap = getMaxResidents(t);
    if (cap <= 0) return { ok: false, message: "请先兴建「聚贤客舍」1 级。" };
    if ((t.residents || []).length >= cap) return { ok: false, message: "聚贤客舍客位已满（" + cap + " 人）。" };
    if (t.residents.indexOf(charId) >= 0) return { ok: false, message: "该侠客已在镇中下榻。" };
    t.residents.push(charId);
    saveTownState(t);
    if (hud() && hud().toast) hud().toast("已延请侠客入住聚贤客舍，可于派遣面板调遣。");
    return { ok: true };
  }

  function removeResident(charId) {
    var t = ensureTownState();
    t.residents = (t.residents || []).filter(function (id) { return id !== charId; });
    saveTownState(t);
    return { ok: true };
  }

  function collectVault() {
    var t = ensureTownState();
    if (!t.owned) return { ok: false, message: "尚未置办镇业。" };
    var silver = Number(t.vault.silver) || 0;
    var merit = Number(t.vault.merit) || 0;
    var herbs = Number(t.vault.herbs) || 0;
    if (silver <= 0 && merit <= 0 && herbs <= 0) {
      return { ok: false, message: "驿站暂无可收取的银两、善功或草药。" };
    }
    if (silver > 0) gs().addSilver(silver, "镇业驿站收账");
    if (merit > 0) gs().addMerit(merit, "镇业驿站善功");
    var medCount = 0;
    if (herbs > 0) {
      var herbLv = Number(t.buildings.herbary) || 1;
      var herbDef = getBuildingDef("herbary");
      var medId = (herbDef && herbDef.levels[herbLv - 1] && herbDef.levels[herbLv - 1].medicineItem) || "med:金疮药";
      medCount = Math.max(1, Math.floor(herbs / 2));
      if (gs().addItem) gs().addItem(medId, medCount, "药圃丹房产出");
    }
    t.vault.silver = 0;
    t.vault.merit = 0;
    t.vault.herbs = 0;
    saveTownState(t);
    var parts = [];
    if (silver > 0) parts.push("银两 +" + silver);
    if (merit > 0) parts.push("善功 +" + merit);
    if (medCount > 0) parts.push("恢复丹药 +" + medCount);
    if (hud() && hud().toast) hud().toast("驿站收账完成：" + parts.join("、"));
    return { ok: true, silver: silver, merit: merit, medCount: medCount };
  }

  function getPracticeBonus() {
    var t = ensureTownState();
    if (!t.owned) return 0;
    var lv = Number(t.buildings.training) || 0;
    var def = getBuildingDef("training");
    var bldBonus = lv > 0 && def && def.levels[lv - 1] ? (Number(def.levels[lv - 1].practiceBonus) || 0) : 0;
    var site = getSite(t.siteId);
    var siteBonus = site && site.perks ? (Number(site.perks.practiceBonus) || 0) : 0;
    return bldBonus + siteBonus;
  }

  function processDays(deltaDays, reason) {
    var count = Math.max(1, Math.floor(Number(deltaDays) || 1));
    var t = ensureTownState();
    if (!t.owned) return { processed: 0 };
    var dayBase = currentDay();
    var site = getSite(t.siteId);
    var finishedBuildings = [];
    var banditHit = false;

    for (var step = 1; step <= count; step += 1) {
      var simDay = dayBase - (count - step);
      // 1. Complete building upgrades
      Object.keys(t.upgrades || {}).forEach(function (bid) {
        var up = t.upgrades[bid];
        if (up && Number(up.completeDay) <= simDay) {
          t.buildings[bid] = Math.min(3, Number(up.targetLevel) || ((Number(t.buildings[bid]) || 0) + 1));
          delete t.upgrades[bid];
          var def = getBuildingDef(bid);
          if (def) finishedBuildings.push(def.name + " " + t.buildings[bid] + "级");
        }
      });

      var lvInfo = computeTownLevelRow(t);
      t.level = lvInfo.row.level;
      var caps = computeVaultCaps(t);

      // 2. Daily production (capped — stops when full!)
      var getLvRow = function (bid) {
        var lv = Number(t.buildings[bid]) || 0;
        var def = getBuildingDef(bid);
        return lv > 0 && def && def.levels[lv - 1] ? def.levels[lv - 1] : null;
      };
      var smith = getLvRow("smithy");
      var escort = getLvRow("escort");
      var inn = getLvRow("inn");
      var herb = getLvRow("herbary");

      var dSilver = (smith ? Number(smith.dailySilver) || 0 : 0) + (escort ? Number(escort.dailySilver) || 0 : 0) + (inn ? Number(inn.dailySilver) || 0 : 0);
      var dHerbs = herb ? (Number(herb.dailyHerbs) || 0) : 0;
      var dMats = smith ? (Number(smith.dailyMaterials) || 0) : 0;

      t.vault.silver = Math.min(caps.silver, (Number(t.vault.silver) || 0) + dSilver);
      t.vault.herbs = Math.min(caps.herbs, (Number(t.vault.herbs) || 0) + dHerbs);
      t.vault.materials = Math.min(caps.materials, (Number(t.vault.materials) || 0) + dMats);

      // 3. Remote site bandit event every 10 days
      if (simDay % 10 === 0 && site && site.perks && Number(site.perks.banditRiskPer10Days) > 0 && (Number(t.buildings.escort) || 0) < 3) {
        var risk = Math.max(0.05, Number(site.perks.banditRiskPer10Days) - (Number(t.buildings.escort) || 0) * 0.08);
        var rng = window.EngineCore && window.EngineCore.createRng ? window.EngineCore.createRng("bandit:" + simDay) : { next: Math.random };
        if (rng.next() < risk) {
          var lost = Math.round(t.vault.silver * 0.2);
          t.vault.silver = Math.max(0, t.vault.silver - lost);
          t.banditEvents = (Number(t.banditEvents) || 0) + 1;
          banditHit = true;
        }
      }

      // 4. Advance dispatches for this day
      if (window.GameDispatch && window.GameDispatch.stepDay) {
        window.GameDispatch.stepDay(simDay, t);
      }
    }

    t.lastProcessedDay = dayBase;
    t.lastOfflineTs = Date.now();
    saveTownState(t);

    if (finishedBuildings.length) {
      injectTownIntoWorldData();
      if (hud() && hud().toast) hud().toast("镇业竣工：" + finishedBuildings.join("、"));
    }
    if (banditHit && hud() && hud().toast) {
      hud().toast("洛西山贼夜袭镇库，损及少许银两（升级镇中镖局可防患）。");
    }
    if (reason === "offline" && hud() && hud().toast) {
      hud().toast("离线收益已结算：折算 " + count + " 个游戏日（上限 7 日），请至驿站查收。");
    }
    return { processed: count, finishedBuildings: finishedBuildings };
  }

  function checkOfflineProgress() {
    if (offlineChecked) return;
    offlineChecked = true;
    var t = ensureTownState();
    if (!t.owned || t.offlineEnabled === false) return;
    var cfg = loadSync();
    var minsPerDay = (cfg.offline && cfg.offline.realMinutesPerGameDay) || 30;
    var maxDays = (cfg.offline && cfg.offline.maxOfflineDays) || 7;
    var lastTs = Number(t.lastOfflineTs) || 0;
    var now = Date.now();
    if (lastTs > 0 && now > lastTs) {
      var elapsedMins = (now - lastTs) / 60000;
      var offlineDays = Math.min(maxDays, Math.floor(elapsedMins / minsPerDay));
      if (offlineDays >= 1) {
        processDays(offlineDays, "offline");
        return;
      }
    }
    t.lastOfflineTs = now;
    saveTownState(t);
  }

  function toggleOfflineEnabled() {
    var t = ensureTownState();
    t.offlineEnabled = !t.offlineEnabled;
    t.lastOfflineTs = Date.now();
    saveTownState(t);
    return t.offlineEnabled;
  }

  function openTownBuildingModal(poi, building) {
    if (!poi || !poi.isPlayerTown || !building || !building.townBuildingId) return false;
    var bid = building.townBuildingId;
    var def = getBuildingDef(bid);
    var t = ensureTownState();
    if (!def) return false;
    var lv = Number(t.buildings[bid]) || 0;
    var up = t.upgrades && t.upgrades[bid];
    var nextDef = lv < 3 ? def.levels[lv] : null;
    var body = "<p>" + esc(def.desc) + "</p>" +
      "<p><strong>当前等级：</strong>" + (lv > 0 ? lv + " 级" : "尚未兴建") +
      (up ? "（正在兴建 " + up.targetLevel + " 级，第 " + up.completeDay + " 日竣工）" : "") + "</p>" +
      (lv > 0 ? "<p><strong>当前效果：</strong>" + esc(def.levels[lv - 1].effect) + "</p>" : "") +
      (nextDef ? "<p><strong>下一级（" + (lv + 1) + "级）：</strong>" + esc(nextDef.effect) + " · 耗银 " + nextDef.silver + " 两、锻材 " + nextDef.materials + " 份、工期 " + nextDef.days + " 日</p>" : "<p>已达满级。</p>");
    var choices = [];
    if (nextDef && !up) {
      choices.push({
        label: "动工兴建 " + (lv + 1) + " 级（" + nextDef.silver + " 两 / " + nextDef.materials + " 锻材）",
        onClick: function () {
          var r = upgradeBuilding(bid);
          if (!r.ok && hud() && hud().toast) hud().toast(r.message);
          hud().closeEventModal();
        }
      });
    }
    if (bid === "post" || bid === "escort") {
      choices.push({
        label: "打开派遣与镇业总览",
        onClick: function () {
          hud().closeEventModal();
          activeSubTab = "dispatch";
          if (window.GameCodex && window.GameCodex.openTab) window.GameCodex.openTab("town");
        }
      });
    }
    if (bid === "post") {
      choices.push({
        label: "一键收取驿站产出",
        onClick: function () {
          var r = collectVault();
          if (!r.ok && hud() && hud().toast) hud().toast(r.message);
          hud().closeEventModal();
        }
      });
    }
    choices.push({ label: "稍后再议", onClick: function () { hud().closeEventModal(); } });
    hud().openEventModal({
      variant: "services",
      badge: "自建领地 · 同人原创",
      title: def.name,
      body: body,
      choices: choices
    });
    return true;
  }

  function renderPanel(container) {
    if (!container) return;
    var cfg = loadSync();
    var t = ensureTownState();
    var s = st();
    container.innerHTML = "";

    var shell = document.createElement("div");
    shell.className = "town-shell";

    // Top sub-navigation & toggles
    var subnav = document.createElement("div");
    subnav.className = "town-subnav";

    var tabWrap = document.createElement("div");
    tabWrap.className = "town-subnav-tabs";

    var subTabs = t.owned
      ? [
          { id: "overview", label: "镇业建筑" },
          { id: "dispatch", label: "职业大厅 · 派遣" },
          { id: "residents", label: "聚贤客舍" }
        ]
      : [{ id: "overview", label: "置业选址" }];

    if (!t.owned) activeSubTab = "overview";

    subTabs.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "town-pill-btn" + (activeSubTab === item.id ? " is-active" : "");
      btn.textContent = item.label;
      btn.setAttribute("data-town-subtab", item.id);
      btn.addEventListener("click", function () {
        activeSubTab = item.id;
        renderPanel(container);
      });
      tabWrap.appendChild(btn);
    });
    subnav.appendChild(tabWrap);

    if (t.owned) {
      var swRow = document.createElement("div");
      swRow.className = "town-switch-row";

      // Offline progress switch
      var offBtn = document.createElement("button");
      offBtn.type = "button";
      offBtn.className = "town-switch";
      offBtn.setAttribute("role", "switch");
      offBtn.setAttribute("aria-checked", String(t.offlineEnabled !== false));
      offBtn.setAttribute("data-town-offline-toggle", "1");
      offBtn.innerHTML = '<span>离线进度（上限7日）</span><span class="town-switch-track"><span class="town-switch-thumb"></span></span>';
      offBtn.addEventListener("click", function () {
        toggleOfflineEnabled();
        renderPanel(container);
      });
      swRow.appendChild(offBtn);

      // AI Auto-manage switch
      if (window.GameDispatch && window.GameDispatch.isAutoManage) {
        var autoOn = window.GameDispatch.isAutoManage();
        var autoBtn = document.createElement("button");
        autoBtn.type = "button";
        autoBtn.className = "town-switch";
        autoBtn.setAttribute("role", "switch");
        autoBtn.setAttribute("aria-checked", String(autoOn));
        autoBtn.setAttribute("data-dispatch-auto-toggle", "1");
        autoBtn.innerHTML = '<span>AI 托管</span><span class="town-switch-track"><span class="town-switch-thumb"></span></span>';
        autoBtn.addEventListener("click", function () {
          window.GameDispatch.toggleAutoManage();
          renderPanel(container);
        });
        swRow.appendChild(autoBtn);
      }

      subnav.appendChild(swRow);
    }

    shell.appendChild(subnav);

    if (!t.owned) {
      renderPurchaseView(shell, container, cfg);
    } else if (activeSubTab === "dispatch" && window.GameDispatch) {
      window.GameDispatch.renderPanel(shell, function () { renderPanel(container); });
    } else if (activeSubTab === "residents") {
      renderResidentsView(shell, container, t);
    } else {
      renderOverviewView(shell, container, cfg, t, s);
    }

    container.appendChild(shell);
  }

  function renderPurchaseView(shell, container, cfg) {
    if (!selectedSiteId && cfg.sites && cfg.sites.length) selectedSiteId = cfg.sites[0].id;
    var elig = checkUnlockEligibility(selectedSiteId);

    var banner = document.createElement("div");
    banner.className = "town-banner";
    banner.innerHTML =
      '<div>' +
        '<h3 class="town-banner-title">中期置业 · 择地立镇 <span class="town-tag">同人原创</span></h3>' +
        '<p class="town-sub">' + esc(cfg.unlock.desc || "") + '</p>' +
      '</div>';
    shell.appendChild(banner);

    var chk = document.createElement("div");
    chk.className = "town-checklist";
    elig.checks.forEach(function (c) {
      var span = document.createElement("span");
      span.className = "town-check-item" + (c.ok ? " is-ok" : "");
      span.textContent = (c.ok ? "[已达] " : "[未达] ") + c.label;
      chk.appendChild(span);
    });
    shell.appendChild(chk);

    var grid = document.createElement("div");
    grid.className = "town-grid";
    (cfg.sites || []).forEach(function (site) {
      var card = document.createElement("article");
      card.className = "town-card" + (selectedSiteId === site.id ? " is-selected" : "");
      card.setAttribute("data-town-site", site.id);
      card.innerHTML =
        '<div class="town-card-head">' +
          '<h4 class="town-card-title">' + esc(site.name) + '</h4>' +
          '<span class="town-tag">' + esc(site.price) + ' 两</span>' +
        '</div>' +
        '<p class="town-card-meta">' + esc(site.regionLabel || "") + ' · ' + esc(site.desc || "") + '</p>' +
        '<p class="town-card-meta"><span class="town-tag is-jade">长处</span> ' + esc(site.pros || "") + '</p>' +
        '<p class="town-card-meta"><span class="town-tag is-warn">短处</span> ' + esc(site.cons || "") + '</p>';
      var act = document.createElement("div");
      act.className = "town-card-actions";
      var pickBtn = document.createElement("button");
      pickBtn.type = "button";
      pickBtn.className = "town-pill-btn" + (selectedSiteId === site.id ? " is-active" : "");
      pickBtn.textContent = selectedSiteId === site.id ? "已择此地" : "择定此址";
      pickBtn.addEventListener("click", function () {
        selectedSiteId = site.id;
        if (!customTownName) customTownName = site.defaultPlayerName || site.name;
        renderPanel(container);
      });
      act.appendChild(pickBtn);
      card.appendChild(act);
      grid.appendChild(card);
    });
    shell.appendChild(grid);

    var selSite = getSite(selectedSiteId) || (cfg.sites && cfg.sites[0]);
    var nameRow = document.createElement("div");
    nameRow.className = "town-banner";
    var left = document.createElement("div");
    left.className = "town-name-row";
    var lbl = document.createElement("label");
    lbl.textContent = "镇名题匾：";
    lbl.style.fontSize = "13px";
    var inp = document.createElement("input");
    inp.type = "text";
    inp.maxLength = 12;
    inp.className = "town-input";
    inp.placeholder = (selSite && selSite.defaultPlayerName) || "清风镇";
    inp.value = customTownName || (selSite && selSite.defaultPlayerName) || "";
    inp.setAttribute("data-town-name-input", "1");
    inp.addEventListener("input", function () { customTownName = inp.value; });
    left.appendChild(lbl);
    left.appendChild(inp);

    var buyBtn = document.createElement("button");
    buyBtn.type = "button";
    buyBtn.className = "town-pill-btn is-primary";
    buyBtn.setAttribute("data-town-buy", "1");
    buyBtn.disabled = !elig.ok;
    buyBtn.textContent = elig.ok
      ? "立契置办（" + (selSite ? selSite.price : 280) + " 两）"
      : "尚未满足置业条件";
    buyBtn.addEventListener("click", function () {
      var res = buyTown(selectedSiteId, inp.value);
      if (!res.ok && hud() && hud().toast) hud().toast(res.message);
      renderPanel(container);
    });

    nameRow.appendChild(left);
    nameRow.appendChild(buyBtn);
    shell.appendChild(nameRow);
  }

  function renderOverviewView(shell, container, cfg, t, s) {
    var lvInfo = computeTownLevelRow(t);
    var caps = computeVaultCaps(t);
    var site = getSite(t.siteId);

    var banner = document.createElement("div");
    banner.className = "town-banner";
    var left = document.createElement("div");
    left.innerHTML =
      '<h3 class="town-banner-title">' + esc(t.name) + ' <span class="town-tag is-jade">' + lvInfo.row.level + '级 · ' + esc(lvInfo.row.title) + '</span> <span class="town-tag">同人原创</span></h3>' +
      '<p class="town-sub">' + esc(site ? (site.regionLabel + " · " + site.pros) : "") + ' · 同时派遣上限 ' + lvInfo.row.maxDispatches + ' 支小队</p>';

    var right = document.createElement("div");
    right.className = "town-switch-row";
    var colBtn = document.createElement("button");
    colBtn.type = "button";
    colBtn.className = "town-pill-btn is-primary";
    colBtn.setAttribute("data-town-collect", "1");
    colBtn.textContent = "飞鸽驿站远程收取";
    colBtn.addEventListener("click", function () {
      var r = collectVault();
      if (!r.ok && hud() && hud().toast) hud().toast(r.message);
      renderPanel(container);
    });
    right.appendChild(colBtn);

    if (site && site.poiId && window.GameMap && window.GameMap.selectPoi) {
      var jumpBtn = document.createElement("button");
      jumpBtn.type = "button";
      jumpBtn.className = "town-pill-btn";
      jumpBtn.textContent = "舆图定位本镇";
      jumpBtn.addEventListener("click", function () {
        var dlg = document.getElementById("gameScroll");
        if (dlg && dlg.close) dlg.close();
        if (window.GameMap.exitL2) window.GameMap.exitL2();
        window.GameMap.selectPoi(site.poiId, true);
      });
      right.appendChild(jumpBtn);
    }

    banner.appendChild(left);
    banner.appendChild(right);
    shell.appendChild(banner);

    // Vault cards with caps
    var vaultGrid = document.createElement("div");
    vaultGrid.className = "town-vault-grid";
    [
      { label: "驿站银两", val: t.vault.silver || 0, cap: caps.silver, unit: "两" },
      { label: "驿站善功", val: t.vault.merit || 0, cap: caps.merit, unit: "点" },
      { label: "药圃草药", val: t.vault.herbs || 0, cap: caps.herbs, unit: "份" },
      { label: "铁铺锻材", val: t.vault.materials || 0, cap: caps.materials, unit: "份" }
    ].forEach(function (v) {
      var c = document.createElement("div");
      c.className = "town-vault-card";
      var full = v.val >= v.cap;
      c.innerHTML =
        '<div class="town-vault-label">' + esc(v.label) + (full ? ' <span class="town-tag is-warn">满仓停产</span>' : "") + '</div>' +
        '<div class="town-vault-val">' + v.val + ' <span class="town-vault-cap">/ ' + v.cap + ' ' + v.unit + '</span></div>';
      vaultGrid.appendChild(c);
    });
    shell.appendChild(vaultGrid);

    // 6 Buildings grid
    var grid = document.createElement("div");
    grid.className = "town-grid";
    (cfg.buildings || []).forEach(function (b) {
      var lv = Number(t.buildings[b.id]) || 0;
      var up = t.upgrades && t.upgrades[b.id];
      var nextDef = lv < 3 ? b.levels[lv] : null;
      var card = document.createElement("article");
      card.className = "town-card";
      card.setAttribute("data-town-building", b.id);
      card.innerHTML =
        '<div class="town-card-head">' +
          '<h4 class="town-card-title">' + esc(b.name) + '</h4>' +
          '<span class="town-tag' + (lv >= 3 ? " is-jade" : "") + '">Lv ' + lv + ' / 3</span>' +
        '</div>' +
        '<p class="town-card-meta">' + esc(b.desc) + '</p>' +
        (lv > 0 ? '<p class="town-card-meta">现效：' + esc(b.levels[lv - 1].effect) + '</p>' : "") +
        (nextDef ? '<p class="town-card-meta">下级：' + esc(nextDef.effect) + '</p>' : "");

      var act = document.createElement("div");
      act.className = "town-card-actions";
      if (up) {
        var span = document.createElement("span");
        span.className = "town-tag is-warn";
        span.textContent = "兴建中（第 " + up.completeDay + " 日竣工）";
        act.appendChild(span);
      } else if (nextDef) {
        var canPay = (Number(s.silver) || 0) >= (Number(nextDef.silver) || 0) && (Number(t.vault.materials) || 0) >= (Number(nextDef.materials) || 0);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "town-pill-btn is-primary";
        btn.setAttribute("data-town-upgrade", b.id);
        btn.disabled = !canPay;
        btn.textContent = (lv === 0 ? "兴建" : "升级") + "（" + nextDef.silver + "两" + (nextDef.materials > 0 ? " · " + nextDef.materials + "锻材" : "") + " · " + nextDef.days + "日）";
        btn.addEventListener("click", function () {
          var r = upgradeBuilding(b.id);
          if (!r.ok && hud() && hud().toast) hud().toast(r.message);
          renderPanel(container);
        });
        act.appendChild(btn);
      } else {
        var maxTag = document.createElement("span");
        maxTag.className = "town-tag is-jade";
        maxTag.textContent = "已达满级";
        act.appendChild(maxTag);
      }
      card.appendChild(act);
      grid.appendChild(card);
    });
    shell.appendChild(grid);

    // Sect upgrade preview (locked / reserved)
    var prev = cfg.sectUpgradePreview || {};
    var sectBox = document.createElement("section");
    sectBox.className = "town-sect-preview";
    sectBox.innerHTML =
      '<h4>' + esc(prev.title || "开宗立派（后期预留）") + ' <span class="town-tag">' + esc(prev.tag || "预留入口") + '</span></h4>' +
      '<p class="town-sub" style="margin-bottom:6px">' + esc(prev.desc || "") + '</p>' +
      '<p class="town-sub">当前进度：建筑总等级 ' + lvInfo.totalLv + ' / 18 · ' + esc(prev.lockedReason || "") + '</p>';
    var sectBtn = document.createElement("button");
    sectBtn.type = "button";
    sectBtn.className = "town-pill-btn";
    sectBtn.style.marginTop = "8px";
    sectBtn.disabled = true;
    sectBtn.textContent = "开宗立派（后续版本开放）";
    sectBox.appendChild(sectBtn);
    shell.appendChild(sectBox);
  }

  function renderResidentsView(shell, container, t) {
    var cap = getMaxResidents(t);
    var wiki = (window.WIKI_DATA && window.WIKI_DATA.characters) || [];
    var findChar = function (id) { return wiki.find(function (c) { return c.id === id; }); };

    var banner = document.createElement("div");
    banner.className = "town-banner";
    banner.innerHTML =
      '<div>' +
        '<h3 class="town-banner-title">聚贤客舍 <span class="town-tag">' + (t.residents || []).length + ' / ' + cap + ' 客位</span></h3>' +
        '<p class="town-sub">安顿结交而来的江湖侠客（不含彼岸大能与传说以上），入住后可直接编入派遣小队。</p>' +
      '</div>';
    shell.appendChild(banner);

    var curGrid = document.createElement("div");
    curGrid.className = "town-grid";
    if (!(t.residents || []).length) {
      var empty = document.createElement("div");
      empty.className = "town-card";
      empty.innerHTML = '<p class="town-sub">尚无侠客入住客舍（派遣面板仍自带 2 名镇中护院可调遣）。</p>';
      curGrid.appendChild(empty);
    } else {
      t.residents.forEach(function (cid) {
        var ch = findChar(cid) || { id: cid, name: cid, faction: "江湖客卿" };
        var card = document.createElement("article");
        card.className = "town-card";
        card.innerHTML =
          '<div class="town-card-head"><h4 class="town-card-title">' + esc(ch.name) + '</h4><span class="town-tag is-jade">在镇</span></div>' +
          '<p class="town-card-meta">' + esc(ch.faction || "江湖客卿") + '</p>';
        var act = document.createElement("div");
        act.className = "town-card-actions";
        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "town-pill-btn";
        rm.textContent = "礼送离镇";
        rm.addEventListener("click", function () {
          removeResident(cid);
          renderPanel(container);
        });
        act.appendChild(rm);
        card.appendChild(act);
        curGrid.appendChild(card);
      });
    }
    shell.appendChild(curGrid);

    var candTitle = document.createElement("h4");
    candTitle.style.margin = "4px 0 0 0";
    candTitle.style.color = "#d8c69e";
    candTitle.textContent = "可延请侠客";
    shell.appendChild(candTitle);

    var candGrid = document.createElement("div");
    candGrid.className = "town-grid";
    listEligibleResidentCandidates().forEach(function (c) {
      var card = document.createElement("article");
      card.className = "town-card";
      card.innerHTML =
        '<div class="town-card-head"><h4 class="town-card-title">' + esc(c.name) + '</h4><span class="town-tag">' + esc(c.faction) + '</span></div>' +
        '<p class="town-card-meta">好感：' + c.affinity + '</p>';
      var act = document.createElement("div");
      act.className = "town-card-actions";
      var inv = document.createElement("button");
      inv.type = "button";
      inv.className = "town-pill-btn is-primary";
      inv.disabled = cap <= 0 || (t.residents || []).length >= cap;
      inv.textContent = cap <= 0 ? "需先建聚贤客舍" : "延请入住";
      inv.addEventListener("click", function () {
        var r = inviteResident(c.id);
        if (!r.ok && hud() && hud().toast) hud().toast(r.message);
        renderPanel(container);
      });
      act.appendChild(inv);
      card.appendChild(act);
      candGrid.appendChild(card);
    });
    shell.appendChild(candGrid);
  }

  function registerPlugin() {
    if (pluginRegistered || !window.EngineCore || !window.EngineCore.plugins) return;
    if (window.EngineCore.plugins.has("game_town")) {
      pluginRegistered = true;
      return;
    }
    pluginRegistered = true;
    window.EngineCore.plugins.register({
      id: "game_town",
      hooks: {
        onDayPass: function (ctx) {
          var delta = (ctx && Number(ctx.deltaDays)) || 1;
          processDays(delta, "day_pass");
        },
        onTimeSkip: function (ctx) {
          var days = (ctx && (Number(ctx.days) || Number(ctx.deltaDays))) || 1;
          processDays(days, "time_skip");
        }
      }
    });
  }

  function boot() {
    loadSync();
    registerPlugin();
    injectTownIntoWorldData();
    checkOfflineProgress();
    var lastInjectedKey = "";
    function syncWorldKey() {
      var cur = ensureTownState();
      var key = cur.owned ? (cur.siteId + ":" + cur.name) : "none";
      if (key !== lastInjectedKey) {
        lastInjectedKey = key;
        injectTownIntoWorldData();
        if (cur.owned) {
          offlineChecked = false;
          checkOfflineProgress();
        }
      }
    }
    syncWorldKey();
    if (gs() && gs().subscribe) {
      gs().subscribe(syncWorldKey);
    }
  }

  window.GameTown = {
    getData: loadSync,
    ensureTownState: ensureTownState,
    computeTownLevelRow: computeTownLevelRow,
    computeVaultCaps: computeVaultCaps,
    checkUnlockEligibility: checkUnlockEligibility,
    getSite: getSite,
    getBuildingDef: getBuildingDef,
    buyTown: buyTown,
    upgradeBuilding: upgradeBuilding,
    inviteResident: inviteResident,
    removeResident: removeResident,
    collectVault: collectVault,
    getPracticeBonus: getPracticeBonus,
    processDays: processDays,
    toggleOfflineEnabled: toggleOfflineEnabled,
    injectTownIntoWorldData: injectTownIntoWorldData,
    openTownBuildingModal: openTownBuildingModal,
    setSubTab: function (tab) { activeSubTab = tab || "overview"; },
    renderPanel: renderPanel
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 20); }, { once: true });
  } else {
    setTimeout(boot, 20);
  }
})();
