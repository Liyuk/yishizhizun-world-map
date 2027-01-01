(function () {
  "use strict";

  var DATA = null;
  var activeCategory = "all";
  /** @type {Record<string, string[]>} */
  var selectedUnitsByTask = {};

  /**
   * Readable, editable AI auto-dispatch strategy configuration.
   * Pick highest success-rate tasks >= minRate, collecting vault & completed rewards first.
   */
  var AUTO_STRATEGY = {
    name: "稳健高胜率优先",
    minRate: 0.60,
    autoCollectVault: true,
    autoCollectCompleted: true
  };

  function loadSync() {
    if (DATA) return DATA;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", "../data/game_dispatch.json", false);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        DATA = JSON.parse(xhr.responseText);
      }
    } catch (_) {
      DATA = null;
    }
    if (!DATA) {
      DATA = {
        config: { maxSquadSize: 3, injuryDays: 3, autoMinRate: 0.60 },
        categories: [{ id: "all", label: "全部" }],
        tasks: []
      };
    }
    return DATA;
  }

  function gs() { return window.GameState; }
  function st() { return gs() ? gs().get() : null; }
  function hud() { return window.GameHUD; }
  function townApi() { return window.GameTown; }
  function esc(v) { return hud() && hud().escapeHtml ? hud().escapeHtml(v) : String(v == null ? "" : v); }

  function currentDay() {
    var s = st();
    if (!s) return 1;
    if (window.GameCalendar && window.GameCalendar.dayNumber && s.calendar) {
      return Math.max(1, window.GameCalendar.dayNumber(s.calendar));
    }
    return Math.max(1, Math.floor((Number(s.timeShichen) || 0) / 12) + 1);
  }

  function defaultDispatchState() {
    return {
      active: [],
      completed: [],
      history: [],
      autoManage: false,
      injuredUntil: {},
      seed: 1,
      totalCompleted: 0,
      totalSilver: 0,
      totalMerit: 0
    };
  }

  function ensureDispatchState() {
    var s = st();
    if (!s) return defaultDispatchState();
    var d = s.dispatch && typeof s.dispatch === "object" ? Object.assign(defaultDispatchState(), s.dispatch) : defaultDispatchState();
    if (!Array.isArray(d.active)) d.active = [];
    if (!Array.isArray(d.completed)) d.completed = [];
    if (!Array.isArray(d.history)) d.history = [];
    if (!d.injuredUntil || typeof d.injuredUntil !== "object") d.injuredUntil = {};
    if (!s.dispatch) gs().set({ dispatch: d });
    return d;
  }

  function saveDispatchState(next) {
    if (!gs()) return;
    gs().set({ dispatch: next });
  }

  function tierCeiling() {
    var s = st();
    var stage = Number(s && s.storyStage) || 1;
    return Math.min(6, Math.max(1, Math.floor(stage)));
  }

  function realmLabel(tier) {
    var order = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];
    return order[Math.max(0, Math.min(order.length - 1, Math.floor(Number(tier) || 0)))];
  }

  function getBlockedNames() {
    var rel = window.GameRelations && window.GameRelations.cfg;
    var list = (rel && Array.isArray(rel.blockedNames)) ? rel.blockedNames : [];
    var set = {};
    list.forEach(function (n) { set[n] = true; });
    return set;
  }

  function listUnits() {
    var s = st();
    var d = ensureDispatchState();
    var t = townApi() ? townApi().ensureTownState() : { owned: false, residents: [] };
    var day = currentDay();
    var ceil = tierCeiling();
    var blocked = getBlockedNames();
    var wiki = (window.WIKI_DATA && window.WIKI_DATA.characters) || [];
    var findChar = function (id) { return wiki.find(function (c) { return c.id === id; }); };

    var busySet = {};
    (d.active || []).forEach(function (a) {
      (a.unitIds || []).forEach(function (uid) { busySet[uid] = true; });
    });

    var partySet = {};
    (s && Array.isArray(s.partyIds) ? s.partyIds : []).forEach(function (id) { partySet[id] = true; });

    var pool = [];
    var seen = {};

    function addUnit(id, name, tier, tags, source) {
      if (!id || seen[id] || blocked[name]) return;
      seen[id] = true;
      var injUntil = Number(d.injuredUntil && d.injuredUntil[id]) || 0;
      pool.push({
        id: id,
        name: name,
        tier: Math.max(0, Math.min(ceil, Math.floor(Number(tier) || 0))),
        tags: Array.isArray(tags) ? tags : ["martial"],
        source: source,
        busy: Boolean(busySet[id]),
        injuredUntilDay: injUntil,
        available: !busySet[id] && injUntil <= day
      });
    }

    // 1. Out-of-party companions
    Object.keys((s && s.companions) || {}).forEach(function (cid) {
      if (partySet[cid]) return;
      var ch = findChar(cid);
      if (!ch) return;
      addUnit(cid, ch.name, 1, ["martial", "escort"], "队外同伴");
    });

    // 2. Inn residents
    (t.residents || []).forEach(function (cid) {
      if (partySet[cid]) return;
      var ch = findChar(cid);
      if (!ch) return;
      var tags = ["martial"];
      if (/少林|佛/.test(ch.faction || "")) tags.push("buddhist");
      else if (/道|玉虚/.test(ch.faction || "")) tags.push("daoist");
      else tags.push("escort");
      addUnit(cid, ch.name, 1, tags, "客舍客卿");
    });

    // 3. Baseline town retainers (always available once town is founded so dispatch works immediately)
    if (t.owned) {
      addUnit("retainer_guard", "镇中护院 · 赵铁柱", Math.min(ceil, 1), ["martial", "escort", "constable"], "镇中护院");
      addUnit("retainer_steward", "镇中账房 · 沈青书", Math.min(ceil, 1), ["merchant", "scholar", "herbal"], "镇中账房");
      if ((Number(t.buildings && t.buildings.escort) || 0) >= 1) {
        addUnit("retainer_escort", "镖局趟子手 · 周安", Math.min(ceil, 1), ["escort", "merchant"], "镖局伙计");
      }
    }

    return pool;
  }

  function modifiersFor(task) {
    var t = townApi() ? townApi().ensureTownState() : null;
    if (!t || !t.owned) return { facilityBonus: 0, siteBonus: 0, professionBonus: 0, rewardMultiplier: 1.0 };
    var getLv = function (bid) {
      var lv = Number(t.buildings && t.buildings[bid]) || 0;
      var def = townApi().getBuildingDef(bid);
      return lv > 0 && def && def.levels[lv - 1] ? def.levels[lv - 1] : null;
    };
    var trainL = getLv("training");
    var escortL = getLv("escort");
    var site = townApi().getSite(t.siteId);
    var facilityBonus = trainL ? (Number(trainL.rateBonus) || 0) : 0;
    var siteBonus = 0;
    var professionBonus = 0;
    var rewardMultiplier = 1.0;

    if (task.category === "trade" || task.category === "commission") {
      if (escortL) {
        facilityBonus += Number(escortL.tradeRateBonus) || 0;
        rewardMultiplier += Number(escortL.tradeRewardBonus) || 0;
      }
    }
    if (site && site.perks) {
      if (task.category === "trade") rewardMultiplier += Number(site.perks.tradeRewardBonus) || 0;
      if (task.category === "samsara") siteBonus += Number(site.perks.samsaraRateBonus) || 0;
      if (task.category === "explore") rewardMultiplier += Number(site.perks.exploreRewardBonus) || 0;
    }

    // Profession synergy from taiko_systems
    if (window.GameTaiko && window.GameTaiko.getProfessionRank) {
      if (task.category === "trade" && window.GameTaiko.getProfessionRank("merchant") > 0) {
        professionBonus += 0.05;
        rewardMultiplier += 0.08;
      }
      if ((task.category === "trade" || task.category === "commission") && window.GameTaiko.getProfessionRank("escort") > 0) {
        professionBonus += 0.05;
      }
      if (task.category === "commission" && window.GameTaiko.getProfessionRank("constable") > 0) {
        professionBonus += 0.06;
      }
    }

    // Weather / market volatility for trade dispatches (bounded)
    if (task.category === "trade" && st() && st().weather && st().weather.current) {
      var wKind = String(st().weather.current.kind || st().weather.current.id || "");
      if (/storm|rain|snow|暴/.test(wKind)) {
        rewardMultiplier = Math.max(0.8, rewardMultiplier - 0.12);
      }
    }

    return {
      facilityBonus: facilityBonus,
      siteBonus: siteBonus,
      professionBonus: professionBonus,
      rewardMultiplier: rewardMultiplier
    };
  }

  function calcRate(task, squad) {
    var mods = modifiersFor(task);
    if (window.EngineCore && window.EngineCore.dispatch && window.EngineCore.dispatch.calculateSuccessRate) {
      return window.EngineCore.dispatch.calculateSuccessRate(task, squad, mods);
    }
    return { rate: 0.65, pct: 65, breakdown: {} };
  }

  function sendDispatch(taskId, unitIds) {
    var t = townApi() ? townApi().ensureTownState() : null;
    if (!t || !t.owned) return { ok: false, message: "尚未置办镇业。" };
    var cfg = loadSync();
    var task = (cfg.tasks || []).find(function (x) { return x.id === taskId; });
    if (!task) return { ok: false, message: "未找到该派遣任务。" };
    if (task.requireBuilding && (Number(t.buildings[task.requireBuilding]) || 0) < 1) {
      var bDef = townApi().getBuildingDef(task.requireBuilding);
      return { ok: false, message: "须先兴建「" + (bDef ? bDef.name : task.requireBuilding) + "」1 级。" };
    }
    var d = ensureDispatchState();
    var lvInfo = townApi().computeTownLevelRow(t);
    if (d.active.length >= lvInfo.row.maxDispatches) {
      return { ok: false, message: "同时派遣队列已满（当前上限 " + lvInfo.row.maxDispatches + " 支）。" };
    }
    var ids = Array.isArray(unitIds) ? Array.from(new Set(unitIds)) : [];
    var minU = Math.max(1, Number(task.minUnits) || 1);
    var maxU = Math.min(3, Number(task.maxUnits) || 3);
    if (ids.length < minU || ids.length > maxU) {
      return { ok: false, message: "须选派 " + minU + " 至 " + maxU + " 名人手。" };
    }
    var units = listUnits();
    var squad = [];
    for (var i = 0; i < ids.length; i += 1) {
      var u = units.find(function (x) { return x.id === ids[i]; });
      if (!u || !u.available) return { ok: false, message: "所选人手中有忙碌或养伤者。" };
      squad.push(u);
    }
    var calc = calcRate(task, squad);
    var postLv = Number(t.buildings.post) || 0;
    var dur = postLv >= 2 && Number(task.durationDays) >= 4 ? Number(task.durationDays) - 1 : Number(task.durationDays);
    var day = currentDay();
    var rec = {
      instanceId: "disp_" + day + "_" + (d.totalCompleted + d.active.length + 1),
      taskId: task.id,
      category: task.category,
      title: task.title,
      unitIds: ids,
      unitNames: squad.map(function (x) { return x.name; }),
      startDay: day,
      endDay: day + Math.max(1, dur),
      rate: calc.rate
    };
    d.active.push(rec);
    saveDispatchState(d);
    delete selectedUnitsByTask[taskId];
    if (hud() && hud().toast) hud().toast("已派遣小队执行「" + task.title + "」（预计 " + dur + " 日，胜率 " + calc.pct + "%）。");
    return { ok: true, record: rec, ratePct: calc.pct };
  }

  function collectCompleted() {
    var d = ensureDispatchState();
    var t = townApi() ? townApi().ensureTownState() : null;
    if (!d.completed.length) return { ok: false, message: "暂无已完成的派遣回报。" };
    var sumSilver = 0;
    var sumMerit = 0;
    var sumHerbs = 0;
    var sumMats = 0;
    var count = d.completed.length;
    d.completed.forEach(function (entry) {
      var r = entry.rewards || {};
      sumSilver += Number(r.silver) || 0;
      sumMerit += Number(r.merit) || 0;
      sumHerbs += Number(r.herbs) || 0;
      sumMats += Number(r.materials) || 0;
    });
    d.completed = [];
    d.totalCompleted = (Number(d.totalCompleted) || 0) + count;
    d.totalSilver = (Number(d.totalSilver) || 0) + sumSilver;
    d.totalMerit = (Number(d.totalMerit) || 0) + sumMerit;
    saveDispatchState(d);

    if (sumSilver > 0) gs().addSilver(sumSilver, "派遣回报");
    if (sumMerit > 0) gs().addMerit(sumMerit, "派遣善功");
    if (t && t.owned) {
      var caps = townApi().computeVaultCaps(t);
      t.vault.herbs = Math.min(caps.herbs, (Number(t.vault.herbs) || 0) + sumHerbs);
      t.vault.materials = Math.min(caps.materials, (Number(t.vault.materials) || 0) + sumMats);
      gs().set({ town: t });
    }
    var parts = [];
    if (sumSilver > 0) parts.push("银两 +" + sumSilver);
    if (sumMerit > 0) parts.push("善功 +" + sumMerit);
    if (sumMats > 0) parts.push("锻材 +" + sumMats);
    if (sumHerbs > 0) parts.push("草药 +" + sumHerbs);
    if (hud() && hud().toast) hud().toast("收取 " + count + " 份派遣回报：" + (parts.join("、") || "已归档"));
    return { ok: true, count: count, silver: sumSilver, merit: sumMerit, herbs: sumHerbs, materials: sumMats };
  }

  function stepDay(simDay, townState) {
    var d = ensureDispatchState();
    var cfg = loadSync();
    var units = listUnits();
    var eng = window.EngineCore && window.EngineCore.dispatch;
    var rng = window.EngineCore && window.EngineCore.createRng
      ? window.EngineCore.createRng("disp:" + simDay + ":" + (d.seed || 1))
      : { next: Math.random };

    var newlyDone = [];
    if (eng && eng.stepDispatches) {
      var stepped = eng.stepDispatches(d.active || [], simDay, rng, function (rec) {
        var task = (cfg.tasks || []).find(function (x) { return x.id === rec.taskId; }) || cfg.tasks[0];
        var squad = (rec.unitIds || []).map(function (uid) {
          return units.find(function (u) { return u.id === uid; }) || { id: uid, tier: 0, tags: [] };
        });
        return { task: task, squad: squad, modifiers: modifiersFor(task) };
      });
      d.active = stepped.remaining;
      stepped.completed.forEach(function (item) {
        var entry = {
          instanceId: item.record.instanceId,
          taskId: item.record.taskId,
          title: item.record.title,
          category: item.record.category,
          completedDay: simDay,
          outcome: item.result.outcome,
          rewards: item.result.rewards,
          injuredIds: item.result.injuredIds || []
        };
        d.completed.push(entry);
        d.history.unshift(entry);
        if (d.history.length > 30) d.history.length = 30;
        newlyDone.push(entry);
        var herbLv = Number(townState && townState.buildings && townState.buildings.herbary) || 0;
        var injDays = Math.max(1, ((cfg.config && cfg.config.injuryDays) || 3) - (herbLv >= 3 ? 1 : 0));
        (entry.injuredIds || []).forEach(function (uid) {
          d.injuredUntil[uid] = simDay + injDays;
        });
      });
    }
    saveDispatchState(d);

    if (newlyDone.length && !d.autoManage && hud() && hud().toast) {
      hud().toast("飞鸽传书：" + newlyDone.length + " 支派遣小队已归返，可于卷册「置业派遣」收取。");
    }

    // AI Auto-manage routine
    if (d.autoManage && townState && townState.owned) {
      if (AUTO_STRATEGY.autoCollectCompleted && d.completed.length > 0) {
        collectCompleted();
      }
      if (AUTO_STRATEGY.autoCollectVault && townApi()) {
        var v = townState.vault || {};
        if ((v.silver || 0) > 0 || (v.merit || 0) > 0 || (v.herbs || 0) > 0) {
          townApi().collectVault();
        }
      }
      var freshD = ensureDispatchState();
      var lvInfo = townApi().computeTownLevelRow(townState);
      var availTasks = (cfg.tasks || []).filter(function (task) {
        return !task.requireBuilding || (Number(townState.buildings[task.requireBuilding]) || 0) >= 1;
      });
      var idleUnits = listUnits().filter(function (u) { return u.available; });
      if (eng && eng.pickAutoDispatchPlan) {
        var plan = eng.pickAutoDispatchPlan(availTasks, idleUnits, lvInfo.row.maxDispatches, freshD.active.length, {
          minRate: AUTO_STRATEGY.minRate,
          getModifiers: modifiersFor
        });
        plan.forEach(function (p) { sendDispatch(p.taskId, p.unitIds); });
      }
    }
  }

  function isAutoManage() {
    return Boolean(ensureDispatchState().autoManage);
  }

  function toggleAutoManage() {
    var d = ensureDispatchState();
    d.autoManage = !d.autoManage;
    saveDispatchState(d);
    if (hud() && hud().toast) {
      hud().toast(d.autoManage ? "AI 托管已开启：每日自动收取并按高胜率策略补派小队。" : "AI 托管已关闭。");
    }
    // If turned on and there are free slots right now, immediately dispatch once
    if (d.autoManage && townApi()) {
      var t = townApi().ensureTownState();
      if (t.owned) {
        var cfg = loadSync();
        var lvInfo = townApi().computeTownLevelRow(t);
        var availTasks = (cfg.tasks || []).filter(function (task) {
          return !task.requireBuilding || (Number(t.buildings[task.requireBuilding]) || 0) >= 1;
        });
        var idleUnits = listUnits().filter(function (u) { return u.available; });
        if (window.EngineCore && window.EngineCore.dispatch && window.EngineCore.dispatch.pickAutoDispatchPlan) {
          var plan = window.EngineCore.dispatch.pickAutoDispatchPlan(availTasks, idleUnits, lvInfo.row.maxDispatches, d.active.length, {
            minRate: AUTO_STRATEGY.minRate,
            getModifiers: modifiersFor
          });
          plan.forEach(function (p) { sendDispatch(p.taskId, p.unitIds); });
        }
      }
    }
    return d.autoManage;
  }

  function outcomeLabel(o) {
    return { great: "大成", success: "成功", fail: "失利", injured: "重伤归返" }[o] || o;
  }

  function renderPanel(shell, rerender) {
    var cfg = loadSync();
    var d = ensureDispatchState();
    var t = townApi() ? townApi().ensureTownState() : { owned: false, buildings: {} };
    var lvInfo = townApi().computeTownLevelRow(t);
    var units = listUnits();
    var day = currentDay();

    // Summary header
    var head = document.createElement("div");
    head.className = "town-banner";
    head.innerHTML =
      '<div>' +
        '<h3 class="town-banner-title">职业大厅 · 派遣面板 <span class="town-tag">队列 ' + d.active.length + ' / ' + lvInfo.row.maxDispatches + '</span></h3>' +
        '<p class="town-sub">可用人手 ' + units.filter(function (u) { return u.available; }).length + ' / ' + units.length + ' 人 · 当前托管策略：' + esc(AUTO_STRATEGY.name) + '（胜率阈值 ≥ ' + Math.round(AUTO_STRATEGY.minRate * 100) + '%）</p>' +
      '</div>';

    if (d.completed.length > 0) {
      var colBtn = document.createElement("button");
      colBtn.type = "button";
      colBtn.className = "town-pill-btn is-primary";
      colBtn.setAttribute("data-dispatch-collect", "1");
      colBtn.textContent = "一键收取 " + d.completed.length + " 份回报";
      colBtn.addEventListener("click", function () {
        collectCompleted();
        if (rerender) rerender();
      });
      head.appendChild(colBtn);
    }
    shell.appendChild(head);

    // Completed queue
    if (d.completed.length > 0) {
      d.completed.forEach(function (item) {
        var row = document.createElement("div");
        row.className = "disp-queue-item";
        var r = item.rewards || {};
        row.innerHTML =
          '<div><strong>' + esc(item.title) + '</strong> · <span class="town-tag ' + (item.outcome === "great" || item.outcome === "success" ? "is-jade" : "is-warn") + '">' + esc(outcomeLabel(item.outcome)) + '</span></div>' +
          '<div class="town-sub">银两 +' + (r.silver || 0) + ' · 善功 +' + (r.merit || 0) + (r.materials ? " · 锻材 +" + r.materials : "") + (r.herbs ? " · 草药 +" + r.herbs : "") + '</div>';
        shell.appendChild(row);
      });
    }

    // Active queue
    if (d.active.length > 0) {
      d.active.forEach(function (rec) {
        var leftDays = Math.max(0, Number(rec.endDay) - day);
        var row = document.createElement("div");
        row.className = "disp-queue-item";
        row.innerHTML =
          '<div><strong>[进行中] ' + esc(rec.title) + '</strong> · ' + esc((rec.unitNames || rec.unitIds || []).join("、")) + '</div>' +
          '<div class="town-sub">预计余 ' + leftDays + ' 日 · 胜率 ' + Math.round((Number(rec.rate) || 0) * 100) + '%</div>';
        shell.appendChild(row);
      });
    }

    // Category filter pills
    var catBar = document.createElement("div");
    catBar.className = "town-subnav-tabs";
    (cfg.categories || []).forEach(function (cat) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "town-pill-btn" + (activeCategory === cat.id ? " is-active" : "");
      b.textContent = cat.label;
      b.addEventListener("click", function () {
        activeCategory = cat.id;
        if (rerender) rerender();
      });
      catBar.appendChild(b);
    });
    shell.appendChild(catBar);

    // Task cards
    var grid = document.createElement("div");
    grid.className = "town-grid";
    var tasks = (cfg.tasks || []).filter(function (task) {
      return activeCategory === "all" || task.category === activeCategory;
    });

    tasks.forEach(function (task) {
      var locked = Boolean(task.requireBuilding && (Number(t.buildings && t.buildings[task.requireBuilding]) || 0) < 1);
      var pickedIds = selectedUnitsByTask[task.id] || [];
      // Filter out units that became busy/injured
      pickedIds = pickedIds.filter(function (uid) {
        var u = units.find(function (x) { return x.id === uid; });
        return u && u.available;
      });
      selectedUnitsByTask[task.id] = pickedIds;
      var squad = pickedIds.map(function (uid) { return units.find(function (x) { return x.id === uid; }); }).filter(Boolean);
      var calc = squad.length ? calcRate(task, squad) : null;
      var r = task.rewards || {};

      var card = document.createElement("article");
      card.className = "town-card" + (locked ? " is-locked" : "");
      card.setAttribute("data-dispatch-task", task.id);
      card.innerHTML =
        '<div class="town-card-head">' +
          '<h4 class="town-card-title">' + esc(task.title) + '</h4>' +
          '<span class="town-tag">' + task.durationDays + ' 日 · 荐 ' + esc(realmLabel(task.recommendedTier)) + '</span>' +
        '</div>' +
        '<p class="town-card-meta">' + esc(task.desc) + '</p>' +
        '<p class="town-card-meta">回报：银两 ' + (r.silver || 0) + ' · 善功 ' + (r.merit || 0) + (r.materials ? " · 锻材 " + r.materials : "") + (r.herbs ? " · 草药 " + r.herbs : "") + '</p>';

      if (locked) {
        var bDef = townApi().getBuildingDef(task.requireBuilding);
        var lk = document.createElement("p");
        lk.className = "town-card-meta";
        lk.innerHTML = '<span class="town-tag is-warn">需兴建「' + esc(bDef ? bDef.name : task.requireBuilding) + '」1 级</span>';
        card.appendChild(lk);
      } else {
        var unitRow = document.createElement("div");
        unitRow.className = "disp-unit-list";
        units.forEach(function (u) {
          var isPicked = pickedIds.indexOf(u.id) >= 0;
          var chip = document.createElement("button");
          chip.type = "button";
          chip.className = "disp-unit-chip" + (isPicked ? " is-picked" : "");
          chip.disabled = !u.available && !isPicked;
          var statusText = u.busy ? " [遣出]" : (u.injuredUntilDay > day ? " [养伤]" : "");
          chip.textContent = u.name + "·" + realmLabel(u.tier) + statusText;
          chip.setAttribute("data-dispatch-unit", u.id);
          chip.addEventListener("click", function () {
            var cur = (selectedUnitsByTask[task.id] || []).slice();
            var idx = cur.indexOf(u.id);
            if (idx >= 0) {
              cur.splice(idx, 1);
            } else if (cur.length < Math.min(3, Number(task.maxUnits) || 3)) {
              cur.push(u.id);
            }
            selectedUnitsByTask[task.id] = cur;
            if (rerender) rerender();
          });
          unitRow.appendChild(chip);
        });
        card.appendChild(unitRow);

        var act = document.createElement("div");
        act.className = "town-card-actions";
        var rateEl = document.createElement("span");
        rateEl.className = "disp-rate" + (calc ? (calc.pct >= 75 ? " is-high" : (calc.pct < 50 ? " is-low" : "")) : "");
        rateEl.textContent = calc ? ("预估胜率 " + calc.pct + "%") : ("请择 1~" + (task.maxUnits || 3) + " 人");
        act.appendChild(rateEl);

        var sendBtn = document.createElement("button");
        sendBtn.type = "button";
        sendBtn.className = "town-pill-btn is-primary";
        sendBtn.setAttribute("data-dispatch-send", task.id);
        sendBtn.disabled = !squad.length || d.active.length >= lvInfo.row.maxDispatches;
        sendBtn.textContent = d.active.length >= lvInfo.row.maxDispatches ? "队列已满" : "派遣小队";
        sendBtn.addEventListener("click", function () {
          var res = sendDispatch(task.id, pickedIds);
          if (!res.ok && hud() && hud().toast) hud().toast(res.message);
          if (rerender) rerender();
        });
        act.appendChild(sendBtn);
        card.appendChild(act);
      }

      grid.appendChild(card);
    });
    shell.appendChild(grid);
  }

  window.GameDispatch = {
    AUTO_STRATEGY: AUTO_STRATEGY,
    getData: loadSync,
    ensureDispatchState: ensureDispatchState,
    listUnits: listUnits,
    modifiersFor: modifiersFor,
    calcRate: calcRate,
    sendDispatch: sendDispatch,
    collectCompleted: collectCompleted,
    stepDay: stepDay,
    isAutoManage: isAutoManage,
    toggleAutoManage: toggleAutoManage,
    renderPanel: renderPanel
  };
})();
