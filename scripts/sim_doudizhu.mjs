// 斗地主轮椅模式纯逻辑自测：node scripts/sim_doudizhu.mjs
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const R = require("../web/game/doudizhu_rules.js");

let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.log("FAIL", msg); } };

let uid = 1000;
const C = (...ranks) => ranks.map(r => ({ id: uid++, rank: r, suit: "x" }));
const T = cards => { const p = R.classify(cards); return p ? p.type + ":" + p.rank + ":" + p.len : null; };

check(T(C(5)) === "single:5:1", "单张");
check(T(C(5, 5)) === "pair:5:1", "对子");
check(T(C(16, 17)) === "rocket:17:1", "王炸");
check(T(C(7, 7, 7)) === "triple:7:1", "三张");
check(T(C(7, 7, 7, 7)) === "bomb:7:1", "炸弹");
check(T(C(7, 7, 7, 9)) === "triple1:7:1", "三带一");
check(T(C(7, 7, 7, 9, 9)) === "triple2:7:1", "三带二");
check(T(C(7, 7, 7, 9, 8)) === null, "三带散不是三带二");
check(T(C(3, 4, 5, 6, 7)) === "straight:3:5", "顺子");
check(T(C(10, 11, 12, 13, 14)) === "straight:10:5", "顺子到A");
check(T(C(11, 12, 13, 14, 15)) === null, "顺子不能带2");
check(T(C(3, 4, 5, 6)) === null, "顺子至少5张");
check(T(C(3, 3, 4, 4, 5, 5)) === "pairseq:3:3", "连对");
check(T(C(3, 3, 4, 4)) === null, "连对至少3对");
check(T(C(13, 13, 14, 14, 15, 15)) === null, "连对不能带2");
check(T(C(3, 3, 3, 4, 4, 4)) === "plane:3:2", "飞机不带");
check(T(C(3, 3, 3, 4, 4, 4, 8, 9)) === "plane1:3:2", "飞机带单");
check(T(C(3, 3, 3, 4, 4, 4, 8, 8, 9, 9)) === "plane2:3:2", "飞机带对");
check(T(C(3, 3, 3, 5, 5, 5)) === null, "飞机必须连续");
check(T(C(3, 4, 6, 7, 8)) === null, "不连续不是顺子");
check(T(C(4, 4, 4, 4, 5)) === null, "四带一不在轮椅牌型内");

const P = (...r) => R.classify(C(...r));
check(R.beats(P(6), P(5)), "大单压小单");
check(!R.beats(P(5), P(6)), "小单不压大单");
check(!R.beats(P(6, 6), P(5)), "对子不能压单张");
check(R.beats(P(9, 9, 9, 9), P(15)), "炸弹压2");
check(R.beats(P(16, 17), P(9, 9, 9, 9)), "王炸压炸弹");
check(!R.beats(P(9, 9, 9, 9), P(16, 17)), "炸弹不压王炸");
check(R.beats(P(10, 10, 10, 10), P(9, 9, 9, 9)), "大炸弹压小炸弹");
check(!R.beats(P(4, 5, 6, 7, 8, 9), P(3, 4, 5, 6, 7)), "顺子长度不同不能比");
check(R.beats(P(4, 5, 6, 7, 8), P(3, 4, 5, 6, 7)), "顺子比起点");
check(R.beats(P(8, 8, 8, 3), P(7, 7, 7, 15)), "三带一比三张");
check(R.beats(P(5), null), "先手任意合法牌可出");

{
  const round = R.newRound(() => 0.42);
  check(round.hands[1].length === 20 && round.hands[0].length === 17 && round.hands[2].length === 17, "地主20张，农民17张");
  check(round.turn === 1, "地主先出");
  check(!R.pass(round, 1).ok, "先手不能不出");
  check(!R.play(round, 0, [round.hands[0][0]]).ok, "未轮到不能出");
}

function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

let LANDLORD_SLACK = null; // null = 使用游戏内默认放水率

function aiAct(round, seat, rng) {
  const hand = round.hands[seat];
  const ctx = R.aiContext(round, seat);
  let mv = R.chooseMove(hand, ctx);
  if (seat === 1 && mv && round.prev && mv.length < hand.length && rng() < (LANDLORD_SLACK == null ? R.LANDLORD_SLACK : LANDLORD_SLACK)) mv = null;
  if (mv) {
    const ids = new Set(hand.map(c => c.id));
    check(mv.every(c => ids.has(c.id)), "AI 出了不在手里的牌");
    const v = R.validatePlay(round, seat, mv);
    check(v.ok, "AI 出非法牌: " + (v.message || ""));
    const res = R.play(round, seat, mv);
    check(res.ok, "AI 出牌被拒");
    if (!res.ok) { if (round.prev) R.pass(round, seat); else R.play(round, seat, [hand[0]]); }
  } else if (!round.prev) {
    const m = R.chooseMove(hand, ctx) || { cards: R.legalMoves(hand, null)[0].cards };
    check(R.play(round, seat, m.cards).ok, "先手出牌失败");
  } else {
    check(R.pass(round, seat).ok, "过牌失败");
  }
}

function simRound(rng, stats) {
  const round = R.newRound(rng);
  let steps = 0;
  while (round.winner == null) {
    if (++steps > 400) throw new Error("一局超过400步，疑似死循环");
    aiAct(round, round.turn, rng);
  }
  stats.steps += steps;
  return round.winner;
}

let roundWins = 0, roundTotal = 0;
function simMatch(rng) {
  let fw = 0, lw = 0, php = 1, ehp = 1;
  const stats = { steps: 0 };
  while (fw < 3 && lw < 3 && php > 1e-9 && ehp > 1e-9) {
    const w = simRound(rng, stats);
    roundTotal++;
    if (R.isFarmer(w)) roundWins++;
    if (R.isFarmer(w)) { fw++; ehp = Math.max(0, ehp - 0.34); }
    else { lw++; php = Math.max(0, php - 0.34); }
  }
  const farmersWin = ehp <= 1e-9 ? true : php <= 1e-9 ? false : fw > lw;
  return { farmersWin, fw, lw, steps: stats.steps };
}

const N = Number(process.argv[2] || 1000);
function run(slack, label) {
  LANDLORD_SLACK = slack;
  roundWins = 0; roundTotal = 0;
  const rng = mulberry(20270101);
  let wins = 0, rounds = 0, maxSteps = 0;
  for (let i = 0; i < N; i++) {
    const m = simMatch(rng);
    if (m.farmersWin) wins++;
    rounds += m.fw + m.lw;
    maxSteps = Math.max(maxSteps, m.steps);
  }
  const rate = wins / N;
  console.log(label + ": 地主放水率 " + slack + " · " + N + " 场 · 玩家方胜率 " + (rate * 100).toFixed(1) + "% · 场均 " + (rounds / N).toFixed(2) + " 局 · 单场最多 " + maxSteps + " 步");
  return rate;
}

console.log("牌型与比较用例: " + (failures ? failures + " 个失败" : "全部通过"));
const game = run(null, "游戏默认（玩家全程一键出牌 / 宗师代打）");
run(0, "对照：地主不放水");
if (N < 500) { console.log("FAIL 自对弈不足 500 场"); process.exit(1); }
if (game < 0.55 || game > 0.75) { console.log("FAIL 玩家方胜率不在 55–75%"); process.exit(1); }
console.log("自对弈 " + N + " 场无死循环，胜率在休闲区间");
if (failures) { console.log("存在失败: " + failures); process.exit(1); }

// STRICT AIRPLANE TESTS
{
  const mk = (ranks) => ranks.map((r, i) => ({ id: i + 1, rank: r, suit: r >= 16 ? "joker" : ["spade","heart","club","diamond"][i % 4] }));
  const assertEq = (a, b, msg) => { if (a !== b) throw new Error(msg + ": got " + a + " expected " + b); };
  assertEq(R.classify(mk([3,3,3,4,4,4]))?.type, "plane", "pure plane");
  assertEq(R.classify(mk([3,3,3,4,4,4,5,6]))?.type, "plane1", "valid plane1");
  assertEq(R.classify(mk([3,3,3,4,4,4,5,5,6,6]))?.type, "plane2", "valid plane2");
  assertEq(R.classify(mk([3,3,3,4,4,4,16,17])), null, "plane1 with rocket must be rejected");
  assertEq(R.classify(mk([3,3,3,3,4,4,4,5])), null, "plane1 using 4th body card must be rejected");
  assertEq(R.classify(mk([3,3,3,4,4,4,5,5,5,5])), null, "plane2 with quad as 2 pairs must be rejected");
  assertEq(R.classify(mk([3,3,3,4,4,4,5,5,6,6,7,7])), null, "wrong wing count must be rejected");
  console.log("Strict airplane validation: PASS");
}
