(function () {
  "use strict";

  /* 六扇门《天地人榜》表现层：榜单卷轴弹窗、客栈邸报与六扇门查阅入口。 */

  var activeTab = null;
  var activePane = "board";
  var activeBack = null;
  var activeSource = "inn";

  function hud() { return window.GameHUD; }
  function esc(v) {
    var h = hud();
    if (h && h.escapeHtml) return h.escapeHtml(String(v == null ? "" : v));
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function movementClass(label) {
    if (/^升/.test(label) || label === "新登") return "is-up";
    if (/^降/.test(label)) return "is-down";
    return "is-flat";
  }

  function renderRows(view, boardId) {
    var rows = (view.boards && view.boards[boardId]) || [];
    if (!rows.length) return '<p class="rk-empty">此榜暂无录名。</p>';
    var body = rows.map(function (row) {
      var mv = row.player ? (view.player.movement || "") : (view.edition <= 1 ? "—" : "持平");
      return '<tr class="' + (row.player ? "rk-self" : "") + '">' +
        '<td class="rk-rank">' + row.rank + "</td>" +
        '<td class="rk-move ' + movementClass(mv) + '">' + esc(mv) + "</td>" +
        '<td class="rk-name"><strong>' + esc(row.name) + "</strong>" + (row.player ? '<span class="rk-self-tag">你</span>' : "") +
          (row.title ? '<small>' + esc(row.title) + "</small>" : "") + "</td>" +
        "<td>" + esc(row.faction) + "</td>" +
        "<td>" + esc(row.realm) + "</td>" +
        '<td class="rk-comment">' + esc(row.comment) + "</td>" +
        "</tr>";
    }).join("");
    return '<table class="rk-table"><thead><tr><th>名次</th><th>升降</th><th>姓名 · 称谓</th><th>门派</th><th>境界</th><th>六扇门简评</th></tr></thead><tbody>' + body + "</tbody></table>";
  }

  function renderDossier(view) {
    var p = view.player || {};
    var status = p.rank != null
      ? esc(p.boardName) + "第 <strong>" + p.rank + "</strong> 位 · " + esc(p.movement)
      : "尚未入榜 · 距" + esc(p.boardName) + "末席尚差 <strong>" + esc(p.gap) + "</strong> 分";
    var deeds = view.deeds || [];
    var list = deeds.length
      ? '<ol class="rk-deeds">' + deeds.map(function (d) {
          return "<li><span>" + esc(d.text) + "</span><em>+" + esc(d.points) + "</em></li>";
        }).join("") + "</ol>"
      : '<p class="rk-empty">六扇门尚未录得你的实战战绩。击败强敌、切磋胜出、破境或了结敕令，都会被记入此档。</p>';
    var parts = p.parts || {};
    return '<section class="rk-dossier">' +
      '<h4>六扇门密档 · 你的录档战绩</h4>' +
      '<p class="rk-status">' + esc(p.name) + " · 当期评定 " + esc(p.score) + " 分 · " + status + "</p>" +
      '<p class="rk-parts">境界 ' + esc(parts.realm) + " · 战绩 " + esc(parts.deeds) + " · 六扇门声望 " + esc(parts.reputation) + " · 主线 " + esc(parts.story) + " · 敕令 " + esc(parts.quests) + "</p>" +
      '<p class="rk-verdict">六扇门评语：' + esc(p.comment) + "</p>" +
      list +
      "</section>";
  }

  function renderBody(view, tab) {
    var panes = [["board", "榜单"], ["dossier", "个人密档"]].map(function (p) {
      return '<button type="button" class="rk-tab rk-pane-tab' + (activePane === p[0] ? " is-active" : "") + '" data-rk-pane="' + p[0] + '">' + p[1] + "</button>";
    }).join("");
    var tabs = [["ren", "人榜"], ["di", "地榜"], ["tian", "天榜"]].map(function (t) {
      var mine = view.player && view.player.board === t[0] ? '<span class="rk-tab-mine">所在</span>' : "";
      return '<button type="button" class="rk-tab' + (tab === t[0] ? " is-active" : "") + '" data-rk-tab="' + t[0] + '">' + t[1] + mine + "</button>";
    }).join("");
    var sourceNote = activeSource === "liushanmen"
      ? "六扇门衙署正册 · 免费查阅"
      : (view.boughtCurrent ? "客栈邸报 · 第 " + view.edition + " 期已购" : "客栈邸报");
    return '<div class="rk-scroll">' +
      '<div class="rk-head">' +
        '<div><div class="rk-title">' + esc(view.dateLabel) + " · 六扇门第 " + view.edition + " 期《天地人榜》</div>" +
        '<div class="rk-sub">' + esc(sourceNote) + " · 每 " + view.cycleDays + " 日重修一次</div></div>" +
        '<div class="rk-countdown">距下期重修尚余 <strong>' + view.daysUntilNext + "</strong> 日</div>" +
      "</div>" +
      '<div class="rk-tabs rk-panes" role="tablist">' + panes + "</div>" +
      (activePane === "dossier"
        ? renderDossier(view)
        : '<div class="rk-tabs" role="tablist">' + tabs + "</div>" +
          '<div class="rk-board">' + renderRows(view, tab) + "</div>") +
      "</div>";
  }

  function bindTabs() {
    var modal = document.getElementById("eventModal");
    if (!modal) return;
    modal.querySelectorAll("[data-rk-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTab = btn.getAttribute("data-rk-tab");
        openRankingsModal(activeSource, activeBack, activeTab);
      });
    });
    modal.querySelectorAll("[data-rk-pane]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activePane = btn.getAttribute("data-rk-pane");
        openRankingsModal(activeSource, activeBack, activeTab);
      });
    });
  }

  function openRankingsModal(source, back, tab) {
    if (!window.GameRankings || !hud()) return false;
    activeSource = source || "inn";
    activeBack = back || null;
    var view = window.GameRankings.getView();
    activeTab = tab || activeTab || (view.player && view.player.board) || "ren";
    window.GameRankings.markRead();
    var choices = [];
    if (typeof activeBack === "function") {
      choices.push({ label: "返回", icon: "back", onClick: function () { activeBack(); } });
    }
    hud().openEventModal({
      variant: "services",
      badge: "六扇门 · 天地人榜",
      title: "第 " + view.edition + " 期《天地人榜》",
      body: renderBody(view, activeTab),
      choices: choices
    });
    bindTabs();
    return true;
  }

  /* 客栈 / 驿站：购阅邸报 */
  function gazetteChoice(back) {
    if (!window.GameRankings) return [];
    var info = window.GameRankings.gazetteLabel();
    return [{
      label: info.label,
      icon: "scroll",
      tag: info.tag,
      onClick: function () {
        var res = window.GameRankings.buyGazette();
        if (!res.ok) {
          hud().toast(res.message || "无法购阅邸报");
          return;
        }
        if (res.charged > 0) {
          hud().toast("购得第 " + res.edition + " 期《天地人榜》邸报，花费 " + res.charged + " 两");
          if (window.GameSave && window.GameSave.isArmed && window.GameSave.isArmed()) window.GameSave.saveAuto(true);
        }
        openRankingsModal("inn", back);
      }
    }];
  }

  /* 六扇门衙署：免费翻阅正册 */
  function sixDoorsChoice(back) {
    if (!window.GameRankings) return [];
    var view = window.GameRankings.getView();
    return [{
      label: "翻阅《天地人榜》正册（免费）",
      icon: "codex",
      tag: view.hasUnreadNotice ? "新刊 · 免费" : "第 " + view.edition + " 期 · 免费",
      onClick: function () { openRankingsModal("liushanmen", back); }
    }];
  }

  function flushNotices() {
    if (!window.GameRankings || !hud() || !hud().toast) return;
    window.GameRankings.takeNotices().forEach(function (msg) { hud().toast(msg); });
  }

  window.GameRankingsUI = {
    open: openRankingsModal,
    gazetteChoice: gazetteChoice,
    sixDoorsChoice: sixDoorsChoice,
    flushNotices: flushNotices
  };

  if (window.GameState && window.GameState.on) {
    window.GameState.on("time", function () { setTimeout(flushNotices, 0); });
  }
})();
