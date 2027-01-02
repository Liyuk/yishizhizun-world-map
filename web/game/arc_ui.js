/* 《一世之尊》1–5 卷限时段落表现层（presentation）
 * 严格遵循青烟墨玉哑光 + tokens.css 5 档字阶（>=13px），零 emoji，零原生控件。
 */
(function () {
  "use strict";

  var overlayEl = null;
  var currentView = null;
  var activeTab = "current";
  var lastDialogNote = "";
  var bound = false;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function ensureOverlay() {
    if (overlayEl && document.body.contains(overlayEl)) return overlayEl;
    overlayEl = document.createElement("div");
    overlayEl.id = "arcOverlay";
    overlayEl.className = "arc-overlay";
    overlayEl.hidden = true;
    overlayEl.setAttribute("role", "dialog");
    overlayEl.setAttribute("aria-modal", "true");
    document.body.appendChild(overlayEl);
    overlayEl.addEventListener("click", handleOverlayClick);
    return overlayEl;
  }

  function closeOverlay() {
    if (!overlayEl) return;
    overlayEl.hidden = true;
    overlayEl.innerHTML = "";
    currentView = null;
  }

  function refreshShell() {
    if (window.GameHUD && window.GameHUD.renderTopbar) window.GameHUD.renderTopbar();
    if (window.GameMap && window.GameMap.refresh) window.GameMap.refresh();
    if (window.GameMap && window.GameMap.focusCurrentPoi) window.GameMap.focusCurrentPoi();
  }

  function renderHudStrip(state) {
    if (!window.GameArc || !state) return "";
    var st = window.GameArc.getStatus(state);
    if (!st || !st.segment) return "";
    var seg = st.segment;
    if (st.isCompleted) {
      return '<button type="button" class="arc-hud-btn" data-act="arc-dossier" title="查看五卷通关联卷">' +
        '<span class="arc-hud-code">终章已毕</span>' +
        '<span class="arc-hud-sep">·</span>' +
        '<span class="arc-hud-title">证道法身</span>' +
        '</button>';
    }
    var urgent = st.remainingDays <= 7 ? " is-urgent" : "";
    var gateTag = st.canChallengeGate ? '<span class="arc-hud-sep">·</span><span class="arc-hud-ready">可战硬关</span>' : "";
    return '<button type="button" class="arc-hud-btn" data-act="arc-dossier" title="点击打开本段卷宗与硬关入口">' +
      '<span class="arc-hud-code">' + esc(seg.code) + '</span>' +
      '<span class="arc-hud-title">' + esc(seg.title) + '</span>' +
      '<span class="arc-hud-sep">·</span>' +
      '<span class="arc-hud-days' + urgent + '">余 ' + esc(st.remainingDays) + ' 日</span>' +
      gateTag +
      '</button>';
  }

  function openDossier(tab) {
    if (!window.GameArc) return;
    var st = window.GameArc.getStatus();
    if (!st) return;
    if (st.arc.status === "transition" && st.arc.pendingTransition) {
      return openTransitionCard(st.arc.pendingTransition);
    }
    if (st.arc.status === "failed" && st.arc.pendingFailure) {
      return openFailureCard(st.arc.pendingFailure);
    }
    if (st.arc.status === "completed" && st.arc.endingSummary && !st.arc.freeRoamAfterEnding) {
      return openEndingCard(st.arc.endingSummary);
    }
    activeTab = tab || "current";
    currentView = "dossier";
    renderDossier();
  }

  function renderChoiceRow(n, arc, done) {
    var pickedId = arc.nodeChoices && arc.nodeChoices[n.id];
    return '<div class="arc-choice-grid">' + n.choices.map(function (ch) {
      var isPicked = done && pickedId === ch.id;
      var seenChoice = arc.seenDialogIds.indexOf(n.id + ":" + ch.id) >= 0;
      var disabledAttr = done ? " disabled" : "";
      var cls = "arc-choice-btn" + (isPicked ? " is-picked" : "") + (done && !isPicked ? " is-dim" : "");
      return '<button type="button" class="' + cls + '" data-arc-node="' + esc(n.id) + '" data-arc-choice="' + esc(ch.id) + '"' + disabledAttr + '>' +
        '<div class="arc-choice-head">' +
          '<span class="arc-choice-label">' + esc(ch.label) + '</span>' +
          '<span class="arc-choice-meta">' + esc(ch.tag || "") + ' · 耗 ' + esc(ch.dayCost) + ' 日' + (isPicked ? ' · 已选' : (!done && seenChoice ? ' · 已读' : '')) + '</span>' +
        '</div>' +
        '<div class="arc-choice-desc">' + esc(ch.summary) + '</div>' +
      '</button>';
    }).join("") + '</div>';
  }

  function renderDossier() {
    var st = window.GameArc.getStatus();
    if (!st) return;
    var seg = st.segment;
    var arc = st.arc;
    var prep = window.GameArc.getGatePrepInfo ? window.GameArc.getGatePrepInfo() : null;
    var buildSum = window.GameArc.getBuildSummary ? window.GameArc.getBuildSummary() : null;
    var host = ensureOverlay();

    var bodyHtml = "";
    if (activeTab === "overview") {
      var list = window.GameArc.getSegments();
      bodyHtml = '<div class="arc-overview-list">' + list.map(function (item) {
        var done = arc.completedSegments.indexOf(item.id) >= 0;
        var cur = item.id === seg.id && !st.isCompleted;
        var cls = done ? "is-done" : (cur ? "is-current" : "");
        var label = done ? "已通关" : (cur ? "进行中 · 余 " + st.remainingDays + " 日" : item.durationDays + " 日期限");
        return '<div class="arc-overview-row ' + cls + '">' +
          '<div><strong>' + esc(item.code) + ' ' + esc(item.title) + '</strong> · ' + esc(item.volumeLabel) + '（' + esc(item.targetRealm) + ' · ' + esc(item.startPoiName) + '）</div>' +
          '<span class="arc-overview-state">' + esc(label) + '</span>' +
          '</div>';
      }).join("") + '</div>';
    } else {
      var nodesHtml = (seg.nodes || []).map(function (n) {
        var done = arc.completedNodeIds.indexOf(n.id) >= 0;
        var seen = arc.seenDialogIds.indexOf(n.id) >= 0;
        var kindTag = n.kind === "small_world" ? ("六道小世界 · " + (n.smallWorldName || "")) : "真实界主线";
        var origTag = n.isOriginal ? '<span class="arc-node-tag is-original">同人原创</span>' : "";
        var anchorTag = n.anchorLabel ? '<span class="arc-node-tag is-anchor">' + esc(n.anchorLabel) + '</span>' : "";
        var gotoBtn = (!done && n.anchorBuildingId) ? '<button type="button" class="arc-goto-btn" data-arc-goto="' + esc(n.id) + '">前往此处</button>' : "";
        var seenTag = (!done && seen) ? '<span class="arc-node-tag is-seen">已读可快进</span>' : "";
        var hasChoices = Array.isArray(n.choices) && n.choices.length > 0;
        if (hasChoices) {
          return '<div class="arc-node-row is-branching">' +
            '<div class="arc-node-info">' +
              '<div class="arc-node-head">' +
                '<span class="arc-node-name">' + esc(n.title) + '</span>' +
                '<span class="arc-node-tag">' + esc(kindTag) + '</span>' +
                anchorTag + origTag + seenTag + gotoBtn +
              '</div>' +
              '<p class="arc-node-desc">' + esc(n.summary) + '</p>' +
              renderChoiceRow(n, arc, done) +
            '</div>' +
          '</div>';
        }
        var rParts = [];
        if (n.rewards) {
          if (n.rewards.silver) rParts.push("银两 +" + n.rewards.silver);
          if (n.rewards.merit) rParts.push("善功 +" + n.rewards.merit);
          if (n.rewards.manualName) rParts.push("图谱「" + n.rewards.manualName + "」");
        }
        var btnHtml = done
          ? '<button type="button" class="arc-btn" disabled>已完成</button>'
          : '<button type="button" class="arc-btn" data-arc-node="' + esc(n.id) + '">' + (seen ? "跳过已读" : "推进") + '（耗 ' + esc(n.dayCost) + ' 日）</button>';
        return '<div class="arc-node-row">' +
          '<div class="arc-node-info">' +
            '<div class="arc-node-head">' +
              '<span class="arc-node-name">' + esc(n.title) + '</span>' +
              '<span class="arc-node-tag">' + esc(kindTag) + '</span>' +
              origTag + seenTag +
            '</div>' +
            '<p class="arc-node-desc">' + esc(n.summary) + '</p>' +
            (rParts.length ? '<p class="arc-node-reward">机缘：' + esc(rParts.join(" · ")) + '</p>' : '') +
          '</div>' +
          '<div class="arc-node-act">' + btnHtml + '</div>' +
        '</div>';
      }).join("");

      var buildBarHtml = "";
      if (seg.volume === 1 && buildSum) {
        buildBarHtml =
          '<div class="arc-build-bar">' +
            '<div class="arc-build-info">' +
              '<span class="arc-build-title">战前构筑整备</span>' +
              '<span class="arc-build-current">兵刃：' + esc(buildSum.weapon) + ' · 防具：' + esc(buildSum.armor) + ' · 运功：' + esc(buildSum.techniques.length ? buildSum.techniques.join(" / ") : "基础桩功") + '</span>' +
            '</div>' +
            '<div class="arc-build-actions">' +
              '<button type="button" class="arc-btn" data-arc-build="blade">装配 · 刚猛刀路</button>' +
              '<button type="button" class="arc-btn" data-arc-build="zen">装配 · 禅门稳守</button>' +
            '</div>' +
          '</div>';
      }

      var boss = seg.gateBoss || {};
      var prepHtml = "";
      if (prep && !st.isCompleted) {
        var modNotes = prep.notes.length ? ('<div class="arc-prep-notes">已获战前优势：' + esc(prep.notes.join(" · ")) + '</div>') : "";
        prepHtml =
          '<div class="arc-prep-box is-' + esc(prep.readiness) + '">' +
            '<div class="arc-prep-head">' +
              '<span>段末硬关 · <strong>' + esc(boss.title || boss.name) + '</strong></span>' +
              '<span class="arc-prep-badge is-' + esc(prep.readiness) + '">' + esc(prep.readinessLabel) + '</span>' +
            '</div>' +
            (boss.tacticHint ? '<p class="arc-prep-hint">破局提示：' + esc(boss.tacticHint) + '</p>' : '') +
            modNotes +
          '</div>';
      }

      bodyHtml =
        '<div class="arc-meta-row">' +
          '<span>剩余期限 <strong>' + esc(st.remainingDays) + ' / ' + esc(st.totalDays) + ' 日</strong></span>' +
          '<span>起点 <strong>' + esc(seg.startPoiName) + '</strong></span>' +
          '<span>目标境界 <strong>' + esc(seg.targetRealm) + '</strong></span>' +
          '<span>已录图谱 <strong>' + esc(arc.unlockedManualCodex.length) + '</strong></span>' +
          '<span>悟性历练 <strong>+' + esc(arc.wuxingCarryBonus || 0) + '</strong></span>' +
        '</div>' +
        '<p class="arc-brief">' + esc(seg.brief) + '</p>' +
        (lastDialogNote ? '<div class="arc-dialog-box">' + esc(lastDialogNote) + '</div>' : '') +
        buildBarHtml +
        '<div>' +
          '<h3 class="arc-section-title">本段目标清单（完成 ' + esc(st.completedCount) + ' / ' + esc(st.totalNodes) + '，建议满 ' + esc(st.minNodesRequired) + ' 项再战硬关）</h3>' +
          '<div class="arc-node-list">' + nodesHtml + '</div>' +
        '</div>' +
        prepHtml;
    }

    var bossFoot = seg.gateBoss || {};
    var isRiskyRush = !st.isCompleted && !st.canChallengeGate;
    var gateBtnText = st.isCompleted
      ? "查看终章结算"
      : (isRiskyRush ? ("强冲硬关（极险）· " + (bossFoot.name || "强敌")) : ("应战硬关 · " + (bossFoot.title || "段末硬关")));
    var gateBtnCls = isRiskyRush ? "arc-btn-danger" : "arc-btn-primary";
    var gateAct = st.isCompleted ? "show-ending" : "challenge-gate";

    host.innerHTML =
      '<div class="arc-panel">' +
        '<header class="arc-panel-head">' +
          '<div>' +
            '<div class="arc-panel-eyebrow">' + esc(seg.volumeLabel) + ' · ' + esc(seg.chapterRange) + '（第 ' + esc(seg.index + 1) + ' / ' + esc(st.totalSegments) + ' 段）</div>' +
            '<h2 class="arc-panel-title">' + esc(seg.code) + ' ' + esc(seg.title) + '</h2>' +
          '</div>' +
          '<button type="button" class="arc-close-btn" data-arc-act="close">收卷</button>' +
        '</header>' +
        '<nav class="arc-tabs">' +
          '<button type="button" class="arc-tab' + (activeTab === "current" ? ' is-active' : '') + '" data-arc-tab="current">本段卷宗</button>' +
          '<button type="button" class="arc-tab' + (activeTab === "overview" ? ' is-active' : '') + '" data-arc-tab="overview">一至五卷总览</button>' +
        '</nav>' +
        '<div class="arc-panel-body">' + bodyHtml + '</div>' +
        (activeTab === "overview" ? "" : ('<footer class="arc-gate-footer">' +
          '<div class="arc-gate-hint">' +
            '<strong>段末大考：' + esc(bossFoot.title || "") + '（' + esc(bossFoot.name || "") + '）</strong><br>' +
            esc(st.canChallengeGate ? "筹备已足，可随时整备构筑后拔刃应战，胜后进入段间跳时。" : (bossFoot.minPowerHint || "完成本段前置节点后即可应战，胜后进入段间跳时。")) +
          '</div>' +
          '<div class="arc-gate-actions">' +
            '<button type="button" class="' + gateBtnCls + '" data-arc-act="' + gateAct + '">' + esc(gateBtnText) + '</button>' +
          '</div>' +
        '</footer>')) +
      '</div>';
    host.hidden = false;
  }

  function openTransitionCard(tr) {
    if (!tr) return;
    currentView = "transition";
    var host = ensureOverlay();
    host.innerHTML =
      '<div class="arc-ceremony-card" data-arc-card="transition">' +
        '<div class="arc-ceremony-top">' +
          '<div class="arc-vertical-vol">' + esc(tr.toVolumeLabel || "光阴流转") + '</div>' +
          '<div class="arc-ceremony-heading">' +
            '<div class="arc-duration-label">' + esc(tr.fromCode) + ' ' + esc(tr.fromTitle) + ' 大捷 · ' + esc(tr.durationLabel) + '</div>' +
            '<h2 class="arc-hero-title">' + esc(tr.title) + '</h2>' +
            '<p class="arc-hero-sub">' + esc(tr.subtitle) + '</p>' +
          '</div>' +
          '<span class="arc-seal">' + esc(tr.sealText || "段毕") + '</span>' +
        '</div>' +
        '<p class="arc-narrative">' + esc(tr.victoryText) + '</p>' +
        '<p class="arc-narrative">' + esc(tr.narrative) + '</p>' +
        '<div class="arc-brief-grid">' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">当前境界</span><span class="arc-stat-val">' + esc(tr.realm) + '</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">天地人榜</span><span class="arc-stat-val">' + esc(tr.rankText) + '</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">下一段起点</span><span class="arc-stat-val">' + esc(tr.nextStartPoiName) + '</span></div>' +
        '</div>' +
        (tr.rewardSummary ? '<p class="arc-node-reward">过关结算：' + esc(tr.rewardSummary) + '</p>' : '') +
        (tr.countdownNotice ? '<p class="arc-dialog-box">下段预告：' + esc(tr.countdownNotice) + '</p>' : '') +
        '<div class="arc-ceremony-actions">' +
          '<button type="button" class="arc-btn-primary" data-arc-act="confirm-transition">启程前往 ' + esc(tr.nextStartPoiName) + ' · 开启 ' + esc(tr.toCode) + '</button>' +
        '</div>' +
      '</div>';
    host.hidden = false;
  }

  function openFailureCard(failure) {
    if (!failure) return;
    currentView = "failure";
    var st = window.GameArc.getStatus();
    var arc = st && st.arc;
    var host = ensureOverlay();
    host.innerHTML =
      '<div class="arc-ceremony-card" data-arc-card="failure">' +
        '<div class="arc-ceremony-top">' +
          '<div class="arc-vertical-vol">' + esc(failure.volumeLabel || "大考未过") + '</div>' +
          '<div class="arc-ceremony-heading">' +
            '<div class="arc-duration-label">' + esc(failure.code) + ' ' + esc(failure.title) + ' · 本段失败结算</div>' +
            '<h2 class="arc-hero-title">此局未竟 · 重历本段</h2>' +
            '<p class="arc-hero-sub">仅回滚本段开段检查点，绝不牵连前卷进度</p>' +
          '</div>' +
          '<span class="arc-seal">败走</span>' +
        '</div>' +
        '<p class="arc-narrative">' + esc(failure.message) + '</p>' +
        '<div class="arc-brief-grid">' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">保留已读跳过</span><span class="arc-stat-val">' + esc(arc ? arc.seenDialogIds.length : 0) + ' 处</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">保留武学图谱</span><span class="arc-stat-val">' + esc(arc ? arc.unlockedManualCodex.length : 0) + ' 卷</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">历练悟性补贴</span><span class="arc-stat-val">重历 +1（上限 +8）</span></div>' +
        '</div>' +
        '<p class="arc-narrative">提示：重历后天数与角色状态恢复至本段起点，可改走另一条分支与构筑路线；已见图谱与已读跳过均完整保留。</p>' +
        '<div class="arc-ceremony-actions">' +
          '<button type="button" class="arc-btn-danger" data-arc-act="retry-segment">重历本段（' + esc(failure.code) + '）</button>' +
        '</div>' +
      '</div>';
    host.hidden = false;
  }

  function openDeadlineCard(st) {
    if (!st || !st.segment) return;
    currentView = "deadline";
    var seg = st.segment;
    var boss = seg.gateBoss || {};
    var host = ensureOverlay();
    host.innerHTML =
      '<div class="arc-ceremony-card" data-arc-card="deadline">' +
        '<div class="arc-ceremony-top">' +
          '<div class="arc-vertical-vol">' + esc(seg.volumeLabel) + '</div>' +
          '<div class="arc-ceremony-heading">' +
            '<div class="arc-duration-label">' + esc(seg.code) + ' 期限已满 · 自动触发硬关</div>' +
            '<h2 class="arc-hero-title">' + esc(boss.title || "段末大考已至") + '</h2>' +
            '<p class="arc-hero-sub">强敌「' + esc(boss.name || "") + '」已至，避无可避</p>' +
          '</div>' +
          '<span class="arc-seal">大限至</span>' +
        '</div>' +
        '<p class="arc-narrative">' + esc(boss.summary || "期限归零，本段硬关即刻开启。") + '</p>' +
        '<div class="arc-ceremony-actions">' +
          '<button type="button" class="arc-btn" data-arc-act="deadline-fail">力有未逮 · 结算重历</button>' +
          '<button type="button" class="arc-btn-primary" data-arc-act="challenge-gate">拔刃应战</button>' +
        '</div>' +
      '</div>';
    host.hidden = false;
  }

  function openEndingCard(ending) {
    if (!ending) return;
    currentView = "ending";
    var host = ensureOverlay();
    host.innerHTML =
      '<div class="arc-ceremony-card" data-arc-card="ending">' +
        '<div class="arc-ceremony-top">' +
          '<div class="arc-vertical-vol">卷五 · 终章通关</div>' +
          '<div class="arc-ceremony-heading">' +
            '<div class="arc-duration-label">一至五卷十段全破 · 灵山证道</div>' +
            '<h2 class="arc-hero-title">' + esc(ending.title || "一世之尊 · 证道法身") + '</h2>' +
            '<p class="arc-hero-sub">自少林杂役至法身绝顶，一世江湖圆满</p>' +
          '</div>' +
          '<span class="arc-seal">' + esc(ending.sealText || "功德圆满") + '</span>' +
        '</div>' +
        '<p class="arc-narrative">' + esc(ending.victoryText) + '</p>' +
        '<div class="arc-brief-grid">' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">最终境界</span><span class="arc-stat-val">' + esc(ending.realm) + '</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">天地人榜</span><span class="arc-stat-val">' + esc(ending.rankText) + '</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">收录武学图谱</span><span class="arc-stat-val">' + esc(ending.manualCount) + ' 卷</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">历经总天数</span><span class="arc-stat-val">' + esc(ending.totalDays) + ' 日</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">重历次数</span><span class="arc-stat-val">' + esc(ending.retryCount) + ' 次</span></div>' +
          '<div class="arc-stat-cell"><span class="arc-stat-label">通关段落</span><span class="arc-stat-val">' + esc(ending.completedCount) + ' / ' + esc(ending.totalSegments) + ' 段</span></div>' +
        '</div>' +
        '<div class="arc-ceremony-actions">' +
          '<button type="button" class="arc-btn" data-arc-act="back-title">回主菜单重开新档</button>' +
          '<button type="button" class="arc-btn-primary" data-arc-act="continue-roam">继续自由游历真实界</button>' +
        '</div>' +
      '</div>';
    host.hidden = false;
  }


  function openNodeEventModal(nodeId) {
    if (!window.GameArc) return;
    var st = window.GameArc.getStatus();
    if (!st || !st.segment) return;
    var node = (st.segment.nodes || []).find(function (n) { return n.id === nodeId; });
    if (!node) return openDossier("current");
    var done = st.arc.completedNodeIds.indexOf(node.id) >= 0;
    currentView = "node_event";
    var host = ensureOverlay();
    var choicesHtml = Array.isArray(node.choices) && node.choices.length
      ? renderChoiceRow(node, st.arc, done)
      : ('<div class="arc-ceremony-actions"><button type="button" class="arc-btn-primary" data-arc-node="' + esc(node.id) + '">推进此节（耗 ' + esc(node.dayCost) + ' 日）</button></div>');
    host.innerHTML =
      '<div class="arc-panel arc-node-modal" data-arc-card="node_event">' +
        '<header class="arc-panel-head">' +
          '<div>' +
            '<div class="arc-panel-eyebrow">' + esc(st.segment.code + " " + st.segment.title) + (node.anchorLabel ? (" · " + esc(node.anchorLabel)) : "") + ' · 余 ' + esc(st.remainingDays) + ' 日</div>' +
            '<h2 class="arc-panel-title">' + esc(node.title) + '</h2>' +
          '</div>' +
          '<button type="button" class="arc-close-btn" data-arc-act="close">暂退</button>' +
        '</header>' +
        '<div class="arc-panel-body">' +
          '<p class="arc-narrative">' + esc(node.dialog || node.summary) + '</p>' +
          choicesHtml +
        '</div>' +
      '</div>';
    host.hidden = false;
  }

  function launchGateBattle() {
    if (!window.GameArc || !window.GameRouter) return;
    var opts = window.GameArc.prepareGateBattleOpts();
    if (!opts) return;
    if (window.GameHUD && window.GameHUD.clearToasts) window.GameHUD.clearToasts();
    closeOverlay();
    window.GameRouter.go("battle", opts);
  }

  function handleOverlayClick(e) {
    var tabBtn = e.target.closest("[data-arc-tab]");
    if (tabBtn) {
      activeTab = tabBtn.dataset.arcTab;
      renderDossier();
      return;
    }
    var gotoBtn = e.target.closest("[data-arc-goto]");
    if (gotoBtn) {
      var stG = window.GameArc.getStatus();
      var ndG = stG && stG.segment && (stG.segment.nodes || []).find(function (x) { return x.id === gotoBtn.dataset.arcGoto; });
      if (ndG && ndG.anchorBuildingId) {
        if (window.GameArc.setTrackedNode) window.GameArc.setTrackedNode(ndG.id);
        closeOverlay();
        if (window.GameRouter && window.GameRouter.go) window.GameRouter.go("map");
        if (window.GameMap && window.GameMap.focusL2Building) window.GameMap.focusL2Building(ndG.poiId || stG.segment.startPoiId, ndG.anchorBuildingId);
        toast("已定位至「" + (ndG.anchorLabel || ndG.title) + "」，点击主线建筑即可推进");
      }
      return;
    }
    var buildBtn = e.target.closest("[data-arc-build]");
    if (buildBtn) {
      var br = window.GameArc.applyBuildPreset(buildBtn.dataset.arcBuild);
      if (br && br.ok) {
        toast("已整备「" + br.label + "」" + (br.equippedNames.length ? ("：" + br.equippedNames.join(" / ")) : "（当前行囊暂无更多匹配武学）"));
        refreshShell();
        if (currentView === "dossier") renderDossier();
        else if (currentView === "node_event") closeOverlay();
      }
      return;
    }
    var nodeBtn = e.target.closest("[data-arc-node]");
    if (nodeBtn) {
      var res = window.GameArc.advanceNode(nodeBtn.dataset.arcNode, nodeBtn.dataset.arcChoice || undefined);
      if (res && res.ok) {
        var prefix = (res.wasSeen ? "【已读快进】" : "") + (res.choice ? ("【" + res.choice.label + "】") : "");
        lastDialogNote = prefix + (res.dialog || res.node.summary) +
          (res.rewardInfo && res.rewardInfo.summary ? ("（" + res.rewardInfo.summary + "）") : "");
        toast("完成「" + res.node.title + "」" + (res.rewardInfo && res.rewardInfo.summary ? (" · " + res.rewardInfo.summary) : ""));
        refreshShell();
        if (currentView === "dossier") renderDossier();
        else if (currentView === "node_event") closeOverlay();
      }
      return;
    }
    var actBtn = e.target.closest("[data-arc-act]");
    if (!actBtn) return;
    var act = actBtn.dataset.arcAct;
    if (act === "close") {
      closeOverlay();
    } else if (act === "challenge-gate") {
      launchGateBattle();
    } else if (act === "deadline-fail") {
      window.GameArc.resolveGateResult(false, "deadline");
    } else if (act === "retry-segment") {
      if (window.GameHUD && window.GameHUD.clearToasts) window.GameHUD.clearToasts();
      var r = window.GameArc.retryCurrentSegment();
      closeOverlay();
      lastDialogNote = "";
      if (window.GameRouter && window.GameRouter.go) window.GameRouter.go("map");
      refreshShell();
      if (r && r.ok) {
        toast("已重历 " + r.segment.code + " · 已读与武学图谱完整保留" + (r.wuxingGain ? "，悟性 +1" : ""));
      }
    } else if (act === "confirm-transition") {
      if (window.GameHUD && window.GameHUD.clearToasts) window.GameHUD.clearToasts();
      var trRes = window.GameArc.confirmTransition();
      closeOverlay();
      lastDialogNote = "";
      if (window.GameRouter && window.GameRouter.go) window.GameRouter.go("map");
      if (window.GameMap && window.GameMap.exitL2 && trRes && trRes.segment) window.GameMap.exitL2(trRes.segment.startPoiId, false);
      refreshShell();
      if (trRes && trRes.ok) {
        toast("已启程至 " + trRes.segment.startPoiName + " · 开启 " + trRes.segment.code + " " + trRes.segment.title);
      }
    } else if (act === "show-ending") {
      var st = window.GameArc.getStatus();
      if (st && st.arc && st.arc.endingSummary) openEndingCard(st.arc.endingSummary);
    } else if (act === "continue-roam") {
      window.GameArc.continueFreeRoam();
      closeOverlay();
      refreshShell();
      toast("证道法身之后，真实界任你纵横游历");
    } else if (act === "back-title") {
      closeOverlay();
      if (window.GameTitle && window.GameTitle.open) window.GameTitle.open();
    }
  }

  function bindEvents() {
    if (bound || !window.GameState || !window.GameState.on) return;
    bound = true;
    window.GameState.on("arc:transition_ready", function (payload) {
      if (payload && payload.transition) openTransitionCard(payload.transition);
    });
    window.GameState.on("arc:failed", function (payload) {
      if (payload && payload.failure) openFailureCard(payload.failure);
    });
    window.GameState.on("arc:completed", function (payload) {
      if (payload && payload.ending) openEndingCard(payload.ending);
    });
    window.GameState.on("arc:deadline", function (payload) {
      if (payload && payload.status) openDeadlineCard(payload.status);
    });
  }

  window.GameArcUI = {
    renderHudStrip: renderHudStrip,
    openDossier: openDossier,
    openNodeEventModal: openNodeEventModal,
    openTransitionCard: openTransitionCard,
    openFailureCard: openFailureCard,
    openEndingCard: openEndingCard,
    openDeadlineCard: openDeadlineCard,
    closeOverlay: closeOverlay,
    bindEvents: bindEvents
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents, { once: true });
  } else {
    bindEvents();
  }
})();
