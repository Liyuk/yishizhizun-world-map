(function () {
  "use strict";

  var ORIGINS = [
    { id: "shaolin", name: "少林杂役", desc: "自少林下院起手，根基扎实，先求活命。" },
    { id: "clan", name: "世家子弟", desc: "出身名门，见多识广，起步更近神都。" },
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
  var sessionActive = false;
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

  function formatTs(ts) {
    ts = Number(ts) || 0;
    if (!ts) return "尚未保存";
    var d = new Date(ts);
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function statusLabel(status) {
    if (status === "syncing") return "同步中";
    if (status === "synced") return "已同步";
    if (status === "offline") return "离线";
    if (status === "conflict") return "冲突";
    return "待命";
  }

  function wheelSvg() {
    var paths = ["天人", "阿修罗", "人间", "畜生", "饿鬼", "地狱"];
    var slices = paths.map(function (name, i) {
      var a0 = (i * 60 - 90) * Math.PI / 180;
      var a1 = ((i + 1) * 60 - 90) * Math.PI / 180;
      var x0 = 200 + Math.cos(a0) * 168;
      var y0 = 200 + Math.sin(a0) * 168;
      var x1 = 200 + Math.cos(a1) * 168;
      var y1 = 200 + Math.sin(a1) * 168;
      var tx = 200 + Math.cos((a0 + a1) / 2) * 108;
      var ty = 200 + Math.sin((a0 + a1) / 2) * 108;
      return (
        '<path d="M200 200 L' + x0.toFixed(1) + " " + y0.toFixed(1) +
        " A168 168 0 0 1 " + x1.toFixed(1) + " " + y1.toFixed(1) +
        ' Z" fill="none" stroke="#d4af67" stroke-width="1.4"/>' +
        '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) +
        '" text-anchor="middle" dominant-baseline="middle" fill="#d4af67" font-size="18" font-family="Songti SC, STSong, serif">' +
        name + "</text>"
      );
    }).join("");
    return (
      '<svg viewBox="0 0 400 400" aria-hidden="true">' +
      '<circle cx="200" cy="200" r="186" fill="none" stroke="#d4af67" stroke-width="2"/>' +
      '<circle cx="200" cy="200" r="168" fill="none" stroke="#d4af67" stroke-width="1"/>' +
      '<circle cx="200" cy="200" r="42" fill="none" stroke="#d4af67" stroke-width="1.4"/>' +
      slices +
      "</svg>"
    );
  }

  function continueSub() {
    var save = saveApi();
    if (!save || !save.hasSave()) return "尚无存档，需先新开一世";
    var sum = save.getSummary() || {};
    return (sum.name || "轮回者") + " · " + (sum.realm || "开窍") + " · 善功 " + (sum.merit != null ? sum.merit : 0) + " · " + formatTs(sum.ts);
  }

  function renderMenu() {
    var save = saveApi();
    var has = !!(save && save.hasSave());
    var uid = (save && save.getUid()) || "尚未分配";
    var status = (save && save.getCloudStatus()) || "idle";
    root.innerHTML =
      '<div class="title-wheel">' + wheelSvg() + "</div>" +
      '<div class="title-seal" aria-hidden="true"><span>六</span><span>道</span></div>' +
      '<div class="title-hero">' +
        '<div class="title-kicker">六道轮回司</div>' +
        '<h1 class="title-name">一世之尊 · 六道轮回</h1>' +
        '<p class="title-sub">轮回任务制 Roguelite · 真实界大地图成长</p>' +
        '<div class="title-menu">' +
          '<button type="button" class="title-btn' + (has ? " is-primary" : "") + '" data-act="continue"' + (has ? "" : " disabled") + ">" +
            '<span class="title-btn-label">继续修行</span>' +
            '<span class="title-btn-sub">' + esc(continueSub()) + "</span>" +
          "</button>" +
          '<button type="button" class="title-btn' + (has ? "" : " is-primary") + '" data-act="new">' +
            '<span class="title-btn-label">新开一世</span>' +
            '<span class="title-btn-sub">择出身、选兵刃，再入六道广场</span>' +
          "</button>" +
          '<button type="button" class="title-btn" data-act="cloud">' +
            '<span class="title-btn-label">读档与云同步</span>' +
            '<span class="title-btn-sub">UID、跨设备拉取、导入导出 JSON</span>' +
          "</button>" +
          '<button type="button" class="title-btn" data-act="free">' +
            '<span class="title-btn-label">自由演武 / 诸天典籍</span>' +
            '<span class="title-btn-sub">免开局直达演武台，或打开舆图志与百科</span>' +
          "</button>" +
          '<button type="button" class="title-btn" data-act="settings">' +
            '<span class="title-btn-label">设置</span>' +
            '<span class="title-btn-sub">古琴、音量与云同步开关</span>' +
          "</button>" +
        "</div>" +
      "</div>" +
      '<button type="button" class="title-uid" data-act="copy-uid" title="点击复制 UID">' +
        '<i class="title-uid-dot is-' + esc(status) + '"></i>' +
        "<span>" + esc(uid) + " · " + esc(statusLabel(status)) + "</span>" +
      "</button>" +
      '<div class="title-modal" id="titleModal"></div>';
    modal = $("titleModal");
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.innerHTML = "";
  }

  function openModal(html) {
    if (!modal) modal = $("titleModal");
    if (!modal) return;
    modal.innerHTML = html;
    modal.classList.add("is-open");
    playUi();
  }

  function scrollShell(title, body, foot) {
    return (
      '<div class="title-scroll" role="dialog" aria-modal="true">' +
        '<div class="title-scroll-head">' +
          "<h3>" + esc(title) + "</h3>" +
          '<button type="button" class="btn-ink" data-act="close-modal">收卷</button>' +
        "</div>" +
        '<div class="title-scroll-body">' + body + "</div>" +
        (foot ? '<div class="title-scroll-foot">' + foot + "</div>" : "") +
      "</div>"
    );
  }

  function copyUid() {
    var save = saveApi();
    var uid = save && save.getUid();
    if (!uid) {
      toast("UID 尚未分配");
      return;
    }
    var done = function () { toast("已复制 UID · " + uid); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(uid).then(done).catch(function () {
        window.prompt("复制 UID", uid);
      });
    } else {
      window.prompt("复制 UID", uid);
    }
  }

  function enterGame(sceneName) {
    sessionActive = true;
    if (saveApi() && saveApi().armAutoSave) saveApi().armAutoSave(true);
    close();
    if (window.GameRouter && window.GameRouter.go) window.GameRouter.go(sceneName || "hub", {});
  }

  function onContinue() {
    var save = saveApi();
    if (!save || !save.hasSave()) return;
    playUi();
    if (!sessionActive) save.loadLocal();
    enterGame((window.GameState && window.GameState.get().scene) || "hub");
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
          "<div>确认后将重置本世进度，并以墨幕进入六道广场。</div>" +
        "</div>";
      foot = '<button type="button" class="btn-ink" data-act="create-back">上一步</button><button type="button" class="btn-crimson" data-act="create-confirm">确认开局</button>';
    }
    openModal(scrollShell("新开一世", body, foot));
  }

  function confirmCreate() {
    var save = saveApi();
    if (!save) return;
    save.resetSave({
      origin: draft.origin,
      canonId: draft.canonId,
      weapon: draft.weapon
    });
    closeModal();
    enterGame("hub");
    toast("新一世已开 · " + originName() + " · " + draft.weapon);
  }

  function renderCloud() {
    var save = saveApi();
    var uid = (save && save.getUid()) || "";
    var body =
      '<div class="title-uid-line"><span>' + esc(uid || "尚未分配") + '</span><button type="button" class="btn-ink" data-act="copy-uid">复制 UID</button></div>' +
      '<div class="title-field"><label for="titlePullUid">输入其他设备 UID 并拉取云档</label><input id="titlePullUid" type="text" placeholder="YS-XXXX-XXXX" /></div>' +
      '<div class="title-row">' +
        '<button type="button" class="btn-gold" data-act="pull-uid">拉取云档</button>' +
        '<button type="button" class="btn-ink" data-act="push-cloud">立即上传云端</button>' +
        '<button type="button" class="btn-ink" data-act="export-save">导出 JSON</button>' +
      "</div>" +
      '<div class="title-field"><label for="titleImportJson">导入 JSON 存档</label><textarea id="titleImportJson" placeholder="粘贴导出的存档 JSON"></textarea></div>' +
      '<div class="title-row"><button type="button" class="btn-crimson" data-act="import-save">导入存档</button></div>';
    openModal(scrollShell("读档与云同步", body, ""));
  }

  function renderFree() {
    var body =
      '<p class="title-step">免开局也可先演武或翻阅典籍。</p>' +
      '<div class="title-choice-grid">' +
        '<button type="button" class="title-choice" data-act="free-battle"><strong>自由演武</strong><span>直达演武台，不覆盖现有存档</span></button>' +
        '<button type="button" class="title-choice" data-act="open-wiki"><strong>典籍百科</strong><span>打开 wiki.html</span></button>' +
        '<button type="button" class="title-choice" data-act="open-atlas"><strong>舆图志</strong><span>打开 index.html</span></button>' +
      "</div>";
    openModal(scrollShell("自由演武 / 诸天典籍", body, ""));
  }

  function renderSettings() {
    var muted = window.GameAudio && window.GameAudio.isMuted ? window.GameAudio.isMuted() : false;
    var vol = window.GameAudio && window.GameAudio.getVolume ? window.GameAudio.getVolume() : 0.65;
    var cloudOn = saveApi() && saveApi().isCloudEnabled ? saveApi().isCloudEnabled() : true;
    var body =
      '<div class="title-setting"><span>古琴</span><button type="button" class="btn-ink" data-act="toggle-bgm">' + (muted ? "已静音 · 开启" : "演奏中 · 关闭") + "</button></div>" +
      '<div class="title-setting"><span>音量</span><input type="range" min="0" max="1" step="0.01" value="' + vol + '" data-act="title-volume" /></div>' +
      '<div class="title-setting"><span>云同步</span><button type="button" class="btn-ink" data-act="toggle-cloud">' + (cloudOn ? "已开启" : "已关闭") + "</button></div>";
    openModal(scrollShell("设置", body, ""));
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
    if (act === "continue") onContinue();
    else if (act === "new") { createStep = 1; renderCreate(); }
    else if (act === "cloud") renderCloud();
    else if (act === "free") renderFree();
    else if (act === "settings") renderSettings();
    else if (act === "copy-uid") copyUid();
    else if (act === "close-modal") closeModal();
    else if (act === "create-next") { createStep = Math.min(3, createStep + 1); renderCreate(); }
    else if (act === "create-back") { createStep = Math.max(1, createStep - 1); renderCreate(); }
    else if (act === "create-confirm") confirmCreate();
    else if (act === "pull-uid") {
      var input = $("titlePullUid");
      var nextUid = input ? input.value.trim() : "";
      if (!saveApi()) return;
      saveApi().switchUid(nextUid).then(function (res) {
        if (!res || !res.ok) { toast("UID 无效"); return; }
        if (!res.save) { toast("云端暂无此 UID 存档"); refresh(); return; }
        toast("已拉取云档，可点继续修行");
        refresh();
        renderCloud();
      });
    } else if (act === "push-cloud") {
      if (!saveApi()) return;
      if (!saveApi().hasSave()) { toast("尚无本地存档可上传"); return; }
      saveApi().syncNow(true).then(function (res) {
        toast(res && res.ok ? "云端上传完成" : (res && res.conflict ? "发现云档冲突" : "云端暂不可用，已保留本地档"));
        refresh();
      });
    } else if (act === "export-save") downloadExport();
    else if (act === "import-save") {
      var area = $("titleImportJson");
      var result = saveApi() && saveApi().importJson(area ? area.value : "");
      if (!result || !result.ok) { toast("导入失败，请检查 JSON"); return; }
      toast("存档已导入，可点继续修行");
      refresh();
    } else if (act === "free-battle") {
      closeModal();
      close();
      if (window.GameRouter && window.GameRouter.go) window.GameRouter.go("battle", {});
    } else if (act === "open-wiki") {
      closeModal();
      if (window.GameHUD && window.GameHUD.openCodexOverlay) window.GameHUD.openCodexOverlay("wiki.html", "典籍百科");
    } else if (act === "open-atlas") {
      closeModal();
      if (window.GameHUD && window.GameHUD.openCodexOverlay) window.GameHUD.openCodexOverlay("index.html", "舆图志");
    } else if (act === "toggle-bgm") {
      if (window.GameAudio && window.GameAudio.toggleMute) {
        var muted = window.GameAudio.toggleMute();
        if (window.GameState) {
          var s = window.GameState.get();
          window.GameState.set({ audio: { muted: muted, volume: window.GameAudio.getVolume() } });
        }
      }
      renderSettings();
    } else if (act === "toggle-cloud") {
      if (saveApi() && saveApi().setCloudEnabled) saveApi().setCloudEnabled(!saveApi().isCloudEnabled());
      renderSettings();
      refresh();
    }
  }

  function onRootInput(ev) {
    var slider = ev.target.closest("[data-act='title-volume']");
    if (!slider) return;
    var v = Math.max(0, Math.min(1, Number(slider.value) || 0));
    if (window.GameAudio && window.GameAudio.setVolume) window.GameAudio.setVolume(v);
    if (window.GameState) {
      var s = window.GameState.get();
      window.GameState.set({ audio: { muted: window.GameAudio && window.GameAudio.isMuted ? window.GameAudio.isMuted() : false, volume: v } });
    }
  }

  function onKey(ev) {
    if (ev.key !== "Escape") return;
    if (modal && modal.classList.contains("is-open")) {
      closeModal();
      ev.stopPropagation();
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

  function refreshBadge() {
    if (!root) return;
    var badge = root.querySelector(".title-uid");
    if (!badge) return;
    var save = saveApi();
    var uid = (save && save.getUid()) || "尚未分配";
    var status = (save && save.getCloudStatus()) || "idle";
    badge.innerHTML =
      '<i class="title-uid-dot is-' + esc(status) + '"></i>' +
      "<span>" + esc(uid) + " · " + esc(statusLabel(status)) + "</span>";
    var cont = root.querySelector("[data-act='continue']");
    if (cont) {
      var has = !!(save && save.hasSave());
      cont.disabled = !has;
      cont.classList.toggle("is-primary", has);
      var sub = cont.querySelector(".title-btn-sub");
      if (sub) sub.textContent = continueSub();
    }
  }

  function refresh() {
    if (!root) return;
    if (modal && modal.classList.contains("is-open")) {
      refreshBadge();
      return;
    }
    renderMenu();
  }

  function open() {
    ensureRoot();
    refresh();
    root.classList.add("is-open");
    root.setAttribute("aria-hidden", "false");
  }

  function close() {
    if (!root) return;
    closeModal();
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
  }

  function init() {
    if (inited) {
      refresh();
      return;
    }
    inited = true;
    ensureRoot();
    root.addEventListener("click", onRootClick);
    root.addEventListener("input", onRootInput);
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
