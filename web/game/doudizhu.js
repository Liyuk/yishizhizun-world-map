/* 斗地主轮椅战斗模式 · 界面与五局三胜流程（依赖 doudizhu_rules.js） */
(function () {
  "use strict";
  const R = window.GameDoudizhuRules;
  const icon = (n, c) => window.GameIcons ? window.GameIcons.svg(n, c) : "";
  const SUIT = { spade: "♠", heart: "♥", club: "♣", diamond: "♦", joker: "" };
  const TYPE_NAME = { single: "单张", pair: "对子", triple: "三张", triple1: "三带一", triple2: "三带二", straight: "顺子", pairseq: "连对", plane: "飞机", plane1: "飞机带单", plane2: "飞机带对", bomb: "炸弹", rocket: "王炸" };
  const DMG = 0.34;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const SILHOUETTE_SVG = '<svg class="ddz-silhouette" viewBox="0 0 64 80" fill="currentColor" aria-hidden="true"><circle cx="32" cy="22" r="13"/><path d="M12 74c0-15 8-25 20-25s20 10 20 25z"/></svg>';

  let S = null;

  function cardHtml(c, opts = {}) {
    const red = c.suit === "heart" || c.suit === "diamond" || c.rank === 17;
    const label = R.RANK_LABEL[c.rank];
    const joker = c.rank >= 16;
    return `<button type="button" class="ddz-card${red ? " is-red" : ""}${joker ? " is-joker" : ""}${opts.cls ? " " + opts.cls : ""}" data-card="${c.id}" ${opts.small ? "tabindex=-1 disabled" : ""} aria-label="${esc(label + (SUIT[c.suit] || ""))}">
      <span class="ddz-rank">${joker ? (c.rank === 17 ? "大" : "小") + "<br>王" : esc(label)}</span>
      <span class="ddz-suit">${joker ? "" : SUIT[c.suit]}</span>
    </button>`;
  }
  const cardsHtml = (cards, small) => R.sortCards(cards).map(c => cardHtml(c, { small })).join("");

  function cardBacksHtml(count) {
    const n = Math.max(0, Number(count) || 0);
    if (n === 0) return '<span class="ddz-backs-empty">已出完</span>';
    const shown = Math.min(n, 10);
    let out = "";
    for (let i = 0; i < shown; i++) out += '<span class="ddz-card-back" aria-hidden="true"></span>';
    return out;
  }

  function portraitUrlFor(ch) {
    if (!ch) return "";
    if (window.GameState && window.GameState.getPortraitUrl) {
      return window.GameState.getPortraitUrl(ch) || "";
    }
    return ch.portrait || "";
  }

  function portraitBoxHtml(url, alt, extraCls = "") {
    if (!url) {
      return `<div class="ddz-portrait-box ${extraCls}" aria-label="${esc(alt)}">${SILHOUETTE_SVG}</div>`;
    }
    return `<div class="ddz-portrait-box ${extraCls}" aria-label="${esc(alt)}">
      <img class="ddz-portrait-img" src="${esc(url)}" alt="${esc(alt)}" onerror="this.remove();this.parentNode.innerHTML=window.GameDoudizhu._silhouette">
    </div>`;
  }

  const BIAN_BLACKLIST = new Set([
    "元始天尊", "灵宝天尊", "道德天尊", "阿弥陀佛", "菩提古佛", "如来", "魔佛", "陆压",
    "欢喜菩萨", "无生老母", "霸王", "六道轮回之主", "青帝", "天帝", "金皇", "妖圣",
    "真武大帝", "多宝天尊", "魔主", "伏羲", "女娲", "昊天上帝", "广成子", "道德",
    "玉皇", "太上老君", "通天教主", "接引", "准提", "东皇太一", "帝俊", "盘古"
  ]);

  function isEligiblePartner(ch, heroId, heroName, foeId, foeName) {
    if (!ch || !ch.name) return false;
    if (ch.id && (ch.id === heroId || ch.id === foeId)) return false;
    if (ch.name === heroName || ch.name === foeName) return false;
    if (BIAN_BLACKLIST.has(ch.name)) return false;
    if (ch.camp === "太古彼岸") return false;
    if (/彼岸/.test(String(ch.realm || ""))) return false;
    return true;
  }

  function pickNearbyNpc(s, heroId, heroName, foeId, foeName) {
    const chars = (window.WIKI_DATA && Array.isArray(window.WIKI_DATA.characters)) ? window.WIKI_DATA.characters : [];
    const pois = (window.WORLD_DATA && Array.isArray(window.WORLD_DATA.pois)) ? window.WORLD_DATA.pois : [];
    const curPoi = pois.find(p => p && p.id === (s && s.currentPoiId)) || null;
    const byName = new Map();
    const byId = new Map();
    chars.forEach(c => {
      if (!c) return;
      if (c.name) byName.set(c.name, c);
      if (c.id) byId.set(c.id, c);
    });
    const collectFromPoi = (poi) => {
      const out = [];
      if (!poi) return out;
      const refs = [].concat(poi.notable_chars || [], poi.characters || [], poi.npcs || [], poi.key_chars || []);
      refs.forEach(ref => {
        const key = typeof ref === "string" ? ref : (ref && (ref.id || ref.name));
        const c = byId.get(key) || byName.get(key);
        if (c && isEligiblePartner(c, heroId, heroName, foeId, foeName)) out.push(c);
      });
      const fac = String(poi.faction || "").replace(/[派宗寺阁庵楼庄府城山]$/, "");
      if (fac && fac.length >= 2) {
        chars.forEach(c => {
          if (String(c.faction || "").includes(fac) && isEligiblePartner(c, heroId, heroName, foeId, foeName)) out.push(c);
        });
      }
      return out;
    };
    const dedupeAndSort = (list) => {
      const seen = new Set();
      const uniq = [];
      list.forEach(c => {
        const k = c.id || c.name;
        if (!seen.has(k)) { seen.add(k); uniq.push(c); }
      });
      uniq.sort((a, b) => (portraitUrlFor(b) ? 1 : 0) - (portraitUrlFor(a) ? 1 : 0));
      return uniq;
    };
    let pool = dedupeAndSort(collectFromPoi(curPoi));
    if (!pool.length && curPoi && curPoi.region) {
      const regList = [];
      pois.filter(p => p && p.region === curPoi.region && p.id !== curPoi.id).forEach(p => regList.push(...collectFromPoi(p)));
      pool = dedupeAndSort(regList);
    }
    if (!pool.length) {
      pool = dedupeAndSort(chars.filter(c => isEligiblePartner(c, heroId, heroName, foeId, foeName)));
    }
    if (!pool.length) return { name: "真慧", portrait: "" };
    const topWithArt = pool.filter(c => Boolean(portraitUrlFor(c)));
    const pickFrom = topWithArt.length ? topWithArt.slice(0, 8) : pool.slice(0, 8);
    const seed = ((s && s.day) || 1) + String(curPoi ? curPoi.id : "").length + String(foeName || "").length;
    return pickFrom[seed % pickFrom.length];
  }

  function resolveSeats(match) {
    const st = window.GameState;
    const s = st && st.get();
    const heroChar = (s && st.getChar && st.getChar(s.protagonistId)) || match.left.char || { name: match.left.name || "你" };
    const foeChar = match.right.char || (st && st.getChar && st.getChar(match.right.id)) || { name: match.right.name || "敌人" };
    const heroName = match.left.name || heroChar.name || "你";
    const foeName = match.right.name || foeChar.name || "敌人";
    let mateChar = null;
    if (s && Array.isArray(s.partyIds)) {
      const cid = s.partyIds.find(x => x !== s.protagonistId && st.getMember && st.getMember(x));
      if (cid) {
        const ch = (st.getChar && st.getChar(cid)) || null;
        const m = st.getMember(cid);
        mateChar = ch || m;
      }
    }
    if (!mateChar) {
      mateChar = pickNearbyNpc(s, s && s.protagonistId, heroName, match.right.id || foeChar.id, foeName);
    }
    const mateName = (mateChar && mateChar.name) || "真慧";
    const mateUrl = portraitUrlFor(mateChar);
    return {
      names: [heroName, foeName, mateName],
      portraits: [portraitUrlFor(heroChar), portraitUrlFor(foeChar), mateUrl]
    };
  }

  function hpRatio(f) {
    const o = 1 - f.outerDamage / f.maxOuter;
    const i = 1 - f.innerDamage / f.maxInner;
    return Math.max(0, Math.min(1, (o + i) / 2));
  }

  function syncHudClearance() {
    if (!S || !S.el) return;
    const hud = document.querySelector("#gameTopbar .hud-hero") || document.querySelector("#gameTopbar");
    if (hud) {
      const rect = hud.getBoundingClientRect();
      if (rect.height > 0) {
        S.el.style.paddingTop = Math.ceil(rect.bottom + 10) + "px";
      }
    }
  }

  function isValidResume(rs) {
    return Boolean(
      rs &&
      rs.round &&
      Array.isArray(rs.round.hands) &&
      rs.round.hands.length === 3 &&
      Array.isArray(rs.round.bottom) &&
      typeof rs.roundNo === "number"
    );
  }

  function start(ctx) {
    return new Promise(resolve => {
      const bridge = ctx.bridge;
      const match = bridge.getMatch();
      const root = bridge.root();
      const seats = resolveSeats(match);
      const rs = isValidResume(ctx.resumeState) ? JSON.parse(JSON.stringify(ctx.resumeState)) : null;
      const gap = (match.right.realmIdx || 0) - (match.left.realmIdx || 0);
      S = {
        ctx, bridge, match, root, resolve,
        names: rs && Array.isArray(rs.names) && rs.names.length === 3 ? rs.names : seats.names,
        portraits: seats.portraits,
        php: rs ? rs.php : hpRatio(match.left),
        ehp: rs ? rs.ehp : hpRatio(match.right),
        fw: rs ? rs.fw : 0,
        lw: rs ? rs.lw : 0,
        roundNo: rs ? rs.roundNo : 0,
        round: rs ? rs.round : null,
        selected: new Set(),
        hintIdx: -1,
        hintKey: "",
        auto: rs ? Boolean(rs.auto) : false,
        busy: false,
        over: false,
        roundDone: false,
        timer: 0,
        slack: rs && typeof rs.slack === "number" ? rs.slack : Math.max(0.12, Math.min(0.4, 0.27 - gap * 0.05)),
        onResize: () => syncHudClearance()
      };
      buildDom();
      root.classList.add("is-ddz");
      bridge.pauseTaiwu();
      window.addEventListener("resize", S.onResize);
      syncHudClearance();
      if (rs && S.round) {
        msg("已恢复第 " + S.roundNo + " 局斗牌进度");
        render();
        if (S.round.winner != null) endRound();
        else scheduleAI();
      } else {
        nextRound();
      }
    });
  }

  function buildDom() {
    let el = S.root.querySelector(".ddz-layer");
    if (el) el.remove();
    el = document.createElement("div");
    el.className = "ddz-layer";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "斗地主轮椅模式");
    el.innerHTML = `
      <header class="ddz-top">
        <div class="ddz-side is-player">
          <div class="ddz-name"><span data-ddz-pname></span><small>农民</small></div>
          <div class="ddz-hp"><i data-ddz-php></i></div>
          <span class="ddz-hpnum" data-ddz-phpn></span>
        </div>
        <div class="ddz-score">
          <small>五局三胜</small>
          <strong><span data-ddz-fw>0</span><i>:</i><span data-ddz-lw>0</span></strong>
          <small data-ddz-round></small>
        </div>
        <div class="ddz-side is-enemy">
          <div class="ddz-name"><small>地主</small><span data-ddz-ename></span></div>
          <div class="ddz-hp"><i data-ddz-ehp></i></div>
          <span class="ddz-hpnum" data-ddz-ehn></span>
        </div>
      </header>
      <div class="ddz-table">
        <div class="ddz-seat is-mate" data-ddz-seat="2">
          <div class="ddz-seat-head">
            ${portraitBoxHtml(S.portraits[2], S.names[2])}
            <div class="ddz-seat-info">
              <div class="ddz-seat-name"><span data-ddz-mname></span></div>
              <div class="ddz-seat-meta">农民队友 · 暗牌余 <b data-ddz-mcount></b> 张</div>
              <div class="ddz-card-backs" data-ddz-mbacks aria-label="队友暗牌"></div>
            </div>
          </div>
          <div class="ddz-played" data-ddz-played="2"></div>
        </div>
        <div class="ddz-center">
          <div class="ddz-bottom" data-ddz-bottom></div>
          <div class="ddz-msg" data-ddz-msg role="status"></div>
        </div>
        <div class="ddz-seat is-lord" data-ddz-seat="1">
          <div class="ddz-seat-head">
            ${portraitBoxHtml(S.portraits[1], S.names[1])}
            <div class="ddz-seat-info">
              <div class="ddz-seat-name"><span data-ddz-lname></span></div>
              <div class="ddz-seat-meta">地主 · 暗牌余 <b data-ddz-lcount></b> 张</div>
              <div class="ddz-card-backs" data-ddz-lbacks aria-label="地主暗牌"></div>
            </div>
          </div>
          <div class="ddz-played" data-ddz-played="1"></div>
        </div>
      </div>
      <div class="ddz-mine" data-ddz-seat="0">
        <div class="ddz-mine-head">
          ${portraitBoxHtml(S.portraits[0], S.names[0], "is-player")}
          <div class="ddz-mine-meta">
            <strong data-ddz-myname></strong>
            <small>农民 · 手牌 <b data-ddz-mycount></b> 张</small>
          </div>
        </div>
        <div class="ddz-played is-mine" data-ddz-played="0"></div>
      </div>
      <div class="ddz-hand" data-ddz-hand aria-label="你的手牌"></div>
      <div class="ddz-actions">
        <button type="button" class="btn-ink" data-ddz-act="hint">${icon("spark")} 提示</button>
        <button type="button" class="btn-gold" data-ddz-act="play">出牌</button>
        <button type="button" class="btn-ink" data-ddz-act="pass">不出</button>
        <button type="button" class="btn-ink" data-ddz-act="auto1">${icon("check")} 一键出牌</button>
        <button type="button" class="btn-ink" data-ddz-act="master" aria-pressed="false">${icon("spark")} 宗师代打</button>
        <button type="button" class="btn-ink" data-ddz-act="quit">${icon("retreat")} 撤出</button>
      </div>`;
    S.root.querySelector(".battle-shell").appendChild(el);
    S.el = el;
    el.querySelector("[data-ddz-pname]").textContent = S.names[0];
    el.querySelector("[data-ddz-myname]").textContent = S.names[0];
    el.querySelector("[data-ddz-ename]").textContent = S.names[1];
    el.querySelector("[data-ddz-lname]").textContent = S.names[1];
    el.querySelector("[data-ddz-mname]").textContent = S.names[2];
    el.addEventListener("click", onClick);
  }

  const $ = sel => S.el.querySelector(sel);
  const msg = t => { $("[data-ddz-msg]").textContent = t || ""; };

  function nextRound() {
    S.roundNo++;
    S.round = R.newRound();
    S.selected.clear();
    S.hintIdx = -1;
    S.hintCards = null;
    S.roundDone = false;
    msg("第 " + S.roundNo + " 局 · 地主 " + S.names[1] + " 先出");
    render();
    scheduleAI();
  }

  function render() {
    if (!S || !S.el || !S.el.isConnected) return;
    const r = S.round;
    $("[data-ddz-fw]").textContent = S.fw;
    $("[data-ddz-lw]").textContent = S.lw;
    $("[data-ddz-round]").textContent = "第 " + S.roundNo + " 局";
    const php = Math.round(S.php * 100), ehp = Math.round(S.ehp * 100);
    $("[data-ddz-php]").style.width = php + "%";
    $("[data-ddz-ehp]").style.width = ehp + "%";
    $("[data-ddz-phpn]").textContent = php + "%";
    $("[data-ddz-ehn]").textContent = ehp + "%";
    $("[data-ddz-mcount]").textContent = r.hands[2].length;
    $("[data-ddz-lcount]").textContent = r.hands[1].length;
    $("[data-ddz-mycount]").textContent = r.hands[0].length;
    $("[data-ddz-mbacks]").innerHTML = cardBacksHtml(r.hands[2].length);
    $("[data-ddz-lbacks]").innerHTML = cardBacksHtml(r.hands[1].length);
    $("[data-ddz-bottom]").innerHTML = "<small>底牌</small>" + cardsHtml(r.bottom, true);

    for (const seat of [0, 1, 2]) {
      const seatEl = $(`[data-ddz-seat="${seat}"]`);
      if (seatEl) seatEl.classList.toggle("is-turn", r.winner == null && r.turn === seat);
      const lp = r.lastPlay[seat];
      const box = $(`[data-ddz-played="${seat}"]`);
      if (!lp) box.innerHTML = "";
      else if (lp.pass) box.innerHTML = '<span class="ddz-pass">不出</span>';
      else box.innerHTML = cardsHtml(lp.cards, true);
    }

    const myTurn = r.turn === 0 && !S.busy && r.winner == null && !S.roundDone && !S.over;
    const legal = myTurn ? R.legalMoves(r.hands[0], r.prev) : [];
    const playableIds = new Set();
    for (const m of legal) for (const c of m.cards) playableIds.add(c.id);
    $("[data-ddz-hand]").innerHTML = R.sortCards(r.hands[0]).map(c => {
      const cls = [];
      if (S.selected.has(c.id)) cls.push("is-selected");
      if (S.hintCards && S.hintCards.has(c.id)) cls.push("is-hint");
      if (myTurn) cls.push(playableIds.has(c.id) ? "is-playable" : "is-dim");
      return cardHtml(c, { cls: cls.join(" ") });
    }).join("");

    $("[data-ddz-act='hint']").disabled = !myTurn || S.auto;
    $("[data-ddz-act='play']").disabled = !myTurn || S.auto || S.selected.size === 0;
    $("[data-ddz-act='pass']").disabled = !myTurn || S.auto || !r.prev;
    $("[data-ddz-act='auto1']").disabled = !myTurn || S.auto;
    const mbtn = $("[data-ddz-act='master']");
    mbtn.classList.toggle("is-on", S.auto);
    mbtn.setAttribute("aria-pressed", String(S.auto));
  }

  function selectedCards() {
    return S.round.hands[0].filter(c => S.selected.has(c.id));
  }

  function onClick(ev) {
    if (!S) return;
    const card = ev.target.closest(".ddz-hand .ddz-card");
    if (card && !S.auto && !S.over) {
      const id = Number(card.dataset.card);
      if (S.selected.has(id)) S.selected.delete(id); else S.selected.add(id);
      S.hintCards = null;
      render();
      return;
    }
    const btn = ev.target.closest("[data-ddz-act]");
    if (!btn || btn.disabled) return;
    const act = btn.dataset.ddzAct;
    if (act === "quit") return quit();
    if (S.over) return;
    if (act === "master") {
      S.auto = !S.auto;
      render();
      if (S.auto) scheduleAI();
      return;
    }
    if (S.round.turn !== 0 || S.busy || S.round.winner != null || S.roundDone) return;
    if (act === "hint") return hint();
    if (act === "auto1") return autoOnce();
    if (act === "pass") {
      const res = R.pass(S.round, 0);
      if (!res.ok) return msg(res.message);
      S.selected.clear(); S.hintCards = null;
      afterMove();
      return;
    }
    if (act === "play") {
      const cards = selectedCards();
      const v = R.validatePlay(S.round, 0, cards);
      if (!v.ok) {
        msg(v.message + (cards.length && R.classify(cards) && S.round.prev ? "（上家是" + TYPE_NAME[S.round.prev.type] + "）" : ""));
        return;
      }
      R.play(S.round, 0, cards);
      S.selected.clear(); S.hintCards = null;
      afterMove();
    }
  }

  function hint() {
    const r = S.round;
    const moves = R.legalMoves(r.hands[0], r.prev).slice().sort((a, b) => a.pattern.rank - b.pattern.rank || a.cards.length - b.cards.length);
    if (!moves.length) { msg(r.prev ? "要不起，点「不出」" : "没有可出的牌"); return; }
    const key = r.history.length + ":" + r.turn;
    if (S.hintKey !== key) { S.hintKey = key; S.hintIdx = -1; }
    S.hintIdx = (S.hintIdx + 1) % moves.length;
    const m = moves[S.hintIdx];
    S.selected = new Set(m.cards.map(c => c.id));
    S.hintCards = new Set(m.cards.map(c => c.id));
    render();
    msg("提示 " + (S.hintIdx + 1) + "/" + moves.length + "：" + TYPE_NAME[m.pattern.type]);
  }

  function autoOnce() {
    const r = S.round;
    const mv = R.chooseMove(r.hands[0], R.aiContext(r, 0)) || (!r.prev ? [r.hands[0][0]] : null);
    if (!mv) {
      if (r.prev) { R.pass(r, 0); S.selected.clear(); S.hintCards = null; afterMove(); }
      return;
    }
    R.play(r, 0, mv);
    S.selected.clear(); S.hintCards = null;
    afterMove();
  }

  function afterMove() {
    render();
    if (S.round.winner != null) return endRound();
    scheduleAI();
  }

  function scheduleAI() {
    if (!S || S.over) return;
    const r = S.round;
    if (r.winner != null || S.roundDone) return;
    clearTimeout(S.timer);
    const seat = r.turn;
    if (seat === 0 && !S.auto) { render(); return; }
    S.busy = true;
    render();
    S.timer = setTimeout(() => aiStep(seat), S.auto ? 360 : 620);
  }

  function aiStep(seat) {
    if (!S || S.over) return;
    const r = S.round;
    if (r.winner != null || r.turn !== seat) { S.busy = false; return; }
    const hand = r.hands[seat];
    let mv = R.chooseMove(hand, R.aiContext(r, seat));
    if (R.landlordSlack(r, seat, mv, () => Math.random() * (R.LANDLORD_SLACK / S.slack))) mv = null;
    if (mv && R.validatePlay(r, seat, mv).ok) R.play(r, seat, mv);
    else if (!r.prev) R.play(r, seat, R.chooseMove(hand, R.aiContext(r, seat)) || [hand[0]]);
    else R.pass(r, seat);
    S.busy = false;
    render();
    if (r.winner != null) return endRound();
    scheduleAI();
  }

  function endRound() {
    if (S.roundDone) return;
    S.roundDone = true;
    clearTimeout(S.timer);
    const w = S.round.winner;
    const farmers = R.isFarmer(w);
    const cheats = window.GameDevCheats;
    if (farmers) {
      S.fw++;
      let d = DMG;
      if (cheats && cheats.active && cheats.oneHitKo) d = 1;
      S.ehp = Math.max(0, S.ehp - d);
    } else {
      S.lw++;
      let d = DMG;
      if (cheats && cheats.active && cheats.godMode) d = 0;
      S.php = Math.max(0, S.php - d);
    }
    S.bridge.applyDamage({ playerHpRatio: S.php, enemyHpRatio: S.ehp });
    const who = w === 0 ? "你" : w === 2 ? S.names[2] : S.names[1];
    msg("第 " + S.roundNo + " 局：" + who + " 先出完 · " + (farmers ? "农民胜，" + S.names[1] + " 气血 -34%" : "地主胜，你气血 -34%"));
    const target = S.el.querySelector(farmers ? ".ddz-side.is-enemy" : ".ddz-side.is-player");
    target.classList.remove("is-hit");
    void target.offsetWidth;
    target.classList.add("is-hit");
    if (window.GameFX) window.GameFX.play(farmers ? "slash" : "hit", { targetEl: target, text: "-34%" });
    render();
    const done = S.fw >= 3 || S.lw >= 3 || S.php <= 1e-9 || S.ehp <= 1e-9;
    S.timer = setTimeout(() => {
      if (!S || S.over) return;
      if (done) finish(); else nextRound();
    }, S.auto ? 850 : 1500);
  }

  function finish() {
    const farmersWin = S.ehp <= 1e-9 ? true : S.php <= 1e-9 ? false : S.fw > S.lw;
    S.over = true;
    msg((farmersWin ? "斗牌得胜" : "斗牌落败") + " · 比分 " + S.fw + ":" + S.lw + " · 正在结算");
    S.timer = setTimeout(() => {
      if (!S) return;
      const res = { winner: farmersWin ? "left" : "right", playerHpRatio: S.php, enemyHpRatio: S.ehp, score: [S.fw, S.lw] };
      const resolve = S.resolve;
      cleanup();
      resolve(res);
    }, 850);
  }

  async function quit() {
    if (!S) return;
    if (!S.over) {
      const ok = window.GameUI && window.GameUI.confirm
        ? await window.GameUI.confirm({
            title: "撤出斗牌",
            body: "此刻离席撤出斗牌，当前伤势会记入此身，且判本场落败。可要撤出？",
            confirmText: "撤出离席",
            cancelText: "继续斗牌",
            danger: true
          })
        : true;
      if (!ok || !S) return;
    }
    clearTimeout(S.timer);
    const res = { winner: "right", retreat: true, playerHpRatio: S.php, enemyHpRatio: S.ehp };
    const resolve = S.resolve;
    cleanup();
    resolve(res);
  }

  function captureState() {
    if (!S || S.over || !S.round) return null;
    return JSON.parse(JSON.stringify({
      names: S.names,
      php: S.php,
      ehp: S.ehp,
      fw: S.fw,
      lw: S.lw,
      roundNo: S.roundNo,
      round: S.round,
      auto: S.auto,
      slack: S.slack
    }));
  }

  function cleanup() {
    if (!S) return;
    clearTimeout(S.timer);
    if (S.onResize) window.removeEventListener("resize", S.onResize);
    if (S.el) S.el.remove();
    S.root.classList.remove("is-ddz");
    S = null;
  }

  function abort() {
    if (!S) return;
    const resolve = S.resolve;
    cleanup();
    resolve({ aborted: true });
  }

  window.GameDoudizhu = {
    start,
    abort,
    captureState,
    isActive: () => Boolean(S),
    _silhouette: SILHOUETTE_SVG
  };
})();
