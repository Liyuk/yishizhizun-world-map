/* 舆图、百科与游戏三页共用的在线反馈模块
 * 职责划分：
 *   1. 日志环形缓冲（尽早挂接 error / unhandledrejection / console.error）
 *   2. 只读诊断采集 collectDiagnostics(pageType)
 *   3. 上报客户端 submitFeedback（Worker 一键提交，失败平滑降级 GitHub Issue 预填链接）
 *   4. 反馈入口与弹窗 UI
 * 只读采集，不写任何游戏状态；不采集 cookie、token 或完整存档。
 */
(function () {
  "use strict";
  if (window.YSZZFeedback) return;

  // 部署 Cloudflare Worker 后，把 Worker 地址填在这里（例如 "https://yszz-feedback-worker.<子域>.workers.dev"）。
  // 留空时前端直接走 GitHub Issue 预填兜底。也可在页面里先设置 window.YSZZ_FEEDBACK_API 覆盖。
  var DEFAULT_WORKER_URL = "https://yszz-feedback-worker.try7loving.workers.dev";

  var ISSUE_REPO_URL = "https://github.com/Liyuk/yishizhizun-world-map/issues/new";
  var MAX_ERRORS = 25;
  var MAX_MSG = 300;
  var REQUEST_TIMEOUT_MS = 10000;
  var MAX_ISSUE_URL = 7000;
  var TYPES = [
    { id: "bug", label: "Bug 报错" },
    { id: "suggestion", label: "体验建议" },
    { id: "lore", label: "原著考据勘误" }
  ];
  var PAGE_LABELS = { atlas: "舆图", wiki: "百科", game: "游戏" };

  /* ───────────── 1. 日志环形缓冲 ───────────── */
  var recentErrors = [];
  function clip(text, max) {
    text = String(text == null ? "" : text);
    return text.length > max ? text.slice(0, max) + "…" : text;
  }
  function describe(value) {
    if (value instanceof Error) return (value.name ? value.name + ": " : "") + (value.message || "") + (value.stack ? "\n" + value.stack : "");
    if (typeof value === "string") return value;
    try { return JSON.stringify(value); } catch (_) { return String(value); }
  }
  function pushError(type, message) {
    try {
      recentErrors.push({ time: new Date().toISOString(), type: type, message: clip(message, MAX_MSG) });
      if (recentErrors.length > MAX_ERRORS) recentErrors.splice(0, recentErrors.length - MAX_ERRORS);
    } catch (_) {}
  }
  var MAX_TRACE = 15;
  var recentActions = [];
  var failedResources = [];
  function ring(list, item) {
    list.push(item);
    if (list.length > MAX_TRACE) list.splice(0, list.length - MAX_TRACE);
  }
  function short(text, max) {
    return String(text == null ? "" : text).replace(/\s+/g, " ").trim().slice(0, max);
  }
  function hidePrivate(text) {
    return String(text == null ? "" : text)
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[已隐藏]")
      .replace(/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, "[已隐藏]");
  }
  function resourcePath(url) {
    try {
      var u = new URL(String(url), location.href);
      if (u.protocol === "data:" || u.protocol === "blob:") return u.protocol + "[内联资源]";
      var p = u.pathname.replace(/(\/api\/(?:save|saves|uid|user|users)\/)[^/]+/g, "$1[已隐藏]");
      return short(hidePrivate(u.origin === location.origin ? p : u.host + p), 160);
    } catch (_) { return "[未知资源]"; }
  }
  function pushFailure(tag, url, status) {
    try {
      ring(failedResources, { time: new Date().toISOString(), tag: tag, url: resourcePath(url), status: status });
    } catch (_) {}
  }

  window.addEventListener("error", function (event) {
    try {
      var target = event && event.target;
      var tag = target && target.tagName ? String(target.tagName).toUpperCase() : "";
      if (tag === "IMG" || tag === "SCRIPT" || tag === "LINK" || tag === "AUDIO") {
        var failedUrl = target.currentSrc || target.src || target.href || "";
        pushFailure(tag, failedUrl, null);
        pushError("resource", "资源加载失败：" + resourcePath(failedUrl));
        return;
      }
      if (event && event.target && event.target !== window && (event.target.src || event.target.href)) {
        pushError("resource", "资源加载失败：" + safeAssetUrl(event.target.src || event.target.href));
        return;
      }
      var msg = event && event.message ? event.message : "未知错误";
      if (event && event.filename) msg += " @ " + safeAssetUrl(event.filename) + ":" + (event.lineno || 0);
      if (event && event.error && event.error.stack) msg += "\n" + event.error.stack;
      pushError("error", msg);
    } catch (_) {}
  }, true);
  window.addEventListener("unhandledrejection", function (event) {
    pushError("unhandledrejection", describe(event && event.reason));
  });
  try {
    var originalError = window.console && window.console.error;
    if (typeof originalError === "function") {
      window.console.error = function () {
        try {
          var parts = [];
          for (var i = 0; i < arguments.length; i++) parts.push(describe(arguments[i]));
          pushError("console.error", parts.join(" "));
        } catch (_) {}
        return originalError.apply(window.console, arguments);
      };
    }
  } catch (_) {}

  function safeAssetUrl(url) {
    try {
      var u = new URL(url, location.href);
      return u.origin === location.origin ? u.pathname : u.origin + u.pathname;
    } catch (_) { return clip(url, 120); }
  }

  try {
    var originalFetch = window.fetch;
    if (typeof originalFetch === "function") {
      window.fetch = function (input) {
        var result = originalFetch.apply(this == null ? window : this, arguments);
        try {
          var url = typeof input === "string" ? input : (input && (input.url || input.href)) || String(input || "");
          if (result && typeof result.then === "function") {
            result.then(function (res) {
              try { if (res && res.status >= 400) pushFailure("FETCH", url, res.status); } catch (_) {}
            }, function (err) {
              try { if (!err || err.name !== "AbortError") pushFailure("FETCH", url, "network"); } catch (_) {}
            });
          }
        } catch (_) {}
        return result;
      };
    }
  } catch (_) {}

  // 只读取按钮的可见文字，跳过所有表单控件和可编辑区域，绝不读取输入值。
  function visibleLabel(el) {
    var out = "";
    var visited = 0;
    function walk(node) {
      if (!node || out.length >= 80 || visited++ > 60) return;
      if (node.nodeType === 3) { out += node.nodeValue + " "; return; }
      if (node.nodeType !== 1) return;
      var tag = String(node.tagName || "").toUpperCase();
      if (/^(INPUT|TEXTAREA|SELECT|OPTION|SCRIPT|STYLE|SVG)$/.test(tag)) return;
      if (node.isContentEditable || node.hasAttribute("contenteditable")) return;
      for (var c = node.firstChild; c && out.length < 80; c = c.nextSibling) walk(c);
    }
    walk(el);
    return short(out, 80);
  }
  var AREAS = [
    ["#titleScreen", "标题页"], ["#gameTopbar", "游戏顶栏"], ["#gameScroll", "卷册"],
    ["#partyDrawer", "小队"], ["#eventModal", "事件"], ["#scene-battle", "战斗"],
    ["#scene-map", "游戏地图"], [".atlas-topbar", "舆图顶栏"], ["#scrollPanel", "舆图侧栏"],
    ["#layerPopover", "图层"], ["header", "顶栏"], ["#map", "舆图"],
    [".wiki-main", "百科"]
  ];
  window.addEventListener("click", function (event) {
    try {
      var el = event.target;
      if (el && el.nodeType !== 1) el = el.parentElement;
      if (!el || typeof el.closest !== "function") return;
      // 反馈弹窗内的操作不覆盖玩家此前的操作轨迹。
      if (el.closest("#yszzFeedbackDialog")) return;
      var area = "";
      for (var i = 0; i < AREAS.length; i++) {
        if (el.closest(AREAS[i][0])) { area = AREAS[i][1]; break; }
      }
      var label = "";
      var form = el.closest("input, textarea, select, [contenteditable]");
      if (form || el.isContentEditable) {
        form = form || el;
        var type = String(form.getAttribute("type") || "").toLowerCase();
        label = type === "password" ? "密码框" : (form.getAttribute("aria-label") || "输入控件");
      } else {
        var control = el.closest("button, a, summary, label, [role='button'], [role='tab'], [role='menuitem'], [data-act], [data-node-id], [data-cid], .leaflet-marker-icon");
        if (control) {
          label = control.getAttribute("aria-label") || control.getAttribute("title") || visibleLabel(control) || control.getAttribute("data-act") || "控件";
        } else if (String(el.tagName).toUpperCase() === "CANVAS") {
          label = "画布";
        } else {
          label = "空白区域";
        }
      }
      var summary = short(hidePrivate((area ? area + " · " : "") + label), 40);
      ring(recentActions, { time: new Date().toISOString(), action: summary });
    } catch (_) {}
  }, true);

  /* ───────────── 2. 只读诊断采集 ───────────── */
  function detectPage() {
    var path = location.pathname;
    if (/wiki\.html?$/.test(path) || document.getElementById("globalWikiSearch")) return "wiki";
    if (/game\.html?$/.test(path) || document.getElementById("gameRoot")) return "game";
    return "atlas";
  }
  function text(selector, root) {
    try {
      var el = (root || document).querySelector(selector);
      return el ? clip((el.textContent || "").replace(/\s+/g, " ").trim(), 80) : "";
    } catch (_) { return ""; }
  }
  function value(selector) {
    try {
      var el = document.querySelector(selector);
      return el ? clip(el.value || "", 80) : "";
    } catch (_) { return ""; }
  }
  function visible(el) {
    if (!el) return false;
    if (el.hidden || el.getAttribute("aria-hidden") === "true") return false;
    var cs = window.getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  }
  function safeUrl() {
    var out = location.origin + location.pathname;
    var v = "";
    try { v = new URLSearchParams(location.search).get("v") || ""; } catch (_) {}
    if (v) out += "?v=" + encodeURIComponent(clip(v, 20));
    var hash = location.hash || "";
    if (/^#[\/\w\-.%\u3400-\u9fff]*$/.test(hash)) out += clip(hash, 80);
    return out;
  }
  function detectVersion() {
    try {
      var meta = document.querySelector('meta[name="yszz-version"]');
      if (meta && meta.content) return clip(meta.content, 20);
      var scripts = document.querySelectorAll("script[src]");
      for (var i = 0; i < scripts.length; i++) {
        var m = /[?&]v=([\w.\-]+)/.exec(scripts[i].getAttribute("src") || "");
        if (m) return m[1];
      }
    } catch (_) {}
    return "";
  }

  function collectAtlas() {
    var info = {};
    info.lod = text("#lodBadge");
    info.plane = text("#planeBadge");
    info.era = text("#eraTag");
    info.search = value("#searchInput");
    var panel = document.getElementById("scrollPanel");
    if (panel && !panel.classList.contains("collapsed")) {
      var tab = text("#scrollPanel .ptab.active");
      var heading = text("#panelBody h1, #panelBody h2, #panelBody h3, #panelBody .panel-title");
      info.openPanel = [tab, heading].filter(Boolean).join(" · ");
    }
    var sel = document.querySelector(".l2-pin.is-selected, .bldg-node.is-selected");
    if (sel) info.selectedNode = clip(sel.getAttribute("data-node-id") || sel.getAttribute("aria-label") || text("", sel) || (sel.textContent || "").trim(), 60);
    var layers = {};
    document.querySelectorAll('#layerPopover input[type="checkbox"][id^="chkLayer"]').forEach(function (box) {
      layers[box.id.replace("chkLayer", "")] = !!box.checked;
    });
    if (Object.keys(layers).length) info.layers = layers;
    info.compactL2 = document.body.classList.contains("l2-compact");
    return info;
  }

  function collectWiki() {
    var info = {};
    info.view = text(".wt-tab.active") || clip((location.hash || "").replace(/^#\/?/, ""), 40);
    info.hash = clip(location.hash || "", 80);
    info.search = value("#globalWikiSearch");
    info.sideFilter = value("#sideSearch");
    var vol = document.getElementById("wikiVolSelect");
    if (vol) info.volume = vol.options[vol.selectedIndex] ? vol.options[vol.selectedIndex].text : vol.value;
    var active = document.querySelector("#charList .char-item.active .ci-name");
    if (active) info.selectedCharacter = clip(active.textContent.trim(), 40);
    else {
      var h = text("#charProfile h1, #charProfile h2, #charProfile .profile-name");
      if (h) info.selectedCharacter = h;
    }
    var camp = text("#campChips .camp-chip.active");
    if (camp) info.campFilter = camp;
    var world = text("#worldTabs .active");
    if (world) info.worldTab = world;
    if (info.view === "图谱") {
      info.graphCamp = value("#graphCampFilter");
      info.graphFocus = value("#graphFocusInput");
    }
    return info;
  }

  function readGameState() {
    try {
      if (window.GameState && typeof window.GameState.get === "function") {
        var s = window.GameState.get();
        if (s && typeof s === "object") return { state: s, source: "runtime" };
      }
    } catch (_) {}
    try {
      var raw = window.localStorage.getItem("ys_saves_v2") || window.localStorage.getItem("ys_save_v1");
      if (!raw || raw.length > 4 * 1024 * 1024) return null;
      var rec = JSON.parse(raw);
      var st = null;
      if (rec && rec.slots) {
        var slot = rec.slots[rec.activeSlot] || rec.slots.slot_1 || rec.slots[Object.keys(rec.slots)[0]];
        st = slot && (slot.state || slot);
      } else if (rec && rec.state) st = rec.state.state || rec.state;
      else st = rec;
      return st && typeof st === "object" ? { state: st, source: "localStorage" } : null;
    } catch (_) { return null; }
  }
  function poiName(id) {
    try {
      var poi = window.WORLD_DATA && window.WORLD_DATA.pois && window.WORLD_DATA.pois.find(function (p) { return p.id === id; });
      return poi ? poi.name : id || "";
    } catch (_) { return id || ""; }
  }
  function collectGame() {
    var info = {};
    var title = document.getElementById("titleScreen");
    info.onTitleScreen = !!(title && title.classList.contains("is-open"));
    var found = readGameState();
    if (found) {
      var s = found.state;
      info.source = found.source;
      info.scenario = s.scenarioId === "mengqi" ? "孟奇" : (s.scenarioId === "reincarnator" ? "轮回者" : clip(s.scenarioId || "", 30));
      info.realm = clip(s.realm || "", 20);
      if (s.storyStage != null) info.storyStage = s.storyStage;
      if (s.timelineMode) info.timelineMode = clip(s.timelineMode, 30);
      if (s.activeQuest && s.activeQuest.title) info.activeQuest = clip(s.activeQuest.title, 60);
      if (s.missionProgress && typeof s.missionProgress === "object" && s.missionProgress.stage != null) {
        info.missionStage = s.missionProgress.stage;
      }
      info.location = clip(poiName(s.currentPoiId), 40);
      if (s.activeL2Id) info.interior = clip(poiName(s.activeL2Id), 40);
      try {
        if (window.GameCalendar && s.calendar) info.date = clip(window.GameCalendar.format(window.GameCalendar.normalize(s.calendar)), 40);
        else info.date = "第" + (s.day || 1) + "日 时辰" + (s.shichen != null ? s.shichen : "");
      } catch (_) {}
      info.silver = Number(s.silver) || 0;
      info.merit = Number(s.merit) || 0;
      info.partySize = Array.isArray(s.partyIds) ? s.partyIds.length : 1;
      info.scene = clip(s.scene || "", 20);
    } else {
      info.source = "none";
    }
    var root = document.getElementById("gameRoot");
    info.inBattle = !!(root && root.classList.contains("is-fighting")) || !!(found && found.state.scene === "battle");
    var panels = [];
    document.querySelectorAll("dialog[open]").forEach(function (d) {
      if (d.id === "yszzFeedbackDialog") return;
      var t = text("h1, h2, h3", d);
      panels.push((d.id || "dialog") + (t ? "：" + t : ""));
    });
    var evt = document.getElementById("eventModal");
    if (evt && visible(evt) && evt.getAttribute("aria-hidden") !== "true") panels.push("eventModal：" + text("#eventTitle"));
    var drawer = document.getElementById("partyDrawer");
    if (drawer && drawer.getAttribute("aria-hidden") === "false") panels.push("partyDrawer");
    document.querySelectorAll(".game-scene.is-active[id]").forEach(function (sc) {
      if (sc.id !== "scene-map") panels.push(sc.id);
    });
    info.openPanels = panels.slice(0, 8);
    return info;
  }

  function collectDiagnostics(pageType) {
    var page = pageType || detectPage();
    var snap = {
      page: page,
      url: safeUrl(),
      version: detectVersion(),
      viewport: window.innerWidth + "x" + window.innerHeight + " @" + (window.devicePixelRatio || 1) + "x",
      userAgent: clip(navigator.userAgent, 240),
      language: navigator.language || "",
      timestamp: new Date().toISOString(),
      recentErrors: recentErrors.slice(-MAX_ERRORS),
      recentActions: recentActions.slice(-MAX_TRACE),
      failedResources: failedResources.slice(-MAX_TRACE)
    };
    try {
      snap.context = page === "wiki" ? collectWiki() : page === "game" ? collectGame() : collectAtlas();
    } catch (err) {
      snap.context = { note: "页面上下文采集失败" };
    }
    var json = JSON.stringify(snap);
    if (json.length > 12000) {
      snap.recentErrors = snap.recentErrors.slice(-8).map(function (e) { return { time: e.time, type: e.type, message: clip(e.message, 160) }; });
    }
    return snap;
  }

  /* ───────────── 3. 上报客户端 ───────────── */
  function workerBase() {
    var base = (typeof window.YSZZ_FEEDBACK_API === "string" && window.YSZZ_FEEDBACK_API) || DEFAULT_WORKER_URL || "";
    return base.replace(/\/+$/, "");
  }
  function typeLabel(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i].label;
    return id;
  }
  function diagnosticsText(diag) {
    return diag ? JSON.stringify(diag, null, 2) : "（未附带诊断信息）";
  }
  function buildIssueUrl(form, diag) {
    var pageName = PAGE_LABELS[(diag && diag.page) || detectPage()] || "";
    var title = "[用户反馈][" + typeLabel(form.type) + "][" + pageName + "] " + clip(form.summary, 80);
    function body(withDiag, limit) {
      var lines = ["### 反馈类型", typeLabel(form.type), "", "### 简述", form.summary, ""];
      if (form.detail) lines.push("### 详细说明", form.detail, "");
      if (form.contact) lines.push("### 联系方式", form.contact, "");
      if (withDiag && diag) {
        var d = JSON.parse(JSON.stringify(diag));
        if (limit != null) {
          d.recentErrors = (d.recentErrors || []).slice(-limit);
          d.recentActions = (d.recentActions || []).slice(-Math.max(limit, 3));
          d.failedResources = (d.failedResources || []).slice(-Math.max(limit, 2));
        }
        lines.push("### 诊断信息", "<details><summary>展开诊断快照</summary>", "", "~~~json", JSON.stringify(d, null, 1), "~~~", "</details>", "");
        if (limit != null && (diag.recentErrors || []).length > limit) lines.push("> 完整日志请粘贴玩家复制的诊断信息。");
      } else if (!withDiag) {
        lines.push("### 诊断信息", "（玩家选择不附带）");
      }
      return lines.join("\n");
    }
    var attempts = diag ? [[true, null], [true, 5], [true, 1], [true, 0], [false, null]] : [[false, null]];
    for (var i = 0; i < attempts.length; i++) {
      var url = ISSUE_REPO_URL + "?title=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body(attempts[i][0], attempts[i][1])) + "&labels=" + encodeURIComponent("user-feedback");
      if (url.length <= MAX_ISSUE_URL) return url;
    }
    return ISSUE_REPO_URL + "?title=" + encodeURIComponent(title);
  }

  function submitFeedback(payload) {
    var base = workerBase();
    if (!base) return Promise.resolve({ ok: false, reason: "no-worker" });
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, REQUEST_TIMEOUT_MS);
    return fetch(base + "/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined,
      credentials: "omit",
      mode: "cors"
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.ok && data && data.ok) return { ok: true, issueUrl: data.issueUrl || "", issueNumber: data.issueNumber || null };
        return { ok: false, reason: "http-" + res.status };
      });
    }).catch(function (err) {
      return { ok: false, reason: err && err.name === "AbortError" ? "timeout" : "network" };
    }).then(function (result) {
      clearTimeout(timer);
      return result;
    });
  }

  function copyText(str) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(str).catch(function () { return fallbackCopy(str); });
    }
    return Promise.resolve(fallbackCopy(str));
  }
  function fallbackCopy(str) {
    try {
      var ta = document.createElement("textarea");
      ta.value = str;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (_) { return false; }
  }

  /* ───────────── 4. 入口与弹窗 UI ───────────── */
  var CSS = [
    ".yszz-fb-btn{display:inline-flex;align-items:center;gap:4px;cursor:pointer;font:inherit;white-space:nowrap;flex:0 0 auto}",
    ".yszz-fb-btn svg{width:14px;height:14px;flex:0 0 auto}",
    ".atlas-topbar .yszz-fb-btn{padding-left:8px;padding-right:8px}",
    ".wt-right .yszz-fb-btn{height:30px;padding:0 9px;border-radius:6px;border:1px solid rgba(196,160,98,.38);background:rgba(32,24,16,.72);color:#e6d3a8;font-size:12px;letter-spacing:.08em}",
    ".wt-right .yszz-fb-btn:hover{border-color:rgba(214,178,112,.7);color:#f4e6c4}",
    ".title-notice .yszz-fb-title{cursor:pointer}",
    ".yszz-fb-notice{margin:0 0 10px;color:#b9a57e;font-size:12px;line-height:1.6}",
    ".yszz-fb-dialog{padding:0;border:1px solid rgba(196,160,98,.5);border-radius:10px;background:#1d1710;color:#ead9b6;width:min(520px,calc(100vw - 24px));max-height:calc(100vh - 32px);box-shadow:0 18px 48px rgba(0,0,0,.6);font-family:inherit}",
    ".yszz-fb-dialog::backdrop{background:rgba(12,8,5,.62)}",
    ".yszz-fb-dialog *{box-sizing:border-box}",
    ".yszz-fb-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(196,160,98,.25)}",
    ".yszz-fb-head h2{margin:0;font-size:17px;font-weight:600;letter-spacing:.12em;color:#f0dfb8}",
    ".yszz-fb-close{border:0;background:transparent;color:#c9b48a;font-size:20px;line-height:1;cursor:pointer;padding:2px 6px}",
    ".yszz-fb-body{padding:14px 16px 16px;overflow:auto;max-height:calc(100vh - 110px);font-size:13px}",
    ".yszz-fb-field{margin:0 0 12px}",
    ".yszz-fb-label{display:block;margin:0 0 5px;color:#cdb98f;letter-spacing:.06em}",
    ".yszz-fb-label small{color:#9c8a68;margin-left:4px}",
    ".yszz-fb-types{display:flex;flex-wrap:wrap;gap:6px}",
    ".yszz-fb-type{position:relative}",
    ".yszz-fb-type input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}",
    ".yszz-fb-type span{display:inline-block;padding:5px 11px;border-radius:14px;border:1px solid rgba(196,160,98,.35);color:#cdb98f}",
    ".yszz-fb-type input:checked+span{border-color:#c8a463;background:rgba(160,124,62,.22);color:#f4e6c4}",
    ".yszz-fb-type input:focus-visible+span{outline:1px solid #e0c48a;outline-offset:2px}",
    ".yszz-fb-input,.yszz-fb-text{width:100%;padding:7px 9px;border-radius:6px;border:1px solid rgba(196,160,98,.32);background:rgba(10,8,5,.55);color:#f0e2c4;font:inherit}",
    ".yszz-fb-text{min-height:84px;resize:vertical}",
    ".yszz-fb-input:focus,.yszz-fb-text:focus{outline:none;border-color:rgba(214,178,112,.75)}",
    ".yszz-fb-check{display:flex;align-items:center;gap:6px;color:#cdb98f;cursor:pointer}",
    ".yszz-fb-diag{margin-top:8px}",
    ".yszz-fb-diag summary{cursor:pointer;color:#b9a57e}",
    ".yszz-fb-pre{margin:6px 0;padding:8px;max-height:180px;overflow:auto;border-radius:6px;border:1px solid rgba(196,160,98,.22);background:rgba(8,6,4,.6);color:#d8c7a2;font-size:11px;white-space:pre-wrap;word-break:break-all}",
    ".yszz-fb-mini{padding:4px 10px;border-radius:5px;border:1px solid rgba(196,160,98,.38);background:transparent;color:#dcc79a;font:inherit;font-size:12px;cursor:pointer}",
    ".yszz-fb-hp{position:absolute!important;left:-10000px!important;width:1px;height:1px;overflow:hidden}",
    ".yszz-fb-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}",
    ".yszz-fb-submit{padding:7px 18px;border-radius:6px;border:1px solid #b8924f;background:rgba(140,104,48,.35);color:#f6e8c6;font:inherit;letter-spacing:.1em;cursor:pointer}",
    ".yszz-fb-submit[disabled]{opacity:.55;cursor:default}",
    ".yszz-fb-status{margin-top:10px;line-height:1.6;color:#dcc79a}",
    ".yszz-fb-status a{color:#f0d79a}",
    ".yszz-fb-status.is-error{color:#e2a08c}",
    ".yszz-fb-fallback{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}",
    "@media (max-width:720px){.atlas-topbar .yszz-fb-btn span,.wt-right .yszz-fb-btn span{display:none}.atlas-topbar .yszz-fb-btn,.wt-right .yszz-fb-btn{padding-left:6px;padding-right:6px}}",
"@media (max-width: 900px){\n.atlas-topbar{height:auto;min-height:50px;align-content:flex-start}\n.atlas-topbar .topbar-right{flex:1 1 100%;width:100%;max-width:100%;min-width:0;flex-wrap:wrap;justify-content:flex-start}\n.atlas-topbar .topbar-center{flex:0 0 100%}\n.atlas-topbar .search-wrap{min-width:0;flex:1 1 120px}\n.atlas-topbar .search-wrap input{width:100%;box-sizing:border-box}\n.atlas-topbar #wikiMenuWrap .wiki-dropdown{right:auto;left:0}\n}",
"@media (max-width: 900px){\n#gameRoot:not(.is-arena) #gameTopbar{display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px;box-sizing:border-box}\n#gameRoot #gameTopbar > .hud-hero,#gameRoot #gameTopbar > .hud-purse,#gameRoot #gameTopbar > .hud-calendar{position:relative !important;inset:auto !important;transform:none !important;left:auto !important;right:auto !important;top:auto !important;min-width:0 !important;max-width:100% !important;box-sizing:border-box !important}\n#gameRoot #gameTopbar > .hud-hero{order:1;width:100% !important;padding:3px 6px !important;display:flex;align-items:center;gap:6px;flex-wrap:wrap}\n#gameRoot #gameTopbar .hud-hero .tb-player{grid-template-columns:32px minmax(0,1fr) !important;column-gap:6px !important;row-gap:3px !important;width:100% !important;flex:1 1 140px}\n#gameRoot #gameTopbar .hud-avatar-ring{width:32px !important;height:32px !important}\n#gameRoot #gameTopbar .hud-avatar-ring img{width:100% !important;height:100% !important}\n#gameRoot #gameTopbar .tb-pname{font-size:13px !important}\n#gameRoot #gameTopbar .hud-hero .tb-bars{margin:0 !important;flex-direction:row !important;align-items:center;gap:4px !important}\n#gameRoot #gameTopbar > .hud-purse{order:2;width:100% !important;max-width:100% !important;display:flex !important;flex-wrap:wrap !important;justify-content:space-between !important;align-items:center !important;gap:4px !important}\n#gameRoot #gameTopbar .hud-purse .tb-resources{padding:4px 2px !important}\n#gameRoot #gameTopbar .hud-purse .tb-stat{padding:0 3px !important;gap:2px !important}\n#gameRoot #gameTopbar .hud-purse .tb-actions{margin-left:auto}\n#gameRoot #gameTopbar .hud-purse .tb-actions input[data-act=\"volume\"]{width:28px !important;min-width:28px !important;flex:0 0 28px !important}\n#gameRoot #gameTopbar .hud-tracker{flex:0 0 100% !important;margin:0 !important}\n#gameRoot #gameTopbar .hud-timeline-bar{flex-direction:row !important;flex-wrap:wrap;justify-content:flex-end}\n#gameRoot #gameTopbar > .hud-calendar{order:3;padding:3px 24px !important;width:auto !important}\n#gameRoot #gameTopbar .hud-calendar > div{flex-direction:row !important;flex-wrap:wrap;justify-content:center;gap:6px !important}\n#gameRoot #gameTopbar .hud-calendar strong{font-size:16px !important}\n#gameRoot #gameTopbar .hud-calendar > div{flex-direction:column !important;gap:1px !important}\n#gameRoot #gameTopbar .hud-calendar time{font-size:10px !important;letter-spacing:.02em !important;white-space:nowrap}\n#gameRoot #gameTopbar > .hud-calendar{flex-direction:column !important;flex-wrap:nowrap !important;gap:2px !important;padding:6px 32px !important;width:100% !important;height:auto !important}\n#gameRoot #gameTopbar .hud-calendar > div:first-of-type{width:100% !important;flex:none !important;height:auto !important}\n#gameRoot #gameTopbar .hud-calendar time{white-space:normal !important;line-height:1.4 !important}\n#gameRoot #gameTopbar .hud-calendar .hud-weather-pill{position:static !important;margin:0 !important}\n}",
].join("\n");

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9h8M8 12h5"/></svg>';

  var dialog = null;
  var lastFocus = null;
  var page = null;

  function makeButton(extraClass) {
    var b = document.createElement("button");
    b.type = "button";
    b.id = "btnFeedback";
    b.className = "yszz-fb-btn " + extraClass;
    b.title = "在线反馈";
    b.setAttribute("aria-label", "在线反馈");
    b.setAttribute("aria-haspopup", "dialog");
    b.innerHTML = ICON + "<span>反馈</span>";
    b.addEventListener("click", function (e) { e.stopPropagation(); openDialog(); });
    return b;
  }

  function mountEntry() {
    if (document.getElementById("btnFeedback")) return;
    if (page === "atlas") {
      var right = document.querySelector(".atlas-topbar .topbar-right");
      if (!right) return;
      right.appendChild(makeButton("hud-btn"));
    } else if (page === "wiki") {
      var wr = document.querySelector(".wt-right");
      if (!wr) return;
      var wb = makeButton("");
      var back = document.getElementById("btnBackToMap");
      if (back && back.parentNode === wr) wr.insertBefore(wb, back);
      else wr.appendChild(wb);
    } else {
      // 游戏内与标题页入口由 hud.js、title.js 直接渲染在正常文档流中。
      document.addEventListener("click", function (e) {
        var el = e.target;
        if (el && el.nodeType !== 1) el = el.parentElement;
        var trigger = el && el.closest ? el.closest("[data-feedback-open]") : null;
        if (!trigger) return;
        e.preventDefault();
        e.stopPropagation();
        openDialog();
      });
    }
  }

  function buildDialog() {
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "yszzFeedbackDialog";
    dialog.className = "yszz-fb-dialog";
    dialog.setAttribute("aria-labelledby", "yszzFbTitle");
    var typeHtml = TYPES.map(function (t, i) {
      return '<label class="yszz-fb-type"><input type="radio" name="yszzFbType" value="' + t.id + '"' + (i === 0 ? " checked" : "") + '><span>' + t.label + "</span></label>";
    }).join("");
    dialog.innerHTML =
      '<form method="dialog" class="yszz-fb-form" novalidate>' +
        '<div class="yszz-fb-head"><h2 id="yszzFbTitle">在线反馈</h2><button type="button" class="yszz-fb-close" data-fb-close aria-label="关闭">×</button></div>' +
        '<div class="yszz-fb-body">' +
          '<div class="yszz-fb-field"><span class="yszz-fb-label">反馈类型</span><div class="yszz-fb-types" role="radiogroup">' + typeHtml + "</div></div>" +
          '<div class="yszz-fb-field"><label class="yszz-fb-label" for="yszzFbSummary">简述<small>必填</small></label><input class="yszz-fb-input" id="yszzFbSummary" maxlength="80" placeholder="例如：战斗界面按钮点不到" required></div>' +
          '<div class="yszz-fb-field"><label class="yszz-fb-label" for="yszzFbDetail">详细说明<small>选填</small></label><textarea class="yszz-fb-text" id="yszzFbDetail" maxlength="2000" placeholder="复现步骤、期望表现或勘误依据"></textarea></div>' +
          '<div class="yszz-fb-field"><label class="yszz-fb-label" for="yszzFbContact">联系方式<small>选填，GitHub ID 或邮箱</small></label><input class="yszz-fb-input" id="yszzFbContact" maxlength="120" autocomplete="off"></div>' +
          '<div class="yszz-fb-hp" aria-hidden="true"><label>网站<input type="text" id="yszzFbWebsite" name="website" tabindex="-1" autocomplete="off"></label></div>' +
          '<div class="yszz-fb-field"><label class="yszz-fb-check"><input type="checkbox" id="yszzFbAttach" checked>附带当前页面状态与报错日志</label>' +
            '<details class="yszz-fb-diag" id="yszzFbDiagBox"><summary>查看诊断信息</summary><pre class="yszz-fb-pre" id="yszzFbPreview"></pre><button type="button" class="yszz-fb-mini" id="yszzFbCopy">复制诊断信息</button></details></div>' +
          '<p class="yszz-fb-notice" id="yszzFbNotice">提交后将公开创建 GitHub Issue；勾选附带诊断仅发送当前页面状态、近期操作与报错摘要，不含个人隐私。</p>' +
          '<div class="yszz-fb-actions"><button type="button" class="yszz-fb-mini" data-fb-close>取消</button><button type="submit" class="yszz-fb-submit" id="yszzFbSubmit">提交反馈</button></div>' +
          '<div class="yszz-fb-status" id="yszzFbStatus" role="status" aria-live="polite"></div>' +
        "</div>" +
      "</form>";
    document.body.appendChild(dialog);

    dialog.querySelectorAll("[data-fb-close]").forEach(function (b) { b.addEventListener("click", closeDialog); });
    dialog.addEventListener("cancel", function (e) { e.preventDefault(); closeDialog(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) closeDialog(); });
    dialog.addEventListener("keydown", function (e) { e.stopPropagation(); });
    dialog.addEventListener("keyup", function (e) { e.stopPropagation(); });
    var box = dialog.querySelector("#yszzFbDiagBox");
    box.addEventListener("toggle", refreshPreview);
    dialog.querySelector("#yszzFbCopy").addEventListener("click", function () {
      var self = this;
      copyText(diagnosticsText(collectDiagnostics(page))).then(function () {
        self.textContent = "已复制";
        setTimeout(function () { self.textContent = "复制诊断信息"; }, 1600);
      });
    });
    dialog.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); onSubmit(); });
    return dialog;
  }

  function refreshPreview() {
    if (!dialog) return;
    dialog.querySelector("#yszzFbPreview").textContent = diagnosticsText(collectDiagnostics(page));
  }

  function setStatus(html, isError) {
    var el = dialog.querySelector("#yszzFbStatus");
    el.innerHTML = html;
    el.classList.toggle("is-error", !!isError);
  }

  function openDialog() {
    buildDialog();
    lastFocus = document.activeElement;
    setStatus("", false);
    refreshPreview();
    if (typeof dialog.showModal === "function") { if (!dialog.open) dialog.showModal(); }
    else dialog.setAttribute("open", "");
    var input = dialog.querySelector("#yszzFbSummary");
    if (input) input.focus();
  }
  function closeDialog() {
    if (!dialog) return;
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
    if (lastFocus && typeof lastFocus.focus === "function") { try { lastFocus.focus(); } catch (_) {} }
  }

  function readForm() {
    var checked = dialog.querySelector('input[name="yszzFbType"]:checked');
    return {
      type: checked ? checked.value : "bug",
      summary: dialog.querySelector("#yszzFbSummary").value.trim(),
      detail: dialog.querySelector("#yszzFbDetail").value.trim(),
      contact: dialog.querySelector("#yszzFbContact").value.trim(),
      website: dialog.querySelector("#yszzFbWebsite").value,
      attach: dialog.querySelector("#yszzFbAttach").checked
    };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function safeIssueHref(url) {
    return typeof url === "string" && url.indexOf("https://github.com/Liyuk/yishizhizun-world-map/issues/") === 0 ? url : "";
  }

  function showFallback(form, diag, why) {
    var url = buildIssueUrl(form, diag);
    var lead = why === "no-worker" ? "将通过 GitHub Issue 提交。" : "在线提交暂时不可用，已为你准备好 GitHub Issue 兜底。";
    setStatus(escapeHtml(lead) + "请复制诊断信息后打开 GitHub，按需粘贴到正文。", false);
    var wrap = document.createElement("div");
    wrap.className = "yszz-fb-fallback";
    wrap.innerHTML =
      '<button type="button" class="yszz-fb-mini" id="yszzFbCopyAll">一键复制完整诊断日志</button>' +
      '<a class="yszz-fb-submit" id="yszzFbOpenIssue" target="_blank" rel="noopener noreferrer" href="' + escapeHtml(url) + '">打开 GitHub 提交</a>';
    dialog.querySelector("#yszzFbStatus").appendChild(wrap);
    wrap.querySelector("#yszzFbCopyAll").addEventListener("click", function () {
      var self = this;
      var full = "【" + typeLabel(form.type) + "】" + form.summary + (form.detail ? "\n" + form.detail : "") + "\n\n" + diagnosticsText(diag);
      copyText(full).then(function () { self.textContent = "已复制"; });
    });
  }

  var submitting = false;
  function onSubmit() {
    if (submitting) return;
    var form = readForm();
    if (!form.summary) {
      setStatus("请先填写简述。", true);
      dialog.querySelector("#yszzFbSummary").focus();
      return;
    }
    var diag = form.attach ? collectDiagnostics(page) : null;
    if (!workerBase()) { showFallback(form, diag, "no-worker"); return; }
    submitting = true;
    var btn = dialog.querySelector("#yszzFbSubmit");
    btn.disabled = true;
    setStatus("正在提交…", false);
    submitFeedback({
      type: form.type,
      summary: form.summary,
      detail: form.detail,
      contact: form.contact,
      website: form.website,
      page: page,
      diagnostics: diag
    }).then(function (res) {
      submitting = false;
      btn.disabled = false;
      if (res.ok) {
        var href = safeIssueHref(res.issueUrl);
        setStatus("提交成功，感谢反馈！" + (href ? ' 已创建 <a href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">GitHub Issue #' + escapeHtml(res.issueNumber || "") + "</a>" : ""), false);
        return;
      }
      showFallback(form, diag, res.reason);
    });
  }

  function boot() {
    page = detectPage();
    var style = document.createElement("style");
    style.id = "yszzFeedbackStyle";
    style.textContent = CSS;
    document.head.appendChild(style);
    mountEntry();
  }

  window.YSZZFeedback = {
    collectDiagnostics: collectDiagnostics,
    buildIssueUrl: buildIssueUrl,
    submitFeedback: submitFeedback,
    getRecentErrors: function () { return recentErrors.slice(); },
    open: openDialog,
    close: closeDialog,
    page: detectPage
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
