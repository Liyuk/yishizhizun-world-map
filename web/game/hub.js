(function () {
  "use strict";

  const PATHS = [
    { name: "天人", fill: "#c9a24a" },
    { name: "阿修罗", fill: "#a33a2c" },
    { name: "人间", fill: "#b08948" },
    { name: "畜生", fill: "#6e5430" },
    { name: "饿鬼", fill: "#5a3d62" },
    { name: "地狱", fill: "#3d2420" },
  ];

  const QUEST_SEEDS = [
    {
      id: "m_shaolin_01",
      title: "莲台晨钟护法",
      poiId: "poi_shaolin",
      path: "人间道",
      difficulty: "普通",
      desc: "于寺外巡查三日，识破并擒获趁佛事混入山门的邪派细作。",
      reward: "善功 360",
      bossName: "邪派细作",
      meritReward: 360,
      silverReward: 48,
    },
    {
      id: "m_maoling_01",
      title: "茂陵水巷追凶",
      poiId: "poi_maoling",
      path: "人间道",
      difficulty: "普通",
      desc: "配合地方捕快彻查运河连环失踪案，截获幕后邪修的渡船。",
      reward: "善功 320",
      bossName: "邪修渡船主",
      meritReward: 320,
      silverReward: 42,
    },
    {
      id: "m_shendu_01",
      title: "神都坊市暗流",
      poiId: "poi_shendu",
      path: "人间道",
      difficulty: "困难",
      desc: "在宵禁钟敲响前截获混入东市的密折，安全交至六扇门暗桩。",
      reward: "善功 450",
      bossName: "东市密使",
      meritReward: 450,
      silverReward: 60,
    },
    {
      id: "m_changle_01",
      title: "飞雁湖密会",
      poiId: "poi_changle",
      path: "人间道",
      difficulty: "困难",
      desc: "于北周长乐飞雁湖畔接应潜伏密探，并避开朝廷鹰犬追踪。",
      reward: "善功 1100",
      bossName: "飞雁湖伏兵",
      meritReward: 1100,
      silverReward: 120,
    },
  ];

  const SHOP_PREF = {
    manuals: ["mn_bajiu", "mn_suodi_chengcun", "mn_fatian_xiangdi", "mn_kaitian_yin"],
    weapons: ["wp_lunhui_fu", "wp_ex_068", "wp_ex_074", "wp_ex_075"],
    medicines: ["天聪丸", "灵芝补气丸", "普通疗伤丹药", "天视地听丸"],
  };

  let root = null;
  let tab = "decree";
  let inited = false;
  let unsub = null;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function interiors() {
    return (window.WORLD_DATA && window.WORLD_DATA.interior_maps) || {};
  }

  function poiById(id) {
    const pois = (window.WORLD_DATA && window.WORLD_DATA.pois) || [];
    return pois.find((p) => p.id === id) || null;
  }

  function getMissions() {
    const maps = interiors();
    return QUEST_SEEDS.filter((q) => maps[q.poiId]).map((q) => {
      const poi = poiById(q.poiId);
      return {
        ...q,
        poiName: poi ? poi.name : q.poiId,
        hasInterior: true,
      };
    });
  }

  function parseMeritCost(price, fallback) {
    if (window.GameItems && window.GameItems.parsePriceMerit) {
      const n = window.GameItems.parsePriceMerit(price);
      if (n > 0) return n;
    }
    if (price == null || price === "") return fallback;
    const s = String(price).replace(/,/g, "");
    const costs = [];
    const re = /(\d+(?:\.\d+)?)\s*(万)?/g;
    let m;
    while ((m = re.exec(s))) {
      let n = parseFloat(m[1]);
      if (m[2]) n *= 10000;
      if (n > 0) costs.push(Math.round(n));
    }
    if (!costs.length) return fallback;
    return Math.min.apply(null, costs);
  }

  function itemId(kind, item) {
    if (item.id) return item.id;
    return kind + ":" + item.name;
  }

  function pickPreferred(list, keys, keyFn) {
    const out = [];
    const used = new Set();
    keys.forEach((key) => {
      const hit = list.find((it) => keyFn(it) === key);
      if (hit) {
        out.push(hit);
        used.add(keyFn(hit));
      }
    });
    list.forEach((it) => {
      if (out.length >= keys.length) return;
      const k = keyFn(it);
      if (!used.has(k)) {
        out.push(it);
        used.add(k);
      }
    });
    return out;
  }

  function shopCatalog() {
    const arsenal = (window.CODEX_DATA && window.CODEX_DATA.arsenal) || {};
    const manuals = pickPreferred(arsenal.manuals || [], SHOP_PREF.manuals, (m) => m.id).map((m) => ({
      kind: "manual",
      id: itemId("manual", m),
      name: m.name,
      desc: m.desc || m.school || "",
      meta: [m.school, m.tier].filter(Boolean).join(" · "),
      priceText: m.price || "",
      cost: parseMeritCost(m.price, 200),
    }));
    const weapons = pickPreferred(arsenal.weapons || [], SHOP_PREF.weapons, (w) => w.id).map((w) => ({
      kind: "weapon",
      id: itemId("weapon", w),
      name: w.name,
      desc: w.traits || "",
      meta: w.tier || "兵刃",
      priceText: w.price || "",
      cost: parseMeritCost(w.price, 150),
    }));
    const medicines = pickPreferred(arsenal.medicines || [], SHOP_PREF.medicines, (m) => m.name).map((m) => ({
      kind: "medicine",
      id: itemId("medicine", m),
      name: m.name,
      desc: m.desc || "",
      meta: m.kind || "丹药",
      priceText: m.price || "",
      cost: parseMeritCost(m.price, 30),
    }));
    return manuals.concat(weapons, medicines);
  }

  function portraitOf(ch) {
    if (window.GameState && window.GameState.getPortraitUrl) return window.GameState.getPortraitUrl(ch);
    return (ch && ch.portrait) || "";
  }

  function charOf(id) {
    return window.GameState && id ? window.GameState.getChar(id) : null;
  }

  function wheelSvg() {
    const cx = 160;
    const cy = 160;
    const r = 148;
    const inner = 62;
    const slices = PATHS.map((p, i) => {
      const a0 = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      const a1 = (Math.PI * 2 * (i + 1)) / 6 - Math.PI / 2;
      const x0 = cx + r * Math.cos(a0);
      const y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1);
      const y1 = cy + r * Math.sin(a1);
      const mid = (a0 + a1) / 2;
      const lx = cx + 108 * Math.cos(mid);
      const ly = cy + 108 * Math.sin(mid);
      return `
        <path d="M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z" fill="${p.fill}" stroke="#f2d590" stroke-width="1.4" opacity="0.92"/>
        <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" fill="#fff2cf" font-size="16" font-family="Songti SC, STSong, serif">${p.name}</text>
      `;
    }).join("");
    return `
      <svg class="sixpaths-svg" viewBox="0 0 320 320" aria-hidden="true">
        <circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="none" stroke="#d4af67" stroke-width="3"/>
        ${slices}
        <circle cx="${cx}" cy="${cy}" r="${inner}" fill="#17120c" stroke="#f2d590" stroke-width="2"/>
      </svg>
    `;
  }

  function partyCards(s) {
    const ids = Array.isArray(s.partyIds) ? s.partyIds : [];
    const hero = charOf(s.protagonistId);
    const heroHtml = hero ? `
      <article class="party-card is-leader">
        <img src="${esc(portraitOf(hero))}" alt="${esc(hero.name)}" />
        <div class="party-card-meta">
          <div class="party-card-name"><span>${esc(hero.name)}</span><span class="seal-tag gold">轮回者</span></div>
          <div class="party-card-sub">${esc(hero.faction || hero.camp || "")}</div>
          <div class="party-card-sub">${esc(s.realm || hero.realm || "")}</div>
        </div>
      </article>
    ` : "";
    const team = ids.map((id, idx) => {
      const ch = charOf(id) || { name: "空位" };
      return `
        <article class="party-card${idx === 0 ? " is-leader" : ""}">
          <img src="${esc(portraitOf(ch))}" alt="${esc(ch.name)}" />
          <div class="party-card-meta">
            <div class="party-card-name"><span>${esc(ch.name)}</span><span class="seal-tag">${idx + 1}</span></div>
            <div class="party-card-sub">${esc(ch.faction || ch.camp || "待编入")}</div>
          </div>
        </article>
      `;
    }).join("");
    return heroHtml + team;
  }

  function missionHtml(s) {
    const activeId = s.activeQuest && s.activeQuest.id;
    return getMissions().map((m) => `
      <article class="mission-slip${activeId === m.id ? " is-active" : ""}" data-mission="${esc(m.id)}">
        <div class="mission-top">
          <div class="mission-title">${esc(m.title)}</div>
          <span class="seal-tag${m.difficulty === "困难" ? "" : " gold"}">${esc(m.difficulty)}</span>
        </div>
        <p class="mission-desc">${esc(m.desc)}</p>
        <div class="mission-meta">
          <span>目标首领 · ${esc(m.bossName || "待探")}</span>
          <span>奖励银两 · ${esc(m.silverReward != null ? m.silverReward : "—")}</span>
          <span>善功 · ${esc(m.meritReward != null ? m.meritReward : m.reward)}</span>
        </div>
        <div class="mission-foot">
          <span>${esc(m.poiName)} · 已了 ${esc((s.questStats && s.questStats.completed) || 0)} 桩</span>
          <button type="button" class="btn-gold" data-accept="${esc(m.id)}">${activeId === m.id ? "追踪敕令" : "接取并降临"}</button>
        </div>
      </article>
    `).join("");
  }

  function ownedQty(id) {
    if (window.GameState && window.GameState.getItemQty) return window.GameState.getItemQty(id) || 0;
    const owned = (window.GameState && window.GameState.get().ownedIds) || [];
    return owned.indexOf(id) >= 0 ? 1 : 0;
  }

  function shopHtml(s) {
    return shopCatalog().map((it) => {
      const qty = ownedQty(it.id);
      const unique = it.kind === "manual" || it.kind === "weapon";
      const locked = unique && qty > 0;
      const qtyLabel = qty > 0 ? ` ×${qty}` : "";
      return `
        <article class="shop-item">
          <div class="shop-item-head">
            <div class="shop-item-name">${esc(it.name)}${qtyLabel ? `<span class="shop-qty">${esc(qtyLabel)}</span>` : ""}</div>
            <span class="seal-tag gold">${esc(it.meta)}</span>
          </div>
          <div class="shop-item-desc">${esc(it.desc)}</div>
          <div class="shop-item-foot">
            <span>${esc(it.cost)} 善功${it.priceText ? " · " + esc(it.priceText) : ""}${qty ? " · 已有" + esc(qtyLabel) : ""}</span>
            <button type="button" class="${locked ? "btn-ink" : "btn-crimson"}" data-buy="${esc(it.id)}" ${locked ? "disabled" : ""}>${locked ? "已兑换" : qty ? "再兑" : "兑换"}</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function render() {
    if (!root) root = document.getElementById("scene-hub");
    if (!root || !window.GameState) return;
    const s = window.GameState.get();
    const quest = s.activeQuest;
    root.innerHTML = `
      <div class="hub-layout">
        <section class="scroll-panel">
          <div class="panel-head"><h3>轮回者与小队</h3><span class="seal-tag gold">${esc(s.realm)}</span></div>
          <div class="panel-body">${partyCards(s)}</div>
        </section>
        <section class="hub-center">
          <div class="wheel-stage">
            <div class="wheel-halo"></div>
            <div aria-hidden="true" style="position:absolute;left:50%;bottom:-8px;width:18px;height:78px;transform:translateX(-50%);border-radius:10px;background:linear-gradient(180deg,#f2d590,#b83a2d 55%,#3a2014);box-shadow:0 0 28px rgba(242,213,144,.55),0 0 48px rgba(184,58,45,.35);opacity:.9"></div>
            ${wheelSvg()}
            <div class="wheel-core"><strong>六道</strong><span>轮回柱</span></div>
          </div>
          <div class="decree-banner">
            <h2>六道敕令</h2>
            <p>${quest ? esc(quest.title) + " · 目标 " + esc(quest.poiName || quest.poiId || "") + (quest.bossName ? " · 首领 " + esc(quest.bossName) : "") : "玉柱垂光，候轮回者领取此世任务。已了 " + esc((s.questStats && s.questStats.completed) || 0) + " 桩。"}</p>
          </div>
          <div class="hub-actions">
            <button type="button" class="btn-gold" data-go="map">降临真实界</button>
            <button type="button" class="btn-crimson" data-go="battle">演武切磋</button>
            <button type="button" class="btn-ink" data-go="codex">命格功法</button>
            <button type="button" class="btn-ink" data-act="party">查看队伍</button>
          </div>
        </section>
        <section class="scroll-panel">
          <div class="panel-head">
            <h3>${tab === "shop" ? "善功兑换" : "六道敕令"}</h3>
            <div class="panel-tabs">
              <button type="button" class="tab-chip${tab === "decree" ? " is-active" : ""}" data-tab="decree">六道敕令</button>
              <button type="button" class="tab-chip${tab === "shop" ? " is-active" : ""}" data-tab="shop">善功兑换</button>
            </div>
          </div>
          <div class="panel-body">${tab === "shop" ? shopHtml(s) : missionHtml(s)}</div>
        </section>
      </div>
    `;
  }

  function acceptMission(id) {
    const mission = getMissions().find((m) => m.id === id);
    if (!mission) {
      if (window.GameHUD) window.GameHUD.toast("此敕令目标尚未载入内图");
      return;
    }
    if (window.GameState && window.GameState.setActiveQuest) {
      window.GameState.setActiveQuest({
        id: mission.id,
        title: mission.title,
        poiId: mission.poiId,
        poiName: mission.poiName,
        desc: mission.desc,
        reward: mission.reward,
        bossName: mission.bossName,
        meritReward: mission.meritReward,
        silverReward: mission.silverReward,
      });
    }
    if (window.GameHUD) window.GameHUD.toast("已接取「" + mission.title + "」，即将降临真实界");
    if (window.GameRouter && window.GameRouter.go) {
      window.GameRouter.go("map", { poiId: mission.poiId, openDrawer: true });
    }
  }

  function buyItem(id) {
    const item = shopCatalog().find((it) => it.id === id);
    if (!item || !window.GameState) return;
    const qty = ownedQty(item.id);
    const unique = item.kind === "manual" || item.kind === "weapon";
    if (unique && qty > 0) {
      window.GameHUD && window.GameHUD.toast("此物已在囊中");
      return;
    }
    const ok = window.GameState.spendMerit(item.cost, item.id, item.name);
    if (!ok) {
      window.GameHUD && window.GameHUD.toast("善功不足，无法兑换「" + item.name + "」");
      return;
    }
    if (window.GameState.getItemQty && window.GameState.getItemQty(item.id) <= qty) {
      window.GameState.addItem(item.id, 1);
    }
    if (window.GameFX && window.GameFX.play) {
      window.GameFX.play("merit", { text: item.name, delta: -item.cost });
    }
    const nextQty = window.GameState.getItemQty ? window.GameState.getItemQty(item.id) : qty + 1;
    if (window.GameHUD) window.GameHUD.toast("兑换成功 · " + item.name + (nextQty ? " ×" + nextQty : ""));
    render();
  }

  function onClick(ev) {
    const tabBtn = ev.target.closest("[data-tab]");
    if (tabBtn) {
      tab = tabBtn.getAttribute("data-tab");
      if (window.GameFX) window.GameFX.play("page");
      render();
      return;
    }
    const accept = ev.target.closest("[data-accept]");
    if (accept) {
      acceptMission(accept.getAttribute("data-accept"));
      return;
    }
    const buy = ev.target.closest("[data-buy]");
    if (buy && !buy.disabled) {
      buyItem(buy.getAttribute("data-buy"));
      return;
    }
    const go = ev.target.closest("[data-go]");
    if (go && window.GameRouter) {
      window.GameRouter.go(go.getAttribute("data-go"));
      return;
    }
    if (ev.target.closest("[data-act='party']") && window.GameHUD) {
      window.GameHUD.togglePartyDrawer(true);
    }
  }

  function init() {
    root = document.getElementById("scene-hub");
    if (!root) return;
    if (!inited) {
      inited = true;
      root.addEventListener("click", onClick);
      if (window.GameState && window.GameState.subscribe) {
        unsub = window.GameState.subscribe(() => {
          if (root && root.classList.contains("is-active")) render();
        });
      }
    }
    render();
  }

  window.GameHub = {
    init,
    render,
    getMissions,
  };
})();
