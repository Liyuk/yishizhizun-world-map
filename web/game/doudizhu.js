/* 斗地主轮椅战斗模式 · 界面与五局三胜流程（依赖 doudizhu_rules.js） */
(function () {
  "use strict";
  const R = window.GameDoudizhuRules;
  const icon = (n, c) => window.GameIcons ? window.GameIcons.svg(n, c) : "";
  const SUIT = { spade: "♠", heart: "♥", club: "♣", diamond: "♦", joker: "" };
  const TYPE_NAME = { single: "单张", pair: "对子", triple: "三张", triple1: "三带一", triple2: "三带二", straight: "顺子", pairseq: "连对", plane: "飞机", plane1: "飞机带单", plane2: "飞机带对", bomb: "炸弹", rocket: "王炸" };
  const DMG = 0.34;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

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

  function companionName() {
    const st = window.GameState;
    const s = st && st.get();
    if (!s) return "路人";
    const id = (s.partyIds || []).find(x => x !== s.protagonistId && st.getMember(x));
    if (!id) return "路人";
    const ch = st.getChar ? st.getChar(id) : null;
    const m = st.getMember(id);
    return (ch && ch.name) || (m && m.name) || "路人";
  }

  function hpRatio(f) {
    const o = 1 - f.outerDamage / f.maxOuter;
    const i = 1 - f.innerDamage / f.maxInner;
    return Math.max(0, Math.min(1, (o + i) / 2));
  }

  function start(ctx) {
    return new Promise(resolve => {
      const bridge = ctx.bridge;
      const match = bridge.getMatch();
      const root = bridge.root();
      S = {
        ctx, bridge, match, root, resolve,
        names: [match.left.name || "你", match.right.name || "敌人", companionName()],
        php: hpRatio(match.left), ehp: hpRatio(match.right),
        fw: 0, lw: 0, roundNo: 0,
        round: null, selected: new Set(), hintIdx: -1, hintKey: "",
        auto: false, busy: false, over: false, timer: 0
      };
      const gap = (match.right.realmIdx || 0) - (match.left.realmIdx || 0);
      S.slack = Math.max(0.12, Math.min(0.4, 0.27 - gap * 0.05));
      buildDom();
      root.classList.add("is-ddz");
      bridge.pauseTaiwu();
      nextRound();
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
        <div class="ddz-seat is-mate"><div class="ddz-seat-name"><span data-ddz-mname></span><small>队友 · 余 <b data-ddz-mcount></b> 张</small></div><div class="ddz-played" data-ddz-played="2"></div></div>
        <div class="ddz-center"><div class="ddz-bottom" data-ddz-bottom></div><div class="ddz-msg" data-ddz-msg role="status"></div></div>
        <div class="ddz-seat is-lord"><div class="ddz-played" data-ddz-played="1"></div><div class="ddz-seat-name"><span data-ddz-lname></span><small>地主 · 余 <b data-ddz-lcount></b> 张</small></div></div>
      </div>
      <div class="ddz-mine"><div class="ddz-played is-mine" data-ddz-played="0"></div></div>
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
    $("[data-ddz-bottom]").innerHTML = "<small>底牌</small>" + cardsHtml(r.bottom, true);
    for (const seat of [0, 1, 2]) {
      const lp = r.lastPlay[seat];
      const box = $(`[data-ddz-played="${seat}"]`);
      box.innerHTML = !lp ? "" : lp.pass ? '<span class="ddz-pass">不出</span>' : cardsHtml(lp.cards, true) + `<span class="ddz-ptype">${TYPE_NAME[lp.pattern.type] || ""}</span>`;
    }
    const myTurn = r.turn === 0 && r.winner == null && !S.busy && !S.over && !S.roundDone && !S.auto;
    const legal = myTurn ? R.legalMoves(r.hands[0], r.prev) : [];
    const playable = new Set();
    legal.forEach(m => m.cards.forEach(c => playable.add(c.id)));
    const hinted = S.hintCards || null;
    $("[data-ddz-hand]").innerHTML = R.sortCards(r.hands[0]).map(c => {
      let cls = "";
      if (S.selected.has(c.id)) cls += " is-selected";
      if (myTurn && playable.has(c.id)) cls += " is-playable";
      if (myTurn && !playable.has(c.id)) cls += " is-dim";
      if (hinted && hinted.has(c.id)) cls += " is-hint";
      return cardHtml(c, { cls });
    }).join("");
    S.el.classList.toggle("is-myturn", myTurn);
    $('[data-ddz-act="pass"]').disabled = !(myTurn && r.prev);
    $('[data-ddz-act="play"]').disabled = !myTurn;
    $('[data-ddz-act="hint"]').disabled = !myTurn;
    $('[data-ddz-act="auto1"]').disabled = !myTurn;
    const mb = $('[data-ddz-act="master"]');
    mb.setAttribute("aria-pressed", String(S.auto));
    mb.classList.toggle("is-on", S.auto);
    mb.innerHTML = icon("spark") + (S.auto ? " 宗师代打·开" : " 宗师代打");
    if (myTurn && !legal.length && r.prev) msg("要不起：没有能压过上家的牌，点「不出」");
    else if (myTurn && !S.hintCards) msg(r.prev ? "轮到你 · 选牌压过上家，或点「不出」" : "轮到你先出");
  }

  function selectedCards() {
    return S.round.hands[0].filter(c => S.selected.has(c.id));
  }

  function onClick(ev) {
    const card = ev.target.closest(".ddz-card[data-card]");
    if (card && card.closest("[data-ddz-hand]")) {
      if (S.over || S.round.turn !== 0 || S.busy || S.auto || S.round.winner != null || S.roundDone) return;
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
    S.timer = setTimeout(() => aiStep(seat), S.auto ? 380 : 650);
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
    }, S.auto ? 900 : 1600);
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
    }, 900);
  }

  function quit() {
    if (!S) return;
    if (!S.over && !window.confirm("撤出斗牌？当前伤势会记入此身。")) return;
    clearTimeout(S.timer);
    const res = { winner: "right", retreat: true, playerHpRatio: S.php, enemyHpRatio: S.ehp };
    const resolve = S.resolve;
    cleanup();
    resolve(res);
  }

  function cleanup() {
    if (!S) return;
    clearTimeout(S.timer);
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

  window.GameDoudizhu = { start, abort, isActive: () => Boolean(S) };
})();
