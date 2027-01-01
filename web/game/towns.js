// @ts-check
/**
 * Capability Layer: GameTowns (3-tier settlement & wild content rules)
 * Architecture rules: ZERO DOM access, ZERO Vendor calls, ZERO presentation calls, deterministic only.
 */
(function (rootScope) {
  "use strict";

  var DATA = null;
  var READY_PROMISE = null;

  function loadData(obj) {
    DATA = obj || null;
    return DATA;
  }

  function ensureLoaded() {
    if (DATA) return Promise.resolve(DATA);
    if (READY_PROMISE) return READY_PROMISE;
    if (typeof fetch !== "function") return Promise.resolve(null);
    READY_PROMISE = fetch("../data/game_towns.json")
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (json) {
        DATA = json;
        return DATA;
      })
      .catch(function (err) {
        READY_PROMISE = null;
        if (typeof console !== "undefined" && console.warn) {
          console.warn("[GameTowns] failed to load game_towns.json:", err);
        }
        return null;
      });
    return READY_PROMISE;
  }

  function isLoaded() {
    return Boolean(DATA && DATA.towns);
  }

  function getData() {
    return DATA;
  }

  function getRawTown(poiId) {
    if (!DATA || !DATA.towns || !poiId) return null;
    return DATA.towns[poiId] || null;
  }

  function interpolate(text, town) {
    return String(text || "")
      .replace(/\{poiName\}/g, town.name || "此地")
      .replace(/\{faction\}/g, town.faction || "本地江湖");
  }

  function getDayKey(state) {
    if (!state) return "d1";
    if (state.calendar && rootScope && rootScope.GameCalendar && rootScope.GameCalendar.dayNumber) {
      return "d" + Math.max(1, Number(rootScope.GameCalendar.dayNumber(state.calendar)) || 1);
    }
    return "d" + Math.max(1, Math.floor((Number(state.timeShichen) || 0) / 12) + 1);
  }

  function getLivingAnchors(poiId) {
    var raw = getRawTown(poiId);
    if (!raw || raw.tier !== "town_page") return [];
    var tpl = (DATA.anchorTemplates || {})[raw.anchorStyle || raw.townType || "city"] || [];
    return tpl.map(function (a) {
      return {
        id: raw.id + "_" + a.kind,
        kind: a.kind,
        tag: a.tag,
        name: a.name,
        hint: a.hint,
        u: a.u,
        v: a.v
      };
    });
  }

  function getResolvedEvents(poiId, state) {
    var raw = getRawTown(poiId);
    if (!raw || !Array.isArray(raw.eventIds)) return [];
    var templates = DATA.eventTemplates || {};
    var doneMap = (state && state.townEventsDone) || {};
    var dayKey = getDayKey(state);
    var out = [];
    for (var i = 0; i < raw.eventIds.length; i++) {
      var eid = raw.eventIds[i];
      var tpl = templates[eid];
      if (!tpl) continue;
      var fullId = raw.id + ":" + eid;
      out.push({
        id: eid,
        fullId: fullId,
        title: interpolate(tpl.title, raw),
        kind: tpl.kind || "encounter",
        tag: tpl.tag || "同人原创",
        isOriginal: Boolean(tpl.isOriginal),
        desc: interpolate(tpl.desc, raw),
        doneToday: Boolean(doneMap[dayKey + ":" + fullId]),
        choices: (tpl.choices || []).map(function (c, idx) {
          return {
            index: idx,
            label: interpolate(c.label, raw),
            hint: c.hint || "",
            effect: c.effect || {},
            resultText: interpolate(c.resultText, raw)
          };
        })
      });
    }
    return out;
  }

  function getResidents(poiId) {
    var raw = getRawTown(poiId);
    if (!raw || !Array.isArray(raw.residents)) return [];
    var origMap = DATA.originalNpcs || {};
    return raw.residents.map(function (r) {
      if (r.kind === "original") {
        var profile = origMap[r.npcId] || {};
        return {
          kind: "original",
          npcId: r.npcId,
          name: r.name,
          title: r.title || profile.title || "江湖客",
          realm: r.realm || profile.realm || "",
          faction: profile.faction || raw.faction || "江湖",
          personality: profile.personality || "",
          line: r.line,
          lines: profile.lines || [r.line],
          isOriginal: true,
          tag: r.tag || "同人原创"
        };
      }
      return {
        kind: "canon",
        charId: r.charId,
        name: r.name,
        title: r.title || raw.faction || "江湖人物",
        realm: r.realm || "",
        line: r.line,
        isOriginal: false,
        tag: "原著人物"
      };
    });
  }

  function getLocalGoods(poiId, tradeData) {
    var raw = getRawTown(poiId);
    if (!raw || !raw.specialty) return null;
    var goods = (tradeData && tradeData.goods) || [];
    var byId = {};
    for (var i = 0; i < goods.length; i++) byId[goods[i].id] = goods[i];
    function mapIds(ids) {
      return (ids || []).map(function (id) {
        var g = byId[id];
        return g ? { id: g.id, name: g.name, basePrice: g.basePrice, rarity: g.rarity || "普通" }
                 : { id: id, name: id, basePrice: 0, rarity: "普通" };
      });
    }
    return {
      buyLow: mapIds(raw.specialty.buyLow),
      sellHigh: mapIds(raw.specialty.sellHigh),
      priceBias: raw.specialty.priceBias || 1,
      note: raw.specialty.note || ""
    };
  }

  function getTown(poiId, state) {
    var raw = getRawTown(poiId);
    if (!raw) return null;
    var arch = (DATA.archetypes || {})[raw.townType] || { id: raw.townType, label: raw.townType, tier: raw.tier, desc: "" };
    return {
      id: raw.id,
      name: raw.name,
      tier: raw.tier,
      townType: raw.townType,
      archetype: arch,
      regionId: raw.regionId || "",
      regionName: raw.regionName || "",
      plane: raw.plane || "real",
      faction: raw.faction || "",
      hasCustomL2: Boolean(raw.hasCustomL2),
      subtitle: raw.subtitle || "",
      backdrop: raw.backdrop || null,
      specialty: raw.specialty || null,
      rumors: Array.isArray(raw.rumors) ? raw.rumors.slice() : [],
      residents: getResidents(poiId),
      livingAnchors: getLivingAnchors(poiId),
      events: getResolvedEvents(poiId, state)
    };
  }

  function getTier(poiId) {
    var raw = getRawTown(poiId);
    return raw ? raw.tier : null;
  }

  function hasTownPage(poiId) {
    return getTier(poiId) === "town_page";
  }

  function resolveEventChoice(poiId, eventId, choiceIdx, stateApi) {
    var state = stateApi && stateApi.get ? stateApi.get() : null;
    if (!state) return { ok: false, reason: "状态未就绪" };
    var events = getResolvedEvents(poiId, state);
    var evt = null;
    for (var i = 0; i < events.length; i++) {
      if (events[i].id === eventId) { evt = events[i]; break; }
    }
    if (!evt) return { ok: false, reason: "未找到该据点事件" };
    if (evt.doneToday) return { ok: false, reason: "今日已处理过此事，明日再来看看。" };
    var choice = evt.choices[choiceIdx];
    if (!choice) return { ok: false, reason: "无效选项" };

    var eff = choice.effect || {};
    var curSilver = Number(state.silver) || 0;
    if (eff.silver && eff.silver < 0 && curSilver + eff.silver < 0) {
      return { ok: false, reason: "随身银两不足（需 " + Math.abs(eff.silver) + " 两）" };
    }

    var patch = {};
    var summary = [];
    if (eff.silver) {
      patch.silver = Math.max(0, curSilver + eff.silver);
      summary.push("银两 " + (eff.silver > 0 ? "+" : "") + eff.silver);
    }
    if (eff.merit) {
      patch.merit = Math.max(0, (Number(state.merit) || 0) + eff.merit);
      summary.push("善功 +" + eff.merit);
    }
    if (eff.rations) {
      var curRat = Number(state.rations) || 0;
      var maxRat = Number(state.maxRations) || 30;
      patch.rations = Math.min(maxRat, Math.max(0, curRat + eff.rations));
      summary.push("干粮 +" + eff.rations);
    }
    if (eff.hpDelta) {
      var curHp = Number(state.hp) || 1;
      var maxHp = Number(state.maxHp) || 100;
      patch.hp = Math.min(maxHp, Math.max(1, curHp + eff.hpDelta));
      summary.push("气血 " + (eff.hpDelta > 0 ? "+" : "") + eff.hpDelta);
    }

    var doneMap = Object.assign({}, state.townEventsDone || {});
    var dayKey = getDayKey(state);
    doneMap[dayKey + ":" + evt.fullId] = true;
    patch.townEventsDone = doneMap;

    if (stateApi.set) stateApi.set(patch);
    if (stateApi.addLog) {
      stateApi.addLog("【" + evt.title + "】" + choice.resultText + (summary.length ? "（" + summary.join(" · ") + "）" : ""));
    }

    return {
      ok: true,
      title: evt.title,
      resultText: choice.resultText,
      summary: summary
    };
  }

  function getStats() {
    return (DATA && DATA.meta) || null;
  }

  var api = {
    loadData: loadData,
    ensureLoaded: ensureLoaded,
    isLoaded: isLoaded,
    getData: getData,
    getTown: getTown,
    getTier: getTier,
    hasTownPage: hasTownPage,
    getLivingAnchors: getLivingAnchors,
    getResolvedEvents: getResolvedEvents,
    getResidents: getResidents,
    getLocalGoods: getLocalGoods,
    resolveEventChoice: resolveEventChoice,
    getStats: getStats
  };

  if (rootScope) rootScope.GameTowns = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

