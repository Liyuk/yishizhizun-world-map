(function () {
  "use strict";

  var ORIGINS = [
    { id: "shaolin", name: "少林杂役", desc: "自少林下院起手，根基扎实，先求活命。" },
    { id: "clan", name: "世家子弟", desc: "出身名门，见多识广，此行先访少林。" },
    { id: "wanderer", name: "散修剑客", desc: "无门无派，行走江湖，剑走偏锋。" },
    { id: "canon", name: "原著角色直扮", desc: "直接扮演孟奇、江芷微、齐正言或顾小桑。" }
  ];
  var CANON = [
    { id: "char_001", name: "孟奇", desc: "真定出身，后成狂刀苏孟。" },
    { id: "char_003", name: "江芷微", desc: "洗剑阁剑仙苗子，锋芒毕露。" },
    { id: "char_004", name: "齐正言", desc: "外冷内热，剑心澄澈。" },
    { id: "char_002", name: "顾小桑", desc: "笑语藏锋，因果难测。" }
  ];
  var WEAPONS = [
    { id: "刀", name: "刀", desc: "刚猛开路，适合近身破势。" },
    { id: "剑", name: "剑", desc: "轻灵多变，利于拆招反击。" },
    { id: "棍", name: "棍", desc: "横扫稳健，守中带攻。" }
  ];

  var inited = false;
  var root = null;
  var modal = null;
  var backdrop = null;
  var modalTrigger = null;
  var cloudBusy = false;
  var icon = window.GameIcons.svg;
  var createStep = 1;
  var draft = { origin: "shaolin", canonId: "char_001", weapon: "刀" };

  function $(id) { return document.getElementById(id); }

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

  function playUi() {
    if (window.GameAudio && window.GameAudio.unlockBgm) window.GameAudio.unlockBgm();
    if (window.GameAudio && window.GameAudio.play) window.GameAudio.play("page");
  }

  function saveApi() { return window.GameSave || null; }

  function statusLabel(status) {
    if (status === "syncing") return "同步中";
    if (status === "synced") return "已同步";
    if (status === "offline") return "离线";
    if (status === "conflict") return "冲突";
    return "待命";
  }

  function mountBackdrop() {
    var Pixi = window.PIXI;
    if (backdrop || !Pixi || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var app;
    var texture;
    try {
      app = new Pixi.Application({
        resizeTo: root, backgroundAlpha: 0, antialias: true,
        resolution: Math.min(1.5, window.devicePixelRatio || 1)
      });
      app.ticker.maxFPS = 30;
      var stamp = document.createElement("canvas");
      stamp.width = 512;
      stamp.height = 256;
      var brush = stamp.getContext("2d");
      for (var i = 0; i < 32; i++) {
        var x = 110 + Math.random() * 292;
        var y = 80 + Math.random() * 96;
        var r = 22 + Math.random() * 51;
        var wash = brush.createRadialGradient(x, y, 0, x, y, r);
        wash.addColorStop(0, "rgba(204, 197, 163, .24)");
        wash.addColorStop(.45, "rgba(128, 133, 113, .16)");
        wash.addColorStop(1, "rgba(72, 84, 73, 0)");
        brush.fillStyle = wash;
        brush.fillRect(x - r, y - r, r * 2, r * 2);
      }
      texture = Pixi.Texture.from(stamp);
      var clouds = Array.from({ length: 10 }, function (_, i) {
        var sprite = new Pixi.Sprite(texture);
        sprite.anchor.set(.5);
        sprite.rotation = Math.sin(i * 2) * .22;
        sprite.alpha = .23 + i % 3 * .08;
        app.stage.addChild(sprite);
        return { sprite: sprite, x: i / 10, y: .22 + (i % 4) * .22, speed: .0015 + i % 3 * .001 };
      });
      var motes = new Pixi.Graphics();
      app.stage.addChild(motes);
      var sparks = Array.from({ length: 64 }, function () {
        return { x: Math.random(), y: Math.random(), size: .65 + Math.random() * 1.45, phase: Math.random() * 7 };
      });
      var time = 0;
      app.ticker.add(function (delta) {
        time += Math.min(delta, 4) / 60;
        var width = app.screen.width;
        var height = app.screen.height;
        clouds.forEach(function (cloud) {
          var x = ((cloud.x + time * cloud.speed) % 1) * 1.6 - .3;
          cloud.sprite.position.set(x * width, (cloud.y + Math.sin(time * .14 + cloud.x * 9) * .06) * height);
          cloud.sprite.scale.set(Math.max(.9, width / 950), Math.max(.7, height / 720));
        });
        motes.clear();
        sparks.forEach(function (spark) {
          var x = ((spark.x + time * .006) % 1) * width;
          var y = (1 + (spark.y - time * (.009 + spark.size * .003)) % 1) % 1 * height;
          var alpha = .18 + (.5 + .5 * Math.sin(time * 1.5 + spark.phase)) * .6;
          motes.beginFill(0xc89749, alpha * .18).drawCircle(x, y, spark.size * 2.9).endFill();
          motes.beginFill(0xf7d795, alpha).drawCircle(x, y, spark.size).endFill();
        });
      });
      app.view.className = "title-backdrop";
      app.view.setAttribute("aria-hidden", "true");
      root.prepend(app.view);
      backdrop = { app: app, texture: texture };
    } catch (err) {
      if (app) app.destroy(true, { children: true });
      texture?.destroy(true);
    }
  }

  function destroyBackdrop() {
    if (!backdrop) return;
    backdrop.app.destroy(true, { children: true });
    backdrop.texture.destroy(true);
    backdrop = null;
  }

  function renderMenu() {
    var buttons = [
      ["new", "spark", "新的游戏"],
      ["load", "load", "读取存档"],
      ["arena", "arena", "诸天竞技场"],
      ["atlas", "map", "舆图与百科"],
      ["credits", "credits", "感谢名单"],
      ["exit", "exit", "离开游戏"]
    ];
    root.innerHTML =
      '<div class="title-frame" aria-hidden="true"></div>' +
      '<div class="title-content">' +
        '<div class="title-hero">' + window.GameIcons.logo("title-crest") +
          '<h1 class="title-name">一世之尊</h1>' +
          '<p class="title-sub">非官方非营利开源同人 · 大晋江湖志</p>' +
          '<nav class="title-menu" aria-label="主菜单">' +
            buttons.map(function ([act, glyph, label]) {
              return '<button type="button" class="title-btn" data-act="' + act + '">' + icon(glyph) + '<span>' + label + '</span></button>';
            }).join("") +
          '</nav>' +
        '</div>' +
        '<footer class="title-notice">' +
          '<small>非官方非营利同人作品 · 原著《一世之尊》版权归爱潜水的乌贼及阅文集团所有</small>' +
          '<button type="button" class="title-uid" data-act="cloud">' + icon("cloud") +
            '<span>云档</span><span data-cloud-status></span></button>' +
        '</footer>' +
      '</div><div class="title-modal" id="titleModal"></div>';
    modal = $("titleModal");
  }

  function closeModal(restoreFocus = true) {
    if (!modal?.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.innerHTML = "";
    root.querySelector(".title-content").inert = false;
    if (restoreFocus) modalTrigger?.focus();
    modalTrigger = null;
  }

  function openModal(html) {
    if (!modal.classList.contains("is-open")) modalTrigger = document.activeElement;
    var oldAction = modal.contains(document.activeElement) ? document.activeElement.dataset.act : "";
    modal.innerHTML = html;
    modal.classList.add("is-open");
    root.querySelector(".title-content").inert = true;
    var focus = Array.from(modal.querySelectorAll("button")).find(function (button) {
      return oldAction && button.dataset.act === oldAction && !button.disabled;
    });
    (focus || modal.querySelector("[data-act=close-modal]")).focus();
  }

  function scrollShell(title, body, foot) {
    return (
      '<div class="title-scroll" role="dialog" aria-modal="true" aria-labelledby="titleModalHeading">' +
        '<div class="title-scroll-head">' +
          '<h2 id="titleModalHeading">' + esc(title) + "</h2>" +
          '<button type="button" class="btn-ink" data-act="close-modal">收卷</button>' +
        "</div>" +
        '<div class="title-scroll-body">' + body + "</div>" +
        (foot ? '<div class="title-scroll-foot">' + foot + "</div>" : "") +
      "</div>"
    );
  }

  function copyUid() {
    var uid = saveApi()?.getUid();
    if (!uid) return toast("UID 尚未分配");
    $("titleCurrentUid")?.select();
    navigator.clipboard?.writeText(uid).then(function () {
      toast("已复制 UID");
    }).catch(function () {
      $("titleCurrentUid")?.select();
    });
  }

  function enterGame(sceneName) {
    saveApi()?.armAutoSave(true);
    close();
    var state = window.GameState.get();
    if (!["map", "hub", "battle", "codex"].includes(sceneName)) sceneName = "map";
    var opts = sceneName === "map" ? {
      poiId: state.currentPoiId,
      enterL2: state.activeL2Id === state.currentPoiId,
      openDrawer: true
    } : {};
    window.GameRouter.go(sceneName, opts);
  }

  function onContinue() {
    var save = saveApi();
    if (!save?.loadLocal()) return toast("无法读取本地存档");
    enterGame(window.GameState.get().scene);
  }

  function originButtons() {
    return ORIGINS.map(function (item) {
      return (
        '<button type="button" class="title-choice' + (draft.origin === item.id ? " is-active" : "") + '" data-origin="' + item.id + '">' +
          "<strong>" + esc(item.name) + "</strong><span>" + esc(item.desc) + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function canonButtons() {
    return CANON.map(function (item) {
      return (
        '<button type="button" class="title-choice' + (draft.canonId === item.id ? " is-active" : "") + '" data-canon="' + item.id + '">' +
          "<strong>" + esc(item.name) + "</strong><span>" + esc(item.desc) + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function weaponButtons() {
    return WEAPONS.map(function (item) {
      return (
        '<button type="button" class="title-choice' + (draft.weapon === item.id ? " is-active" : "") + '" data-weapon="' + item.id + '">' +
          "<strong>" + esc(item.name) + "</strong><span>" + esc(item.desc) + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function originName() {
    var found = ORIGINS.filter(function (item) { return item.id === draft.origin; })[0];
    return found ? found.name : "少林杂役";
  }

  function canonName() {
    var found = CANON.filter(function (item) { return item.id === draft.canonId; })[0];
    return found ? found.name : "孟奇";
  }

  function renderCreate() {
    var body = "";
    var foot = "";
    if (createStep === 1) {
      body = '<p class="title-step">第一步 · 选择出身</p><div class="title-choice-grid">' + originButtons() + "</div>";
      if (draft.origin === "canon") {
        body += '<p class="title-step" style="margin-top:14px">直扮角色</p><div class="title-choice-grid">' + canonButtons() + "</div>";
      }
      foot = '<button type="button" class="btn-gold" data-act="create-next">下一步</button>';
    } else if (createStep === 2) {
      body = '<p class="title-step">第二步 · 选择初始主兵刃</p><div class="title-choice-grid">' + weaponButtons() + "</div>";
      foot = '<button type="button" class="btn-ink" data-act="create-back">上一步</button><button type="button" class="btn-gold" data-act="create-next">下一步</button>';
    } else {
      body =
        '<p class="title-step">第三步 · 确认开局</p>' +
        '<div class="title-confirm">' +
          "<div>出身：<em>" + esc(originName()) + "</em></div>" +
          (draft.origin === "canon" ? "<div>角色：<em>" + esc(canonName()) + "</em></div>" : "") +
          "<div>主兵刃：<em>" + esc(draft.weapon) + "</em></div>" +
          "<div>启程 · 少林寺 · " + esc(window.GameCalendar.format(window.GameCalendar.DEFAULT_START)) + "</div>" +
          (saveApi()?.hasSave() ? "<div>此举将覆盖本地存档。</div>" : "") +
        "</div>";
      foot = '<button type="button" class="btn-ink" data-act="create-back">上一步</button><button type="button" class="btn-crimson" data-act="create-confirm">确认开局</button>';
    }
    openModal(scrollShell("新的游戏", body, foot));
  }

  function startNewGame() {
    var save = saveApi();
    if (!save) return;
    save.resetSave({
      origin: draft.origin,
      canonId: draft.canonId,
      weapon: draft.weapon,
      currentPoiId: "poi_shaolin"
    });
    enterGame("map");
    toast("新一世已开 · " + originName() + " · " + draft.weapon);
  }

  function renderCloud() {
    var save = saveApi();
    var uid = save?.getUid() || "";
    var sum = save?.hasSave() ? save.getSummary() : null;
    var location = sum && window.WORLD_DATA?.pois?.find(function (poi) { return poi.id === sum.currentPoiId; });
    var local = sum ? `<dl class="title-save-summary">
      <div><dt>轮回者</dt><dd>${esc(sum.name)} · ${esc(sum.realm)}</dd></div>
      <div><dt>日期</dt><dd>${esc(window.GameCalendar.format(sum.calendar))}</dd></div>
      <div><dt>所在</dt><dd>${esc(location?.name || sum.currentPoiId)}</dd></div>
      <div><dt>盘缠与功德</dt><dd>${icon("silver")} 银两 ${esc(sum.silver)} 两 · ${icon("merit")} 善功 ${esc(sum.merit)}</dd></div>
      </dl>` : '<p class="title-step">尚无本地存档。可输入 UID 取回云档。</p>';
    var body = local +
      '<div class="title-field"><label for="titleCurrentUid">本机 UID</label><div class="title-row">' +
      '<input id="titleCurrentUid" type="text" readonly value="' + esc(uid) + '" />' +
      '<button type="button" class="btn-ink" data-act="copy-uid">复制 UID</button></div></div>' +
      '<div class="title-field"><label for="titlePullUid">云档 UID</label><input id="titlePullUid" type="text" value="' + esc(uid) + '" placeholder="YS-XXXX-XXXX" /></div>' +
      '<div class="title-row">' +
        '<button type="button" class="btn-gold" data-act="pull-uid">' + icon("cloud") + ' 拉取云档</button>' +
        '<button type="button" class="btn-ink" data-act="push-cloud"' + (sum ? "" : " disabled") + '>同步本地存档</button>' +
        '<button type="button" class="btn-ink" data-act="toggle-cloud">自动云同步 · ' + (save?.isCloudEnabled() ? "开启" : "关闭") + '</button>' +
      '</div><p class="title-cloud-feedback" data-cloud-feedback role="status"></p>' +
      '<details class="title-field"><summary>导入导出 JSON 存档</summary>' +
      '<label for="titleImportJson">粘贴存档 JSON</label><textarea id="titleImportJson"></textarea>' +
      '<div class="title-row"><button type="button" class="btn-ink" data-act="export-save"' + (sum ? "" : " disabled") + '>导出 JSON</button>' +
      '<button type="button" class="btn-crimson" data-act="import-save">导入存档</button></div></details>';
    var foot = sum ? '<button type="button" class="btn-gold" data-act="continue">' + icon("map") + ' 继续游历</button>' : "";
    openModal(scrollShell("读取存档与云同步", body, foot));
  }

  function renderCredits() {
    var repo = "https://github.com/Liyuk/yishizhizun-world-map";
    openModal(scrollShell("感谢名单", `
      <div class="title-credits">
        <p>本作由《一世之尊》爱好者制作，是<strong>非官方、非营利开源同人作品</strong>。无付费、无广告、无打赏、无任何商业用途。</p>
        <p>原著《一世之尊》版权归原作者爱潜水的乌贼及阅文集团、起点中文网等相关版权方所有。敬请支持起点中文网正版阅读。</p>
        <p>零原著正文声明：全部数据为结构化元数据与原创二创梗概，不含任何原著正文段落。</p>
        <p>项目源码采用 <a href="${repo}/blob/feat/web-game/LICENSE" target="_blank" rel="noopener">MIT 协议</a>。感谢 Leaflet、PixiJS、GSAP、Howler.js，以及开源字体与合成音效的贡献者。第三方项目及素材遵循各自适用的许可。</p>
        <p>通知与下架（Notice &amp; Takedown）：如原作者或版权方认为有侵权之处，请通过 <a href="${repo}/issues" target="_blank" rel="noopener">GitHub Issue</a> 或仓库联系方式通知我们。收到通知后，我们将立即修改或下架相关内容。</p>
      </div>`, ""));
  }

  function renderExit() {
    openModal(scrollShell("离开游戏", '<p>确认暂离大晋江湖，返回封面？</p>',
      '<button type="button" class="btn-ink" data-act="close-modal">取消</button>' +
      '<button type="button" class="btn-gold" data-act="confirm-exit">返回封面</button>'));
  }

  async function transferCloud(pull) {
    var save = saveApi();
    var uid = $("titlePullUid").value.trim();
    var result;
    var message;
    cloudBusy = true;
    var dialog = modal.querySelector(".title-scroll");
    var enabledButtons = Array.from(dialog.querySelectorAll("button:enabled"));
    enabledButtons.forEach(function (button) { button.disabled = true; });
    dialog.setAttribute("aria-busy", "true");
    modal.querySelector("[data-cloud-feedback]").textContent = "同步中";
    try {
      if (pull) result = await save.switchUid(uid);
      else if (save.isCloudEnabled()) result = await save.syncNow(false);
      else result = { skipped: true };
      if (pull) {
        message = !result.ok ? "UID 无效" : result.save ? "已取回云档" :
          save.getCloudStatus() === "offline" ? "云端暂不可用" : "云端暂无此 UID 存档";
      } else {
        message = result.ok ? "云端同步完成" : result.conflict ? "发现云档冲突" : result.skipped ? "云同步已关闭" : "云端暂不可用";
      }
    } catch (err) {
      message = "云端暂不可用";
    } finally {
      cloudBusy = false;
    }
    if (pull && result?.save) renderCloud();
    else {
      enabledButtons.forEach(function (button) { button.disabled = false; });
      dialog.removeAttribute("aria-busy");
      if (!result?.conflict) dialog.querySelector(pull ? "[data-act=pull-uid]" : "[data-act=push-cloud]").focus();
    }
    modal.querySelector("[data-cloud-feedback]").textContent = message;
  }

  function downloadExport() {
    var save = saveApi();
    if (!save) return;
    var blob = new Blob([save.exportJson()], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "yishizhizun-save.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("已导出 JSON 存档");
  }

  function onRootClick(ev) {
    if (cloudBusy) return;
    var modalOpen = modal && modal.classList.contains("is-open");
    if (modalOpen && ev.target === modal) {
      closeModal();
      return;
    }
    var actEl = ev.target.closest("[data-act]");
    var originEl = ev.target.closest("[data-origin]");
    var canonEl = ev.target.closest("[data-canon]");
    var weaponEl = ev.target.closest("[data-weapon]");
    if (originEl) {
      draft.origin = originEl.getAttribute("data-origin");
      renderCreate();
      return;
    }
    if (canonEl) {
      draft.canonId = canonEl.getAttribute("data-canon");
      renderCreate();
      return;
    }
    if (weaponEl) {
      draft.weapon = weaponEl.getAttribute("data-weapon");
      renderCreate();
      return;
    }
    if (!actEl) return;
    var act = actEl.getAttribute("data-act");
    playUi();
    if (act === "continue") onContinue();
    else if (act === "new") { createStep = 1; renderCreate(); }
    else if (act === "load" || act === "cloud") renderCloud();
    else if (act === "arena") { close(); window.GameBattle.openArena(); }
    else if (act === "atlas") window.open("index.html", "_blank", "noopener");
    else if (act === "credits") renderCredits();
    else if (act === "exit") renderExit();
    else if (act === "confirm-exit") {
      draft = { origin: "shaolin", canonId: "char_001", weapon: "刀" };
      createStep = 1;
      closeModal(false);
      root.querySelector("[data-act=new]").focus();
    }
    else if (act === "copy-uid") copyUid();
    else if (act === "close-modal") closeModal();
    else if (act === "create-next") { createStep = Math.min(3, createStep + 1); renderCreate(); }
    else if (act === "create-back") { createStep = Math.max(1, createStep - 1); renderCreate(); }
    else if (act === "create-confirm") startNewGame();
    else if (act === "pull-uid" || act === "push-cloud") transferCloud(act === "pull-uid");
    else if (act === "toggle-cloud") {
      saveApi().setCloudEnabled(!saveApi().isCloudEnabled());
      renderCloud();
    }
    else if (act === "export-save") downloadExport();
    else if (act === "import-save") {
      var result = saveApi()?.importJson($("titleImportJson").value);
      if (result?.ok) renderCloud();
      modal.querySelector("[data-cloud-feedback]").textContent = result?.ok ? "存档已导入" : "导入失败，请检查 JSON";
    }
  }

  function onKey(ev) {
    if (!root?.classList.contains("is-open") || $("eventModal")?.classList.contains("is-open")) return;
    if (ev.key === "Escape" && modal.classList.contains("is-open")) {
      ev.stopPropagation();
      if (!cloudBusy) closeModal();
    }
    if (ev.key !== "Tab") return;
    var area = modal.classList.contains("is-open") ? modal : root.querySelector(".title-content");
    var controls = Array.from(area.querySelectorAll("button:enabled, a[href], input, textarea, summary")).filter(function (el) {
      return el.getClientRects().length;
    });
    var first = controls[0];
    var last = controls[controls.length - 1];
    if ((!ev.shiftKey && document.activeElement === last) || (ev.shiftKey && document.activeElement === first)) {
      ev.preventDefault();
      (ev.shiftKey ? last : first)?.focus();
    }
  }

  function ensureRoot() {
    root = $("titleScreen");
    if (root) return root;
    root = document.createElement("div");
    root.id = "titleScreen";
    root.className = "title-screen";
    var host = $("gameRoot") || document.body;
    host.appendChild(root);
    return root;
  }

  function refresh() {
    if (!root) return;
    var save = saveApi();
    var load = root.querySelector("[data-act=load]");
    if (load) load.disabled = !save?.hasSave();
    var status = root.querySelector("[data-cloud-status]");
    if (status) {
      var state = save?.getCloudStatus() || "idle";
      status.textContent = statusLabel(state);
      status.dataset.state = state;
    }
  }

  function setGameInert(inert) {
    ["gameTopbar", "sceneHost", "gameBottomNav", "partyDrawer"].forEach(function (id) {
      $(id).inert = inert;
    });
  }

  function open() {
    ensureRoot();
    closeModal(false);
    var tc = root.querySelector(".title-content");
    if (tc) tc.inert = false;
    if (saveApi()?.isArmed()) {
      saveApi().saveLocal(false);
      saveApi().armAutoSave(false);
    }
    window.GameHUD.closeEventModal();
    window.GameHUD.togglePartyDrawer(false);
    refresh();
    root.classList.add("is-open");
    root.setAttribute("aria-hidden", "false");
    setGameInert(true);
    mountBackdrop();
    root.querySelector("[data-act=new]").focus();
  }

  function close() {
    if (!root) return;
    closeModal(false);
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
    setGameInert(false);
    destroyBackdrop();
  }

  function init() {
    if (inited) {
      refresh();
      return;
    }
    inited = true;
    ensureRoot();
    renderMenu();
    root.addEventListener("click", onRootClick);
    document.addEventListener("keydown", onKey, true);
    if (saveApi() && saveApi().onStatus) saveApi().onStatus(function () { refresh(); });
    if (saveApi() && saveApi().ensureCloudUid) {
      saveApi().ensureCloudUid().then(function () { refresh(); });
    }
    open();
  }

  window.GameTitle = {
    init: init,
    open: open,
    close: close,
    refresh: refresh
  };
})();
