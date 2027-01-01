/* 游戏模式成就系统：42 项原著与玩法联动成就、金边横幅与成就录面板 */
(function () {
  "use strict";

  var REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
  var TIER_INDEX = { fan: 0, liang: 1, jing: 2, zhen: 3, jue: 4, shen: 5 };
  var SEVERE_WEATHERS = { sandstorm: true, blizzard: true, storm: true };

  var DATA = null;
  var READY = null;
  var checking = false;
  var inited = false;
  var bannerQueue = [];
  var bannerBusy = false;
  var activeCategory = "all";
  var activeStatus = "all";

  function gs() {
    return window.GameState || null;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function defaultBucket() {
    return {
      unlocked: {},
      stats: {
        visitedPois: [],
        severeWeathers: [],
        tradeProfitTotal: 0,
        tradeProfitDeals: 0,
        crossWorldTrades: 0,
        ddzWins: 0,
        ddzStreak: 0,
        ddzBestStreak: 0,
        upsetWins: 0,
        visibleFoeWins: 0,
        curedCurses: 0
      }
    };
  }

  function ensureBucket(st) {
    var base = defaultBucket();
    var cur = (st && st.achievements && typeof st.achievements === "object") ? st.achievements : {};
    var unlocked = (cur.unlocked && typeof cur.unlocked === "object") ? Object.assign({}, cur.unlocked) : {};
    var rawStats = (cur.stats && typeof cur.stats === "object") ? cur.stats : {};
    var stats = Object.assign({}, base.stats, rawStats, {
      visitedPois: Array.isArray(rawStats.visitedPois) ? rawStats.visitedPois.slice() : [],
      severeWeathers: Array.isArray(rawStats.severeWeathers) ? rawStats.severeWeathers.slice() : []
    });
    if (st && st.currentPoiId && stats.visitedPois.indexOf(st.currentPoiId) < 0) {
      stats.visitedPois.push(st.currentPoiId);
    }
    return { unlocked: unlocked, stats: stats };
  }

  function formatNow(st) {
    try {
      if (window.GameCalendar && st && st.calendar) {
        return window.GameCalendar.format(window.GameCalendar.normalize(st.calendar));
      }
    } catch (_) {}
    return "第 " + ((st && st.day) || 1) + " 日";
  }

  function loadData() {
    if (READY) return READY;
    READY = fetch("../data/game_achievements.json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        if (json && Array.isArray(json.achievements)) {
          DATA = json;
          checkAll({ silent: true });
        }
        return DATA;
      })
      .catch(function () { return DATA; });
    return READY;
  }

  function realmIdxOf(name) {
    var i = REALM_ORDER.indexOf(String(name || ""));
    return i >= 0 ? i : 0;
  }

  function highestAffixTierIdx(st) {
    var map = (st && st.itemAffixes && typeof st.itemAffixes === "object") ? st.itemAffixes : {};
    var best = -1;
    Object.keys(map).forEach(function (k) {
      var entry = map[k];
      if (!entry) return;
      var t = entry.highestTier || entry.tier;
      if (t && TIER_INDEX[t] != null && TIER_INDEX[t] > best) best = TIER_INDEX[t];
      var list = Array.isArray(entry.affixes) ? entry.affixes : (Array.isArray(entry) ? entry : []);
      list.forEach(function (a) {
        var at = a && (a.tier || a.tierId);
        if (at && TIER_INDEX[at] != null && TIER_INDEX[at] > best) best = TIER_INDEX[at];
      });
    });
    return best;
  }

  function samsaraClearCount(st) {
    var hist = (st && st.missionHistory && typeof st.missionHistory === "object") ? st.missionHistory : {};
    var count = 0;
    Object.keys(hist).forEach(function (id) {
      var rec = hist[id];
      if (rec && (rec.category === "samsara" || id.indexOf("sw_") === 0)) count += 1;
    });
    return count;
  }

  function evaluateCondition(cond, st, bucket) {
    if (!cond || !st) return { cur: 0, max: 1, met: false };
    var stats = bucket.stats;
    var t = cond.type;
    var cur = 0;
    var max = Number(cond.min) || 1;
    if (t === "xuqi_init") {
      var rIdx = realmIdxOf(st.realm);
      var acu = Array.isArray(st.openedAcupoints) ? st.openedAcupoints.length : 0;
      var wins = Number(st.combatWins) || 0;
      cur = (rIdx >= 1 || acu >= 1 || wins >= 1) ? 1 : 0;
      max = 1;
    } else if (t === "realm_min") {
      cur = realmIdxOf(st.realm);
      max = Number(cond.minIdx) || 1;
    } else if (t === "combat_wins") {
      cur = Math.max(Number(st.combatWins) || 0, Number(st.victories) || 0);
    } else if (t === "ddz_wins") {
      cur = Number(stats.ddzWins) || 0;
    } else if (t === "ddz_streak") {
      cur = Number(stats.ddzBestStreak) || 0;
    } else if (t === "upset_wins") {
      cur = Number(stats.upsetWins) || 0;
    } else if (t === "visited_pois") {
      cur = Array.isArray(stats.visitedPois) ? stats.visitedPois.length : 0;
    } else if (t === "severe_weather") {
      cur = (Array.isArray(stats.severeWeathers) && stats.severeWeathers.indexOf(cond.weatherId) >= 0) ? 1 : 0;
      max = 1;
    } else if (t === "severe_weather_count") {
      cur = Array.isArray(stats.severeWeathers) ? stats.severeWeathers.length : 0;
    } else if (t === "visible_foe_wins") {
      cur = Number(stats.visibleFoeWins) || 0;
    } else if (t === "trade_deals") {
      cur = Number(stats.tradeProfitDeals) || 0;
    } else if (t === "trade_profit") {
      cur = Math.round(Number(stats.tradeProfitTotal) || 0);
    } else if (t === "cross_world_trade") {
      cur = Number(stats.crossWorldTrades) || 0;
    } else if (t === "bag_slots") {
      cur = (window.GameTrade && window.GameTrade.getBagCapacity)
        ? window.GameTrade.getBagCapacity(st)
        : (24 + (Number(st.bagExpansions) || 0) * 4);
    } else if (t === "cured_curse") {
      var listC = Array.isArray(st.curedNegatives) ? st.curedNegatives.length
        : (Array.isArray(st.resolvedNegatives) ? st.resolvedNegatives.length : 0);
      cur = Math.max(listC, Number(stats.curedCurses) || 0);
    } else if (t === "acquired_talents") {
      cur = Array.isArray(st.acquiredTalents) ? st.acquiredTalents.length : 0;
    } else if (t === "affix_tier") {
      var hi = highestAffixTierIdx(st);
      max = 1;
      cur = hi >= (Number(cond.minTierIdx) || 3) ? 1 : 0;
    } else if (t === "party_size") {
      cur = Array.isArray(st.partyIds) ? st.partyIds.length : 1;
    } else if (t === "samsara_clears") {
      cur = samsaraClearCount(st);
    } else if (t === "quest_done_any") {
      var hist = (st.missionHistory && typeof st.missionHistory === "object") ? st.missionHistory : {};
      var ids = Array.isArray(cond.ids) ? cond.ids : [];
      cur = ids.some(function (id) { return !!hist[id]; }) ? 1 : 0;
      max = 1;
    } else if (t === "sect_rank") {
      cur = Number(st.sectRank) || 0;
    }
    return { cur: Math.min(cur, max), max: max, met: cur >= max };
  }

  function formatRewardText(ach) {
    var parts = [];
    if (ach.reward) {
      if (ach.reward.silver) parts.push("银两 +" + ach.reward.silver);
      if (ach.reward.merit) parts.push("善功 +" + ach.reward.merit);
    }
    if (ach.title) parts.push("称号「" + ach.title + "」");
    return parts.join(" · ");
  }

  function ensureBannerHost() {
    var scroll = document.getElementById("gameScroll");
    var parent = (scroll && scroll.open) ? scroll : document.body;
    var host = document.getElementById("achBannerHost");
    if (!host) {
      host = document.createElement("div");
      host.id = "achBannerHost";
      host.className = "ach-banner-host";
      host.setAttribute("aria-live", "polite");
    }
    if (host.parentNode !== parent) parent.appendChild(host);
    return host;
  }

  function pumpBannerQueue() {
    while (bannerQueue.length) {
      var host = ensureBannerHost();
      if (host.children.length >= 3) break;
      var ach = bannerQueue.shift();
      var el = document.createElement("div");
      el.className = "ach-banner";
      el.setAttribute("role", "status");
      el.dataset.achId = ach.id;
      var rew = formatRewardText(ach);
      el.innerHTML =
        '<div class="ach-banner-seal" aria-hidden="true">成就</div>' +
        '<div class="ach-banner-body">' +
          '<div class="ach-banner-kicker">江湖留名 · 成就达成</div>' +
          '<div class="ach-banner-title">' + esc(ach.name) + '</div>' +
          '<div class="ach-banner-sub">' + esc(rew || ach.desc) + '</div>' +
        '</div>';
      host.appendChild(el);
      (function (node) {
        requestAnimationFrame(function () { node.classList.add("is-show"); });
        setTimeout(function () {
          node.classList.remove("is-show");
          node.classList.add("is-leaving");
          setTimeout(function () {
            node.remove();
            pumpBannerQueue();
          }, 260);
        }, 2500);
      })(el);
      if (window.GameAudio && window.GameAudio.play) {
        try { window.GameAudio.play("quest"); } catch (_) {}
      }
    }
  }

  function enqueueBanner(ach) {
    bannerQueue.push(ach);
    pumpBannerQueue();
  }

  function checkAll(opts) {
    if (checking || !DATA || !gs()) return [];
    var st = gs().get();
    if (!st) return [];
    checking = true;
    var newly = [];
    try {
      var bucket = ensureBucket(st);
      var dateText = formatNow(st);
      var bonusSilver = 0;
      var bonusMerit = 0;

      (DATA.achievements || []).forEach(function (ach) {
        if (bucket.unlocked[ach.id]) return;
        var res = evaluateCondition(ach.condition, st, bucket);
        if (res.met) {
          bucket.unlocked[ach.id] = { at: Date.now(), dateText: dateText, claimed: true };
          newly.push(ach);
          if (ach.reward) {
            if (ach.reward.silver) bonusSilver += Number(ach.reward.silver) || 0;
            if (ach.reward.merit) bonusMerit += Number(ach.reward.merit) || 0;
          }
        }
      });

      if (newly.length || !st.achievements) {
        var patch = { achievements: bucket };
        if (bonusSilver > 0) patch.silver = (Number(st.silver) || 0) + bonusSilver;
        if (bonusMerit > 0) patch.merit = (Number(st.merit) || 0) + bonusMerit;
        gs().set(patch);
      }

      if (!(opts && opts.silent)) {
        newly.forEach(enqueueBanner);
      }
    } finally {
      checking = false;
    }
    return newly;
  }

  function updateStats(mutator, opts) {
    if (!gs()) return;
    var st = gs().get();
    if (!st) return;
    var bucket = ensureBucket(st);
    mutator(bucket.stats, st);
    gs().set({ achievements: bucket });
    checkAll(opts);
  }

  function recordTravel(poiId, weatherId) {
    updateStats(function (stats) {
      if (poiId && stats.visitedPois.indexOf(poiId) < 0) {
        stats.visitedPois.push(poiId);
      }
      if (weatherId && SEVERE_WEATHERS[weatherId] && stats.severeWeathers.indexOf(weatherId) < 0) {
        stats.severeWeathers.push(weatherId);
      }
    });
  }

  function recordBattle(info) {
    if (!info) return;
    updateStats(function (stats) {
      var won = info.winner === "left";
      if (info.viaDoudizhu) {
        if (won) {
          stats.ddzWins = (Number(stats.ddzWins) || 0) + 1;
          stats.ddzStreak = (Number(stats.ddzStreak) || 0) + 1;
          if (stats.ddzStreak > (Number(stats.ddzBestStreak) || 0)) {
            stats.ddzBestStreak = stats.ddzStreak;
          }
        } else if (info.winner === "right") {
          stats.ddzStreak = 0;
        }
      }
      if (won && Number(info.rightRealmIdx) > Number(info.leftRealmIdx)) {
        stats.upsetWins = (Number(stats.upsetWins) || 0) + 1;
      }
    });
  }

  function recordVisibleFoeWin() {
    updateStats(function (stats) {
      stats.visibleFoeWins = (Number(stats.visibleFoeWins) || 0) + 1;
    });
  }

  function recordTrade(info) {
    if (!info) return;
    updateStats(function (stats) {
      var profit = Number(info.profit) || 0;
      if (profit > 0) {
        stats.tradeProfitDeals = (Number(stats.tradeProfitDeals) || 0) + 1;
        stats.tradeProfitTotal = Math.round((Number(stats.tradeProfitTotal) || 0) + profit);
      }
      if (info.crossWorld) {
        stats.crossWorldTrades = (Number(stats.crossWorldTrades) || 0) + 1;
      }
    });
  }

  function recordCurseCured() {
    updateStats(function (stats) {
      stats.curedCurses = (Number(stats.curedCurses) || 0) + 1;
    });
  }

  function getProgressSummary() {
    var st = gs() ? gs().get() : null;
    var bucket = ensureBucket(st);
    var list = (DATA && DATA.achievements) ? DATA.achievements : [];
    var unlockedCount = 0;
    var titles = [];
    list.forEach(function (ach) {
      if (bucket.unlocked[ach.id]) {
        unlockedCount += 1;
        if (ach.title) titles.push(ach.title);
      }
    });
    return {
      total: list.length,
      unlocked: unlockedCount,
      pct: list.length ? Math.round((unlockedCount / list.length) * 100) : 0,
      titles: titles,
      bucket: bucket
    };
  }

  function renderPanel(container) {
    if (!container) return;
    if (!DATA) {
      container.innerHTML = '<div class="ach-empty">成就卷宗载入中……</div>';
      loadData().then(function () { renderPanel(container); });
      return;
    }
    var st = gs() ? gs().get() : null;
    var summary = getProgressSummary();
    var bucket = summary.bucket;
    var cats = [{ id: "all", name: "全部" }].concat(DATA.categories || []);
    var filtered = (DATA.achievements || []).filter(function (ach) {
      if (activeCategory !== "all" && ach.category !== activeCategory) return false;
      var isUnlocked = Boolean(bucket.unlocked[ach.id]);
      if (activeStatus === "unlocked" && !isUnlocked) return false;
      if (activeStatus === "locked" && isUnlocked) return false;
      return true;
    });

    var catBtns = cats.map(function (c) {
      return '<button type="button" class="ach-filter-btn' + (activeCategory === c.id ? " is-active" : "") + '" data-ach-cat="' + esc(c.id) + '">' + esc(c.name) + '</button>';
    }).join("");

    var statusBtns = [
      { id: "all", label: "全部状态" },
      { id: "unlocked", label: "已达成" },
      { id: "locked", label: "未达成" }
    ].map(function (sBtn) {
      return '<button type="button" class="ach-filter-btn' + (activeStatus === sBtn.id ? " is-active" : "") + '" data-ach-status="' + esc(sBtn.id) + '">' + esc(sBtn.label) + '</button>';
    }).join("");

    var titleChips = summary.titles.length
      ? '<div class="ach-titles-bar">' + summary.titles.map(function (t) {
          return '<span class="ach-title-chip">' + esc(t) + '</span>';
        }).join("") + '</div>'
      : "";

    var cardsHtml = filtered.length ? filtered.map(function (ach) {
      var rec = bucket.unlocked[ach.id];
      var unlocked = Boolean(rec);
      var ev = evaluateCondition(ach.condition, st, bucket);
      var pct = unlocked ? 100 : (ev.max > 0 ? Math.round((ev.cur / ev.max) * 100) : 0);
      var rew = formatRewardText(ach);
      return (
        '<article class="ach-card' + (unlocked ? " is-unlocked" : "") + '" data-ach-card="' + esc(ach.id) + '">' +
          '<div class="ach-card-head">' +
            '<h4 class="ach-card-name">' + esc(ach.name) + '</h4>' +
            '<span class="ach-card-badge">' + (unlocked ? "已达成" : "未达成") + '</span>' +
          '</div>' +
          '<p class="ach-card-desc">' + esc(ach.desc) + '</p>' +
          '<div class="ach-card-prog-row">' +
            '<div class="ach-progress-track"><div class="ach-progress-fill" style="width:' + pct + '%"></div></div>' +
            '<span>' + (unlocked ? ev.max : ev.cur) + ' / ' + ev.max + '</span>' +
          '</div>' +
          '<div class="ach-card-foot">' +
            '<span class="ach-reward-pill">' + esc(rew || "江湖留名") + '</span>' +
            (unlocked && rec.dateText ? '<span class="ach-date-pill">' + esc(rec.dateText) + '</span>' : '') +
          '</div>' +
        '</article>'
      );
    }).join("") : '<div class="ach-empty">当前筛选条件下暂无成就记录。</div>';

    container.innerHTML =
      '<div class="ach-panel">' +
        '<section class="ach-summary-card">' +
          '<div class="ach-summary-main">' +
            '<h3 class="ach-summary-title">江湖成就录 <span class="ach-summary-count">已达成 ' + summary.unlocked + ' / ' + summary.total + '（' + summary.pct + '%）</span></h3>' +
            '<div class="ach-progress-track"><div class="ach-progress-fill" style="width:' + summary.pct + '%"></div></div>' +
            titleChips +
          '</div>' +
        '</section>' +
        '<div class="ach-filters">' +
          '<div class="ach-filter-group" role="group" aria-label="成就分类">' + catBtns + '</div>' +
          '<div class="ach-filter-group" role="group" aria-label="解锁筛选">' + statusBtns + '</div>' +
        '</div>' +
        '<div class="ach-grid">' + cardsHtml + '</div>' +
      '</div>';

    container.querySelectorAll("[data-ach-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeCategory = btn.dataset.achCat || "all";
        renderPanel(container);
      });
    });
    container.querySelectorAll("[data-ach-status]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeStatus = btn.dataset.achStatus || "all";
        renderPanel(container);
      });
    });
  }

  function init() {
    if (inited) return;
    inited = true;
    loadData();
    var api = gs();
    if (api && api.on) {
      ["change", "merit", "silver", "breakthrough", "quest", "party", "sectContrib", "equip", "inventory"].forEach(function (evt) {
        api.on(evt, function () { checkAll(); });
      });
    }
  }

  window.GameAchievements = {
    init: init,
    ready: loadData,
    checkAll: checkAll,
    recordTravel: recordTravel,
    recordBattle: recordBattle,
    recordVisibleFoeWin: recordVisibleFoeWin,
    recordTrade: recordTrade,
    recordCurseCured: recordCurseCured,
    getProgressSummary: getProgressSummary,
    renderPanel: renderPanel,
    ensureBucket: ensureBucket
  };
})();
