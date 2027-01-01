/* 斗地主轮椅模式 · 纯规则与 AI（浏览器 / Node 通用，无依赖） */
(function (root) {
  "use strict";

  const RANK_LABEL = { 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9", 10: "10", 11: "J", 12: "Q", 13: "K", 14: "A", 15: "2", 16: "小王", 17: "大王" };
  const SUITS = ["spade", "heart", "club", "diamond"];

  function makeDeck() {
    const deck = [];
    let id = 0;
    for (let r = 3; r <= 15; r++) for (const s of SUITS) deck.push({ id: id++, rank: r, suit: s });
    deck.push({ id: id++, rank: 16, suit: "joker" });
    deck.push({ id: id++, rank: 17, suit: "joker" });
    return deck;
  }

  function shuffle(deck, rng) {
    const a = deck.slice();
    const rand = rng || Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const byRank = (a, b) => a.rank - b.rank || a.id - b.id;
  const sortCards = cards => cards.slice().sort(byRank);

  function countRanks(cards) {
    const m = new Map();
    for (const c of cards) m.set(c.rank, (m.get(c.rank) || 0) + 1);
    return m;
  }

  function isConsecutive(ranks) {
    for (let i = 1; i < ranks.length; i++) if (ranks[i] !== ranks[i - 1] + 1) return false;
    return ranks.length > 0 && ranks[ranks.length - 1] <= 14;
  }

  // 返回 { type, rank, len } 或 null
  function classify(cards) {
    const n = cards.length;
    if (!n) return null;
    const cnt = countRanks(cards);
    const ranks = [...cnt.keys()].sort((a, b) => a - b);
    const groups = k => ranks.filter(r => cnt.get(r) === k);
    if (n === 2 && cnt.get(16) === 1 && cnt.get(17) === 1) return { type: "rocket", rank: 17, len: 1 };
    if (ranks.length === 1) {
      const r = ranks[0];
      if (n === 1) return { type: "single", rank: r, len: 1 };
      if (n === 2) return { type: "pair", rank: r, len: 1 };
      if (n === 3) return { type: "triple", rank: r, len: 1 };
      if (n === 4) return { type: "bomb", rank: r, len: 1 };
    }
    if (n === 4 && groups(3).length === 1) return { type: "triple1", rank: groups(3)[0], len: 1 };
    if (n === 5 && groups(3).length === 1 && groups(2).length === 1) return { type: "triple2", rank: groups(3)[0], len: 1 };
    if (n >= 5 && ranks.length === n && isConsecutive(ranks)) return { type: "straight", rank: ranks[0], len: n };
    if (n >= 6 && n % 2 === 0 && groups(2).length === ranks.length && ranks.length >= 3 && isConsecutive(ranks))
      return { type: "pairseq", rank: ranks[0], len: ranks.length };
    // 飞机：找连续三张的主体
    const tripleRanks = ranks.filter(r => cnt.get(r) >= 3 && r <= 14);
    for (let k = Math.floor(n / 3); k >= 2; k--) {
      for (let i = 0; i + k <= tripleRanks.length; i++) {
        const seq = tripleRanks.slice(i, i + k);
        if (!isConsecutive(seq)) continue;
        const body = new Set(seq);
        let extra = 0;
        for (const r of seq) extra += cnt.get(r) - 3;
        const rest = cards.filter(c => !body.has(c.rank));
        const wings = rest.length;
        if (extra === 0 && wings === 0 && n === 3 * k) return { type: "plane", rank: seq[0], len: k };
        if (extra === 0 && n === 4 * k && wings === k) {
          // 严格飞机带单：翼不可含主体同点数、不可含王炸、不可含炸弹（四张同点数）
          const rc = countRanks(rest);
          const hasRocket = Boolean(rc.get(16) && rc.get(17));
          const hasQuad = [...rc.values()].some(v => v >= 4);
          if (!hasRocket && !hasQuad) return { type: "plane1", rank: seq[0], len: k };
        }
        if (extra === 0 && n === 5 * k && wings === 2 * k) {
          // 严格飞机带对：翼必须为 k 个不同对子（不可含大小王或四张拆两对）
          const rc = countRanks(rest);
          const hasJoker = Boolean(rc.get(16) || rc.get(17));
          const allStrictPairs = [...rc.values()].every(v => v === 2);
          if (!hasJoker && allStrictPairs && rc.size === k) return { type: "plane2", rank: seq[0], len: k };
        }
      }
    }
    return null;
  }

  function beats(a, b) {
    if (!a) return false;
    if (!b) return true;
    if (a.type === "rocket") return true;
    if (b.type === "rocket") return false;
    if (a.type === "bomb" && b.type !== "bomb") return true;
    if (b.type === "bomb" && a.type !== "bomb") return false;
    if (a.type !== b.type || a.len !== b.len) return false;
    return a.rank > b.rank;
  }

  // 枚举手牌中所有可出牌型
  function enumerate(hand) {
    const h = sortCards(hand);
    const cnt = countRanks(h);
    const ranks = [...cnt.keys()].sort((a, b) => a - b);
    const of = (r, k) => h.filter(c => c.rank === r).slice(0, k);
    const out = [];
    const push = cards => { const p = classify(cards); if (p) out.push({ cards, pattern: p }); };
    for (const r of ranks) {
      push(of(r, 1));
      if (cnt.get(r) >= 2) push(of(r, 2));
      if (cnt.get(r) >= 3) push(of(r, 3));
      if (cnt.get(r) === 4) push(of(r, 4));
    }
    if (cnt.get(16) && cnt.get(17)) push(of(16, 1).concat(of(17, 1)));
    const kickers = ranks;
    for (const r of ranks) {
      if (cnt.get(r) < 3) continue;
      for (const k of kickers) {
        if (k === r) continue;
        push(of(r, 3).concat(of(k, 1)));
        if (cnt.get(k) >= 2 && k < 16) push(of(r, 3).concat(of(k, 2)));
      }
    }
    const chain = (need, minLen, maxRank) => {
      const res = [];
      const ok = ranks.filter(r => cnt.get(r) >= need && r <= maxRank);
      for (let i = 0; i < ok.length; i++) {
        for (let j = i + minLen - 1; j < ok.length; j++) {
          const seq = ok.slice(i, j + 1);
          if (!isConsecutive(seq)) break;
          res.push(seq);
        }
      }
      return res;
    };
    for (const seq of chain(1, 5, 14)) push(seq.flatMap(r => of(r, 1)));
    for (const seq of chain(2, 3, 14)) push(seq.flatMap(r => of(r, 2)));
    for (const seq of chain(3, 2, 14)) {
      const k = seq.length;
      const body = seq.flatMap(r => of(r, 3));
      push(body);
      const others = ranks.filter(r => !seq.includes(r));
      // 带单：取最小的 k 张非主体牌
      const pool = [];
      for (const r of others) for (const c of of(r, Math.min(cnt.get(r), 3))) pool.push(c);
      if (pool.length >= k) push(body.concat(sortCards(pool).slice(0, k)));
      const pairPool = others.filter(r => cnt.get(r) >= 2 && cnt.get(r) < 4);
      if (pairPool.length >= k) push(body.concat(pairPool.slice(0, k).flatMap(r => of(r, 2))));
    }
    // 去重
    const seen = new Set();
    return out.filter(m => {
      const key = m.cards.map(c => c.id).sort((a, b) => a - b).join(",");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function legalMoves(hand, prev) {
    const all = enumerate(hand);
    if (!prev) return all;
    return all.filter(m => beats(m.pattern, prev));
  }

  const isBombish = p => p.type === "bomb" || p.type === "rocket";

  function moveCost(m, hand) {
    // 越小越优先：拆炸弹重罚，大牌略罚
    const cnt = countRanks(hand);
    let cost = m.pattern.rank + m.cards.length * 0.3;
    if (isBombish(m.pattern)) cost += 100;
    for (const c of m.cards) if (cnt.get(c.rank) === 4 && !isBombish(m.pattern)) cost += 30;
    if (m.pattern.rank === 15) cost += 4;
    if (m.pattern.rank >= 16) cost += 6;
    return cost;
  }

  /**
   * AI 决策
   * ctx: { prev, prevBy, me, teammateOf(seat)->bool, counts:[..], role, level } // level: 敌人强度 0..1
   */
  function chooseMove(hand, ctx) {
    const prev = ctx.prev || null;
    const moves = legalMoves(hand, prev);
    if (!moves.length) return null;
    const finish = moves.find(m => m.cards.length === hand.length);
    if (finish) return finish.cards;
    const sorted = moves.slice().sort((a, b) => moveCost(a, hand) - moveCost(b, hand));
    if (!prev) {
      // 领出：优先出长牌型甩掉散牌，但保留大牌；手牌少时出大
      if (hand.length <= 4) return sorted[sorted.length - 1].cards.length >= hand.length ? sorted[sorted.length - 1].cards : sorted[0].cards;
      const nonBomb = sorted.filter(m => !isBombish(m.pattern));
      const pool = nonBomb.length ? nonBomb : sorted;
      // 倾向较长组合，成本加长度奖励
      pool.sort((a, b) => (moveCost(a, hand) - a.cards.length * 1.6) - (moveCost(b, hand) - b.cards.length * 1.6));
      return pool[0].cards;
    }
    const byTeammate = ctx.prevBy != null && ctx.prevBy !== ctx.me && ctx.teammate && ctx.teammate(ctx.prevBy);
    if (byTeammate) {
      // 不压队友，除非一手出完（上面已处理）
      return null;
    }
    const oppLeft = ctx.oppLeft == null ? 99 : ctx.oppLeft;
    const nonBomb = sorted.filter(m => !isBombish(m.pattern));
    if (nonBomb.length) {
      // 对手快走完且自己牌少时，用较大的牌压制
      if (oppLeft <= 2 && hand.length <= 6) return nonBomb[nonBomb.length - 1].cards;
      return nonBomb[0].cards;
    }
    // 只剩炸弹：对手快走完、或自己牌不多时才炸
    if (oppLeft <= 3 || hand.length <= 6 || ctx.forceBomb) return sorted[0].cards;
    return null;
  }

  // 一局：seats 0 玩家(农民) 1 地主(敌人) 2 队友(农民)。地主先出。
  function newRound(rng) {
    const deck = shuffle(makeDeck(), rng);
    const hands = [sortCards(deck.slice(0, 17)), sortCards(deck.slice(20, 37)), sortCards(deck.slice(37, 54))];
    const bottom = sortCards(deck.slice(17, 20));
    hands[1] = sortCards(hands[1].concat(bottom));
    return { hands, bottom, turn: 1, prev: null, prevBy: null, passes: 0, winner: null, history: [], lastPlay: [null, null, null] };
  }

  const isFarmer = seat => seat !== 1;

  function removeCards(hand, cards) {
    const ids = new Set(cards.map(c => c.id));
    return hand.filter(c => !ids.has(c.id));
  }

  function validatePlay(round, seat, cards) {
    if (round.winner != null) return { ok: false, message: "本局已结束" };
    if (round.turn !== seat) return { ok: false, message: "还没轮到你" };
    if (!cards || !cards.length) return { ok: false, message: "请先选牌" };
    const ids = new Set(round.hands[seat].map(c => c.id));
    if (!cards.every(c => ids.has(c.id))) return { ok: false, message: "所选牌不在手中" };
    const p = classify(cards);
    if (!p) return { ok: false, message: "这不是能出的牌型" };
    if (round.prev && !beats(p, round.prev)) return { ok: false, message: "压不过上家的牌" };
    return { ok: true, pattern: p };
  }

  function play(round, seat, cards) {
    const v = validatePlay(round, seat, cards);
    if (!v.ok) return v;
    round.hands[seat] = removeCards(round.hands[seat], cards);
    round.prev = v.pattern;
    round.prevCards = sortCards(cards);
    round.prevBy = seat;
    round.passes = 0;
    round.lastPlay[seat] = { cards: sortCards(cards), pattern: v.pattern };
    round.history.push({ seat, cards: sortCards(cards), pattern: v.pattern });
    if (!round.hands[seat].length) {
      round.winner = seat;
      return { ok: true, pattern: v.pattern, roundOver: true };
    }
    round.turn = (seat + 1) % 3;
    return { ok: true, pattern: v.pattern };
  }

  function pass(round, seat) {
    if (round.winner != null) return { ok: false, message: "本局已结束" };
    if (round.turn !== seat) return { ok: false, message: "还没轮到你" };
    if (!round.prev) return { ok: false, message: "你是先手，必须出牌" };
    round.passes++;
    round.lastPlay[seat] = { pass: true };
    round.history.push({ seat, pass: true });
    if (round.passes >= 2) {
      round.turn = round.prevBy;
      round.prev = null;
      round.prevBy = null;
      round.passes = 0;
      round.lastPlay = [null, null, null];
    } else {
      round.turn = (seat + 1) % 3;
    }
    return { ok: true };
  }

  function aiContext(round, seat, level) {
    const prevBy = round.prevBy;
    return {
      prev: round.prev, prevBy, me: seat,
      teammate: other => isFarmer(seat) && isFarmer(other),
      oppLeft: seat === 1 ? Math.min(round.hands[0].length, round.hands[2].length) : round.hands[1].length,
      level
    };
  }

  // 地主（敌人）放水率：跟牌时偶尔不出，按境界差在界面里微调
  const LANDLORD_SLACK = 0.27;
  function landlordSlack(round, seat, mv, rng) {
    return seat === 1 && mv && round.prev && mv.length < round.hands[seat].length && (rng || Math.random)() < LANDLORD_SLACK;
  }

  const api = {
    RANK_LABEL, makeDeck, shuffle, sortCards, classify, beats, enumerate, legalMoves, chooseMove,
    newRound, validatePlay, play, pass, aiContext, isFarmer, countRanks, LANDLORD_SLACK, landlordSlack
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GameDoudizhuRules = api;
})(typeof window !== "undefined" ? window : globalThis);
