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

  function missionHtml(s) {
    const quest = s.activeQuest;
    if (!quest) return '<p class="mission-desc">向六道光柱抽取任务卡。</p>';
    const ready = s.missionProgress?.status === "ready";
    return `<article class="mission-slip is-active">
      <div class="mission-title">${esc(quest.title)}</div>
      <p class="mission-desc">${esc(quest.desc)}</p>
      <p>${esc(window.GameMissions.statusLabel(s))}</p>
      <div class="mission-foot">
        <span>${esc(quest.poiName || quest.poiId)}</span>
        <button type="button" class="btn-gold" data-act="${ready ? "claim" : "track"}">${ready ? "领取赏格" : "追踪敕令"}</button>
      </div>
    </article>`;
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
            <div class="wheel-halo"></div>
            <div aria-hidden="true" style="position:absolute;left:50%;bottom:-8px;width:18px;height:78px;transform:translateX(-50%);border-radius:10px;background:linear-gradient(180deg,#f2d590,#b83a2d 55%,#3a2014);box-shadow:0 0 28px rgba(242,213,144,.55),0 0 48px rgba(184,58,45,.35);opacity:.9"></div>
            ${window.GameIcons.logo("hub-crest")}
            <div class="wheel-core"><strong>六道</strong><span>轮回圣所</span></div>
          </div>
          <div class="decree-banner">
            <h2>六道光柱</h2>
            <button type="button" class="btn-gold" data-act="draw" ${quest ? "disabled" : ""}>${window.GameIcons.svg("scroll")} 抽六道轮回任务卡</button>
            <p>${quest ? esc(quest.title) + " · 目标 " + esc(quest.poiName || quest.poiId || "") + (quest.bossName ? " · 首领 " + esc(quest.bossName) : "") : "玉柱垂光，候轮回者领取此世任务。已了 " + esc((s.questStats && s.questStats.completed) || 0) + " 桩。"}</p>
          </div>
          <div class="hub-actions">
            <button type="button" class="btn-gold" data-go="map">${window.GameIcons.svg("back")} 返回真实界</button>
            ${window.GameServices.getServicesForPoi(window.WORLD_DATA?.pois?.find(poi => poi.id === s.currentPoiId)).length
              ? `<button type="button" class="btn-ink" data-act="local-services">${window.GameIcons.svg("map")} 当前据点服务</button>` : ""}
            <button type="button" class="btn-crimson" data-go="battle">${window.GameIcons.svg("battle")} 演武切磋</button>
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
    if (action === "claim") return window.GameMissions.claim();
    if (action === "track") {
      const s = window.GameState.get();
      const poiId = s.activeQuest?.poiId;
      if (poiId) window.GameRouter.go("map", { poiId, openDrawer: true, enterL2: s.activeL2Id === poiId });
      return;
    }
    if (action === "local-services") {
      return window.GameServices.openPoiServices(window.GameState.get().currentPoiId);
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
