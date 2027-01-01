// @ts-check
/**
 * Presentation Layer: GameTownView
 * Renders the lightweight Town Page for tier="town_page" (city / town / sect)
 * and the Gazetteer modal for tier="l2" POIs. Wild/water/hazard POIs use existing services menu.
 */
(function () {
  "use strict";

  var overlayEl = null;
  var activePoiId = null;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function svg(name) {
    return (window.GameIcons && window.GameIcons.svg) ? window.GameIcons.svg(name) : "";
  }

  function getPoi(poiId) {
    var wd = window.WORLD_DATA;
    var list = (wd && wd.pois) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === poiId) return list[i];
    }
    return null;
  }

  function findWikiChar(charId, name) {
    var wk = window.WIKI_DATA;
    var chars = (wk && wk.characters) || [];
    for (var i = 0; i < chars.length; i++) {
      if (charId && chars[i].id === charId) return chars[i];
      if (name && chars[i].name === name) return chars[i];
    }
    return null;
  }

  function ensureOverlay() {
    if (overlayEl && overlayEl.isConnected) return overlayEl;
    var host = document.getElementById("scene-map") || document.body;
    overlayEl = document.createElement("section");
    overlayEl.id = "townViewOverlay";
    overlayEl.className = "town-view-overlay";
    overlayEl.hidden = true;
    overlayEl.setAttribute("aria-label", "城镇页");
    host.appendChild(overlayEl);
    return overlayEl;
  }

  function openTownEventModal(poiId, eventId, onBack) {
    var gt = window.GameTowns;
    var hud = window.GameHUD;
    var gs = window.GameState;
    if (!gt || !hud || !gs) return;
    var town = gt.getTown(poiId, gs.get());
    if (!town) return;
    var evt = null;
    for (var i = 0; i < town.events.length; i++) {
      if (town.events[i].id === eventId) { evt = town.events[i]; break; }
    }
    if (!evt) return;

    var choices = evt.doneToday
      ? [{ label: "今日已了，返回", icon: "back", onClick: function () { if (onBack) onBack(); } }]
      : evt.choices.map(function (ch, idx) {
          return {
            label: ch.label,
            tag: ch.hint,
            icon: "scroll",
            onClick: function () {
              var res = gt.resolveEventChoice(poiId, eventId, idx, gs);
              if (!res.ok) {
                hud.toast(res.reason || "暂无法执行");
                if (onBack) onBack();
                return;
              }
              hud.openEventModal({
                variant: "services",
                title: res.title,
                body: "<p>" + esc(res.resultText) + "</p>" +
                  (res.summary && res.summary.length ? "<p class='town-note-text'>收益与变化：" + esc(res.summary.join(" · ")) + "</p>" : ""),
                choices: [{ label: "收起", icon: "back", onClick: function () { if (onBack) onBack(); } }]
              });
            }
          };
        }).concat([{ label: "暂不理会", icon: "back", onClick: function () { if (onBack) onBack(); } }]);

    hud.openEventModal({
      variant: "services",
      title: evt.title,
      body: "<p><span class='seal-tag'>" + esc(evt.tag) + "</span></p><p>" + esc(evt.desc) + "</p>",
      choices: choices
    });
  }

  function openResidentModal(poiId, resident, onBack) {
    var hud = window.GameHUD;
    if (!hud || !resident) return;
    if (resident.kind === "canon") {
      var ch = findWikiChar(resident.charId, resident.name);
      var rel = window.GameRelations;
      var body = "<p><span class='seal-tag jade'>原著人物</span> " +
        (resident.realm ? "<span class='seal-tag'>" + esc(resident.realm) + "</span> " : "") +
        "<span class='seal-tag gold'>" + esc(resident.title) + "</span></p>" +
        "<p>「" + esc(resident.line) + "」</p>" +
        (ch && ch.summary ? "<p class='town-note-text'>" + esc(String(ch.summary).slice(0, 120)) + "</p>" : "");
      var choices = [];
      if (rel && rel.changeAffinity && ch) {
        choices.push({
          label: "拱手结交（好感 +3）",
          icon: "scroll",
          tag: "人脉",
          onClick: function () {
            rel.changeAffinity(ch.id, 3, "于" + (getPoi(poiId)?.name || "此地") + "结交叙谈");
            hud.toast("与" + resident.name + "相谈甚欢（好感 +3）");
            if (onBack) onBack();
          }
        });
      }
      choices.push({ label: "告辞", icon: "back", onClick: function () { if (onBack) onBack(); } });
      hud.openEventModal({
        variant: "services",
        title: resident.name,
        body: body,
        choices: choices
      });
      return;
    }

    // Original resident NPC
    var lines = resident.lines || [resident.line];
    var secondLine = lines.length > 1 ? lines[1] : lines[0];
    hud.openEventModal({
      variant: "services",
      title: resident.name + " · " + resident.title,
      body: "<p><span class='seal-tag'>同人原创</span> " +
        (resident.realm ? "<span class='seal-tag'>" + esc(resident.realm) + "</span> " : "") +
        (resident.personality ? "<span class='seal-tag gold'>" + esc(resident.personality) + "</span>" : "") + "</p>" +
        "<p>「" + esc(resident.line) + "」</p>" +
        (secondLine && secondLine !== resident.line ? "<p class='town-note-text'>再聊两句：「" + esc(secondLine) + "」</p>" : ""),
      choices: [{ label: "拱手道别", icon: "back", onClick: function () { if (onBack) onBack(); } }]
    });
  }

  function renderInfoCardsHtml(poi, town, goods) {
    var html = "";

    // 1. Specialty & Trade
    if (goods) {
      html += "<section class='town-card'>" +
        "<div class='town-card-head'><h4>风物特产与行情</h4><span class='seal-tag gold'>对接商行</span></div>" +
        "<div class='town-goods-row'>" +
        goods.buyLow.map(function (g) {
          return "<span class='town-good-chip is-buy'>产 · " + esc(g.name) + "</span>";
        }).join("") +
        goods.sellHigh.map(function (g) {
          return "<span class='town-good-chip is-sell'>俏 · " + esc(g.name) + "</span>";
        }).join("") +
        "</div><p class='town-note-text'>" + esc(goods.note) + "</p></section>";
    }

    // 2. Residents
    if (town.residents && town.residents.length) {
      html += "<section class='town-card'>" +
        "<div class='town-card-head'><h4>据点常驻人物</h4><span class='seal-tag'>" + town.residents.length + " 位</span></div>" +
        "<div class='town-npc-list'>" +
        town.residents.map(function (r, idx) {
          var ch = r.kind === "canon" ? findWikiChar(r.charId, r.name) : null;
          var avatarHtml = (ch && ch.portrait)
            ? "<img class='town-npc-avatar' src='" + esc(ch.portrait) + "' alt='' loading='lazy'>"
            : "<span class='town-npc-monogram' aria-hidden='true'>" + esc(String(r.name || "客").slice(0, 1)) + "</span>";
          return "<article class='town-npc-item'>" + avatarHtml +
            "<div class='town-npc-main'><div class='town-npc-head'><strong>" + esc(r.name) + "</strong>" +
            "<span class='seal-tag " + (r.isOriginal ? "" : "jade") + "'>" + esc(r.tag) + "</span>" +
            "<span class='town-npc-meta'>" + esc(r.title) + (r.realm ? " · " + esc(r.realm) : "") + "</span></div>" +
            "<p class='town-npc-line'>「" + esc(r.line) + "」</p></div>" +
            "<button type='button' class='btn-ink' data-town-npc='" + idx + "'>叙谈</button></article>";
        }).join("") + "</div></section>";
    }

    // 3. Rumors
    if (town.rumors && town.rumors.length) {
      html += "<section class='town-card'>" +
        "<div class='town-card-head'><h4>市井传闻与线索</h4><span class='seal-tag'>" + town.rumors.length + " 条</span></div>" +
        "<ul class='town-rumor-list'>" +
        town.rumors.map(function (rm) {
          return "<li><span class='town-rumor-tag'>" + esc(rm.tag || "传闻") + "</span>" + esc(rm.text) + "</li>";
        }).join("") + "</ul></section>";
    }

    // 4. Local small events
    if (town.events && town.events.length) {
      html += "<section class='town-card'>" +
        "<div class='town-card-head'><h4>地方小事与委办</h4><span class='seal-tag'>同人原创</span></div>" +
        "<div class='town-event-list'>" +
        town.events.map(function (ev) {
          return "<button type='button' class='town-event-btn' data-town-event='" + esc(ev.id) + "'" + (ev.doneToday ? " disabled" : "") + ">" +
            "<span>" + esc(ev.title) + "</span>" +
            "<span class='seal-tag " + (ev.doneToday ? "" : "gold") + "'>" + (ev.doneToday ? "今日已了" : "前往处理") + "</span></button>";
        }).join("") + "</div></section>";
    }

    return html;
  }

  function render(poiId) {
    var gt = window.GameTowns;
    var gs = window.GameState;
    if (!gt || !gs) return;
    var poi = getPoi(poiId);
    var town = gt.getTown(poiId, gs.get());
    if (!poi || !town || town.tier !== "town_page") return;

    activePoiId = poiId;
    var el = ensureOverlay();
    var tradeData = window.GameTrade && window.GameTrade.getData ? window.GameTrade.getData() : null;
    var goods = gt.getLocalGoods(poiId, tradeData);
    var hasBoard = Boolean(window.GameTaiko && window.GameTaiko.isBoardEligiblePoi && window.GameTaiko.isBoardEligiblePoi(poi));

    var anchorsHtml = (town.livingAnchors || []).map(function (a, idx) {
      return "<button type='button' class='town-living-btn' data-town-anchor='" + idx + "' style='left:" + (a.u * 100) + "%;top:" + (a.v * 100) + "%'>" +
        "<span class='town-living-orb'><img src='../assets/game_ui/anchor_" + esc(a.kind) + ".png' alt='" + esc(a.name) + "' /><i class='town-living-tag'>" + esc(a.tag) + "</i></span>" +
        "<span class='town-living-name'>" + esc(a.name) + "</span>" +
        "<span class='town-living-hint'>" + esc(a.hint) + "</span></button>";
    }).join("");

    var spriteHtml = poi.sprite ? "<img class='town-plaque-sprite' src='" + esc(poi.sprite) + "' alt='' loading='lazy'>" : "";

    el.innerHTML =
      "<header class='town-view-bar'>" +
        "<div class='town-view-crumb'>" +
          "<button type='button' class='btn-ink' data-town-act='close'>" + svg("map") + " 真实界</button>" +
          "<span>/</span>" +
          "<span class='town-view-title'>" + esc(town.name) + "</span>" +
          "<span class='seal-tag jade'>" + esc(town.archetype.label) + "</span>" +
          (town.faction ? "<span class='seal-tag gold'>" + esc(town.faction) + "</span>" : "") +
          (town.regionName ? "<span class='seal-tag'>" + esc(town.regionName.split("·")[0]) + "</span>" : "") +
        "</div>" +
        "<button type='button' class='btn-ink' data-town-act='close'>离城返图</button>" +
      "</header>" +
      "<div class='town-view-body'>" +
        "<div class='town-stage-col'>" +
          "<div class='town-canvas-frame'><div class='town-canvas-inner'>" +
            (town.backdrop ? "<img class='town-canvas-bg' src='" + esc(town.backdrop) + "' alt='' draggable='false'>" : "") +
            "<div class='town-canvas-vignette'></div>" +
            "<div class='town-canvas-banner'><div class='town-plaque'>" + spriteHtml +
              "<div class='town-plaque-text'><h4>" + esc(town.name) + "</h4><p>" + esc(town.subtitle) + "</p></div>" +
            "</div></div>" +
            "<div class='town-anchor-layer'>" + anchorsHtml + "</div>" +
          "</div></div>" +
          "<div class='town-quick-actions'>" +
            "<button type='button' class='btn-gold' data-town-act='trade'>" + svg("silver") + " 地域特产商行</button>" +
            (hasBoard ? "<button type='button' class='btn-gold' data-town-act='board'>" + svg("scroll") + " 城镇委托板</button>" : "") +
            "<button type='button' class='btn-ink' data-town-act='services'>" + svg("compass") + " 更多据点服务</button>" +
          "</div>" +
        "</div>" +
        "<aside class='town-info-col'>" + renderInfoCardsHtml(poi, town, goods) + "</aside>" +
      "</div>";

    el.hidden = false;

    el.querySelectorAll(".town-npc-avatar").forEach(function (img) {
      img.addEventListener("error", function () { img.style.display = "none"; }, { once: true });
    });

    el.onclick = function (ev) {
      var target = ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if (!target || target.disabled) return;
      if (window.GameAudio) window.GameAudio.play("click");

      var act = target.dataset.townAct;
      if (act === "close") { close(); return; }
      if (act === "trade") {
        if (window.GameTrade && window.GameTrade.openMarketModal) {
          window.GameTrade.openMarketModal(poi.id, function () { render(poi.id); });
        }
        return;
      }
      if (act === "board") {
        if (window.GameTaiko && window.GameTaiko.openCommissionBoard) {
          window.GameTaiko.openCommissionBoard(poi.id, function () { render(poi.id); });
        }
        return;
      }
      if (act === "services") {
        if (window.GameServices && window.GameServices.openPoiServices) {
          window.GameServices.openPoiServices(poi.id);
        }
        return;
      }
      if (target.dataset.townAnchor != null) {
        var idx = Number(target.dataset.townAnchor);
        var anchor = town.livingAnchors[idx];
        if (anchor && window.GameServices && window.GameServices.openCustomAnchor) {
          window.GameServices.openCustomAnchor(poi, anchor);
        }
        return;
      }
      if (target.dataset.townNpc != null) {
        var rIdx = Number(target.dataset.townNpc);
        openResidentModal(poi.id, town.residents[rIdx], function () { render(poi.id); });
        return;
      }
      if (target.dataset.townEvent) {
        openTownEventModal(poi.id, target.dataset.townEvent, function () { render(poi.id); });
        return;
      }
    };
  }

  function open(poiId) {
    var gt = window.GameTowns;
    if (!gt) return Promise.resolve(false);
    var tradeReady = (window.GameTrade && window.GameTrade.ensureLoaded) ? window.GameTrade.ensureLoaded() : Promise.resolve(null);
    return Promise.all([gt.ensureLoaded(), tradeReady]).then(function () {
      if (!gt.hasTownPage(poiId)) return false;
      render(poiId);
      return true;
    });
  }

  function close() {
    activePoiId = null;
    if (overlayEl) {
      overlayEl.hidden = true;
      overlayEl.innerHTML = "";
    }
  }

  function isOpen() {
    return Boolean(overlayEl && !overlayEl.hidden && activePoiId);
  }

  /* L2 Gazetteer modal (for tier="l2" POIs so all 32 full L2 interiors also expose town rumors/NPCs/events) */
  function openGazetteer(poiId) {
    var gt = window.GameTowns;
    var hud = window.GameHUD;
    var gs = window.GameState;
    if (!gt || !hud || !gs) return Promise.resolve(false);
    var tradeReady = (window.GameTrade && window.GameTrade.ensureLoaded) ? window.GameTrade.ensureLoaded() : Promise.resolve(null);
    return Promise.all([gt.ensureLoaded(), tradeReady]).then(function () {
      var poi = getPoi(poiId);
      var town = gt.getTown(poiId, gs.get());
      if (!poi || !town) return false;
      var goods = gt.getLocalGoods(poiId, window.GameTrade && window.GameTrade.getData ? window.GameTrade.getData() : null);

      var body = "";
      if (goods) body += "<p class='town-wild-rumor-box'><strong>本地行情：</strong>" + esc(goods.note) + "</p>";
      if (town.rumors && town.rumors.length) {
        body += "<ul class='town-rumor-list'>" + town.rumors.map(function (rm) {
          return "<li><span class='town-rumor-tag'>" + esc(rm.tag || "传闻") + "</span>" + esc(rm.text) + "</li>";
        }).join("") + "</ul>";
      }

      var choices = [];
      (town.residents || []).forEach(function (r) {
        choices.push({
          label: "叙谈 · " + r.name + "（" + r.title + "）",
          tag: r.tag,
          icon: "scroll",
          onClick: function () { openResidentModal(poiId, r, function () { openGazetteer(poiId); }); }
        });
      });
      (town.events || []).forEach(function (ev) {
        choices.push({
          label: "地方小事 · " + ev.title,
          tag: ev.doneToday ? "今日已了" : "同人原创",
          icon: "compass",
          disabled: ev.doneToday,
          onClick: function () { openTownEventModal(poiId, ev.id, function () { openGazetteer(poiId); }); }
        });
      });
      choices.push({ label: "收起风物志", icon: "back", onClick: function () {} });

      hud.openEventModal({
        variant: "services",
        title: town.name + " · 风物志",
        body: body,
        choices: choices
      });
      return true;
    });
  }

  window.GameTownView = {
    open: open,
    close: close,
    isOpen: isOpen,
    openGazetteer: openGazetteer,
    openTownEventModal: openTownEventModal
  };
})();

