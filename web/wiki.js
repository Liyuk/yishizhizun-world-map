(() => {
  let DATA = window.WIKI_DATA || window.WIKI_INDEX;
  if (!DATA) {
    document.body.innerHTML = "<div style='padding:40px;color:#f3e7cf;'>未加载到 wiki_index.js / wiki_data.js</div>";
    return;
  }
  const ASSET_VER = "833";
  let wikiFullLoaded = Boolean(window.WIKI_DATA && !window.WIKI_DATA._isIndex);
  const _scriptCache = new Map();
  function loadScriptOnce(src) {
    if (_scriptCache.has(src)) return _scriptCache.get(src);
    const pr = new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = src;
      sc.async = true;
      sc.onload = () => resolve();
      sc.onerror = (e) => reject(e);
      document.head.appendChild(sc);
    });
    _scriptCache.set(src, pr);
    return pr;
  }
  function loadCssOnce(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    const lk = document.createElement("link");
    lk.rel = "stylesheet";
    lk.href = href;
    document.head.appendChild(lk);
  }
  function buildSearchHay(c) {
    c._searchHay = ((c.name || "") + " " + (c.aliases || []).join(" ") + " " + (c.faction || "") + " " + (c.camp || "") + " " + (c.world_type || "") + " " + (c.world_name || "") + " " + (c.world_camp || "") + " " + (c.secret_org || "")).toLowerCase();
  }
  function indexCharacters(chars) {
    charById.clear();
    lookupMap.clear();
    chars.forEach((c) => {
      buildSearchHay(c);
      charById.set(c.id, c);
      lookupMap.set(c.id, c);
      lookupMap.set(c.name, c);
      (c.aliases || []).forEach((a) => { if (!lookupMap.has(a)) lookupMap.set(a, c); });
    });
  }
  let _fullWikiPromise = null;
  function ensureFullWikiData() {
    if (wikiFullLoaded && window.WIKI_DATA) return Promise.resolve(window.WIKI_DATA);
    if (_fullWikiPromise) return _fullWikiPromise;
    _fullWikiPromise = loadScriptOnce("wiki_data.js?v=" + ASSET_VER).then(() => {
      if (window.WIKI_DATA) {
        DATA = window.WIKI_DATA;
        wikiFullLoaded = true;
        indexCharacters(DATA.characters);
      }
      return DATA;
    });
    return _fullWikiPromise;
  }
  function ensureCodexData() {
    if (window.CODEX_DATA) return Promise.resolve(window.CODEX_DATA);
    return loadScriptOnce("codex_data.js?v=" + ASSET_VER).then(() => window.CODEX_DATA || {});
  }
  function ensureFeaturesData() {
    if (window.YSZZ_FEATURES) return Promise.resolve(window.YSZZ_FEATURES);
    return loadScriptOnce("features_data.js?v=" + ASSET_VER).then(() => window.YSZZ_FEATURES || {});
  }

  const CAMP_COLORS = {
    "玉虚主角团": "#f0c869",
    "佛门圣地": "#e69a4a",
    "道门昆仑": "#6fb8e8",
    "大晋大周": "#d86b5c",
    "世家江湖": "#6ab598",
    "魔门九幽": "#b85c7e",
    "太古彼岸": "#b29cf5",
    "诸天小世界": "#8ec570",
  };

  const charById = new Map();
  const lookupMap = new Map();
  indexCharacters(DATA.characters);

  let activeView = "wiki";
  let activeCharId = DATA.characters[0]?.id || "";
  let sideWorld = "all";
  let sideSmallWorld = "all";
  let sideCamp = "all";
  let sideTier = "all";
  let sideQuery = "";
  const VOL_STORAGE_KEY = "yszz_vol";
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function getInitialVol() {
    try {
      const qv = new URLSearchParams(location.search).get("vol");
      if (qv) {
        const n = parseInt(qv, 10);
        if (Number.isFinite(n) && n >= 1 && n <= 8) return n;
      }
      const sv = localStorage.getItem(VOL_STORAGE_KEY);
      if (sv) {
        const n = parseInt(sv, 10);
        if (Number.isFinite(n) && n >= 1 && n <= 8) return n;
      }
    } catch (_) {}
    return 8;
  }
  let wikiVolume = getInitialVol();
  let spoilerSafe = false;
  try { spoilerSafe = localStorage.getItem("yszz_spoiler_safe") === "1"; } catch (_) {}
  let outlineVol = Math.min(9, wikiVolume);
  const volSel = document.getElementById("wikiVolSelect");
  const btnBackToMap = document.getElementById("btnBackToMap");
  if (volSel && volSel.parentElement) {
    const spBtn = document.createElement("button");
    spBtn.type = "button";
    spBtn.id = "btnSpoilerSafe";
    spBtn.className = "spoiler-toggle-btn" + (spoilerSafe ? " active" : "");
    spBtn.textContent = spoilerSafe ? "防剧透: 开" : "防剧透: 关";
    spBtn.title = "开启后按当前卷次折叠后续卷次的生平、时间线与足迹";
    spBtn.onclick = () => {
      spoilerSafe = !spoilerSafe;
      try { localStorage.setItem("yszz_spoiler_safe", spoilerSafe ? "1" : "0"); } catch (_) {}
      spBtn.classList.toggle("active", spoilerSafe);
      spBtn.textContent = spoilerSafe ? "防剧透: 开" : "防剧透: 关";
      if (activeView === "wiki" && activeCharId) renderProfile(activeCharId);
    };
    volSel.parentElement.insertBefore(spBtn, volSel.nextSibling);
  }
  function syncBackLink() {
    if (btnBackToMap) btnBackToMap.setAttribute("href", `index.html?v=826&vol=${wikiVolume}`);
  }
  if (volSel) {
    volSel.value = String(wikiVolume);
    volSel.onchange = () => {
      wikiVolume = Math.max(1, Math.min(8, parseInt(volSel.value, 10) || 8));
      try { localStorage.setItem(VOL_STORAGE_KEY, String(wikiVolume)); } catch (_) {}
      outlineVol = Math.min(outlineVol, wikiVolume);
      rankingVol = Math.min(rankingVol, wikiVolume);
      syncBackLink();
      if (activeView === "wiki" && activeCharId) renderProfile(activeCharId);
      else if (activeView === "arsenal") renderArsenal();
      else if (activeView === "rankings") renderRankings();
      else if (activeView === "outline") renderOutline(outlineVol);
      else if (activeView === "chronicle") renderChronicle();
      else if (activeView === "karma") renderKarma();
    };
  }
  syncBackLink();

  document.getElementById("wikiMetaBadge").textContent =
    `${DATA.meta.total_characters} 位原著人物 · ${DATA.meta.total_chapters} 章 · 9 卷逆向大纲`;

  // ---------- Navigation & Hash Routing ----------
  const getCodex = () => window.CODEX_DATA || {};
  let arsenalMode = "all";
  let arsenalQuery = "";
  let rankingVol = wikiVolume;
  let rankingBoard = "all";
  let factionCamp = "all";

  function setView(v, pushHash = true) {
    activeView = v;
    document.querySelectorAll(".wt-tab").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
    document.getElementById("viewWiki").classList.toggle("active", v === "wiki");
    document.getElementById("viewGraph").classList.toggle("active", v === "graph");
    document.getElementById("viewOutline").classList.toggle("active", v === "outline");
    document.getElementById("viewArsenal").classList.toggle("active", v === "arsenal");
    document.getElementById("viewRankings").classList.toggle("active", v === "rankings");
    document.getElementById("viewChronicle").classList.toggle("active", v === "chronicle");
    document.getElementById("viewFactions").classList.toggle("active", v === "factions");
    const vk = document.getElementById("viewKarma");
    if (vk) vk.classList.toggle("active", v === "karma");
    if (v === "graph") initGraphOnce();
    if (v === "outline") renderOutline(outlineVol);
    if (v === "arsenal") renderArsenal();
    if (v === "rankings") renderRankings();
    if (v === "chronicle") renderChronicle();
    if (v === "factions") renderFactions();
    if (v === "karma") renderKarma();
    if (pushHash) {
      if (v === "wiki" && activeCharId) {
        const c = charById.get(activeCharId);
        location.hash = `#/char/${encodeURIComponent(c ? c.name : activeCharId)}`;
      } else {
        location.hash = `#/${v}`;
      }
    }
  }

  document.querySelectorAll(".wt-tab[data-view]").forEach((b) => {
    b.onclick = () => setView(b.dataset.view);
  });

  function resolveHash() {
    let h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (_) { h = ""; }
    if (h.startsWith("#/graph")) {
      setView("graph", false);
    } else if (h.startsWith("#/outline")) {
      const m = h.match(/^#\/outline\/(\d+)/);
      if (m) outlineVol = Math.max(1, Math.min(9, parseInt(m[1], 10)));
      setView("outline", false);
    } else if (h.startsWith("#/arsenal")) {
      const m = h.match(/^#\/arsenal\/(.+)/);
      arsenalQuery = m ? m[1].trim() : "";
      arsenalMode = "all";
      setView("arsenal", false);
    } else if (h.startsWith("#/rankings")) {
      const m = h.match(/^#\/rankings\/(\d+)/);
      if (m) rankingVol = Math.max(1, Math.min(8, parseInt(m[1], 10)));
      setView("rankings", false);
    } else if (h.startsWith("#/chronicle")) {
      setView("chronicle", false);
    } else if (h.startsWith("#/karma")) {
      setView("karma", false);
    } else if (h.startsWith("#/factions")) {
      setView("factions", false);
    } else if (h.startsWith("#/char/")) {
      const key = h.slice(7).trim();
      const hit = lookupMap.get(key)
        || DATA.characters.find((c) => c.name === key || (c.aliases || []).includes(key))
        || DATA.characters.find((c) => c.name.includes(key) || (c.aliases || []).some((a) => a.includes(key)));
      activeCharId = hit ? hit.id : "";
      setView("wiki", false);
      renderSidebarList();
      if (hit) renderProfile(hit.id);
      else {
        const box = document.getElementById("charProfile");
        box.textContent = "";
        const card = document.createElement("div");
        card.className = "profile-card";
        card.textContent = `未找到与「${key}」匹配的人物档案，请从左侧名单选择。`;
        box.appendChild(card);
      }
    } else {
      const mq = lookupMap.get("孟奇") || DATA.characters[0];
      if (mq) activeCharId = mq.id;
      setView("wiki", false);
      renderSidebarList();
      renderProfile(activeCharId);
    }
  }
  window.addEventListener("hashchange", resolveHash);

  // ---------- Global Topbar Search ----------
  const gSearch = document.getElementById("globalWikiSearch");
  const gRes = document.getElementById("globalWikiResults");
  gSearch.oninput = () => {
    const q = gSearch.value.trim().toLowerCase();
    if (!q) { gRes.classList.add("hidden"); return; }
    const hits = DATA.characters.filter((c) =>
      c.name.toLowerCase().includes(q) ||
      (c.aliases || []).some((a) => a.toLowerCase().includes(q)) ||
      (c.faction || "").toLowerCase().includes(q) ||
      (c.world_name || "").toLowerCase().includes(q) ||
      (c.world_camp || "").toLowerCase().includes(q) ||
      (c.secret_org || "").toLowerCase().includes(q)
    ).slice(0, 18);
    gRes.innerHTML = hits.length
      ? hits.map((c) => {
          const wLbl = c.world_type === "小世界" ? `小世界 · ${c.world_name}` : "主世界";
          return `<div class="wt-sr-item" data-cid="${c.id}"><span>${escapeHtml(c.name)}</span><small>[${escapeHtml(wLbl)}] ${escapeHtml(c.world_camp || c.camp)} · ${c.mentions}次</small></div>`;
        }).join("")
      : `<div class="wt-sr-item">无匹配人物</div>`;
    gRes.classList.remove("hidden");
    gRes.querySelectorAll("[data-cid]").forEach((el) => {
      el.onclick = () => {
        gRes.classList.add("hidden");
        gSearch.value = "";
        openChar(el.dataset.cid);
      };
    });
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".wt-search-wrap")) gRes.classList.add("hidden");
  });

  function syncSidebarActive() {
    const listEl = document.getElementById("charList");
    if (!listEl) return;
    const prev = listEl.querySelector(".char-item.active");
    if (prev && prev.dataset.cid !== activeCharId) prev.classList.remove("active");
    const next = listEl.querySelector('.char-item[data-cid="' + activeCharId + '"]');
    if (next) next.classList.add("active");
  }
  function openChar(cid) {
    activeCharId = cid;
    setView("wiki", true);
    const listEl = document.getElementById("charList");
    if (listEl && listEl.children.length > 0) syncSidebarActive();
    else renderSidebarList();
    renderProfile(cid);
  }

  // ---------- 1. Character Wiki Sidebar & Profile ----------
  const worldTabsEl = document.getElementById("worldTabs");
  const swSelectEl = document.getElementById("smallWorldSelect");
  const campChipsEl = document.getElementById("campChips");
  const wc = (DATA.meta && DATA.meta.world_counts) || {};
  const mainCnt = wc["主世界"] ?? DATA.characters.filter((c) => c.world_type !== "小世界").length;
  const swCnt = wc["小世界"] ?? DATA.characters.filter((c) => c.world_type === "小世界").length;
  if (worldTabsEl) {
    worldTabsEl.innerHTML = [
      `<button class="world-tab active" data-world="all" type="button">全部 (${DATA.characters.length})</button>`,
      `<button class="world-tab" data-world="主世界" type="button">主世界 (${mainCnt})</button>`,
      `<button class="world-tab" data-world="小世界" type="button">小世界 (${swCnt})</button>`,
    ].join("");
    worldTabsEl.querySelectorAll("[data-world]").forEach((b) => {
      b.onclick = () => {
        sideWorld = b.dataset.world;
        sideSmallWorld = "all";
        sideCamp = "all";
        worldTabsEl.querySelectorAll(".world-tab").forEach((x) => x.classList.toggle("active", x === b));
        if (swSelectEl) {
          swSelectEl.classList.toggle("hidden", sideWorld !== "小世界");
          swSelectEl.value = "all";
        }
        renderCampChips();
        renderSidebarList();
      };
    });
  }
  if (swSelectEl) {
    const swList = (DATA.meta && DATA.meta.small_worlds) || [];
    swSelectEl.innerHTML = [`<option value="all">全部小世界 (${swCnt})</option>`]
      .concat(swList.map((s) => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)} (${s.count})</option>`))
      .join("");
    swSelectEl.onchange = () => {
      sideSmallWorld = swSelectEl.value;
      sideCamp = "all";
      renderCampChips();
      renderSidebarList();
    };
  }
  function renderCampChips() {
    let pool = DATA.characters;
    if (sideWorld !== "all") pool = pool.filter((c) => c.world_type === sideWorld);
    if (sideWorld === "小世界" && sideSmallWorld !== "all") pool = pool.filter((c) => c.world_name === sideSmallWorld);
    const campOrder = sideWorld === "小世界"
      ? Array.from(new Set(pool.map((c) => c.world_camp).filter(Boolean)))
      : Array.from(new Set(pool.map((c) => c.world_camp || c.camp).filter((x) => x && x !== "诸天小世界")));
    campChipsEl.innerHTML = [`<button class="camp-chip${sideCamp === "all" ? " active" : ""}" data-camp="all" type="button">全部</button>`]
      .concat(campOrder.map((cm) => `<button class="camp-chip${sideCamp === cm ? " active" : ""}" data-camp="${escapeHtml(cm)}" type="button">${escapeHtml(cm)}</button>`))
      .join("");
    campChipsEl.querySelectorAll("[data-camp]").forEach((b) => {
      b.onclick = () => {
        sideCamp = b.dataset.camp;
        campChipsEl.querySelectorAll(".camp-chip").forEach((x) => x.classList.toggle("active", x === b));
        renderSidebarList();
      };
    });
  }
  renderCampChips();
  document.querySelectorAll(".tier-btn").forEach((b) => {
    b.onclick = () => {
      sideTier = b.dataset.tier;
      document.querySelectorAll(".tier-btn").forEach((x) => x.classList.toggle("active", x === b));
      renderSidebarList();
    };
  });
  document.getElementById("sideSearch").oninput = (e) => {
    sideQuery = e.target.value.trim().toLowerCase();
    renderSidebarList();
  };

  function renderSidebarList() {
    const filtered = DATA.characters.filter((c) => {
      if (sideWorld !== "all" && c.world_type !== sideWorld) return false;
      if (sideWorld === "小世界" && sideSmallWorld !== "all" && c.world_name !== sideSmallWorld) return false;
      if (sideCamp !== "all") {
        const cc = c.world_camp || c.camp;
        if (cc !== sideCamp) return false;
      }
      if (sideTier !== "all" && c.tier !== sideTier) return false;
      if (sideQuery && !(c._searchHay || "").includes(sideQuery)) return false;
      return true;
    });
    document.getElementById("sideCount").textContent = `当前显示 ${filtered.length} / ${DATA.characters.length} 位`;
    const listEl = document.getElementById("charList");
    const buildRowHtml = (c) => {
      const isSw = c.world_type === "小世界";
      const wTag = isSw
        ? `<span class="ci-world-tag small">${escapeHtml(c.world_name || "小世界")}</span>`
        : `<span class="ci-world-tag main">主世界</span>`;
      const dispCamp = escapeHtml(c.world_camp || c.camp);
      return `<div class="char-item${c.id === activeCharId ? " active" : ""}" data-cid="${c.id}"><div style="display:flex;align-items:center;min-width:0;flex:1;">${c.portrait ? `<img class="char-list-avatar" src="${escapeHtml(c.portrait)}?v=826" alt="" loading="lazy" decoding="async" />` : ""}<div style="min-width:0;"><div class="ci-name">${escapeHtml(c.name)}</div><div class="ci-sub">${wTag}${dispCamp} · ${escapeHtml(c.faction)}</div></div></div><div class="ci-hits">${c.mentions} 次</div></div>`;
    };
    const token = (listEl._renderToken = (listEl._renderToken || 0) + 1);
    const FIRST_BATCH = 40;
    listEl.innerHTML = filtered.slice(0, FIRST_BATCH).map(buildRowHtml).join("");
    if (filtered.length > FIRST_BATCH) {
      let offset = FIRST_BATCH;
      const appendChunk = () => {
        if (listEl._renderToken !== token) return;
        const slice = filtered.slice(offset, offset + 120);
        if (!slice.length) return;
        listEl.insertAdjacentHTML("beforeend", slice.map(buildRowHtml).join(""));
        offset += 120;
        if (offset < filtered.length) requestAnimationFrame(appendChunk);
      };
      requestAnimationFrame(appendChunk);
    }
    if (!listEl._delegated) {
      listEl._delegated = true;
      listEl.addEventListener("click", (e) => {
        const item = e.target.closest("[data-cid]");
        if (item && listEl.contains(item)) openChar(item.dataset.cid);
      });
    }
  }

  function buildEgoSvg(c) {
    const W = 320, H = 280, cx = W / 2, cy = H / 2, r = 98;
    const rels = (c.relations || []).slice(0, 10);
    const centerColor = CAMP_COLORS[c.camp] || "#f0c869";
    let lines = "";
    let nodes = "";
    rels.forEach((rel, idx) => {
      const ang = (idx / Math.max(1, rels.length)) * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(ang) * r;
      const ny = cy + Math.sin(ang) * r;
      const tc = charById.get(rel.target_id);
      const col = tc ? (CAMP_COLORS[tc.camp] || "#d6b064") : "#d6b064";
      lines += `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${rel.curated ? "#f0c869" : "rgba(214,176,100,0.45)"}" stroke-width="${rel.curated ? 2 : 1.1}" stroke-dasharray="${rel.curated ? "" : "4 3"}"/>`;
      nodes += `<g class="ego-node" data-cid="${rel.target_id}" style="cursor:pointer;">
        <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="17" fill="${col}" stroke="#fff4d6" stroke-width="1.3"/>
        <text x="${nx.toFixed(1)}" y="${(ny + 4).toFixed(1)}" text-anchor="middle" fill="#1b120a" font-size="10.5" font-weight="700">${rel.target_name.slice(0, 4)}</text>
      </g>`;
    });
    return `<svg class="ego-svg" viewBox="0 0 ${W} ${H}">${lines}
      <circle cx="${cx}" cy="${cy}" r="24" fill="${centerColor}" stroke="#fff4d6" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#1b120a" font-size="12.5" font-weight="800">${c.name.slice(0, 4)}</text>
      ${nodes}</svg>`;
  }

  function renderProfile(cid) {
    const c = charById.get(cid);
    const el = document.getElementById("charProfile");
    if (!c) { el.innerHTML = `<div class="profile-card">未找到该人物档案。</div>`; return; }
    if (!wikiFullLoaded && !c._full) {
      el.innerHTML = `<div class="profile-card"><h1 class="profile-name">${escapeHtml(c.name)}</h1><p style="color:#c8b694;margin-top:12px;">正在加载完整传记档案…</p></div>`;
      ensureFullWikiData().then(() => { if (activeCharId === cid) renderProfile(cid); });
      return;
    }

    const tierLabel = { core: "核心人物", major: "重要人物", supporting: "原著配角", minor: "全书收录" }[c.tier] || "人物";
    const volRange = c.volumes.length ? `第 ${c.volumes.join("、")} 卷` : "暂未分卷";

    const cnNumsVol = ["", "一", "二", "三", "四", "五", "六", "七", "八"];
    const allLocs = c.locations || [];
    const visLocs = spoilerSafe ? allLocs.filter((l) => !l.first_vol || l.first_vol <= wikiVolume) : allLocs;
    const locCards = visLocs.map((l) => `
      <a class="loc-card" href="index.html?v=826&vol=${wikiVolume}#/poi/${encodeURIComponent(l.poi_id)}" title="在世界地图上定位">
        <strong>${l.poi_name}</strong>
        <small>首现第 ${l.first_vol} 卷 · 共 ${l.hits} 处交集 → 定位地图</small>
      </a>
    `).join("") || `<p style="font-size:12.5px;color:#5c4228;">暂无显式地图坐标关联。</p>`;

    const relCards = (c.relations || []).map((r) => `
      <div class="rel-card" data-cid="${r.target_id}">
        <strong>${r.target_name}</strong>
        <span>${r.type}</span>
        <small>${r.curated ? "原著设定关系" : "同章频次"} · 权重 ${r.weight}</small>
      </div>
    `).join("");

    const allStages = c.career_stages || [];
    const hiddenCount = (spoilerSafe ? (allLocs.length - visLocs.length) + allStages.filter((s) => s.volume && s.volume > wikiVolume).length + (c.timeline || []).filter((t) => t.volume && t.volume > wikiVolume).length : 0);
    const spoilerBanner = hiddenCount > 0
      ? `<div class="spoiler-banner">已开启防剧透（当前卷${cnNumsVol[wikiVolume] || wikiVolume}）：已折叠 ${hiddenCount} 项后续卷次的生平、时间线与足迹。</div>`
      : "";
    const visTimeline = (c.timeline || []).filter((t) => !spoilerSafe || wikiVolume >= 8 || !t.volume || t.volume <= wikiVolume);
    const tlItems = visTimeline.map((t) => {
      const locBadge = t.poi_id
        ? `<a class="tl-loc-link" href="index.html?v=826&vol=${wikiVolume}#/poi/${encodeURIComponent(t.poi_id)}">⌖ ${t.poi_name}</a>`
        : "";
      const compBadges = (t.companions || []).map((nm) => {
        const tc = lookupMap.get(nm);
        return tc ? `<span class="tl-comp-link" data-cid="${tc.id}">${nm}</span>` : "";
      }).join("");
      return `<div class="tl-item">
        <div class="tl-head"><span class="tl-vol">${t.volume === 9 ? "番外" : `第${t.volume}卷`}</span><span class="tl-chap">${t.chapter}</span></div>
        <div class="tl-tags">${locBadge}${compBadges}</div>
      </div>`;
    }).join("") || `<p style="font-size:12.5px;color:#5c4228;">暂无时间线里程碑。</p>`;

    const stages = Array.isArray(c.portrait_stages) ? c.portrait_stages : [];
    const unlockedStages = stages.filter((s) => s.min_vol <= wikiVolume);
    const activeStage = unlockedStages.find((s) => wikiVolume >= s.min_vol && wikiVolume <= s.max_vol)
      || unlockedStages[unlockedStages.length - 1]
      || stages[0];
    const heroPortraitUrl = activeStage ? activeStage.url : c.portrait;
    const stagePillsHtml = unlockedStages.length >= 2
      ? `<div class="portrait-stage-pills">${unlockedStages.map((s) => `<button type="button" class="ps-pill${activeStage && s.url === activeStage.url ? " active" : ""}" data-pstage="${escapeHtml(s.url)}">${escapeHtml(s.label)}</button>`).join("")}</div>`
      : "";
    const portraitHtml = heroPortraitUrl
      ? `<div class="profile-portrait-col"><img id="profilePortraitImg" class="profile-portrait" src="${escapeHtml(heroPortraitUrl)}?v=826" alt="${escapeHtml(c.name)}" loading="lazy" decoding="async" />${stagePillsHtml}</div>`
      : "";
    el.innerHTML = `
      <div class="profile-card">
        <div class="profile-head">
          ${portraitHtml}
          <div style="flex:1;min-width:0;">
            <h1 class="profile-name">${c.name}</h1>
            ${c.aliases && c.aliases.length ? `<div class="profile-aliases">别号 / 化身：${c.aliases.join(" · ")}</div>` : ""}
            <div class="profile-badges">
              <span class="p-badge ${c.world_type === "小世界" ? "world-small" : "world-main"}">${c.world_type === "小世界" ? `小世界 · ${escapeHtml(c.world_name || "诸天异界")}` : `主世界 · ${escapeHtml(c.world_name || "真实界")}`}</span>
              <span class="p-badge camp">${escapeHtml(c.world_camp || c.camp)} · ${escapeHtml(c.faction)}</span>
              ${c.secret_org ? `<span class="p-badge secret-org">隐秘组织 · ${escapeHtml(c.secret_org)}</span>` : ""}
              <span class="p-badge realm">${escapeHtml(c.realm)}</span>
              <span class="p-badge stat">全书 ${c.mentions} 次提及 · ${c.chapter_count} 章登场</span>
            </div>
          </div>
          <div class="profile-seal">${tierLabel}</div>
        </div>
        <p class="profile-bio">${c.bio}</p>
        ${spoilerBanner}
        <div class="profile-meta-line">活跃卷次：${volRange} ｜ 首见：${c.first_chapter || "—"} ｜ 末见：${c.last_chapter || "—"}</div>
      </div>

      <div class="section-card">
        <h2>生平履历（详细 · 分卷阶段档案）</h2>
        <p style="font-size:13.8px;line-height:1.8;margin:0 0 12px;color:#3a2212;">${c.career_summary || c.bio}</p>
        ${(() => {
          const tbr = c.techniques_by_realm || {};
          const stageDefs = [
            { key: "xuqi_kaiqiao", label: "蓄气 / 开窍", minVol: 1 },
            { key: "waijing", label: "外景", minVol: 2 },
            { key: "fashen", label: "法身", minVol: 5 },
            { key: "chuanshuo_zaohua_bian", label: "传说 / 造化 / 彼岸", minVol: 6 },
          ];
          const hasAny = stageDefs.some((sd) => tbr[sd.key]);
          if (!hasAny) {
            return (c.signatures && c.signatures.length)
              ? `<div class="sig-row"><strong style="font-size:12px;color:#5a3c20;">代表功法（主语实证提取）：</strong>${c.signatures.map((sg) => `<span class="sig-chip">${escapeHtml(sg)}</span>`).join("")}</div>`
              : "";
          }
          const catLabels = { cuipo: ["催破", "atk"], huti: ["护体", "def"], qingling: ["轻灵", "mov"], tiaoxi: ["调息", "heal"] };
          return `<div class="tbr-wrap"><h3>分境界本命功法</h3><div class="tbr-grid">` + stageDefs.map((sd) => {
            if (wikiVolume < sd.minVol) {
              return `<div class="tbr-card is-locked"><div class="tbr-head">${sd.label}</div><div class="tbr-lock">天机未显（卷${sd.minVol}启封）</div></div>`;
            }
            const st = tbr[sd.key] || {};
            const rows = Object.entries(catLabels).map(([ck, [cn, cls]]) => {
              const items = st[ck] || [];
              if (!items.length) return "";
              return `<div class="tbr-row"><span class="tbr-cat ${cls}">${cn}</span><span class="tbr-skills">${items.map((x) => `<em>${escapeHtml(x)}</em>`).join("")}</span></div>`;
            }).join("");
            return `<div class="tbr-card"><div class="tbr-head">${sd.label}</div>${rows || `<div class="tbr-lock">—</div>`}</div>`;
          }).join("") + `</div></div>`;
        })()}
        <div class="stage-grid">
          ${(c.career_stages || []).filter((st) => !spoilerSafe || wikiVolume >= 8 || !st.volume || st.volume <= wikiVolume).map((st) => `
            <div class="stage-card">
              <div class="stage-head">
                <span class="tl-vol">${st.volume === 9 ? "番外" : `第${st.volume}卷`}</span>
                <strong>${st.vol_title}</strong>
                <small>${st.chap_count} 章 · ${st.mentions} 次</small>
              </div>
              <p class="stage-narr">${st.narrative}</p>
              <div class="tl-tags">
                ${(st.locations || []).map((l) => `<a class="tl-loc-link" href="index.html?v=826&vol=${wikiVolume}#/poi/${encodeURIComponent(l.poi_id)}">⌖ ${l.poi_name}</a>`).join("")}
                ${(st.companions || []).map((nm) => { const tc = lookupMap.get(nm); return tc ? `<span class="tl-comp-link" data-cid="${tc.id}">${nm}</span>` : ""; }).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="section-card">
        <h2>常驻与到访地点（点击直达地图）</h2>
        <div class="loc-grid">${locCards}</div>
      </div>

      <div class="section-card">
        <h2>人物关系网络（${(c.relations || []).length}）</h2>
        <div class="ego-wrap">
          ${buildEgoSvg(c)}
          <div class="rel-grid">${relCards}</div>
        </div>
      </div>

      <div class="section-card">
        <h2>时空足迹时间线（${visTimeline.length}/${(c.timeline || []).length} 个关键章节${wikiVolume < 8 ? ` · 已按卷${wikiVolume}防剧透隐藏后续` : ""}）</h2>
        <div class="timeline-list">${tlItems}</div>
      </div>
    `;

    el.querySelectorAll(".ps-pill").forEach((btn) => {
      btn.onclick = () => {
        const img = el.querySelector("#profilePortraitImg");
        if (img) img.src = `${btn.dataset.pstage}?v=826`;
        el.querySelectorAll(".ps-pill").forEach((x) => x.classList.toggle("active", x === btn));
      };
    });
    el.querySelectorAll("[data-cid]").forEach((node) => {
      node.onclick = () => openChar(node.dataset.cid);
    });
  }

  // ---------- 2. Interactive Canvas Force-Directed Graph (dirty-flag, zero idle CPU) ----------
  let graphInitialized = false;
  let gNodes = [], gEdges = [];
  let gScale = 1, gPanX = 0, gPanY = 0;
  let gCamp = "all", gTier = "all", gFocusId = null;
  let gHover = null, gSelected = null, gDragging = null, gPanning = false, lastPt = { x: 0, y: 0 };
  let simTicks = 0;
  let cachedVis = new Set();
  let rafScheduled = false;
  let needsDraw = false;
  let requestDrawFn = () => {};

  function initGraphOnce() {
    if (!wikiFullLoaded) { ensureFullWikiData().then(() => { if (activeView === 'graph') initGraphOnce(); }); return; }
    if (graphInitialized) {
      requestDrawFn();
      return;
    }
    graphInitialized = true;

    const canvas = document.getElementById("relCanvas");
    const rect0 = canvas.parentElement.getBoundingClientRect();
    const cw = Math.max(800, rect0.width), ch = Math.max(500, rect0.height);
    const campIdx = new Map(DATA.meta.camps.map((c, i) => [c, i]));

    gNodes = DATA.graph.nodes.map((n, i) => {
      const ci = campIdx.get(n.camp) || 0;
      const ca = (ci / DATA.meta.camps.length) * Math.PI * 2;
      const jitter = 80 + (i % 9) * 32;
      const ia = i * 2.39996;
      return {
        ...n,
        x: cw / 2 + Math.cos(ca) * 280 + Math.cos(ia) * jitter,
        y: ch / 2 + Math.sin(ca) * 220 + Math.sin(ia) * jitter,
        vx: 0, vy: 0,
        r: n.tier === "core" ? 19 : n.tier === "major" ? 13.5 : 9.5,
      };
    });
    const nodeMap = new Map(gNodes.map((n) => [n.id, n]));
    gEdges = DATA.graph.edges.filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target)).map((e) => ({
      ...e, a: nodeMap.get(e.source), b: nodeMap.get(e.target),
    }));

    function recomputeVisible() {
      const vis = new Set();
      let egoNeighbors = null;
      if (gFocusId && nodeMap.has(gFocusId)) {
        egoNeighbors = new Set([gFocusId]);
        gEdges.forEach((e) => {
          if (e.source === gFocusId) egoNeighbors.add(e.target);
          if (e.target === gFocusId) egoNeighbors.add(e.source);
        });
      }
      gNodes.forEach((n) => {
        if (egoNeighbors && !egoNeighbors.has(n.id)) return;
        if (gCamp !== "all" && n.camp !== gCamp) return;
        if (gTier === "core" && n.tier !== "core") return;
        if (gTier === "major" && n.tier !== "core" && n.tier !== "major") return;
        vis.add(n.id);
      });
      cachedVis = vis;
      const ec = gEdges.filter((e) => vis.has(e.source) && vis.has(e.target)).length;
      document.getElementById("graphStats").textContent = `节点 ${vis.size} / 连线 ${ec}`;
    }

    function physicsStep(width, height) {
      const vis = cachedVis;
      const cx = width / 2, cy = height / 2;
      for (let i = 0; i < gNodes.length; i++) {
        const ni = gNodes[i];
        if (!vis.has(ni.id)) continue;
        for (let j = i + 1; j < gNodes.length; j++) {
          const nj = gNodes[j];
          if (!vis.has(nj.id)) continue;
          let dx = nj.x - ni.x, dy = nj.y - ni.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1) { dx = 0.7; dy = 0.7; d2 = 1; }
          const d = Math.sqrt(d2);
          // Strong repulsion to prevent central hub bunching
          const f = 4600 / (d2 + 80);
          let fx = (dx / d) * f, fy = (dy / d) * f;
          // Explicit collision push-apart so labels never pile up
          const minDist = ni.r + nj.r + 24;
          if (d < minDist) {
            const push = (minDist - d) * 0.24;
            fx += (dx / d) * push;
            fy += (dy / d) * push;
          }
          ni.vx -= fx; ni.vy -= fy;
          nj.vx += fx; nj.vy += fy;
        }
      }
      gEdges.forEach((e) => {
        if (!vis.has(e.source) || !vis.has(e.target)) return;
        const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const rest = e.curated ? 145 : 195;
        const k = e.curated ? 0.026 : 0.008;
        const f = (d - rest) * k;
        const fx = (dx / d) * f, fy = (dy / d) * f;
        e.a.vx += fx; e.a.vy += fy;
        e.b.vx -= fx; e.b.vy -= fy;
      });
      gNodes.forEach((n) => {
        if (!vis.has(n.id) || n === gDragging) return;
        n.vx += (cx - n.x) * 0.0028;
        n.vy += (cy - n.y) * 0.0028;
        n.vx *= 0.80; n.vy *= 0.80;
        const spd = Math.hypot(n.vx, n.vy);
        if (spd > 18) { n.vx = (n.vx / spd) * 18; n.vy = (n.vy / spd) * 18; }
        n.x += n.vx; n.y += n.vy;
      });
    }

    function drawGraph() {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.parentElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const vis = cachedVis;
      ctx.save();
      ctx.translate(gPanX, gPanY);
      ctx.scale(gScale, gScale);

      // Edges
      gEdges.forEach((e) => {
        if (!vis.has(e.source) || !vis.has(e.target)) return;
        const hl = (gHover && (e.source === gHover.id || e.target === gHover.id)) || (gSelected && (e.source === gSelected.id || e.target === gSelected.id));
        ctx.beginPath();
        ctx.moveTo(e.a.x, e.a.y);
        ctx.lineTo(e.b.x, e.b.y);
        ctx.strokeStyle = hl ? "rgba(244,216,146,0.95)" : e.curated ? "rgba(214,176,100,0.40)" : "rgba(188,174,146,0.14)";
        ctx.lineWidth = hl ? 2.2 : e.curated ? 1.25 : 0.7;
        ctx.stroke();
      });

      // Nodes + high-contrast stroked labels
      gNodes.forEach((n) => {
        if (!vis.has(n.id)) return;
        const isHl = (gHover && gHover.id === n.id) || (gSelected && gSelected.id === n.id) || (gFocusId === n.id);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = CAMP_COLORS[n.camp] || "#d6b064";
        ctx.fill();
        ctx.lineWidth = isHl ? 3 : 1.2;
        ctx.strokeStyle = isHl ? "#fff6d6" : "rgba(20,14,10,0.85)";
        ctx.stroke();

        ctx.font = `${n.tier === "core" ? "700 11.5px" : "600 10.5px"} "Songti SC", serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = "rgba(15, 10, 6, 0.88)";
        ctx.strokeText(n.name, n.x, n.y + n.r + 12);
        ctx.fillStyle = "#f9f0d8";
        ctx.fillText(n.name, n.x, n.y + n.r + 12);
      });

      ctx.restore();
    }

    function tick() {
      rafScheduled = false;
      if (activeView !== "graph") return;
      const rect = canvas.parentElement.getBoundingClientRect();
      if (simTicks > 0) {
        simTicks--;
        physicsStep(rect.width || cw, rect.height || ch);
        needsDraw = true;
      }
      if (needsDraw) {
        needsDraw = false;
        drawGraph();
      }
      if (simTicks > 0 || needsDraw) {
        rafScheduled = true;
        requestAnimationFrame(tick);
      }
    }

    requestDrawFn = () => {
      needsDraw = true;
      if (!rafScheduled && activeView === "graph") {
        rafScheduled = true;
        requestAnimationFrame(tick);
      }
    };

    function prewarmAndSettle() {
      recomputeVisible();
      for (let t = 0; t < 140; t++) physicsStep(cw, ch);
      simTicks = 30;
      requestDrawFn();
    }

    const campSel = document.getElementById("graphCampFilter");
    campSel.innerHTML = `<option value="all">全部阵营</option>` + DATA.meta.camps.map((c) => `<option value="${c}">${c}</option>`).join("");
    campSel.onchange = () => { gCamp = campSel.value; prewarmAndSettle(); };
    document.getElementById("graphTierFilter").onchange = (e) => { gTier = e.target.value; prewarmAndSettle(); };

    const focusInp = document.getElementById("graphFocusInput");
    focusInp.oninput = () => {
      const q = focusInp.value.trim();
      const hit = lookupMap.get(q) || DATA.characters.find((c) => c.name === q);
      gFocusId = hit ? hit.id : null;
      if (hit) showGraphCard(hit.id);
      prewarmAndSettle();
    };
    document.getElementById("btnGraphClearFocus").onclick = () => {
      gFocusId = null; focusInp.value = "";
      document.getElementById("graphCard").classList.add("hidden");
      prewarmAndSettle();
    };
    document.getElementById("btnGraphReset").onclick = () => {
      gScale = 0.88; gPanX = cw * 0.06; gPanY = ch * 0.06;
      prewarmAndSettle();
    };

    document.getElementById("graphLegend").innerHTML = DATA.meta.camps.map((cm) =>
      `<span><i class="leg-dot" style="background:${CAMP_COLORS[cm]}"></i>${cm}</span>`
    ).join("");

    function showGraphCard(cid) {
      const c = charById.get(cid);
      if (!c) return;
      const card = document.getElementById("graphCard");
      card.innerHTML = `<h3>${escapeHtml(c.name)}</h3>
        <div style="font-size:11px;color:#d6b064;">[${c.world_type === "小世界" ? `小世界 · ${escapeHtml(c.world_name)}` : "主世界"}] ${escapeHtml(c.world_camp || c.camp)} · ${escapeHtml(c.faction)} · ${c.mentions} 次</div>
        <p>${escapeHtml(c.bio)}</p>
        <a class="gc-btn" href="#/char/${encodeURIComponent(c.name)}">打开完整 Wiki 档案 →</a>`;
      card.classList.remove("hidden");
    }

    function screenToWorld(sx, sy) {
      return { x: (sx - gPanX) / gScale, y: (sy - gPanY) / gScale };
    }
    function pickNode(wx, wy) {
      for (let i = gNodes.length - 1; i >= 0; i--) {
        const n = gNodes[i];
        if (!cachedVis.has(n.id)) continue;
        if (Math.hypot(n.x - wx, n.y - wy) <= n.r + 5) return n;
      }
      return null;
    }

    canvas.addEventListener("mousedown", (e) => {
      const r = canvas.getBoundingClientRect();
      const pt = screenToWorld(e.clientX - r.left, e.clientY - r.top);
      lastPt = { x: e.clientX, y: e.clientY };
      const hit = pickNode(pt.x, pt.y);
      if (hit) {
        gDragging = hit;
        gSelected = hit;
        showGraphCard(hit.id);
        simTicks = Math.max(simTicks, 50);
        requestDrawFn();
      } else {
        gPanning = true;
      }
    });
    window.addEventListener("mousemove", (e) => {
      if (activeView !== "graph") return;
      const r = canvas.getBoundingClientRect();
      if (gDragging) {
        const pt = screenToWorld(e.clientX - r.left, e.clientY - r.top);
        gDragging.x = pt.x; gDragging.y = pt.y;
        gDragging.vx = 0; gDragging.vy = 0;
        simTicks = Math.max(simTicks, 50);
        requestDrawFn();
        return;
      }
      if (gPanning) {
        gPanX += e.clientX - lastPt.x;
        gPanY += e.clientY - lastPt.y;
        lastPt = { x: e.clientX, y: e.clientY };
        requestDrawFn();
        return;
      }
      const pt = screenToWorld(e.clientX - r.left, e.clientY - r.top);
      const nextHover = pickNode(pt.x, pt.y);
      const tip = document.getElementById("graphTooltip");
      if (nextHover) {
        const wLbl = nextHover.world_type === "小世界" ? `小世界·${nextHover.world_name}` : "主世界";
        tip.textContent = `${nextHover.name}（${wLbl} · ${nextHover.world_camp || nextHover.camp} · ${nextHover.mentions}次）`;
        tip.style.left = `${e.clientX - r.left + 14}px`;
        tip.style.top = `${e.clientY - r.top - 10}px`;
        tip.classList.remove("hidden");
        canvas.style.cursor = "pointer";
      } else {
        tip.classList.add("hidden");
        canvas.style.cursor = "grab";
      }
      if (nextHover !== gHover) {
        gHover = nextHover;
        requestDrawFn();
      }
    });
    window.addEventListener("mouseup", () => { gDragging = null; gPanning = false; });
    window.addEventListener("resize", () => { if (activeView === "graph") requestDrawFn(); });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const next = Math.max(0.35, Math.min(3.5, gScale * factor));
      gPanX = mx - (mx - gPanX) * (next / gScale);
      gPanY = my - (my - gPanY) * (next / gScale);
      gScale = next;
      requestDrawFn();
    }, { passive: false });

    gScale = 0.86;
    gPanX = cw * 0.07;
    gPanY = ch * 0.07;
    prewarmAndSettle();
  }

  // ---------- 3. Reverse-Engineered Full-Book Outline ----------
  function renderOutline(vol) {
    if (!wikiFullLoaded) { const b = document.getElementById('outlineBody'); if (b) b.innerHTML = '<div class="profile-card">正在加载全书大纲…</div>'; ensureFullWikiData().then(() => { if (activeView === 'outline') renderOutline(vol); }); return; }
    outlineVol = vol;
    const bar = document.getElementById("outlineVolBar");
    bar.innerHTML = DATA.outline.map((o) =>
      `<button class="vol-pill${o.volume === vol ? " active" : ""}" data-ov="${o.volume}" type="button">${o.volume === 9 ? "番外" : `第${o.volume}卷`}</button>`
    ).join("");
    bar.querySelectorAll("[data-ov]").forEach((b) => {
      b.onclick = () => {
        const v = parseInt(b.dataset.ov, 10);
        location.hash = `#/outline/${v}`;
        renderOutline(v);
      };
    });

    const o = DATA.outline.find((x) => x.volume === vol) || DATA.outline[0];
    const body = document.getElementById("outlineBody");
    const cChips = o.top_characters.map((c) => `<a class="o-chip" href="#/char/${encodeURIComponent(c.name)}">${c.name}（${c.mentions}）</a>`).join("");
    const lChips = o.top_locations.map((l) => `<a class="o-chip loc" href="index.html?v=826&vol=${wikiVolume}#/poi/${encodeURIComponent(l.poi_id)}">⌖ ${l.poi_name}（${l.hits}）</a>`).join("");
    const chapCards = o.key_chapters.map((kc) => `
      <div class="chap-card">
        <h4>${kc.chapter}</h4>
        <div class="outline-chip-grid">
          ${kc.characters.map((c) => `<a class="o-chip" href="#/char/${encodeURIComponent(c.name)}">${c.name}</a>`).join("")}
          ${kc.locations.map((l) => `<a class="o-chip loc" href="index.html?v=826&vol=${wikiVolume}#/poi/${encodeURIComponent(l.poi_id)}">⌖ ${l.poi_name}</a>`).join("")}
        </div>
      </div>
    `).join("");

    body.innerHTML = `
      <div class="outline-arc-card">
        <h2>${o.title}</h2>
        <div class="outline-arc-meta">时代：${o.era} ｜ 本卷收录 ${o.chapter_count} 章</div>
        <p>${o.arc_summary}</p>
        <div style="margin-top:12px;font-size:12px;font-weight:700;color:#4a2914;">本卷核心人物</div>
        <div class="outline-chip-grid">${cChips}</div>
        <div style="margin-top:12px;font-size:12px;font-weight:700;color:#4a2914;">本卷主舞台地点</div>
        <div class="outline-chip-grid">${lChips}</div>
      </div>
      <div class="chap-grid">${chapCards}</div>
    `;
  }

  // ---------- Modules 2-5: Arsenal, Rankings, Chronicle, Factions ----------
  function charChip(name) {
    const clean = name.split("（")[0].trim();
    return lookupMap.has(clean)
      ? `<a class="codex-link" href="#/char/${encodeURIComponent(clean)}">${name}</a>`
      : `<span class="codex-link is-plain">${name}</span>`;
  }
  function locChip(pid, pname) {
    return pid ? `<a class="codex-link loc" href="index.html?v=826&vol=${wikiVolume}#/poi/${encodeURIComponent(pid)}">⌖ ${escapeHtml(pname || pid)}</a>` : "";
  }

  function parseWikiVol(str) {
    const m = /第(\d+)卷/.exec(String(str || ""));
    return m ? Math.min(8, Math.max(1, parseInt(m[1], 10))) : 8;
  }

  const CODEX_ICON_VER = "833";
  const CODEX_BESPOKE_IDS = new Set([
    "wp_zhuguo_zhiyin",
    "wp_bawang_juedao",
    "wp_ex_001",
    "wp_wanjie_tongshi",
    "wp_zhuxian_swords",
    "wp_fengshen_bang",
    "wp_mohuang_claw",
    "wp_renhuang_sword",
    "wp_tianzhu_axe",
    "wp_lunhui_fu",
    "wp_qisha_bei",
    "wp_liuhuo",
    "wp_ex_027",
    "wp_yaosheng_qiang",
    "wp_dinghai_zhu",
    "wp_guangyin_dao",
    "wp_luoshu",
    "wp_foqian_qingdeng",
    "mn_bajiu",
    "mn_jinzhongzhao",
    "mn_rulai_palm",
    "mn_pojie_daofa",
    "mn_wuji_yinfa",
    "mn_yuanshi_jinzhang",
    "fac_dajin",
    "fac_dazhou",
    "fac_liushanmen",
    "fac_liudao",
    "fac_yuxu",
    "fac_shaolin",
    "fac_xijiange",
    "fac_wangshi",
    "fac_ruanshi",
    "fac_luojiao",
    "fac_xianji",
    "fac_steppe",
    "fac_jingangsi",
    "fac_shuiyue",
    "fac_lankesi",
    "fac_yinshi",
    "fac_xuantian",
    "fac_zhenwu",
    "fac_chunyang",
    "fac_sunv",
    "fac_huamei",
    "fac_huanhua",
    "fac_cangjian",
    "fac_xueshan",
    "fac_donghai_sword",
    "fac_yinghua",
    "fac_beizhou_clans",
    "fac_pingjin_cui",
    "fac_mietianmen",
    "fac_xueyijiao",
    "fac_xiuluosi",
    "fac_huanximiao",
    "fac_shengsi",
    "fac_changshengjiao",
    "fac_wanxiangmen",
    "fac_jiejiao",
    "fac_yaozu",
    "fac_shenhua",
    "wp_ex_004",
    "wp_ex_010",
    "wp_ex_006",
    "wp_ex_002",
    "wp_ex_003",
    "wp_ex_009",
    "wp_ex_012",
    "wp_ex_015",
    "wp_huangquan_haigu",
    "wp_dashen_bian",
    "wp_haotian_mirror",
    "wp_shanhe_sheji",
    "wp_hunyuan_jindou",
    "wp_puti_miaoshu",
    "wp_zhutian_shengsilun",
    "wp_pangu_banner",
    "wp_taiji_tu",
    "wp_jinsheng_jing",
    "wp_liuhun_fan",
    "wp_wuzhishan",
    "wp_shengsi_bu",
    "wp_panguan_bi",
    "wp_xinghuang_qi",
    "wp_sanbao_ruyi",
    "wp_zhutian_qingyun",
    "wp_lunhui_yin",
    "wp_duren_qin",
    "wp_donghuang_zhong",
    "wp_minghai_sword",
    "wp_ex_030",
    "wp_ex_021",
    "wp_qingping_sword",
    "wp_ex_018",
    "wp_ex_020",
    "wp_baihong_sword",
    "wp_fantian_yin",
    "mn_huanxing_dafa",
    "mn_busi_yinfa",
    "mn_yijinjing",
    "mn_fatian_xiangdi",
    "mn_daoyi_yin",
    "mn_biantian_jidi",
    "mn_jietian_sword",
    "mn_sheshen_jue",
    "mn_jianchu_wuwo",
    "mn_kaitian_yin",
    "mn_yiqi_sanqing",
    "mn_xiuli_qiankun",
    "mn_tiebushan",
    "mn_nianhua_zhi",
    "mn_haoran_zhiqi",
    "mn_yuanshi_jiuyin",
    "mn_tianwai_feixian",
    "mn_luohan_quan",
  ]);

  function codexIconFile(item, section) {
    if (item && item.id && CODEX_BESPOKE_IDS.has(item.id)) {
      return { file: `${item.id}.png`, bespoke: true };
    }
    if (section === "weapons") {
      const s = `${item.name || ""}${item.title || ""}${item.traits || ""}`;
      if (/面具/.test(s)) return { file: "cat_wp_mask.png", bespoke: false };
      if (/针|弓|矢|箭|暗器/.test(s)) return { file: "cat_wp_ranged.png", bespoke: false };
      if (/琴|笛|箫|笔|簿|尺|如意|树/.test(s)) return { file: "cat_wp_instrument.png", bespoke: false };
      if (/钟|塔|鼎|灯|筏/.test(s)) return { file: "cat_wp_bell_pagoda.png", bespoke: false };
      if (/镜|印|轮|盘|图|幡|旗|帖/.test(s)) return { file: "cat_wp_mirror_seal.png", bespoke: false };
      if (/刀/.test(s)) return { file: "cat_wp_blade.png", bespoke: false };
      if (/剑/.test(s)) return { file: "cat_wp_sword.png", bespoke: false };
      if (/斧|枪|戟|锤|鞭|棍|矛|爪|棒/.test(s)) return { file: "cat_wp_heavy.png", bespoke: false };
      if (/衣|袍|甲|冠|鞋|靴/.test(s)) return { file: "cat_wp_garment.png", bespoke: false };
      return { file: "cat_wp_artifact.png", bespoke: false };
    }
    if (section === "manuals") {
      const nm = String(item.name || "");
      const txt = `${nm}${item.tier || ""}${item.desc || ""}`;
      if (/剑/.test(nm)) return { file: "cat_mn_sword.png", bespoke: false };
      if (/刀/.test(nm)) return { file: "cat_mn_blade.png", bespoke: false };
      if (/身法|遁术|神行|筋斗|缩地|幻形|法天象地|袖里乾坤|三头六臂/.test(txt)) return { file: "cat_mn_movement.png", bespoke: false };
      const sc = String(item.school || "");
      if (/道门/.test(sc)) return { file: "cat_mn_dao.png", bespoke: false };
      if (/佛门/.test(sc)) return { file: "cat_mn_buddha.png", bespoke: false };
      if (/魔道/.test(sc)) return { file: "cat_mn_demon.png", bespoke: false };
      return { file: "cat_mn_martial.png", bespoke: false };
    }
    if (section === "medicines") {
      const s = `${item.name || ""}${item.kind || ""}`;
      if (/毒|清风|饿鬼散|天崩散|紫月散/.test(s)) return { file: "cat_med_poison.png", bespoke: false };
      if (/宝液|蟠桃|灵果|灌体/.test(s)) return { file: "cat_med_elixir.png", bespoke: false };
      if (/舍利|凝材|炼材|升华|天材地宝/.test(s)) return { file: "cat_med_material.png", bespoke: false };
      if (/草|芝/.test(s)) return { file: "cat_med_herb.png", bespoke: false };
      return { file: "cat_med_pill.png", bespoke: false };
    }
    if (section === "items") {
      const s = `${item.name || ""}${item.kind || ""}`;
      if (/面具|易容/.test(s)) return { file: "cat_wp_mask.png", bespoke: false };
      if (/符|阵|图|玉简|书册/.test(s)) return { file: "cat_item_talisman.png", bespoke: false };
      if (/念珠|舍利|佛门|古灯|青灯|宝筏/.test(s)) return { file: "cat_item_buddha_relic.png", bespoke: false };
      if (/牌|令|银票|书信|蜡丸|房契|帖|凭证/.test(s)) return { file: "cat_item_token.png", bespoke: false };
      if (/马|脚力|储物/.test(s)) return { file: "cat_item_mount.png", bespoke: false };
      if (/袍|衣|装束/.test(s)) return { file: "cat_wp_garment.png", bespoke: false };
      if (/针|暗器/.test(s)) return { file: "cat_wp_ranged.png", bespoke: false };
      if (/琴/.test(s)) return { file: "cat_wp_instrument.png", bespoke: false };
      if (/塔/.test(s)) return { file: "cat_wp_bell_pagoda.png", bespoke: false };
      if (/世俗/.test(s)) return { file: "cat_item_secular.png", bespoke: false };
      return { file: "cat_item_samsara.png", bespoke: false };
    }
    if (section === "foods") {
      const s = `${item.name || ""}${item.kind || ""}`;
      if (/茶|茗/.test(s)) return { file: "cat_food_tea.png", bespoke: false };
      if (/酒|酿/.test(s)) return { file: "cat_food_drink.png", bespoke: false };
      if (/果|葡萄|乳|奶酪/.test(s)) return { file: "cat_food_fruit.png", bespoke: false };
      if (/小吃|点心|馒头|包子|面|馄饨|烧饼|胡饼|馕|糕/.test(s)) return { file: "cat_food_snack.png", bespoke: false };
      return { file: "cat_food_dish.png", bespoke: false };
    }
    if (section === "factions") {
      const cp = String(item.camp || "");
      if (/皇朝|执律|世家/.test(cp)) return { file: "cat_fac_imperial.png", bespoke: false };
      if (/佛门|道门|持剑/.test(cp)) return { file: "cat_fac_orthodox.png", bespoke: false };
      return { file: "cat_fac_heterodox.png", bespoke: false };
    }
    return { file: "cat_wp_artifact.png", bespoke: false };
  }

  function codexIconHtml(item, section) {
    const info = codexIconFile(item || {}, section);
    return `<img class="codex-icon${info.bespoke ? " is-bespoke" : ""}" src="../assets/v6_bespoke/codex/${escapeHtml(info.file)}?v=${CODEX_ICON_VER}" alt="" loading="lazy" decoding="async" />`;
  }

  function renderArsenal() {
    if (!window.CODEX_DATA) { ensureCodexData().then(() => { if (activeView === 'arsenal') renderArsenal(); }); return; }
    const box = document.getElementById("arsenalBody");
    const A = getCodex().arsenal || { weapons: [], manuals: [], medicines: [], items: [], foods: [], prices: {} };
    const q = arsenalQuery.trim().toLowerCase();
    const match = (str) => !q || String(str || "").toLowerCase().includes(q);
    const show = (k) => arsenalMode === "all" || arsenalMode === k;

    const wAll = (A.weapons || []).filter((w) => (wikiVolume >= 8 || parseWikiVol(w.first_chapter) <= wikiVolume) && match(w.name + w.title + w.traits + (w.price || "") + (w.owners || []).join(" ")));
    const mAll = (A.manuals || []).filter((m) => match(m.name + m.school + m.desc + (m.price || "") + (m.practitioners || []).join(" ")));
    const medAll = (A.medicines || []).filter((x) => match(x.name + x.kind + x.desc + (x.price || "")));
    const itAll = (A.items || []).filter((x) => match(x.name + x.kind + x.desc + (x.price || "")));
    const fdAll = (A.foods || []).filter((x) => match(x.name + x.kind + x.origin + (x.price || "")));
    const priceTag = (x) => x && x.price
      ? `<div class="codex-price-row"><span class="codex-price-tag${x.price_exact ? " is-exact" : ""}">💰 ${escapeHtml(x.price)}</span><small>${x.price_exact ? "原文实价" : "品级/市价参考"}</small></div>`
      : "";
    const pr = A.prices || { secular: [], samsara: [], tiers: [] };
    const secAll = (pr.secular || []).filter((x) => match((x.section || "") + x.item + x.price + (x.note || "")));
    const samAll = (pr.samsara || []).filter((x) => match((x.section || "") + x.item + x.price + (x.note || "")));
    const tierAll = (pr.tiers || []).filter((x) => match(x.stage + x.range + x.summary));

    const wList = show("weapons") ? wAll : [];
    const mList = show("manuals") ? mAll : [];
    const medList = show("medicines") ? medAll : [];
    const itList = show("items") ? itAll : [];
    const fdList = show("foods") ? fdAll : [];
    const showPrices = show("prices") && (secAll.length || samAll.length || tierAll.length);
    const spoilerNote = wikiVolume < 8 ? ` ｜ 已按「卷${wikiVolume}」防剧透筛选，切换右上角至卷八查看全书` : "";

    const priceTbl = (title, cols, rowsHtml) => rowsHtml ? `
      <h3 class="codex-sub-title">${title}</h3>
      <div class="codex-table-wrap"><table class="codex-price-table">
        <thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table></div>` : "";

    box.innerHTML = `
      <div class="codex-head">
        <h1>百物图鉴 · 神兵 · 丹药 · 道具 · 美食 · 物价善功</h1>
        <p class="codex-sub">全书 1,325 章全量枚举：神兵法宝 ${A.weapons.length} · 绝学功法 ${A.manuals.length} · 丹药灵草 ${(A.medicines || []).length} · 物品道具 ${(A.items || []).length} · 江湖美食 ${(A.foods || []).length} · 物价善功 ${((pr.secular || []).length + (pr.samsara || []).length)} 条。${escapeHtml(spoilerNote)}</p>
      </div>
      <div class="codex-filter-bar">
        <button class="codex-pill ${arsenalMode === "all" ? "active" : ""}" data-am="all" type="button">全部</button>
        <button class="codex-pill ${arsenalMode === "weapons" ? "active" : ""}" data-am="weapons" type="button">神兵法宝 (${wAll.length})</button>
        <button class="codex-pill ${arsenalMode === "manuals" ? "active" : ""}" data-am="manuals" type="button">武道绝学 (${mAll.length})</button>
        <button class="codex-pill ${arsenalMode === "medicines" ? "active" : ""}" data-am="medicines" type="button">丹药灵草 (${medAll.length})</button>
        <button class="codex-pill ${arsenalMode === "items" ? "active" : ""}" data-am="items" type="button">物品道具 (${itAll.length})</button>
        <button class="codex-pill ${arsenalMode === "foods" ? "active" : ""}" data-am="foods" type="button">江湖美食 (${fdAll.length})</button>
        <button class="codex-pill ${arsenalMode === "prices" ? "active" : ""}" data-am="prices" type="button">物价善功 (${secAll.length + samAll.length})</button>
        <input id="arsenalSearch" class="codex-search" type="search" placeholder="搜索神兵 / 丹药 / 道具 / 美食 / 物价…" value="${escapeHtml(arsenalQuery)}" />
      </div>
      ${wList.length ? `<h2 class="codex-sec-title">神兵利器与法宝（${wList.length}）</h2><div class="codex-grid">${wList.map((w) => `
        <div class="codex-card">
          <div class="codex-card-head"><div class="codex-head-main">${codexIconHtml(w, "weapons")}<div class="codex-head-title"><h3>${escapeHtml(w.name)}</h3><span class="codex-badge ${/彼岸|造化/.test(w.tier) ? "gold" : ""}">${escapeHtml(w.tier)}</span></div></div></div>
          <div class="codex-meta">${escapeHtml(w.title || "")} ｜ ${escapeHtml(w.first_chapter || "")}${w.mentions ? ` ｜ 原著提及 ${w.mentions} 次` : ""}</div>
          ${priceTag(w)}
          <p class="codex-desc">${escapeHtml(w.traits || "")}</p>
          <div class="codex-links">${(w.owners || []).map(charChip).join("")}${locChip(w.poi_id, w.poi_name)}</div>
        </div>`).join("")}</div>` : ""}
      ${mList.length ? `<h2 class="codex-sec-title">武道绝学与传承总纲（${mList.length}）</h2><div class="codex-grid">${mList.map((m) => `
        <div class="codex-card">
          <div class="codex-card-head"><div class="codex-head-main">${codexIconHtml(m, "manuals")}<div class="codex-head-title"><h3>${escapeHtml(m.name)}</h3><span class="codex-badge jade">${escapeHtml(m.school)}</span></div></div></div>
          <div class="codex-meta">${escapeHtml(m.tier)}${m.mentions ? ` ｜ 原著提及 ${m.mentions} 次` : ""}</div>
          ${priceTag(m)}
          <p class="codex-desc">${escapeHtml(m.desc)}</p>
          <div class="codex-links">${(m.practitioners || []).map(charChip).join("")}${locChip(m.poi_id, m.poi_name)}</div>
        </div>`).join("")}</div>` : ""}
      ${medList.length ? `<h2 class="codex-sec-title">丹药、灵草与天材地宝（${medList.length}）</h2><div class="codex-grid">${medList.map((x) => `
        <div class="codex-card">
          <div class="codex-card-head"><div class="codex-head-main">${codexIconHtml(x, "medicines")}<div class="codex-head-title"><h3>${escapeHtml(x.name)}</h3><span class="codex-badge jade">${escapeHtml(x.kind)}</span></div></div></div>
          ${priceTag(x)}
          <p class="codex-desc">${escapeHtml(x.desc)}</p>
        </div>`).join("")}</div>` : ""}
      ${itList.length ? `<h2 class="codex-sec-title">物品、符箓与轮回道具（${itList.length}）</h2><div class="codex-grid">${itList.map((x) => `
        <div class="codex-card">
          <div class="codex-card-head"><div class="codex-head-main">${codexIconHtml(x, "items")}<div class="codex-head-title"><h3>${escapeHtml(x.name)}</h3><span class="codex-badge gold">${escapeHtml(x.kind)}</span></div></div></div>
          ${priceTag(x)}
          <p class="codex-desc">${escapeHtml(x.desc)}</p>
        </div>`).join("")}</div>` : ""}
      ${fdList.length ? `<h2 class="codex-sec-title">江湖美食、名菜、小吃与美酒名茶（${fdList.length}）</h2><div class="codex-grid">${fdList.map((x) => `
        <div class="codex-card">
          <div class="codex-card-head"><div class="codex-head-main">${codexIconHtml(x, "foods")}<div class="codex-head-title"><h3>${escapeHtml(x.name)}</h3><span class="codex-badge">${escapeHtml(x.kind)}</span></div></div></div>
          ${priceTag(x)}
          <p class="codex-desc">${escapeHtml(x.origin)}</p>
        </div>`).join("")}</div>` : ""}
      ${showPrices ? `<h2 class="codex-sec-title">全书物价与货币 / 六道轮回善功兑换体系</h2>
        ${priceTbl("善功量级速查", ["阶段", "善功量级", "典型购买力"], tierAll.map((x) => `<tr><td><strong>${escapeHtml(x.stage)}</strong></td><td class="cp-num">${escapeHtml(x.range)}</td><td>${escapeHtml(x.summary)}</td></tr>`).join(""))}
        ${priceTbl(`真实界世俗货币与物价（${secAll.length}）`, ["分类", "项目", "价格", "说明"], secAll.map((x) => `<tr><td><small>${escapeHtml(x.section || "")}</small></td><td><strong>${escapeHtml(x.item)}</strong></td><td class="cp-num">${escapeHtml(x.price)}</td><td>${escapeHtml(x.note || "")}</td></tr>`).join(""))}
        ${priceTbl(`六道轮回善功兑换价目（${samAll.length}）`, ["分类", "项目", "善功/区间", "说明"], samAll.map((x) => `<tr><td><small>${escapeHtml(x.section || "")}</small></td><td><strong>${escapeHtml(x.item)}</strong></td><td class="cp-num">${escapeHtml(x.price)}</td><td>${escapeHtml(x.note || "")}</td></tr>`).join(""))}` : ""}
    `;
    box.querySelectorAll("[data-am]").forEach((b) => { b.onclick = () => { arsenalMode = b.dataset.am; renderArsenal(); }; });
    const inp = document.getElementById("arsenalSearch");
    if (inp) {
      inp.oninput = () => { arsenalQuery = inp.value; renderArsenal(); };
      if (document.activeElement !== inp && arsenalQuery) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
  }

  function renderRankings() {
    if (!window.CODEX_DATA) { ensureCodexData().then(() => { if (activeView === 'rankings') renderRankings(); }); return; }
    const box = document.getElementById("rankingsBody");
    const vols = Array.isArray(getCodex().rankings) ? getCodex().rankings : [];
    if (!vols.length) return;
    const cur = vols.find((v) => v.volume === rankingVol) || vols[0];
    const cnNums = ["", "一", "二", "三", "四", "五", "六", "七", "八"];
    const hasBian = Boolean(cur.boards && cur.boards.bian);
    if (rankingBoard === "bian" && !hasBian) rankingBoard = "all";
    const validTags = new Set(["rise", "fall", "promote", "new", "hold"]);
    const tagCls = (t) => validTags.has(t) ? t : "hold";
    const allKeys = hasBian ? ["tian", "di", "ren", "bian"] : ["tian", "di", "ren"];
    const bKeys = rankingBoard === "all" ? allKeys : [rankingBoard];
    box.innerHTML = `
      <div class="codex-head">
        <h1>江湖榜单分卷演化（卷一～卷八 × 天地人三榜${hasBian ? " + 彼岸格局" : ""}）</h1>
        <p class="codex-sub">严格依六扇门榜单规则：天榜仅列法身（约十席），地榜列外景前两百，人榜列开窍前五十；彼岸与传说大能另设「彼岸格局」专板。点击人名直达 Wiki，点击据点直达世界地图。</p>
      </div>
      <div class="codex-filter-bar">
        ${vols.map((v) => `<button class="codex-pill ${cur.volume === v.volume ? "active" : ""}" data-rv="${v.volume}" type="button">卷${cnNums[v.volume]}</button>`).join("")}
      </div>
      <div class="rank-vol-card">
        <h2>${cur.title}</h2>
        <p>${cur.era_summary}</p>
      </div>
      <div class="codex-filter-bar" style="margin-top:12px;">
        <button class="codex-pill ${rankingBoard === "all" ? "active" : ""}" data-rb="all" type="button">全部榜单</button>
        <button class="codex-pill ${rankingBoard === "tian" ? "active" : ""}" data-rb="tian" type="button">天榜</button>
        <button class="codex-pill ${rankingBoard === "di" ? "active" : ""}" data-rb="di" type="button">地榜</button>
        <button class="codex-pill ${rankingBoard === "ren" ? "active" : ""}" data-rb="ren" type="button">人榜</button>
        ${hasBian ? `<button class="codex-pill ${rankingBoard === "bian" ? "active" : ""}" data-rb="bian" type="button">彼岸格局</button>` : ""}
      </div>
      ${bKeys.map((bk) => {
        const bd = cur.boards[bk];
        if (!bd) return "";
        return `<div class="rank-board-block">
          <div class="rank-board-head"><h3>${bd.label}</h3><span>共 ${bd.entries.length} 位代表强者</span></div>
          <div class="rank-list">
            ${bd.entries.map((e) => `
              <div class="rank-row">
                <div class="rank-num">${e.rank}</div>
                <div class="rank-name">${charChip(e.name)} <span class="rank-change-tag ${tagCls(e.change_tag)}">${e.delta || e.change_tag}</span><div class="rank-epithet">${e.epithet} · ${e.stage}</div></div>
                <div class="rank-mid"><strong>${e.faction}</strong> — ${e.highlight}</div>
                <div>${locChip(e.poi_id, e.poi_name)}</div>
              </div>`).join("")}
          </div>
        </div>`;
      }).join("")}
    `;
    box.querySelectorAll("[data-rv]").forEach((b) => {
      b.onclick = () => {
        rankingVol = parseInt(b.dataset.rv, 10);
        location.hash = `#/rankings/${rankingVol}`;
      };
    });
    box.querySelectorAll("[data-rb]").forEach((b) => {
      b.onclick = () => { rankingBoard = b.dataset.rb; renderRankings(); };
    });
  }

  function renderChronicle() {
    if (!window.CODEX_DATA) { ensureCodexData().then(() => { if (activeView === 'chronicle') renderChronicle(); }); return; }
    const box = document.getElementById("chronicleBody");
    const C = getCodex().chronicle || {};
    box.innerHTML = `
      <div class="codex-head">
        <h1>纪元编年史与彼岸棋局</h1>
        <p class="codex-sub">串起太古→上古→中古→近古→当世→终局末劫六大纪元，一图理清「他我 / 做减求空 / 十五位彼岸棋手」核心暗线。</p>
      </div>
      <h2 class="codex-sec-title">六大纪元时间轴</h2>
      <div class="epoch-timeline">
        ${(C.epochs || []).map((ep) => `
          <div class="epoch-item">
            <h3>第 ${ep.sequence} 纪 · ${ep.name}</h3>
            <p class="codex-desc">${ep.period_summary}</p>
            <ul>${(ep.key_events || []).map((ev) => `<li>${ev}</li>`).join("")}</ul>
            <div class="codex-links">${(ep.key_figures || []).map(charChip).join("")}</div>
          </div>`).join("")}
      </div>
      <h2 class="codex-sec-title">他我与因果同源脉络</h2>
      <div class="codex-grid">
        ${(C.other_selves || []).map((os) => `
          <div class="codex-card">
            <div class="codex-card-head"><h3>${os.title}</h3><span class="codex-badge gold">${os.theme}</span></div>
            <div class="os-chain">${os.chain.map((n, i) => `${i ? `<span class="os-arrow">→</span>` : ""}<span class="os-node">${n}</span>`).join("")}</div>
            <p class="codex-desc">${os.summary}</p>
          </div>`).join("")}
      </div>
      <h2 class="codex-sec-title">十五位彼岸棋手</h2>
      <div class="codex-grid">
        ${(C.outer_shore || []).map((p) => `
          <div class="codex-card">
            <div class="codex-card-head"><h3>${p.name}</h3><span class="codex-badge ink">${p.faction}</span></div>
            <div class="codex-meta">${p.alias} ｜ ${p.realm}</div>
            <p class="codex-desc"><strong>谋划：</strong>${p.strategic_goal}<br/><strong>特征：</strong>${p.domain_or_symbol}</p>
            <div class="codex-links">${charChip(p.name)}</div>
          </div>`).join("")}
      </div>
      <h2 class="codex-sec-title">八大修炼境界与世界法则</h2>
      <div class="codex-grid">
        ${(C.realms || []).map((r) => `
          <div class="codex-card">
            <div class="codex-card-head"><h3>${r.order}. ${r.name}</h3><span class="codex-badge jade">${r.tier_category}</span></div>
            <div class="codex-meta">${r.alias}</div>
            <p class="codex-desc">${r.core_features}</p>
          </div>`).join("")}
        ${(C.world_laws || []).map((l) => `
          <div class="codex-card">
            <div class="codex-card-head"><h3>${l.name}</h3><span class="codex-badge">世界法则</span></div>
            <p class="codex-desc">${l.summary}</p>
          </div>`).join("")}
      </div>
    `;
  }

  function renderFactions() {
    if (!window.CODEX_DATA) { ensureCodexData().then(() => { if (activeView === 'factions') renderFactions(); }); return; }
    const box = document.getElementById("factionsBody");
    const F = getCodex().factions || [];
    const camps = Array.from(new Set(F.map((f) => f.camp)));
    const shown = factionCamp === "all" ? F : F.filter((f) => f.camp === factionCamp);
    box.innerHTML = `
      <div class="codex-head">
        <h1>势力版图图鉴（${F.length} 大原著势力）</h1>
        <p class="codex-sub">依原著「佛门四寺、道门三宗、持剑诸派、邪魔九道、顶级世家、六扇门、六道轮回」体系重构。点击任意势力卡片上的「在世界地图高亮据点」，将跳转至主舆图并一键聚焦高亮该势力的全部城池、宗门与界域据点。</p>
      </div>
      <div class="codex-filter-bar">
        <button class="codex-pill ${factionCamp === "all" ? "active" : ""}" data-fc="all" type="button">全部 (${F.length})</button>
        ${camps.map((cp) => `<button class="codex-pill ${factionCamp === cp ? "active" : ""}" data-fc="${cp}" type="button">${cp} (${F.filter((f) => f.camp === cp).length})</button>`).join("")}
      </div>
      <div class="codex-grid">
        ${shown.map((f) => `
          <div class="codex-card">
            <div class="codex-card-head">
              <div class="codex-head-main">
                ${codexIconHtml(f, "factions")}
                <div class="codex-head-title">
                  <h3><span class="fac-dot" style="background:${f.color};"></span>${f.name}</h3>
                  <span class="codex-badge ink">${f.camp}</span>
                </div>
              </div>
            </div>
            <div class="codex-meta">领袖/代表：${f.leader} ｜ ${f.era_arc}</div>
            <p class="codex-desc">${f.desc}</p>
            <div class="codex-links">${f.members.map(charChip).join("")}</div>
            <div class="codex-links">${f.pois.map((p) => locChip(p.id, p.name)).join("")}</div>
            <a class="fac-hl-btn" href="index.html?v=826&vol=${wikiVolume}#/faction/${encodeURIComponent(f.id)}">⌖ 在世界地图高亮据点（${f.pois.length}）</a>
          </div>`).join("")}
      </div>
    `;
    box.querySelectorAll("[data-fc]").forEach((b) => {
      b.onclick = () => { factionCamp = b.dataset.fc; renderFactions(); };
    });
  }

  // ---------- Feature 3: Karma Weave (Past / Present / Future / Multiverse) ----------
  const getKarma = () => (window.YSZZ_FEATURES && window.YSZZ_FEATURES.karmaWeave) || null;
  let karmaChain = "all";
  let karmaSelectedId = "kw_su_transmigrate";

  function renderKarma() {
    if (!window.YSZZ_FEATURES) { ensureFeaturesData().then(() => { if (activeView === 'karma') renderKarma(); }); return; }
    const KARMA = getKarma();
    const box = document.getElementById("karmaBody");
    if (!box) return;
    if (!KARMA || !(KARMA.nodes || []).length) {
      box.innerHTML = `<div class="codex-head"><h1>因果织网暂未加载</h1></div>`;
      return;
    }
    const lanes = KARMA.lanes || [];
    const chains = KARMA.chains || [];
    const edgeTypes = KARMA.edgeTypes || {};
    const nodes = KARMA.nodes || [];
    const edges = KARMA.edges || [];

    const SVG_W = 1480, SVG_H = 560;
    const LEFT_PAD = 152, RIGHT_PAD = 36, TOP_PAD = 52, BOT_PAD = 28;
    const colW = (SVG_W - LEFT_PAD - RIGHT_PAD) / 8;
    const laneH = (SVG_H - TOP_PAD - BOT_PAD) / lanes.length;
    const laneIdx = new Map(lanes.map((l, i) => [l.id, i]));
    const pos = new Map();

    // Compute clean non-overlapping coordinates per (vol, lane)
    const buckets = new Map();
    nodes.forEach((n) => {
      const key = `${n.vol}:${n.lane}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(n);
    });
    nodes.forEach((n) => {
      const b = buckets.get(`${n.vol}:${n.lane}`) || [n];
      const bi = b.indexOf(n);
      const li = laneIdx.get(n.lane) ?? 0;
      const x = LEFT_PAD + (n.vol - 1) * colW + colW * 0.5;
      const spread = b.length === 1 ? 0 : (bi - (b.length - 1) / 2) * 44;
      const y = TOP_PAD + li * laneH + laneH * 0.5 + spread;
      pos.set(n.id, { x, y });
    });

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const chainMatch = (n) => karmaChain === "all" || (n.chains || []).includes(karmaChain);
    const isUnlocked = (n) => n.vol <= wikiVolume;

    // Ensure selected node stays valid and unlocked
    const curSelNode = nodeMap.get(karmaSelectedId);
    const activeSel = curSelNode && isUnlocked(curSelNode) && chainMatch(curSelNode) ? curSelNode : null;

    // Neighbor set for active selection
    const connectedNodes = new Set();
    const connectedEdges = new Set();
    if (activeSel) {
      connectedNodes.add(activeSel.id);
      edges.forEach((e, idx) => {
        if (e.from === activeSel.id || e.to === activeSel.id) {
          connectedEdges.add(idx);
          connectedNodes.add(e.from);
          connectedNodes.add(e.to);
        }
      });
    }

    const volLabels = ["卷一", "卷二", "卷三", "卷四", "卷五", "卷六", "卷七", "卷八"];
    let svg = `<svg class="karma-svg" viewBox="0 0 ${SVG_W} ${SVG_H}" width="${SVG_W}" height="${SVG_H}" role="img" aria-label="因果线与过去未来身时间织网">`;
    svg += `<defs>`;
    Object.entries(edgeTypes).forEach(([k, et]) => {
      svg += `<marker id="km-arrow-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${et.color}"/></marker>`;
    });
    svg += `<marker id="km-arrow-locked" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#5e5140"/></marker>`;
    svg += `</defs>`;

    // Column bands & volume headers
    for (let v = 1; v <= 8; v++) {
      const cx = LEFT_PAD + (v - 1) * colW;
      const lockedCol = v > wikiVolume;
      svg += `<rect x="${cx}" y="${TOP_PAD}" width="${colW}" height="${SVG_H - TOP_PAD - BOT_PAD}" fill="${lockedCol ? "rgba(0,0,0,0.22)" : (v % 2 === 0 ? "rgba(255,240,200,0.025)" : "transparent")}" stroke="rgba(212,175,95,0.12)" stroke-width="1"/>`;
      svg += `<text x="${cx + colW / 2}" y="30" text-anchor="middle" class="km-vol-lbl${lockedCol ? " is-locked" : ""}">${volLabels[v - 1]}${lockedCol ? " · 未启" : ""}</text>`;
    }

    // Horizontal swimlanes & left labels
    lanes.forEach((l, i) => {
      const ly = TOP_PAD + i * laneH;
      svg += `<line x1="0" y1="${ly}" x2="${SVG_W - RIGHT_PAD}" y2="${ly}" stroke="rgba(212,175,95,0.22)" stroke-width="1"/>`;
      svg += `<rect x="10" y="${ly + laneH / 2 - 16}" width="128" height="32" rx="6" fill="rgba(255,245,220,0.04)" stroke="${l.color}" stroke-opacity="0.55" stroke-width="1"/>`;
      svg += `<text x="74" y="${ly + laneH / 2 + 5}" text-anchor="middle" fill="${l.color}" class="km-lane-lbl">${escapeHtml(l.label)}</text>`;
    });
    svg += `<line x1="0" y1="${SVG_H - BOT_PAD}" x2="${SVG_W - RIGHT_PAD}" y2="${SVG_H - BOT_PAD}" stroke="rgba(212,175,95,0.22)" stroke-width="1"/>`;

    // Directed cubic Bezier edges
    edges.forEach((e, idx) => {
      const nf = nodeMap.get(e.from), nt = nodeMap.get(e.to);
      if (!nf || !nt) return;
      const p1 = pos.get(e.from), p2 = pos.get(e.to);
      const lockedEdge = !isUnlocked(nf) || !isUnlocked(nt);
      const inChain = chainMatch(nf) && chainMatch(nt);
      const dimmed = !inChain || (activeSel && !connectedEdges.has(idx));
      const et = edgeTypes[e.type] || { color: "#d6b064", dash: "" };
      const dx = p2.x - p1.x;
      const curve = Math.abs(dx) < 30 ? (p1.y < p2.y ? 72 : -72) : Math.max(46, Math.abs(dx) * 0.42);
      const c1x = p1.x + (dx < 0 ? -curve : curve);
      const c2x = p2.x - (dx < 0 ? -curve : curve);
      const d = `M ${p1.x} ${p1.y} C ${c1x} ${p1.y}, ${c2x} ${p2.y}, ${p2.x} ${p2.y}`;
      const op = lockedEdge ? 0.22 : (dimmed ? 0.14 : (connectedEdges.has(idx) ? 0.96 : 0.62));
      const sw = connectedEdges.has(idx) ? 2.6 : 1.7;
      const dash = lockedEdge ? "4,5" : (et.dash || "");
      const marker = lockedEdge ? "url(#km-arrow-locked)" : `url(#km-arrow-${e.type})`;
      svg += `<path d="${d}" fill="none" stroke="${lockedEdge ? "#6e6150" : et.color}" stroke-width="${sw}" stroke-opacity="${op}" ${dash ? `stroke-dasharray="${dash}"` : ""} marker-end="${marker}"/>`;
    });

    // Interactive nodes
    nodes.forEach((n) => {
      const p = pos.get(n.id);
      const unlocked = isUnlocked(n);
      const inChain = chainMatch(n);
      const isSel = activeSel && activeSel.id === n.id;
      const isConn = activeSel && connectedNodes.has(n.id);
      const laneObj = lanes.find((l) => l.id === n.lane);
      const stroke = unlocked ? (laneObj ? laneObj.color : "#e6c36a") : "#5e5140";
      const dim = !inChain || (activeSel && !isConn);
      const w = 112, h = 32;
      const lbl = unlocked ? n.short : `天机未显 · 卷${n.vol}`;
      svg += `<g class="km-node${unlocked ? " is-open" : " is-locked"}${isSel ? " is-selected" : ""}${dim ? " is-dim" : ""}" data-km-id="${escapeHtml(n.id)}" transform="translate(${p.x}, ${p.y})" tabindex="${unlocked ? "0" : "-1"}" role="button" aria-label="${escapeHtml(unlocked ? n.title : `第${n.vol}卷未解锁节点`)}">
        <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="7" fill="${isSel ? "#6e1f18" : (unlocked ? "#231910" : "#18130e")}" stroke="${isSel ? "#ffd866" : stroke}" stroke-width="${isSel ? 2.4 : 1.4}" ${unlocked ? "" : 'stroke-dasharray="4,3"'}/>
        <text x="0" y="4" text-anchor="middle" fill="${isSel ? "#fff6dc" : (unlocked ? "#f5e9cf" : "#80725f")}" class="km-node-lbl">${escapeHtml(lbl)}</text>
      </g>`;
    });
    svg += `</svg>`;

    const unlockedCount = nodes.filter(isUnlocked).length;
    let inspHtml = "";
    if (activeSel) {
      const incoming = edges.filter((e) => e.to === activeSel.id).map((e) => {
        const src = nodeMap.get(e.from);
        if (!src) return "";
        return isUnlocked(src)
          ? `<button class="km-rel-chip" data-km-jump="${escapeHtml(src.id)}" type="button">← ${escapeHtml(src.short)} <small>(${escapeHtml(e.label)})</small></button>`
          : `<span class="km-rel-chip is-locked">← 天机未显（卷${src.vol}）</span>`;
      }).join("");
      const outgoing = edges.filter((e) => e.from === activeSel.id).map((e) => {
        const dst = nodeMap.get(e.to);
        if (!dst) return "";
        return isUnlocked(dst)
          ? `<button class="km-rel-chip" data-km-jump="${escapeHtml(dst.id)}" type="button">${escapeHtml(dst.short)} <small>(${escapeHtml(e.label)})</small> →</button>`
          : `<span class="km-rel-chip is-locked">天机未显（卷${dst.vol}） →</span>`;
      }).join("");
      const cChips = (activeSel.chars || []).map((cn) => charChip(cn)).join("");
      const mapBtn = activeSel.mapTarget
        ? `<a class="codex-link loc" href="index.html?v=826&vol=${wikiVolume}#/${activeSel.mapTarget.type}/${encodeURIComponent(activeSel.mapTarget.id)}">⌖ 定位地图：${escapeHtml(activeSel.mapTarget.label)}</a>`
        : "";
      inspHtml = `
        <div class="km-inspector">
          <div class="km-insp-head">
            <div>
              <span class="codex-badge">卷${activeSel.vol}</span>
              <h3>${escapeHtml(activeSel.title)}</h3>
            </div>
            ${mapBtn}
          </div>
          <div class="km-insp-grid">
            <div class="km-insp-box"><h4>何为因</h4><p>${escapeHtml(activeSel.cause)}</p></div>
            <div class="km-insp-box"><h4>何为果</h4><p>${escapeHtml(activeSel.effect)}</p></div>
            <div class="km-insp-box is-rewrite"><h4>因果改写</h4><p>${escapeHtml(activeSel.rewrite)}</p></div>
          </div>
          <div class="km-insp-links">
            <div><strong>关联人物：</strong>${cChips || "—"}</div>
            ${incoming ? `<div><strong>上游之因：</strong>${incoming}</div>` : ""}
            ${outgoing ? `<div><strong>下游之果：</strong>${outgoing}</div>` : ""}
          </div>
        </div>`;
    } else {
      inspHtml = `<div class="km-inspector km-insp-empty">点击任意已解锁节点，查看「何为因 / 何为果 / 因果改写」并高亮上下游因果连线（当前卷次已解锁 ${unlockedCount} / ${nodes.length} 个节点）。</div>`;
    }

    box.innerHTML = `
      <div class="codex-head">
        <h1>因果线 · 过去 / 现世 / 未来时间织网</h1>
        <p class="codex-sub">横轴为卷一至卷八阅读进度，纵轴为「太古过去身 · 现世孟奇主线 · 未来彼岸投影 · 诸天轮回支线」。右上角切换卷次可自动将后续因果节点化作「天机未显」迷雾，零剧透梳理全书三身改写脉络。</p>
      </div>
      <div class="km-toolbar">
        <div class="codex-filter-bar" style="margin:0;">
          ${chains.map((c) => `<button class="codex-pill ${karmaChain === c.id ? "active" : ""}" data-km-chain="${escapeHtml(c.id)}" type="button">${escapeHtml(c.label)}</button>`).join("")}
        </div>
        <div class="km-legend">
          ${Object.entries(edgeTypes).map(([, et]) => `<span><i style="background:${et.color};"></i>${escapeHtml(et.label)}</span>`).join("")}
        </div>
      </div>
      <div class="km-canvas-wrap">${svg}</div>
      ${inspHtml}
    `;

    box.querySelectorAll("[data-km-chain]").forEach((b) => {
      b.onclick = () => { karmaChain = b.dataset.kmChain; renderKarma(); };
    });
    box.querySelectorAll(".km-node.is-open").forEach((g) => {
      const pick = () => { karmaSelectedId = g.dataset.kmId; renderKarma(); };
      g.onclick = pick;
      g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } };
    });
    box.querySelectorAll("[data-km-jump]").forEach((b) => {
      b.onclick = () => { karmaSelectedId = b.dataset.kmJump; renderKarma(); };
    });
  }

  // Global Quick-Search Modal (Cmd/Ctrl + K)
  (function initWikiCmdK() {
    let overlay = null;
    let selIdx = 0;
    let results = [];
    const buildIndex = () => {
      const items = [];
      (DATA.characters || []).forEach((c) => {
        const als = (c.aliases || []).join(" ");
        items.push({ kind: "人物", label: c.name, sub: `${c.faction || c.camp || ""}${als ? " · " + als : ""}`, run: () => { activeCharId = c.id; setView("wiki", true); } });
      });
      const A = getCodex().arsenal || {};
      (A.weapons || []).forEach((w) => items.push({ kind: "神兵", label: w.name, sub: w.tier || w.desc || "", run: () => { arsenalMode = "weapons"; arsenalQuery = w.name; setView("arsenal", true); } }));
      (A.manuals || []).forEach((m) => items.push({ kind: "绝学", label: m.name, sub: m.school || m.tier || "", run: () => { arsenalMode = "manuals"; arsenalQuery = m.name; setView("arsenal", true); } }));
      (getCodex().factions || []).forEach((f) => items.push({ kind: "势力", label: f.name, sub: f.group || "", run: () => { factionCamp = "all"; setView("factions", true); } }));
      (getCodex().rankings || []).forEach((r) => items.push({ kind: "榜单", label: r.title, sub: `卷${r.volume}天地人榜`, run: () => { rankingVol = r.volume; setView("rankings", true); } }));
      return items;
    };
    const renderList = (ul) => {
      if (!results.length) { ul.innerHTML = `<div class="cmdk-empty">未找到匹配结果</div>`; return; }
      ul.innerHTML = results.map((it, i) => `<div class="cmdk-item${i === selIdx ? " active" : ""}" data-ci="${i}"><span class="cmdk-kind">${escapeHtml(it.kind)}</span><span class="cmdk-label">${escapeHtml(it.label)}</span><span class="cmdk-sub">${escapeHtml(String(it.sub).slice(0, 44))}</span></div>`).join("");
      ul.querySelectorAll(".cmdk-item").forEach((el) => {
        el.onclick = () => { const it = results[parseInt(el.dataset.ci, 10)]; close(); if (it) it.run(); };
      });
    };
    const close = () => { if (overlay) overlay.classList.remove("open"); };
    const open = () => {
      if (!overlay) {
        const all = buildIndex();
        overlay = document.createElement("div");
        overlay.id = "cmdkOverlay";
        overlay.className = "cmdk-overlay";
        overlay.innerHTML = `<div class="cmdk-box" role="dialog" aria-modal="true"><input class="cmdk-input" type="text" placeholder="速查人物、神兵、绝学、势力、榜单… (ESC 关闭)" /><div class="cmdk-list"></div></div>`;
        document.body.appendChild(overlay);
        const inp = overlay.querySelector(".cmdk-input");
        const ul = overlay.querySelector(".cmdk-list");
        const update = () => {
          const q = inp.value.trim().toLowerCase();
          results = (q ? all.filter((it) => it.label.toLowerCase().includes(q) || String(it.sub).toLowerCase().includes(q)) : all).slice(0, 12);
          selIdx = 0;
          renderList(ul);
        };
        inp.addEventListener("input", update);
        inp.addEventListener("keydown", (e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); selIdx = Math.min(results.length - 1, selIdx + 1); renderList(ul); }
          else if (e.key === "ArrowUp") { e.preventDefault(); selIdx = Math.max(0, selIdx - 1); renderList(ul); }
          else if (e.key === "Enter" && results[selIdx]) { e.preventDefault(); const it = results[selIdx]; close(); it.run(); }
        });
        overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
        overlay._update = update;
        overlay._inp = inp;
      }
      overlay.classList.add("open");
      overlay._inp.value = "";
      overlay._update();
      overlay._inp.focus();
    };
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (overlay && overlay.classList.contains("open")) close(); else open(); }
      else if (e.key === "Escape" && overlay && overlay.classList.contains("open")) close();
    });
  })();

  // Boot
  resolveHash();

  requestAnimationFrame(() => {
    setTimeout(() => {
      loadCssOnce("atlas_fonts.css?v=" + ASSET_VER);
      loadCssOnce("https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&display=swap");
      ensureFullWikiData().catch(() => {});
      ensureCodexData().catch(() => {});
      ensureFeaturesData().catch(() => {});
      loadScriptOnce("feedback.js?v=" + ASSET_VER).catch(() => {});
      loadScriptOnce("atlas_bgm.js?v=" + ASSET_VER).catch(() => {});
    }, 0);
  });
})();