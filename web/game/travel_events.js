/* 行程选路决策与赶路条件事件系统（游戏版专属） */
(function () {
  "use strict";

  var ATTR_LABEL = {
    str: "臂力", agi: "身法", int: "悟性", per: "洞察",
    con: "体魄", wil: "定力", body: "根骨", mind: "心智", qi: "内息"
  };

  var ROUTE_META = {
    imperial_road:   { name: "官道大驿", risk: "平稳", riskCls: "",       timeMul: 1.0,  silverMul: 1.0,  rationMul: 1.0,  hint: "商旅、六扇门、江湖客与驿站传闻" },
    mountain_trail:  { name: "山径近道", risk: "多变", riskCls: "is-mid", timeMul: 0.82, silverMul: 0.6,  rationMul: 1.15, hint: "省时少盘缠，易遇采药、古碑与山匪" },
    river_waterway:  { name: "水路舟楫", risk: "受风雾", riskCls: "is-mid", timeMul: 0.85, silverMul: 1.25, rationMul: 0.85, hint: "船资略高省干粮，常见漕帮、画舫与水匪" },
    sea_route:       { name: "海路扬帆", risk: "险峻", riskCls: "is-high",timeMul: 0.9,  silverMul: 1.2,  rationMul: 1.1,  hint: "海雾暗礁、海外番商、海盗与孤岛奇遇" },
    desert_shortcut: { name: "荒漠捷径", risk: "险峻", riskCls: "is-high",timeMul: 0.76, silverMul: 0.5,  rationMul: 1.38, hint: "极省时但耗干粮，易遇沙暴、绿洲与沙盗" },
    wilds_track:     { name: "荒野秘径", risk: "险峻", riskCls: "is-high",timeMul: 0.8,  silverMul: 0.55, rationMul: 1.25, hint: "避开官卡耳目，多见猛兽、魔道暗哨与奇遇" }
  };

  var deckCache = null;
  var loadingPromise = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m];
    });
  }

  function state() {
    return window.GameState ? window.GameState.get() : {};
  }

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function nextRand() {
    if (window.EngineCore && window.EngineCore.rng && typeof window.EngineCore.rng.next === "function") {
      return window.EngineCore.rng.next();
    }
    var s = state();
    var seed = ((s.travelCount || 0) * 2654435761 + Date.now()) >>> 0;
    seed = (seed ^ (seed >>> 15)) * 2246822507 >>> 0;
    return (seed >>> 0) / 4294967296;
  }

  async function loadDeck() {
    if (deckCache) return deckCache;
    if (loadingPromise) return loadingPromise;
    loadingPromise = (async function () {
      try {
        var idxRes = await fetch("../data/game_travel_events.json");
        if (!idxRes.ok) return [];
        var idx = await idxRes.json();
        var packs = Array.isArray(idx.packs) ? idx.packs : [];
        var loaded = await Promise.all(packs.map(async function (f) {
          var r = await fetch("../data/" + f);
          if (!r.ok) return [];
          var j = await r.json();
          return Array.isArray(j.events) ? j.events : [];
        }));
        deckCache = loaded.reduce(function (acc, arr) { return acc.concat(arr); }, []);
        return deckCache;
      } catch (e) {
        console.warn("[GameTravelEvents] failed to load deck:", e);
        return [];
      }
    })();
    return loadingPromise;
  }

  function buildRouteOptions(fromPoi, toPoi, baseTrip) {
    var reg = (toPoi && toPoi.region_id) || (fromPoi && fromPoi.region_id) || "zone_zhongzhou";
    var types = [];
    if (reg === "zone_east_sea") {
      types = ["sea_route", "river_waterway"];
    } else if (reg === "zone_hanhai") {
      types = ["imperial_road", "desert_shortcut", "wilds_track"];
    } else if (reg === "zone_steppe" || reg === "zone_south_wildlands") {
      types = ["imperial_road", "wilds_track", "mountain_trail"];
    } else if (reg === "zone_jiangdong" || reg === "zone_zhongzhou") {
      types = ["imperial_road", "mountain_trail", "river_waterway"];
    } else if (reg === "zone_kunlun_snow" || reg === "zone_lingshan") {
      types = ["mountain_trail", "imperial_road", "wilds_track"];
    } else {
      types = ["imperial_road", "mountain_trail", "wilds_track"];
    }

    var wx = baseTrip && baseTrip.weather;
    return types.map(function (rt) {
      var meta = ROUTE_META[rt] || ROUTE_META.imperial_road;
      var wxExtra = 1;
      var wxNote = "";
      if (wx && wx.id) {
        if ((rt === "river_waterway" || rt === "sea_route") && (wx.id === "storm" || wx.id === "sea_fog" || wx.id === "fog")) {
          wxExtra = 1.25;
          wxNote = wx.name + "令水程受阻";
        } else if (rt === "desert_shortcut" && (wx.id === "sandstorm" || wx.id === "scorching")) {
          wxExtra = 1.25;
          wxNote = wx.name + "加剧沙道消耗";
        } else if (rt === "mountain_trail" && (wx.id === "snow" || wx.id === "blizzard" || wx.id === "rain")) {
          wxExtra = 1.15;
          wxNote = wx.name + "致山径湿滑";
        }
      }
      var shichen = Math.max(1, Math.round((baseTrip.totalShichen || 4) * meta.timeMul * wxExtra));
      var silver = Math.max(0, Math.round((baseTrip.silver || 0) * meta.silverMul));
      var rations = Math.max(1, Math.round(Math.max(1, baseTrip.rations || 1) * meta.rationMul * (wxExtra > 1 ? 1.15 : 1)));
      return {
        routeType: rt,
        name: meta.name,
        risk: meta.risk,
        riskCls: meta.riskCls,
        hint: meta.hint,
        wxNote: wxNote,
        trip: Object.assign({}, baseTrip, {
          totalShichen: shichen,
          silver: silver,
          rations: rations,
          routeType: rt
        })
      };
    });
  }

  function removeOverlays() {
    document.querySelectorAll(".te-overlay").forEach(function (el) { el.remove(); });
  }

  function openRouteModal(fromPoi, toPoi, baseTrip, onConfirm) {
    removeOverlays();
    var options = buildRouteOptions(fromPoi, toPoi, baseTrip);
    var s = state();
    var foodQty = window.GameState ? window.GameState.getItemQty(window.GameEvents.FOOD_ID) : 0;
    var wx = window.GameWeather && window.GameWeather.getCurrent ? window.GameWeather.getCurrent() : null;
    var selectedIdx = 0;

    var overlay = document.createElement("div");
    overlay.className = "te-overlay";
    overlay.id = "travelRouteOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "选择赶路行程");

    function render() {
      var cur = options[selectedIdx];
      var canAfford = (s.silver || 0) >= cur.trip.silver;
      var routeCards = options.map(function (opt, idx) {
        var dur = window.GameCalendar ? window.GameCalendar.formatDuration(opt.trip.totalShichen) : (opt.trip.totalShichen + " 时辰");
        return '<button type="button" class="te-route' + (idx === selectedIdx ? ' is-selected' : '') + '" data-route-idx="' + idx + '" data-route-type="' + opt.routeType + '">' +
          '<div class="te-route-name"><span>' + esc(opt.name) + '</span><span class="te-risk ' + opt.riskCls + '">' + esc(opt.risk) + '</span></div>' +
          '<div class="te-route-meta">' +
            '<span>耗时：' + esc(dur) + '</span>' +
            '<span>干粮：' + opt.trip.rations + ' 份</span>' +
            '<span>盘缠：' + opt.trip.silver + ' 两</span>' +
            '<span>路程：' + (baseTrip.li || 0) + ' 里</span>' +
          '</div>' +
          (opt.wxNote ? '<div class="te-route-hint" style="color:#dfb09a">' + esc(opt.wxNote) + '</div>' : '') +
          '<div class="te-route-hint">可能路遇：' + esc(opt.hint) + '</div>' +
        '</button>';
      }).join("");

      overlay.innerHTML =
        '<div class="te-card">' +
          '<div class="te-head">' +
            '<h3 class="te-title">行程选路 · ' + esc((fromPoi && fromPoi.name) || "当前据点") + ' → ' + esc((toPoi && toPoi.name) || "目的地") + '</h3>' +
            '<div class="te-tags">' +
              (wx ? '<span class="te-tag">天色 · ' + esc(wx.name) + '</span>' : '') +
              '<span class="te-tag">现存干粮 ' + foodQty + ' 份</span>' +
            '</div>' +
          '</div>' +
          '<p class="te-sub">不同路线耗费时辰、干粮与风险各异，沿途所遇人事亦随天色、商货与江湖身份变化。</p>' +
          '<div class="te-routes">' + routeCards + '</div>' +
          (!canAfford ? '<p class="te-sub" style="color:#e3afa3">银两不足（需 ' + cur.trip.silver + ' 两，现有 ' + (s.silver || 0) + ' 两），可改选省盘缠的近道。</p>' : '') +
          '<div class="te-actions">' +
            '<button type="button" class="te-btn" data-te-act="cancel">暂缓启程</button>' +
            '<button type="button" class="te-btn is-primary" data-te-act="confirm"' + (canAfford ? '' : ' disabled') + '>按「' + esc(cur.name) + '」启程</button>' +
          '</div>' +
        '</div>';

      overlay.querySelectorAll("[data-route-idx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          selectedIdx = Number(btn.getAttribute("data-route-idx")) || 0;
          render();
        });
      });
      var cancelBtn = overlay.querySelector('[data-te-act="cancel"]');
      if (cancelBtn) cancelBtn.addEventListener("click", function () { overlay.remove(); });
      var okBtn = overlay.querySelector('[data-te-act="confirm"]');
      if (okBtn) okBtn.addEventListener("click", function () {
        var picked = options[selectedIdx];
        overlay.remove();
        if (typeof onConfirm === "function") onConfirm(picked.trip, picked.routeType);
      });
    }

    render();
    document.body.appendChild(overlay);
  }

  function mapSeason(cal) {
    var m = (cal && cal.month) || 1;
    if (m >= 3 && m <= 5) return "spring";
    if (m >= 6 && m <= 8) return "summer";
    if (m >= 9 && m <= 11) return "autumn";
    return "winter";
  }

  function mapPeriod(cal) {
    var sh = (cal && (cal.shichen != null ? cal.shichen : cal.shichenIndex)) || 0;
    if (sh <= 2 || sh >= 11) return "night";
    if (sh <= 4) return "dawn";
    if (sh <= 5) return "morning";
    if (sh <= 7) return "noon";
    if (sh <= 9) return "afternoon";
    return "dusk";
  }

  function buildContext(poi, routeType) {
    var s = state();
    var wx = window.GameWeather && window.GameWeather.getCurrent ? window.GameWeather.getCurrent() : null;
    var cal = s.calendar || {};
    var cargoObj = (s.tradeCargo && typeof s.tradeCargo === "object" && !Array.isArray(s.tradeCargo)) ? s.tradeCargo : {};
    var cargoQty = 0;
    var cargoVal = 0;
    Object.keys(cargoObj).forEach(function (goodId) {
      var entry = cargoObj[goodId];
      var q = typeof entry === "number" ? entry : (entry && Number(entry.qty)) || 0;
      if (q > 0) {
        cargoQty += q;
        var unitCost = (entry && Number(entry.avgCost)) || 20;
        cargoVal += q * unitCost;
      }
    });
    var inv = s.inventory || {};
    if (Array.isArray(inv)) {
      inv.forEach(function (it) {
        if (it && typeof it.id === "string" && it.id.indexOf("trade:") === 0 && Number(it.qty) > 0) {
          cargoQty += Number(it.qty);
          cargoVal += Number(it.qty) * 15;
        }
      });
    } else {
      Object.keys(inv).forEach(function (k) {
        if (k.indexOf("trade:") === 0 && inv[k] > 0) {
          cargoQty += Number(inv[k]);
          cargoVal += Number(inv[k]) * 15;
        }
      });
    }
    var comp = (window.GameState && window.GameState.getComputedStats) ? (window.GameState.getComputedStats() || {}) : {};
    var baseAttrs = s.attrs || {};
    var stats = {
      str: Number(comp.str || baseAttrs.str || 12),
      agi: Number(comp.agi || baseAttrs.agi || 12),
      int: Number(comp.int || baseAttrs.int || 12),
      per: Number(comp.per || baseAttrs.per || 12),
      con: Number(comp.con || baseAttrs.con || 12),
      wil: Number(comp.wil || baseAttrs.wil || 12),
      body: Number(comp.body || baseAttrs.str || 12),
      mind: Number(comp.mind || baseAttrs.int || 12),
      qi: Number(comp.qi || baseAttrs.wil || 12)
    };
    var rel = s.relations || {};
    var swornCount = Array.isArray(rel.sworn) ? rel.sworn.length : 0;
    var hasMaster = !!(rel.master || s.masterId);
    var party = Array.isArray(s.partyIds) ? s.partyIds : (Array.isArray(s.party) ? s.party : []);
    var partySize = Math.max(1, party.length);
    var tier = (window.GameState && window.GameState.realmIndex) ? window.GameState.realmIndex() : 0;
    var period = mapPeriod(cal);
    var karma = Number(s.karma) || 0;
    var bounty = Number(s.bounty) || 0;

    return {
      region: (poi && poi.region_id) || "zone_zhongzhou",
      routeType: routeType || s.lastRouteType || "imperial_road",
      weather: (wx && wx.id) || "clear",
      season: mapSeason(cal),
      period: period,
      isNight: period === "night",
      isHazardousWeather: !!(wx && wx.hazardous),
      tier: tier,
      realmIndex: tier,
      storyStage: Number(s.storyStage) || 0,
      karma: karma,
      bounty: bounty,
      reputation: Number(s.reputation) || 0,
      isWanted: bounty > 0 || karma >= 60,
      sect: s.sect || s.sectId || s.faction || "",
      professions: s.professions || {},
      cargoQty: cargoQty,
      hasCargo: cargoQty > 0,
      cargoValue: cargoVal,
      swornCount: swornCount,
      hasMaster: hasMaster,
      partySize: partySize,
      hasCompanion: partySize > 1,
      silver: Number(s.silver) || 0,
      flags: Object.assign({}, s.travelFlags || {}),
      stats: stats,
      travelCount: Number(s.travelCount) || 0
    };
  }

  function applyOutcome(ev, outcome, poi) {
    var gs = window.GameState;
    if (!gs || !outcome) return [];
    var s = gs.get();
    var deltas = [];

    if (typeof outcome.silver === "number" && outcome.silver !== 0) {
      if (outcome.silver > 0 && gs.addSilver) gs.addSilver(outcome.silver, "赶路事件：" + ev.title);
      else if (outcome.silver < 0) {
        var pay = Math.min(s.silver || 0, Math.abs(outcome.silver));
        if (pay > 0 && gs.spendSilver) gs.spendSilver(pay, "赶路事件：" + ev.title);
      }
      deltas.push({ text: "银两 " + (outcome.silver > 0 ? "+" : "") + outcome.silver + " 两", neg: outcome.silver < 0 });
    }
    if (typeof outcome.ration === "number" && outcome.ration !== 0) {
      var foodId = window.GameEvents ? window.GameEvents.FOOD_ID : "consumable:干粮";
      if (outcome.ration > 0 && gs.addItem) gs.addItem(foodId, outcome.ration);
      else if (outcome.ration < 0 && gs.removeItem) gs.removeItem(foodId, Math.min(gs.getItemQty(foodId), Math.abs(outcome.ration)));
      deltas.push({ text: "干粮 " + (outcome.ration > 0 ? "+" : "") + outcome.ration + " 份", neg: outcome.ration < 0 });
    }
    if (typeof outcome.hpPct === "number" && outcome.hpPct !== 0 && gs.applyHeal) {
      var healVal = Math.round(outcome.hpPct * 100);
      gs.applyHeal({ healOuter: healVal, nonlethal: true });
      deltas.push({ text: "气血 " + (healVal > 0 ? "+" : "") + healVal + "%", neg: healVal < 0 });
    }
    if (typeof outcome.merit === "number" && outcome.merit !== 0 && gs.addMerit) {
      gs.addMerit(outcome.merit, "赶路事件：" + ev.title);
      deltas.push({ text: "善功 " + (outcome.merit > 0 ? "+" : "") + outcome.merit, neg: outcome.merit < 0 });
    }
    if (typeof outcome.practice === "number" && outcome.practice > 0) {
      if (gs.listPracticeTechniques && gs.practiceTechnique) {
        var list = gs.listPracticeTechniques();
        if (list && list.length > 0) gs.practiceTechnique(list[0].id, outcome.practice);
      }
      deltas.push({ text: "修为 +" + outcome.practice, neg: false });
    }
    if (typeof outcome.karma === "number" && outcome.karma !== 0) {
      var curK = Number(gs.get().karma) || 0;
      gs.set({ karma: Math.max(0, Math.min(100, curK + outcome.karma)) });
      deltas.push({ text: "杀业 " + (outcome.karma > 0 ? "+" : "") + outcome.karma, neg: outcome.karma > 0 });
    }
    if (outcome.npcName && typeof outcome.affinity === "number" && outcome.affinity !== 0) {
      if (window.GameRelations && window.GameRelations.adjustAffinityByName) {
        window.GameRelations.adjustAffinityByName(outcome.npcName, outcome.affinity);
      }
      deltas.push({ text: outcome.npcName + "好感 " + (outcome.affinity > 0 ? "+" : "") + outcome.affinity, neg: outcome.affinity < 0 });
    }

    var flags = Object.assign({}, gs.get().travelFlags || {});
    var changedFlags = false;
    (outcome.setFlags || []).forEach(function (f) { flags[f] = true; changedFlags = true; });
    (outcome.clearFlags || []).forEach(function (f) { delete flags[f]; changedFlags = true; });
    if (changedFlags) gs.set({ travelFlags: flags });

    if (window.GameSave && window.GameSave.saveAuto) window.GameSave.saveAuto();

    if (outcome.battle && window.GameRouter && window.GameRouter.go) {
      var b = outcome.battle;
      setTimeout(function () {
        window.GameRouter.go("battle", {
          mode: "campaign",
          encounter: true,
          poiId: poi && poi.id,
          foeName: b.enemyName || "拦路强敌",
          right: { name: b.enemyName || "拦路强敌", realm: gs.get().realm || "蓄气", weaponKind: b.style || "blade", sparScale: 0.9 },
          missionContext: { type: "travel_event", eventId: ev.id, poiId: poi && poi.id }
        });
      }, 150);
    }
    return deltas;
  }

  function presentEventModal(ev, ctx, poi) {
    removeOverlays();
    var overlay = document.createElement("div");
    overlay.className = "te-overlay";
    overlay.id = "travelEventOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", ev.title);

    var routeInfo = ROUTE_META[ctx.routeType] || ROUTE_META.imperial_road;
    var evalReq = (window.EngineCore && window.EngineCore.evaluateOptionRequirement)
      ? window.EngineCore.evaluateOptionRequirement
      : function () { return { available: true, hasCheck: false, chance: 1, reason: "" }; };

    var choicesHtml = (ev.choices || []).map(function (ch, idx) {
      var check = evalReq(ch.req, ctx);
      var metaText = "";
      if (!check.available) {
        metaText = "未满足：" + (check.reason || "条件不足");
      } else if (check.hasCheck && ch.req && ch.req.attr) {
        metaText = (ATTR_LABEL[ch.req.attr] || ch.req.attr) + "检定 · " + Math.round(check.chance * 100) + "%";
      } else if (ch.success && ch.success.battle) {
        metaText = "进入实战";
      } else {
        metaText = "稳妥抉择";
      }
      return '<button type="button" class="te-choice" data-choice-idx="' + idx + '"' + (check.available ? '' : ' disabled') + '>' +
        '<span>' + esc(ch.label) + '</span>' +
        '<span class="te-choice-meta">' + esc(metaText) + '</span>' +
      '</button>';
    }).join("");

    overlay.innerHTML =
      '<div class="te-card">' +
        '<div class="te-head">' +
          '<h3 class="te-title">' + esc(ev.title) + '</h3>' +
          '<div class="te-tags">' +
            '<span class="te-tag">' + esc(routeInfo.name) + '</span>' +
            (ev.chainId ? '<span class="te-tag is-chain">因果链 · 第 ' + (ev.chainStep || 1) + ' 段</span>' : '') +
            (ev.npcName ? '<span class="te-tag">偶遇 · ' + esc(ev.npcName) + '</span>' : '') +
            '<span class="te-tag is-original">同人原创</span>' +
          '</div>' +
        '</div>' +
        '<p class="te-body">' + esc(ev.body) + '</p>' +
        '<div class="te-choices" data-te-stage="choices">' + choicesHtml + '</div>' +
      '</div>';

    overlay.querySelectorAll("[data-choice-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-choice-idx")) || 0;
        var ch = ev.choices[idx];
        var check = evalReq(ch.req, ctx);
        var passed = !check.hasCheck || nextRand() <= check.chance;
        var outcome = (passed || !ch.fail) ? ch.success : ch.fail;
        var deltas = applyOutcome(ev, outcome, poi);
        var stage = overlay.querySelector('[data-te-stage="choices"]');
        if (stage) {
          stage.outerHTML =
            '<div class="te-outcome">' +
              '<p class="te-outcome-text">' + esc(outcome.text) + '</p>' +
              '<div class="te-deltas">' +
                deltas.map(function (d) { return '<span class="te-delta' + (d.neg ? ' is-neg' : '') + '">' + esc(d.text) + '</span>'; }).join("") +
              '</div>' +
            '</div>' +
            '<div class="te-actions"><button type="button" class="te-btn is-primary" data-te-act="close">继续行程</button></div>';
          var closeBtn = overlay.querySelector('[data-te-act="close"]');
          if (closeBtn) closeBtn.addEventListener("click", function () { overlay.remove(); });
        }
      });
    });

    document.body.appendChild(overlay);
  }

  async function maybeTriggerTravelEvent(poi, routeType, fallbackFn) {
    var gs = window.GameState;
    var s = state();
    var step = (Number(s.travelCount) || 0) + 1;
    var cooldowns = Object.assign({}, s.travelCooldowns || {});
    if (gs) gs.set({ travelCount: step, lastRouteType: routeType || "imperial_road" });

    var deck = await loadDeck();
    if (!deck.length) {
      if (typeof fallbackFn === "function") fallbackFn();
      return false;
    }

    var ctx = buildContext(poi, routeType);
    ctx.travelCount = step;

    var picked = null;
    if (window.EngineCore && typeof window.EngineCore.drawEvent === "function") {
      var drawRes = window.EngineCore.drawEvent(deck, ctx, cooldowns, nextRand);
      picked = drawRes && drawRes.event;
      if (drawRes && drawRes.updatedCooldowns) cooldowns = drawRes.updatedCooldowns;
    } else {
      var eligible = deck.filter(function (ev) {
        return ev.region === ctx.region || ev.region === "any";
      });
      if (eligible.length) picked = eligible[Math.floor(nextRand() * eligible.length)];
    }

    var isChainFollow = picked && picked.chainId && (picked.chainStep || 1) >= 2;
    if (picked && (isChainFollow || nextRand() <= 0.78)) {
      var cdSteps = picked.cooldown || 8;
      cooldowns[picked.id] = step + cdSteps;
      if (gs) gs.set({ travelCooldowns: cooldowns });
      presentEventModal(picked, ctx, poi);
      return true;
    }

    if (typeof fallbackFn === "function") fallbackFn();
    return false;
  }

  // 预热加载牌堆
  loadDeck();

  window.GameTravelEvents = {
    loadDeck: loadDeck,
    buildRouteOptions: buildRouteOptions,
    openRouteModal: openRouteModal,
    buildContext: buildContext,
    maybeTriggerTravelEvent: maybeTriggerTravelEvent,
    presentEventModal: presentEventModal
  };
})();
