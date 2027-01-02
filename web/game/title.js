(function () {
  "use strict";

  var DESTINIES = [
    ["佛缘深厚", "幼时听钟入梦，心静时如坐古寺。"],
    ["剑心通明", "见剑势便能察其转折，落叶亦可为师。"],
    ["世家遗孤", "旧宅成灰，只余一封未拆的故人书。"],
    ["江湖散修", "四海为家，曾随走镖人走遍三州。"],
    ["天生神力", "少年时便能独挽满载的渡舟。"],
    ["气海宽阔", "调息悠长，静坐能听一夜潮声。"],
    ["玲珑心窍", "习惯从一句闲谈里听出三分玄机。"],
    ["刀骨天成", "握刀如执旧友之手，一招便知轻重。"]
  ];
  var POI_CATEGORIES = { imperial_city: "名城", city: "城镇", sect: "宗门", dungeon: "秘境" };

  var inited = false;
  var root = null;
  var modal = null;
  var backdrop = null;
  var modalTrigger = null;
  var cloudBusy = false;
  var icon = window.GameIcons.svg;
  var fate = null;
  var portraits = [];
  var chosenPortrait = "";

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

  function renderMenu() {
    var buttons = [
      ["new", "新的游戏"],
      ["load", "读取存档"],
      ["arena", "诸天竞技场"],
      ["atlas", "舆图与百科"],
      ["credits", "感谢名单"],
      ["exit", "离开游戏"]
    ];
    root.innerHTML =
      '<div class="title-content">' +
        '<div class="title-audio" role="group" aria-label="声音设置">' +
          '<button type="button" data-act="title-mute" aria-label="静音"></button>' +
          '<input type="range" min="0" max="1" step="0.05" data-title-volume aria-label="音量">' +
        '</div>' +
        '<div class="title-hero">' +
          '<div class="title-lockup">' + icon("ink-wash", "title-logo-wash") +
            '<h1 class="title-name">一世之尊</h1>' + icon("title-seal", "title-logo-seal") +
          '</div>' +
          '<p class="title-sub">大晋江湖志</p>' +
          '<nav class="title-menu" aria-label="主菜单">' +
            buttons.map(function ([act, label]) {
              return '<button type="button" class="title-btn" data-act="' + act + '">' +
                icon("ink-wash", "title-menu-wash") + '<span>' + label + '</span></button>';
            }).join("") +
          '</nav>' +
        '</div>' +
        '<footer class="title-notice">' +
          '<small>非官方非营利同人作品 · 原著《一世之尊》版权归爱潜水的乌贼及阅文集团所有</small>' +
          '<button type="button" class="title-uid" data-act="cloud">' + icon("cloud") +
            '<span>云档</span><span data-cloud-status></span></button>' +
          '<button type="button" id="btnTitleFeedback" class="title-uid yszz-fb-title" data-feedback-open aria-haspopup="dialog" title="在线反馈" aria-label="在线反馈"><span>反馈</span></button>' +
        '</footer>' +
      '</div><div class="title-modal" id="titleModal"></div>';
    modal = $("titleModal");
    renderAudio();
    root.querySelectorAll(".title-menu .title-btn").forEach(function (btn) {
      btn.addEventListener("pointerenter", function (ev) {
        if (ev.pointerType !== "touch") window.GameAudio?.play("hover");
      });
      btn.addEventListener("focus", function () {
        if (btn.matches(":focus-visible")) window.GameAudio?.play("hover");
      });
    });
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

  function enterGame(sceneName, restore = false) {
    saveApi()?.armAutoSave(true);
    close();
    var state = window.GameState.get();
    if (restore && state.audio) {
      var audio = window.GameAudio;
      audio.setVolume(state.audio.volume ?? audio.getVolume());
      if ((state.audio.muted === true) !== audio.isMuted()) audio.toggleMute();
      window.GameHUD.render();
    }
    if (!["map", "hub", "battle", "codex"].includes(sceneName)) sceneName = "map";
    if (restore && sceneName === "battle" && !window.GameBattle.canResume(state.battle?.resume)) sceneName = "map";
    var opts = sceneName === "map" ? {
      poiId: state.currentPoiId,
      enterL2: state.activeL2Id === state.currentPoiId,
      openDrawer: true
    } : {};
    var routeOpts = { ...opts, restore, resume: restore && sceneName === "battle" ? state.battle.resume : null };
    if (window.GameLoading) window.GameLoading.run(function () { window.GameRouter.go(sceneName, routeOpts); });
    else window.GameRouter.go(sceneName, routeOpts);
  }

  function choosePortrait() {
    var options = portraits.filter(function (ch) { return ch.portrait !== chosenPortrait; });
    chosenPortrait = options.length ? options[Math.floor(Math.random() * options.length)].portrait :
      portraits[0]?.portrait || "";
  }

  function renderPortrait() {
    var ch = portraits.find(function (entry) { return entry.portrait === chosenPortrait; });
    var preview = $("titlePortraitPreview");
    preview.src = window.GameState.getPortraitUrl(ch);
    preview.alt = ch ? "所选立绘" : "默认相貌";
    modal.querySelectorAll("[data-portrait]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(portraits[button.dataset.portrait].portrait === chosenPortrait));
    });
  }

  function rollFate() {
    var attrs;
    var total;
    do {
      total = 0;
      attrs = {};
      window.GameState.ATTR_META.forEach(function (attr) {
        var value = 30 + Math.floor(Math.random() * 51);
        attrs[attr.key] = value;
        total += value;
      });
    } while (total < 330 || total > 360);
    if (window.GameTalents && window.GameTalents.rollCreationTraits) {
      var rolled = window.GameTalents.rollCreationTraits();
      var primary = rolled.traits[0];
      return {
        attrs: attrs,
        traitIds: rolled.traitIds,
        traits: rolled.traits,
        destiny: [rolled.primaryName, primary ? primary.desc : "诸天因果初定"]
      };
    }
    return { attrs: attrs, traitIds: [], traits: [], destiny: DESTINIES[Math.floor(Math.random() * DESTINIES.length)] };
  }

  var rerollsLeft = 5;
  var chosenScenario = "reincarnator";
  var reincarnatorDraft = null;

  function buildScenarioFate(scenarioId) {
    var sd = window.GameStoryDirector;
    var sc = sd && sd.getScenario ? sd.getScenario(scenarioId) : null;
    if (!sc || !sc.locked) return rollFate();
    var traits = [];
    if (window.GameTalents && window.GameTalents.getTrait) {
      traits = (sc.innateTraits || []).map(function (id) { return window.GameTalents.getTrait(id); }).filter(Boolean);
    }
    return {
      attrs: Object.assign({ gengu: 64, bili: 62, shenfa: 60, zhenqi: 60, wuxing: 72, dingli: 66 }, sc.attrs || {}),
      destiny: [sc.destinyTrait || "禅武合一", sc.starterNote || "原著主角先天命格"],
      traitIds: (sc.innateTraits || []).slice(),
      traits: traits
    };
  }

  function renderScenarioCards() {
    var sd = window.GameStoryDirector;
    var list = sd && sd.getScenarios ? sd.getScenarios() : [
      { id: "reincarnator", title: "轮回者 · 自由入世", badge: "默认剧本", subtitle: "自定名姓 · 抽四枚先天命格" },
      { id: "mengqi", title: "孟奇剧本 · 原著主线", badge: "原著第一视角", subtitle: "锁定真定 · 少林出身 · 原著命格" }
    ];
    return '<section class="title-scenarios" aria-label="选择开局剧本">' +
      '<div class="title-roll-head"><h3>开局剧本</h3><span class="title-scenario-hint" id="titleScenarioHint"></span></div>' +
      '<div class="title-scenario-grid">' +
      list.map(function (sc) {
        var active = sc.id === chosenScenario;
        return '<button type="button" class="title-scenario-card' + (active ? ' is-selected' : '') + '" data-act="pick-scenario" data-scenario="' + esc(sc.id) + '" aria-pressed="' + String(active) + '">' +
          '<div class="title-scenario-head"><strong>' + esc(sc.title) + '</strong><span class="title-scenario-badge">' + esc(sc.badge || "") + '</span></div>' +
          '<p class="title-scenario-sub">' + esc(sc.subtitle || "") + '</p>' +
        '</button>';
      }).join("") +
      '</div></section>';
  }

  function applyScenarioUi() {
    if (!modal) return;
    var sd = window.GameStoryDirector;
    var sc = sd && sd.getScenario ? sd.getScenario(chosenScenario) : { id: chosenScenario, locked: chosenScenario === "mengqi" };
    var locked = !!sc.locked;
    modal.querySelectorAll("[data-act=pick-scenario]").forEach(function (btn) {
      var on = btn.dataset.scenario === chosenScenario;
      btn.classList.toggle("is-selected", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    var hint = $("titleScenarioHint");
    if (hint) hint.textContent = locked ? (sc.starterNote || "原著主线锁定配置") : "自由捏人 · 默认剧本";
    var nameInput = $("titlePlayerName");
    var spawnSel = $("titleSpawn");
    var timeSel = $("titleTimeline");
    var randPortraitBtn = modal.querySelector('[data-act="random-portrait"]');
    var rerollBtn = modal.querySelector('[data-act="reroll"]');
    var gallery = modal.querySelector(".portrait-gallery");
    if (locked) {
      if (nameInput) { nameInput.value = sc.name || "真定"; nameInput.disabled = true; }
      if (spawnSel) { spawnSel.value = sc.spawnPoiId || "poi_shaolin"; spawnSel.disabled = true; }
      if (timeSel) { timeSel.value = "main_shaolin"; timeSel.disabled = true; }
      chosenPortrait = sc.portrait || "../assets/v6_bespoke/portraits/char_001.webp";
      fate = buildScenarioFate(chosenScenario);
      if (randPortraitBtn) randPortraitBtn.disabled = true;
      if (gallery) gallery.style.display = "none";
      var img = $("titlePortraitPreview");
      if (img) { img.src = chosenPortrait; img.alt = "相貌立绘 · " + (sc.name || "真定"); }
    } else {
      if (reincarnatorDraft) {
        fate = reincarnatorDraft.fate;
        rerollsLeft = reincarnatorDraft.rerollsLeft;
        if (reincarnatorDraft.portrait) chosenPortrait = reincarnatorDraft.portrait;
      }
      if (nameInput) {
        if (nameInput.disabled) nameInput.value = reincarnatorDraft ? reincarnatorDraft.name : "";
        nameInput.disabled = false;
      }
      if (spawnSel) spawnSel.disabled = false;
      if (timeSel) timeSel.disabled = false;
      if (randPortraitBtn) randPortraitBtn.disabled = portraits.length < 2;
      if (gallery) gallery.style.display = "";
      if (!chosenPortrait || (!reincarnatorDraft && chosenPortrait.indexOf("char_001") !== -1)) choosePortrait();
      if (!reincarnatorDraft) fate = rollFate();
      renderPortrait();
    }
    renderFate();
    if (rerollBtn) rerollBtn.disabled = locked || rerollsLeft <= 0;
    var cnt = $("titleRerollCount");
    if (cnt && locked) cnt.textContent = "原著命格已锁定";
  }

  function renderFate() {
    var traitsHtml = "";
    if (fate.traits && fate.traits.length && window.GameTalents) {
      traitsHtml = '<div class="title-traits-grid">' + fate.traits.map(function (tr) {
        var tier = window.GameTalents.getTier(tr.tier);
        var mods = window.GameTalents.formatEffects(tr.effects).join(" · ");
        var polLabel = tr.polarity === "positive" ? "吉" : tr.polarity === "negative" ? "凶" : "奇";
        return '<div class="title-trait-card is-' + esc(tr.polarity) + '" title="' + esc(tr.desc + " | " + (tr.acquireHint || "")) + '">' +
          '<div class="title-trait-head"><span class="trait-polarity-dot"></span><strong>' + esc(tr.name) + '</strong>' +
          '<span class="trait-tier-tag tier-' + esc(tr.tier) + '">' + esc(tier.name) + '</span>' +
          '<small>' + polLabel + '</small></div>' +
          '<div class="title-trait-desc">' + esc(tr.desc) + '</div>' +
          '<div class="title-trait-mods">' + esc(mods) + '</div>' +
          '</div>';
      }).join("") + '</div>';
    } else {
      traitsHtml = '<p class="title-destiny"><strong>' + esc(fate.destiny[0]) + '</strong> ' + esc(fate.destiny[1]) + '</p>';
    }
    $("titleFate").innerHTML = traitsHtml +
      '<dl class="title-attrs">' + window.GameState.ATTR_META.map(function (attr) {
        return '<div><dt>' + esc(attr.name) + '</dt><dd>' + fate.attrs[attr.key] + '</dd></div>';
      }).join("") + '</dl>';
    var cnt = $("titleRerollCount");
    var btn = modal && modal.querySelector('[data-act="reroll"]');
    if (cnt) cnt.textContent = "剩余重掷 " + rerollsLeft + "/5";
    if (btn) btn.disabled = rerollsLeft <= 0;
  }

  function spawnOptions() {
    var world = window.WORLD_DATA;
    var pois = (world?.pois || []).filter(function (poi) { return poi.has_interior && poi.plane === "real"; });
    var recommended = pois.find(function (poi) { return poi.id === "poi_shaolin"; });
    function option(poi, highlight) {
      var region = world.regions?.find(function (item) { return item.id === poi.region_id; });
      return '<option value="' + esc(poi.id) + '"' + (highlight ? ' selected' : '') + '>' +
        esc(poi.name + " · " + (POI_CATEGORIES[poi.category] || poi.category) + " · " + (region?.name || poi.region_id)) +
        (highlight ? ' · 推荐' : '') + '</option>';
    }
    return (recommended ? '<optgroup label="推荐据点">' + option(recommended, true) + '</optgroup>' : '') +
      '<optgroup label="真实界其他起点">' + pois.filter(function (poi) { return poi !== recommended; })
        .map(function (poi) { return option(poi, false); }).join("") + '</optgroup>';
  }

  function renderCreate() {
    rerollsLeft = 5;
    reincarnatorDraft = null;
    chosenScenario = (window.GameStoryDirector && window.GameStoryDirector.DEFAULT_SCENARIO_ID) || "reincarnator";
    fate = rollFate();
    portraits = window.GameState.getCreationPortraits();
    chosenPortrait = "";
    choosePortrait();
    var body =
      '<div class="title-create-grid">' +
        '<div class="title-create-col">' +
          renderScenarioCards() +
          '<div class="title-field"><label for="titlePlayerName">姓名</label>' +
            '<input id="titlePlayerName" type="text" maxlength="16" placeholder="无名客" autocomplete="off"></div>' +
          '<div class="title-field"><label for="titleSpawn">启程地点</label>' +
            '<select id="titleSpawn" aria-describedby="titleSpawnNote">' + spawnOptions() + '</select>' +
            '<small id="titleSpawnNote">莲台山·少林寺 · 推荐</small></div>' +
          '<div class="title-field"><label for="titleTimeline">入世时序</label>' +
            '<select id="titleTimeline">' +
              '<option value="main_shaolin">主线初启（大晋天元元年 · 随孟奇少林出山前）</option>' +
              '<option value="free_wanderer">江湖散修切入（自由游历，不绑主线）</option>' +
            '</select></div>' +
        '</div>' +
        '<div class="title-create-col">' +
          '<section class="title-roll" aria-labelledby="titlePortraitHeading">' +
            '<div class="title-roll-head"><h3 id="titlePortraitHeading">相貌立绘</h3></div>' +
            '<div class="portrait-picker"><img id="titlePortraitPreview" alt="">' +
            '<button type="button" class="btn-ink" data-act="random-portrait"' + (portraits.length < 2 ? ' disabled' : '') +
            '>随机换一张</button></div>' +
            (portraits.length ? '<details class="portrait-gallery"><summary>自选画廊</summary>' +
              '<div class="portrait-grid">' + portraits.map(function (ch, i) {
                return '<button type="button" data-act="pick-portrait" data-portrait="' + i + '" aria-label="立绘 · ' +
                  esc(ch.name) + '"><img src="' + esc(ch.portrait) + '" loading="lazy" alt=""></button>';
              }).join("") + '</div></details>' : '') + '</section>' +
          '<section class="title-roll" aria-labelledby="titleFateHeading">' +
            '<div class="title-roll-head"><h3 id="titleFateHeading">先天命格</h3>' +
            '<span id="titleRerollCount" class="title-reroll-count">剩余重掷 5/5</span>' +
            '<button type="button" class="btn-ink" data-act="reroll">重掷命格</button></div>' +
            '<div id="titleFate" aria-live="polite" aria-atomic="true"></div></section>' +
        '</div>' +
      '</div>' +
      (saveApi()?.hasSave() ? '<p class="title-save-warning">开局将更新自动存档。已有进度可先存入手动存档。</p>' : '');
    openModal(scrollShell("新的游戏", body,
      '<button type="button" class="btn-gold" data-act="create-confirm">确认开局</button>').replace('class="title-scroll"', 'class="title-scroll is-create"'));
    renderFate();
    renderPortrait();
    applyScenarioUi();
    if (!$("titlePlayerName").disabled) $("titlePlayerName").focus();
  }

  function startNewGame() {
    var save = saveApi();
    if (!save) return;
    var saved = save.resetSave({
      scenarioId: chosenScenario,
      name: $("titlePlayerName").value,
      portrait: chosenPortrait,
      attrs: fate.attrs,
      destinyTrait: fate.destiny[0],
      innateTraits: fate.traitIds || [],
      spawnPoiId: $("titleSpawn").value,
      timelineMode: $("titleTimeline").value
    });
    enterGame("map");
    if (!saved) toast("无法写入自动存档，请检查浏览器存储空间");
    toast("新一世已开 · " + window.GameState.get().name + " · " + fate.destiny[0]);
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

  function hasLocalSaveFast() {
    try {
      var raw = window.localStorage.getItem("ys_saves_v2");
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && obj.slots && Object.keys(obj.slots).some(function (k) { return !!obj.slots[k]; })) return true;
      }
      if (window.localStorage.getItem("ys_save_v1")) return true;
    } catch (_) {}
    return false;
  }

  function renderAudio() {
    const audio = window.GameAudio;
    const muted = audio ? audio.isMuted() : false;
    const button = root && root.querySelector('[data-act="title-mute"]');
    if (button) {
      button.innerHTML = icon(muted ? "soundOff" : "soundOn");
      button.setAttribute("aria-pressed", String(muted));
      button.title = muted ? "取消静音" : "静音";
    }
    const vol = root && root.querySelector("[data-title-volume]");
    if (vol) vol.value = audio ? audio.getVolume() : 0.5;
  }

  function saveAudio() {
    const audio = window.GameAudio;
    if (!audio || !window.GameState) return;
    window.GameState.set({ audio: { muted: audio.isMuted(), volume: audio.getVolume() } });
  }

  function runWithRuntime(label, fn) {
    if (!window.GameBoot || window.GameBoot.isRuntimeReady()) {
      fn();
      return;
    }
    openModal(scrollShell(label || "展卷载入",
      '<p class="title-step" data-runtime-wait>正在载入江湖卷宗与武学典籍，请稍候…</p>', ""));
    window.GameBoot.onProgress(function (pct) {
      var el = modal && modal.querySelector("[data-runtime-wait]");
      if (el) el.textContent = "正在载入江湖卷宗与武学典籍（" + pct + "%）…";
    });
    window.GameBoot.ensureRuntime().then(function () {
      closeModal(false);
      fn();
    });
  }

  function onRootClick(ev) {
    if (cloudBusy) return;
    var modalOpen = modal && modal.classList.contains("is-open");
    if (modalOpen && ev.target === modal) {
      closeModal();
      return;
    }
    var actEl = ev.target.closest("[data-act]");
    if (!actEl) return;
    var act = actEl.getAttribute("data-act");
    if (act === "title-mute") {
      if (window.GameAudio) {
        window.GameAudio.toggleMute();
        renderAudio();
        saveAudio();
      }
      return;
    }
    playUi();
    if (act === "continue" || act === "load") runWithRuntime("读取存档", function () { saveApi().openSaveLoadModal("load"); });
    else if (act === "new") runWithRuntime("新的游戏", function () { renderCreate(); });
    else if (act === "cloud") runWithRuntime("云档同步", function () { renderCloud(); });
    else if (act === "arena") runWithRuntime("诸天竞技场", function () { close(); window.GameBattle.openArena(); });
    else if (act === "atlas") window.open("index.html", "_blank", "noopener");
    else if (act === "credits") renderCredits();
    else if (act === "exit") renderExit();
    else if (act === "confirm-exit") {
      closeModal(false);
      root.querySelector("[data-act=new]").focus();
    }
    else if (act === "copy-uid") copyUid();
    else if (act === "close-modal") closeModal();
    else if (act === "pick-scenario") {
      var nextScenario = actEl.dataset.scenario || "reincarnator";
      if (nextScenario === chosenScenario) return;
      var curSc = window.GameStoryDirector && window.GameStoryDirector.getScenario ? window.GameStoryDirector.getScenario(chosenScenario) : null;
      var curLocked = curSc ? !!curSc.locked : chosenScenario === "mengqi";
      if (!curLocked) {
        var nameEl = $("titlePlayerName");
        reincarnatorDraft = { fate: fate, rerollsLeft: rerollsLeft, portrait: chosenPortrait, name: nameEl ? nameEl.value : "" };
      }
      chosenScenario = nextScenario;
      applyScenarioUi();
    }
    else if (act === "reroll") { if (chosenScenario !== "mengqi" && rerollsLeft > 0) { rerollsLeft -= 1; fate = rollFate(); renderFate(); } }
    else if (act === "random-portrait") { choosePortrait(); renderPortrait(); }
    else if (act === "pick-portrait") { chosenPortrait = portraits[actEl.dataset.portrait].portrait; renderPortrait(); }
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
    if (!root?.classList.contains("is-open") || $("eventModal")?.classList.contains("is-open") || $("saveLoadDialog")?.open) return;
    if (ev.key === "Escape" && modal.classList.contains("is-open")) {
      ev.stopPropagation();
      if (!cloudBusy) closeModal();
    }
    if (ev.key !== "Tab") return;
    var area = modal.classList.contains("is-open") ? modal : root.querySelector(".title-content");
    var controls = Array.from(area.querySelectorAll("button:enabled, a[href], input, select, textarea, summary")).filter(function (el) {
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
    if (load) load.disabled = save ? !save.hasSave() : !hasLocalSaveFast();
    var status = root.querySelector("[data-cloud-status]");
    if (status) {
      var state = save?.getCloudStatus() || "idle";
      status.textContent = statusLabel(state);
      status.dataset.state = state;
    }
  }

  function setGameInert(inert) {
    ["gameTopbar", "sceneHost", "partyDrawer"].forEach(function (id) {
      var el = $(id);
      if (el) el.inert = inert;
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
      window.GameBattle?.onLeave?.();
    }
    window.GameRouter?.closeScroll?.();
    window.GameHUD?.closeEventModal?.();
    window.GameHUD?.togglePartyDrawer?.(false);
    refresh();
    root.classList.add("is-open");
    root.setAttribute("aria-hidden", "false");
    setGameInert(true);
    renderAudio();
    window.GameAudio?.playBgm?.("title");
    if (!backdrop && window.GameTitleAmbience) backdrop = window.GameTitleAmbience.mount(root);
    root.querySelector("[data-act=new]")?.focus();
    window.GameBoot?.notifyTitleRendered?.();
  }

  function close() {
    if (!root) return;
    closeModal(false);
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
    setGameInert(false);
    backdrop?.();
    backdrop = null;
  }

  var runtimeBound = false;
  function onRuntimeReady() {
    if (runtimeBound) return;
    runtimeBound = true;
    if (!inited) init();
    if (saveApi() && saveApi().onStatus) saveApi().onStatus(function () { refresh(); });
    if (saveApi() && saveApi().ensureCloudUid) {
      saveApi().ensureCloudUid().then(function () { refresh(); });
    }
    refresh();
    renderAudio();
    if (root && root.classList.contains("is-open")) {
      window.GameAudio?.playBgm?.("title");
    }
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
    root.addEventListener("input", function (ev) {
      if (ev.target.matches("[data-title-volume]") && window.GameAudio) window.GameAudio.setVolume(ev.target.value);
    });
    root.addEventListener("change", function (ev) {
      if (ev.target.matches("[data-title-volume]")) saveAudio();
    });
    document.addEventListener("keydown", onKey, true);
    if (saveApi() && saveApi().onStatus) {
      runtimeBound = true;
      saveApi().onStatus(function () { refresh(); });
      if (saveApi().ensureCloudUid) saveApi().ensureCloudUid().then(function () { refresh(); });
    }
    open();
  }

  window.GameTitle = {
    init: init,
    open: open,
    close: close,
    refresh: refresh,
    enterGame: enterGame,
    onRuntimeReady: onRuntimeReady
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
