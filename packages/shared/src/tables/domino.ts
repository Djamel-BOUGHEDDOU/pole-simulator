import type { Rand } from '../sim/rng.ts';
import type { TableGame } from './table.ts';

/** A tile is one number: 25 is the tile 2-5, the smaller half first. In the chain it is written as it lies: 52 when the 5 comes first. */
export type Tile = number;
export type DominoMove = ['play', Tile, 0 | 1] | ['draw'] | ['pass'];
/** The end of a round. winner -1: blocked, and nobody has the fewest points alone. */
export interface DominoResult { kind: 'out' | 'blocked'; winner: number; points: number; hands: Tile[][] }
/** What somebody did last. n: how many tiles were drawn one after the other. */
export interface DominoLast { seat: number; what: 'play' | 'draw' | 'pass'; n: number }
interface State {
  hands: Tile[][]; pile: Tile[]; chain: Tile[];
  /** How many tiles lie before the first one played. */
  before: number;
  turn: number; round: number; scores: number[];
  /** The first round: this tile has to be played first. */
  opener: Tile | null;
  last: DominoLast | null; result: DominoResult | null;
}
export interface DominoView {
  hand: Tile[] | null; counts: number[]; pile: number; chain: Tile[]; before: number; turn: number; round: number; scores: number[]; goal: number; last: DominoLast | null;
  /** After a round everybody shows their tiles. */
  result: DominoResult | null;
  /** Only for the one whose turn it is: the tiles that fit, and where. sides 1: at the start, 2: at the end, 3: both. */
  can: { tile: Tile; sides: number }[];
  /** Nothing fits: draw, or pass. */
  must: 'draw' | 'pass' | null;
}

export const DOMINO_GOAL = 50, DOMINO_HAND = 7;
const SHOW = 8;
export const halves = (t: Tile): [number, number] => [(t / 10) | 0, t % 10];
export const pips = (t: Tile) => ((t / 10) | 0) + (t % 10);
export const pipsOf = (hand: readonly Tile[]) => hand.reduce((n, t) => n + pips(t), 0);
const DOUBLE_SIX: readonly Tile[] = Array.from({ length: 7 }, (_, b) => Array.from({ length: b + 1 }, (_, a) => a * 10 + b)).flat();
const isDouble = (t: Tile) => t % 11 == 0;
const turned = (t: Tile) => (t % 10) * 10 + ((t / 10) | 0);

/** Where this tile fits. */
function sides(chain: readonly Tile[], opener: Tile | null, t: Tile): number {
  if (!chain.length) return opener == null || opener == t ? 2 : 0;
  const [a, b] = halves(t), start = halves(chain[0])[0], end = halves(chain.at(-1)!)[1];
  return (a == start || b == start ? 1 : 0) + (a == end || b == end ? 2 : 0);
}
const fits = (s: State, t: Tile) => sides(s.chain, s.opener, t);
const stuck = (s: State, seat: number) => !s.hands[seat].some(t => fits(s, t));

function deal(s: State, rand: Rand) {
  const d = [...DOUBLE_SIX];
  for (let i = d.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  s.hands = s.scores.map((_, i) => d.slice(i * DOMINO_HAND, (i + 1) * DOMINO_HAND).sort((a, b) => a - b));
  s.pile = d.slice(s.scores.length * DOMINO_HAND);
  s.chain = []; s.before = 0; s.opener = null; s.last = null; s.result = null;
}

function finish(s: State, kind: DominoResult['kind'], out: number) {
  const left = s.hands.map(pipsOf), few = Math.min(...left), best = kind == 'out' ? [out] : left.flatMap((n, i) => (n == few ? [i] : []));
  // the winner gets the points of everybody else
  const winner = best.length == 1 ? best[0] : -1, points = winner < 0 ? 0 : left.reduce((n, p) => n + p, 0) - left[winner];
  if (winner >= 0) { s.scores[winner] += points; s.turn = winner; }
  s.result = { kind, winner, points, hands: s.hands.map(h => [...h]) };
}
/** Nobody can play any more, and there is nothing left to draw. */
const blocked = (s: State) => !s.pile.length && s.hands.every((_, i) => stuck(s, i));

function view(s: State, seat: number | null): DominoView {
  const mine = seat != null && s.turn == seat && !s.result, hand = seat == null ? null : s.hands[seat];
  const can = mine ? hand!.map(tile => ({ tile, sides: fits(s, tile) })).filter(c => c.sides) : [];
  return {
    hand, counts: s.hands.map(h => h.length), pile: s.pile.length, chain: s.chain, before: s.before, turn: s.turn, round: s.round, scores: s.scores, goal: DOMINO_GOAL, last: s.last, result: s.result,
    can, must: !mine || can.length ? null : s.pile.length ? 'draw' : 'pass',
  };
}

export const domino: TableGame<State, DominoMove, DominoView> = {
  id: 'domino', min: 2, max: 4, usual: 4, seconds: 25,
  start(seats, rand) {
    const s: State = { hands: [], pile: [], chain: [], before: 0, turn: 0, round: 1, scores: Array(seats).fill(0), opener: null, last: null, result: null };
    deal(s, rand);
    // the highest double begins, or the heaviest tile when nobody has a double
    const worth = (t: Tile) => (isDouble(t) ? 100 : 0) + pips(t) + (t % 10) / 100, first = s.hands.flat().reduce((a, b) => (worth(b) > worth(a) ? b : a));
    s.opener = first;
    s.turn = s.hands.findIndex(h => h.includes(first));
    return s;
  },
  turns: s => (s.result ? [] : [s.turn]),
  pause: s => (s.result ? SHOW : 0),
  next(s, rand) { if (!s.result) return; deal(s, rand); s.round++; }, // whoever won begins, with any tile
  parse(m) {
    if (!Array.isArray(m)) return null;
    if (m.length == 1 && (m[0] == 'draw' || m[0] == 'pass')) return [m[0]];
    return m.length == 3 && m[0] == 'play' && DOUBLE_SIX.includes(m[1]) && (m[2] === 0 || m[2] === 1) ? ['play', m[1], m[2]] : null;
  },
  play(s, seat, m) {
    if (s.result || seat != s.turn) return false;
    const hand = s.hands[seat], n = s.hands.length;
    if (m[0] == 'play') {
      const at = hand.indexOf(m[1]), where = at < 0 ? 0 : fits(s, m[1]);
      if (!(where & (m[2] ? 2 : 1))) return false;
      hand.splice(at, 1);
      const [a] = halves(m[1]);
      if (m[2]) s.chain.push(s.chain.length && halves(s.chain.at(-1)!)[1] != a ? turned(m[1]) : m[1]);
      else { s.chain.unshift(halves(s.chain[0])[0] == a ? turned(m[1]) : m[1]); s.before++; }
      s.opener = null;
      s.last = { seat, what: 'play', n: 1 };
      if (!hand.length) finish(s, 'out', seat);
    } else {
      if (!stuck(s, seat) || !s.pile.length != (m[0] == 'pass')) return false;
      if (m[0] == 'draw') {
        hand.push(s.pile.pop()!);
        s.last = { seat, what: 'draw', n: s.last?.seat == seat && s.last.what == 'draw' ? s.last.n + 1 : 1 };
        if (blocked(s)) finish(s, 'blocked', -1);
        return true; // the same player goes on
      }
      s.last = { seat, what: 'pass', n: 1 };
    }
    if (!s.result && blocked(s)) finish(s, 'blocked', -1);
    if (!s.result) s.turn = (seat + 1) % n;
    return true;
  },
  bot(s, seat, rand) {
    const v = view(s, seat);
    if (v.must) return [v.must];
    // get rid of doubles and heavy tiles, and keep an end that the other tiles fit
    let best: DominoMove = ['pass'], top = -1;
    for (const c of v.can) for (const side of [0, 1] as const) if (c.sides & (side ? 2 : 1)) {
      const [a, b] = halves(c.tile), end = !v.chain.length ? b : side ? halves(v.chain.at(-1)!)[1] : halves(v.chain[0])[0], open = a == end ? b : a;
      const worth = pips(c.tile) * 0.3 + (a == b ? 3 : 0) + 1.5 * v.hand!.filter(t => t != c.tile && halves(t).includes(open)).length + rand() * 2;
      if (worth > top) { top = worth; best = ['play', c.tile, side]; }
    }
    return best;
  },
  view,
  over: s => (s.result && Math.max(...s.scores) >= DOMINO_GOAL ? s.scores.map(n => 1 + s.scores.filter(o => o > n).length) : null),
};
