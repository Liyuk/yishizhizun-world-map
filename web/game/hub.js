(function () {
  "use strict";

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
      desc: window.GameItems.getItem(itemId("medicine", m))?.desc || "",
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

  function partyCards(s) {
    const ids = Array.isArray(s.partyIds) ? s.partyIds : [];
    const hero = window.GameState.getPlayerChar();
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
    const companions = ids.filter((id) => id && id !== s.protagonistId);
    const team = companions.map((id, idx) => {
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
    const empty = companions.length ? "" : '<p class="party-card-sub">孑然一身，尚未结伴同行。</p>';
    return heroHtml + team + empty;
  }

  function samsaraFarmHtml() {
    const gm = window.GameMissions;
    if (!gm || !gm.SAMSARA_LOOT_PROFILES) return "";
    const ids = ["sw_snow_temple", "sw_sword_tomb", "sw_goose_mist"];
    const cards = ids.map((id) => {
      const prof = gm.SAMSARA_LOOT_PROFILES[id];
      const m = (gm.SAMSARA_MISSIONS || []).find((x) => x.id === id);
      if (!prof || !m) return "";
      const cd = gm.getSmallWorldCooldownRemaining ? gm.getSmallWorldCooldownRemaining(id) : 0;
      return '<article class="mission-slip">' +
        '<div class="mission-title">' + esc(m.worldName) + ' <span class="seal-tag gold">' + esc(prof.directionLabel) + '</span></div>' +
        '<p class="mission-desc">常劫 / 险劫 / 死劫三档择难 · 定向掉落词缀装备（耗 1–3 日）</p>' +
        '<div class="mission-foot"><span>' + (cd > 0 ? ("冷却剩余 " + cd + " 日") : "可入界挑战") + '</span>' +
        '<button type="button" class="btn-gold" data-act="enter-sw" data-sw-id="' + esc(id) + '"' + (cd > 0 ? " disabled" : "") + '>择劫入界</button></div>' +
      '</article>';
    }).join("");
    return '<div class="samsara-farm-list"><h4 class="mission-title" style="margin:12px 0 6px">诸天刷宝敕令 · 三界三劫</h4>' + cards + '</div>';
  }

  function missionHtml(s) {
    const quest = s.activeQuest;
    const ready = s.missionProgress?.status === "ready";
    const activeBlock = !quest
      ? '<p class="mission-desc">向六道光柱抽取任务卡，或直接择劫踏入下方三处诸天小世界刷取定向词缀装备。</p>'
      : ('<article class="mission-slip is-active">' +
        '<div class="mission-title">' + esc(quest.title) + '</div>' +
        '<p class="mission-desc">' + esc(quest.desc) + '</p>' +
        '<p>' + esc(window.GameMissions.statusLabel(s)) + '</p>' +
        '<div class="mission-foot">' +
          '<span>' + esc(quest.poiName || quest.poiId) + '</span>' +
          '<button type="button" class="btn-gold" data-act="' + (ready ? "claim" : "track") + '">' + (ready ? "领取赏格" : quest.isSmallWorld ? "踏入小世界" : "追踪敕令") + '</button>' +
        '</div>' +
      '</article>');
    return activeBlock + samsaraFarmHtml();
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
            <div class="shop-item-name">${esc(it.name)}${window.GameItems.originalBadge(window.GameItems.getItem(it.id))}${qtyLabel ? `<span class="shop-qty">${esc(qtyLabel)}</span>` : ""}</div>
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
<svg class="hub-crest samsara-wheel" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="六道轮回：天、人、修罗、畜生、饿鬼、地狱">
<title>六道轮回：天、人、修罗、畜生、饿鬼、地狱</title>
<circle cx="200" cy="200" r="158" fill="#121918" stroke="#7f806d" stroke-width=".8"/>
<g class="samsara-realm" data-realm="天">
 <g transform="rotate(0 200 200)">
 <path d="M170.00,148.04 C150.00,113.40 130.67,74.93 126.29,61.38 C130.84,37.07 163.75,13.49 200.00,2.00 C236.25,13.49 269.16,37.07 273.71,61.38 C269.33,74.93 250.00,113.40 230.00,148.04 A60 60 0 0 0 170.00,148.04 Z" fill="#202b28" stroke="#c5b793" stroke-width="1.3" stroke-linejoin="round"/>
 <path d="M172.26,134.64 C157.29,104.08 146.47,73.89 143.43,60.00 C151.47,41.25 175.37,24.72 200.00,16.00 C224.63,24.72 248.53,41.25 256.57,60.00 C253.53,73.89 242.71,104.08 227.74,134.64" fill="none" stroke="#728778" stroke-width=".85"/>
 <path d="M200 104 L197 98 L200 92 L203 98 Z" fill="none" stroke="#a99d7e" stroke-width="1"/>
 </g>
 <text x="200.00" y="76.00" text-anchor="middle" dominant-baseline="central" fill="#f2ede2">天</text>
</g>
<g class="samsara-realm" data-realm="人">
 <g transform="rotate(60 200 200)">
 <path d="M170.00,148.04 C150.00,113.40 130.67,74.93 126.29,61.38 C130.84,37.07 163.75,13.49 200.00,2.00 C236.25,13.49 269.16,37.07 273.71,61.38 C269.33,74.93 250.00,113.40 230.00,148.04 A60 60 0 0 0 170.00,148.04 Z" fill="#17211f" stroke="#c5b793" stroke-width="1.3" stroke-linejoin="round"/>
 <path d="M172.26,134.64 C157.29,104.08 146.47,73.89 143.43,60.00 C151.47,41.25 175.37,24.72 200.00,16.00 C224.63,24.72 248.53,41.25 256.57,60.00 C253.53,73.89 242.71,104.08 227.74,134.64" fill="none" stroke="#728778" stroke-width=".85"/>
 <path d="M200 104 L197 98 L200 92 L203 98 Z" fill="none" stroke="#a99d7e" stroke-width="1"/>
 </g>
 <text x="307.39" y="138.00" text-anchor="middle" dominant-baseline="central" fill="#f2ede2">人</text>
</g>
<g class="samsara-realm" data-realm="修罗">
 <g transform="rotate(120 200 200)">
 <path d="M170.00,148.04 C150.00,113.40 130.67,74.93 126.29,61.38 C130.84,37.07 163.75,13.49 200.00,2.00 C236.25,13.49 269.16,37.07 273.71,61.38 C269.33,74.93 250.00,113.40 230.00,148.04 A60 60 0 0 0 170.00,148.04 Z" fill="#202b28" stroke="#c5b793" stroke-width="1.3" stroke-linejoin="round"/>
 <path d="M172.26,134.64 C157.29,104.08 146.47,73.89 143.43,60.00 C151.47,41.25 175.37,24.72 200.00,16.00 C224.63,24.72 248.53,41.25 256.57,60.00 C253.53,73.89 242.71,104.08 227.74,134.64" fill="none" stroke="#728778" stroke-width=".85"/>
 <path d="M200 104 L197 98 L200 92 L203 98 Z" fill="none" stroke="#a99d7e" stroke-width="1"/>
 </g>
 <text x="307.39" y="262.00" text-anchor="middle" dominant-baseline="central" fill="#f2ede2">修罗</text>
</g>
<g class="samsara-realm" data-realm="畜生">
 <g transform="rotate(180 200 200)">
 <path d="M170.00,148.04 C150.00,113.40 130.67,74.93 126.29,61.38 C130.84,37.07 163.75,13.49 200.00,2.00 C236.25,13.49 269.16,37.07 273.71,61.38 C269.33,74.93 250.00,113.40 230.00,148.04 A60 60 0 0 0 170.00,148.04 Z" fill="#17211f" stroke="#c5b793" stroke-width="1.3" stroke-linejoin="round"/>
 <path d="M172.26,134.64 C157.29,104.08 146.47,73.89 143.43,60.00 C151.47,41.25 175.37,24.72 200.00,16.00 C224.63,24.72 248.53,41.25 256.57,60.00 C253.53,73.89 242.71,104.08 227.74,134.64" fill="none" stroke="#728778" stroke-width=".85"/>
 <path d="M200 104 L197 98 L200 92 L203 98 Z" fill="none" stroke="#a99d7e" stroke-width="1"/>
 </g>
 <text x="200.00" y="324.00" text-anchor="middle" dominant-baseline="central" fill="#f2ede2">畜生</text>
</g>
<g class="samsara-realm" data-realm="饿鬼">
 <g transform="rotate(240 200 200)">
 <path d="M170.00,148.04 C150.00,113.40 130.67,74.93 126.29,61.38 C130.84,37.07 163.75,13.49 200.00,2.00 C236.25,13.49 269.16,37.07 273.71,61.38 C269.33,74.93 250.00,113.40 230.00,148.04 A60 60 0 0 0 170.00,148.04 Z" fill="#202b28" stroke="#c5b793" stroke-width="1.3" stroke-linejoin="round"/>
 <path d="M172.26,134.64 C157.29,104.08 146.47,73.89 143.43,60.00 C151.47,41.25 175.37,24.72 200.00,16.00 C224.63,24.72 248.53,41.25 256.57,60.00 C253.53,73.89 242.71,104.08 227.74,134.64" fill="none" stroke="#728778" stroke-width=".85"/>
 <path d="M200 104 L197 98 L200 92 L203 98 Z" fill="none" stroke="#a99d7e" stroke-width="1"/>
 </g>
 <text x="92.61" y="262.00" text-anchor="middle" dominant-baseline="central" fill="#f2ede2">饿鬼</text>
</g>
<g class="samsara-realm" data-realm="地狱">
 <g transform="rotate(300 200 200)">
 <path d="M170.00,148.04 C150.00,113.40 130.67,74.93 126.29,61.38 C130.84,37.07 163.75,13.49 200.00,2.00 C236.25,13.49 269.16,37.07 273.71,61.38 C269.33,74.93 250.00,113.40 230.00,148.04 A60 60 0 0 0 170.00,148.04 Z" fill="#17211f" stroke="#c5b793" stroke-width="1.3" stroke-linejoin="round"/>
 <path d="M172.26,134.64 C157.29,104.08 146.47,73.89 143.43,60.00 C151.47,41.25 175.37,24.72 200.00,16.00 C224.63,24.72 248.53,41.25 256.57,60.00 C253.53,73.89 242.71,104.08 227.74,134.64" fill="none" stroke="#728778" stroke-width=".85"/>
 <path d="M200 104 L197 98 L200 92 L203 98 Z" fill="none" stroke="#a99d7e" stroke-width="1"/>
 </g>
 <text x="92.61" y="138.00" text-anchor="middle" dominant-baseline="central" fill="#f2ede2">地狱</text>
</g>

<circle cx="200" cy="200" r="61" fill="#101615" stroke="#c5b793" stroke-width="1.5"/>
<circle cx="200" cy="200" r="55" fill="none" stroke="#5d776d" stroke-width="1"/>
<g fill="none" stroke="#c5b793" stroke-width="1.4" stroke-linejoin="round">
<path transform="rotate(0 200 200)" d="M200 202 C184 188 188 174 200 164 C212 174 216 188 200 202 Z"/><path transform="rotate(60 200 200)" d="M200 202 C184 188 188 174 200 164 C212 174 216 188 200 202 Z"/><path transform="rotate(120 200 200)" d="M200 202 C184 188 188 174 200 164 C212 174 216 188 200 202 Z"/><path transform="rotate(180 200 200)" d="M200 202 C184 188 188 174 200 164 C212 174 216 188 200 202 Z"/><path transform="rotate(240 200 200)" d="M200 202 C184 188 188 174 200 164 C212 174 216 188 200 202 Z"/><path transform="rotate(300 200 200)" d="M200 202 C184 188 188 174 200 164 C212 174 216 188 200 202 Z"/>
</g>
<circle cx="200" cy="200" r="9" fill="#a83228" stroke="#c5b793" stroke-width="1"/>
</svg>
          </div>
          <div class="decree-banner">
            <h2>六道光柱</h2>
            <button type="button" class="btn-gold" data-act="draw" ${quest ? "disabled" : ""}>${window.GameIcons.svg("scroll")} 抽六道轮回任务卡</button>
            <p>${quest ? esc(quest.title) + " · 目标 " + esc(quest.poiName || quest.poiId || "") + (quest.bossName ? " · 首领 " + esc(quest.bossName) : "") : "玉柱垂光，候轮回者领取此世任务。已了 " + esc((s.questStats && s.questStats.completed) || 0) + " 桩。"}</p>
          </div>
          <div class="hub-actions">
            <button type="button" class="btn-gold" data-go="map">${window.GameIcons.svg("back")} 返回真实界</button>
            <button type="button" class="btn-ink" data-go="codex">${window.GameIcons.svg("codex")} 命格功法</button>
            <button type="button" class="btn-ink" data-act="party">${window.GameIcons.svg("party")} 查看队伍</button>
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
    const action = ev.target.closest("[data-act]")?.dataset.act;
    if (action === "draw") return window.GameMissions.openCard();
    if (action === "enter-sw") {
      const swId = ev.target.closest("[data-sw-id]")?.dataset.swId;
      if (swId && window.GameMissions?.openSmallWorld) window.GameMissions.openSmallWorld(swId);
      return;
    }
    if (action === "claim") return window.GameMissions.claim();
    if (action === "track") {
      const s = window.GameState.get();
      if (s.activeQuest?.isSmallWorld && window.GameMissions?.openSmallWorld) {
        window.GameMissions.openSmallWorld(s.activeQuest.id);
        return;
      }
      const poiId = s.activeQuest?.poiId;
      if (poiId) window.GameRouter.go("map", { poiId, openDrawer: true, enterL2: s.activeL2Id === poiId });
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
    getMissions: window.GameMissions.list,
  };
})();
