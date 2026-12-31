import type { Rand } from '../sim/rng.ts';
import type { TableGame } from './table.ts';

/**
 * Last Card: be the first without cards. Our own deck with the common rules of shedding games.
 *
 * MOVES OUT OF TURN. `turns` names only the one person everybody waits for: the clock and the computer follow it.
 * Two moves are also allowed for people who are not in `turns`: `call` ("Last card!") and `catch` (somebody forgot to call).
 * So whoever runs the table must give every move to `play`, which is the only judge, and never refuse one because its seat is not in `turns`.
 * - These two moves never change whose turn it is, so they should not restart the clock. If they do, nobody can use it to gain time:
 *   each works once for each forgotten call.
 * - `call`: with two cards left, in your turn, before you play; or right after, as long as nobody caught you.
 * - `catch`: from the moment somebody has one card and did not call, until the next person has moved. The person caught takes two.
 * - The computer calls and catches in its own turn, as a move before its real one, and stays in `turns`.
 */
export const LASTCARD_KINDS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'back', 'two', 'choose', 'four'] as const;
export type LastcardKind = (typeof LASTCARD_KINDS)[number];
/** colour: 0 to 3, or -1 for the cards that choose one. */
export interface LastcardFace { colour: number; kind: LastcardKind }

const HAND = 7, DECK = 104;
/** What is printed on a card. Four colours, every number and every action twice, four of each card that chooses. Larger numbers: the second deck. */
export function lastcardFace(card: number): LastcardFace {
  const i = card % DECK;
  return i < 96 ? { colour: (i / 24) | 0, kind: LASTCARD_KINDS[(i % 24) >> 1] } : { colour: -1, kind: i < 100 ? 'choose' : 'four' };
}
export type LastcardMove = { t: 'play'; card: number; colour?: number } | { t: 'take' } | { t: 'keep' } | { t: 'call' } | { t: 'catch'; who: number };
/** The last thing that happened, as everybody at the table saw it. to: who had to take `n` cards or lost the turn. */
export interface LastcardEvent { t: 'start' | LastcardMove['t']; seat: number; card?: number; to?: number; n?: number }

export interface LastcardState {
  hands: number[][]; pile: number[]; /** The last one is on top. */ heap: number[];
  colour: number; turn: number; dir: 1 | -1;
  /** The card just taken, which may still be played. -1: none. */ drew: number;
  called: boolean[]; /** Who forgot to call and can be caught. -1: nobody. */ open: number;
  /** Turns in a row in which there was nothing left to take. */ dry: number;
  n: number; last: LastcardEvent; done: boolean;
}
export interface LastcardView {
  hand: number[]; /** Cards of the hand that may be played now. */ can: number[]; drew: number;
  counts: number[]; called: boolean[]; open: number;
  top: number; colour: number; turn: number; next: number; dir: 1 | -1; pile: number;
  /** Grows with every move: the same number means nothing new. */ n: number;
  last: LastcardEvent; done: boolean;
}

const shuffle = (l: number[], rand: Rand) => { for (let i = l.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
const after = (s: LastcardState, steps: number) => { const n = s.hands.length; return (((s.turn + s.dir * steps) % n) + n) % n; };
const fits = (s: LastcardState, card: number) => { const f = lastcardFace(card); return f.colour < 0 || f.colour == s.colour || f.kind == lastcardFace(s.heap[s.heap.length - 1]).kind; };
const playable = (s: LastcardState, seat: number) => (s.done || s.turn != seat ? [] : s.hands[seat].filter(c => (s.drew < 0 || c == s.drew) && fits(s, c)));

/** Gives cards from the pile. Fewer when even the played cards are used up. */
function give(s: LastcardState, seat: number, n: number, rand: Rand): number[] {
  const got: number[] = [];
  while (got.length < n) {
    if (!s.pile.length) s.pile = shuffle(s.heap.splice(0, s.heap.length - 1), rand);
    if (!s.pile.length) break;
    got.push(s.pile.pop()!);
  }
  if (got.length) { s.hands[seat].push(...got); s.called[seat] = false; }
  return got;
}
function pass(s: LastcardState, steps = 1) { s.turn = after(s, steps); s.drew = -1; }

function view(s: LastcardState, seat: number | null): LastcardView {
  return {
    hand: seat == null ? [] : [...s.hands[seat]], can: seat == null ? [] : playable(s, seat), drew: seat != null && seat == s.turn ? s.drew : -1,
    counts: s.hands.map(h => h.length), called: [...s.called], open: s.open,
    top: s.heap[s.heap.length - 1], colour: s.colour, turn: s.turn, next: after(s, 1), dir: s.dir, pile: s.pile.length, n: s.n, last: { ...s.last }, done: s.done,
  };
}

/** Sees only its own hand. Forgets to call one time in seven, misses half of the others, and sometimes just plays any card. */
function think(v: LastcardView, seat: number, rand: Rand): LastcardMove {
  if (v.open >= 0 && v.open != seat && rand() < 0.5) return { t: 'catch', who: v.open };
  if (!v.can.length) return v.drew >= 0 ? { t: 'keep' } : { t: 'take' };
  if (v.hand.length == 2 && !v.called[seat] && rand() < 0.86) return { t: 'call' };
  const faces = v.hand.map(lastcardFace), have = [0, 1, 2, 3].map(c => faces.filter(f => f.colour == c).length), careless = rand() < 0.1, danger = v.counts[v.next] <= 2;
  let card = v.can[0], best = -Infinity;
  for (const c of v.can) {
    const f = lastcardFace(c), hurts = f.kind == 'two' || f.kind == 'four' || f.kind == 'skip' || f.kind == 'back';
    const p = careless ? rand() : (f.colour < 0 ? (v.hand.length > 3 ? -4 : -1) : have[f.colour] * 0.5) + (hurts ? (danger ? 6 : 0.6) : 0) + rand();
    if (p > best) { best = p; card = c; }
  }
  if (lastcardFace(card).colour >= 0) return { t: 'play', card };
  const most = Math.max(...have), good = [0, 1, 2, 3].filter(c => have[c] == most);
  return { t: 'play', card, colour: good[(rand() * good.length) | 0] };
}

const int = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < max;

export const lastcard: TableGame<LastcardState, LastcardMove, LastcardView> = {
  id: 'lastcard', min: 2, max: 10, usual: 4, seconds: 20,
  start(seats, rand) {
    // one deck would leave ten people with a pile of thirty cards
    const pile = shuffle([...Array(seats > 5 ? DECK * 2 : DECK).keys()], rand), hands = Array.from({ length: seats }, () => pile.splice(-HAND));
    const first = pile.splice(pile.findIndex(c => lastcardFace(c).kind.length == 1), 1)[0], turn = (rand() * seats) | 0;
    return { hands, pile, heap: [first], colour: lastcardFace(first).colour, turn, dir: 1, drew: -1, called: hands.map(() => false), open: -1, dry: 0, n: 0, last: { t: 'start', seat: turn }, done: false };
  },
  turns: s => (s.done ? [] : [s.turn]),
  parse(m) {
    if (typeof m != 'object' || !m || Array.isArray(m)) return null;
    const o = m as Record<string, unknown>;
    switch (o.t) {
      case 'take': case 'keep': case 'call': return { t: o.t };
      case 'catch': return int(o.who, 10) ? { t: 'catch', who: o.who } : null;
      case 'play':
        if (!int(o.card, DECK * 2)) return null;
        return o.colour === undefined ? { t: 'play', card: o.card } : int(o.colour, 4) ? { t: 'play', card: o.card, colour: o.colour } : null;
      default: return null;
    }
  },
  play(s, seat, m, rand) {
    const hand = s.hands[seat];
    if (s.done || !hand) return false;
    if (m.t == 'catch') {
      if (m.who == seat || s.open < 0 || s.open != m.who) return false;
      s.open = -1;
      s.last = { t: 'catch', seat, to: m.who, n: give(s, m.who, 2, rand).length };
    } else if (m.t == 'call') {
      if (s.called[seat] || !(s.open == seat || (hand.length == 2 && playable(s, seat).length))) return false;
      s.called[seat] = true;
      if (s.open == seat) s.open = -1;
      s.last = { t: 'call', seat };
    } else {
      if (s.turn != seat) return false;
      if (m.t == 'take') {
        if (s.drew >= 0) return false;
        s.open = -1;
        const [c] = give(s, seat, 1, rand);
        s.last = { t: 'take', seat, n: c == null ? 0 : 1 };
        if (c != null && fits(s, c)) s.drew = c;
        else { pass(s); if (c != null) s.dry = 0; else if (++s.dry >= s.hands.length) s.done = true; } // nobody can do anything any more
      } else if (m.t == 'keep') {
        if (s.drew < 0) return false;
        s.open = -1; s.called[seat] = false;
        s.last = { t: 'keep', seat };
        pass(s);
      } else {
        const f = lastcardFace(m.card);
        if (!playable(s, seat).includes(m.card) || f.colour < 0 != (m.colour != null)) return false;
        hand.splice(hand.indexOf(m.card), 1);
        s.heap.push(m.card);
        s.colour = m.colour ?? f.colour; s.dry = 0;
        s.open = hand.length == 1 && !s.called[seat] ? seat : -1;
        s.last = { t: 'play', seat, card: m.card };
        if (f.kind == 'back') s.dir = s.dir == 1 ? -1 : 1;
        const lost = f.kind == 'skip' || f.kind == 'two' || f.kind == 'four' || (f.kind == 'back' && s.hands.length == 2);
        if (lost) {
          s.last.to = after(s, 1);
          if (f.kind == 'two' || f.kind == 'four') s.last.n = give(s, s.last.to, f.kind == 'two' ? 2 : 4, rand).length;
        }
        if (hand.length) pass(s, lost ? 2 : 1); else s.done = true;
      }
    }
    s.n++;
    return true;
  },
  bot: (s, seat, rand) => think(view(s, seat), seat, rand),
  view,
  over: s => (s.done ? s.hands.map(h => 1 + s.hands.filter(o => o.length < h.length).length) : null),
};
