import type { Rand } from '../sim/rng.ts';
import type { TableGame } from './table.ts';

/**
 * Ronda, the fishing game of the Maghreb, with the 40 Spanish cards. Rules after pagat.com/fishing/ronda.html. Every town has its own; this is ours:
 * - 2 or 3 play alone, 4 play in two teams, partners opposite each other (seats 0 and 2 against 1 and 3).
 * - Four different cards on the table, never four in a row. Three cards each, again and again until the pack is empty. The dealer plays last.
 * - The same number takes the card and all that follow without a gap. 7 is followed by 10. Taking is not a choice.
 * - Ronda, two equal cards in the hand: 1 point. Tringla, three equal: 5 points. The game announces them itself: nobody can forget or lie.
 *   Best announcement takes the points of all of them: tringla before ronda, then the higher number. Equal ones share, halves are lost.
 *   When only one side announces it is paid at once, otherwise when the three cards are played.
 * - Take the card that was laid just before you: 1 point (wahed). The next one has it too: 5 points and all those cards (khamsa). And the fourth: 10 (achra).
 *   Not across two deals.
 * - Missa, an empty table after taking: 1 point more. Not with the very last card of the pack.
 * - The cards left at the end go to whoever took last. Then 1 point for every card above 20, or above 13 when three play.
 * - RONDA_TARGET points win, at once. At home it is often 41; 21 is the common short game, and about 110 cards played here, twice that for 41.
 * Left out: penalties for the last card of the dealer, challenges, four cards in the first deal.
 */
export const RONDA_TARGET = 21;

/** A card is 0 to 39: suit * 10 + rank. Rank 0 to 9 is written 1 2 3 4 5 6 7 10 11 12. */
export type RondaCard = number;
export const RONDA_SUITS = ['coins', 'cups', 'swords', 'clubs'] as const;
export const rondaRank = (c: RondaCard) => c % 10;
export const rondaNumber = (rank: number) => (rank < 7 ? rank + 1 : rank + 3);

/** play: cards in the hands. deal: three cards are over, new ones come. count: the pack is over, the cards are counted. */
export type RondaPhase = 'play' | 'deal' | 'count' | 'end';
/** What the last card did. took: cards of the table. n: 1 laid down, 0 took an ordinary card, 2 wahed, 3 khamsa, 4 achra. id: a new number each time. */
export interface RondaPlay { id: number; seat: number; card: RondaCard; took: RondaCard[]; n: number; points: number; missa: boolean }
export interface RondaCount { cards: number[]; add: number[]; /** Cards that were left on the table, and the side that got them. */ rest: number; to: number }
interface Call { seat: number; kind: 'ronda' | 'tringla'; rank: number }

export interface RondaState {
  seats: number; dealer: number; turn: number; phase: RondaPhase; round: number;
  deck: RondaCard[]; hands: RondaCard[][]; table: RondaCard[];
  /** One for each side: cards taken in this pack, and points. */
  cards: number[]; scores: number[];
  taker: number; calls: Call[]; paid: number[] | null;
  /** The card that the next one can take back. cards: how many move with it, side: who has them now. */
  hot: { rank: number; n: number; cards: number; side: number } | null;
  last: RondaPlay | null; count: RondaCount | null;
}
export interface RondaMove { card: RondaCard }
export interface RondaView {
  phase: RondaPhase; round: number; turn: number; dealer: number; target: number;
  table: RondaCard[]; hand: RondaCard[] | null; left: number[]; deck: number;
  /** side[seat]: index in cards and scores. */
  side: number[]; cards: number[]; scores: number[];
  /** The rank is a secret until the three cards are played. paid: points for each side, null while nobody knows who has the best. */
  calls: { seat: number; kind: 'ronda' | 'tringla'; rank?: number }[]; paid: number[] | null;
  hot: { rank: number; n: number } | null;
  last: RondaPlay | null; count: RondaCount | null;
}

const sideOf = (seats: number, seat: number) => (seats == 4 ? seat % 2 : seat);
const CHAIN = [0, 0, 1, 5, 10];

/** The cards of the table that this card takes, lowest first. */
export function rondaTakes(table: RondaCard[], card: RondaCard): RondaCard[] {
  const out: RondaCard[] = [];
  for (let r = rondaRank(card); r < 10; r++) {
    const c = table.find(t => rondaRank(t) == r);
    if (c === undefined) break;
    out.push(c);
  }
  return out;
}

function deal(s: RondaState) {
  for (let i = 0; i < s.seats; i++) s.hands[i] = s.deck.splice(-3);
  s.phase = 'play'; s.turn = (s.dealer + 1) % s.seats; s.hot = null; s.calls = []; s.paid = null;
  for (let i = 1; i <= s.seats; i++) {
    const seat = (s.dealer + i) % s.seats, r = s.hands[seat].map(rondaRank), rank = r.find((x, k) => r.indexOf(x) != k);
    if (rank !== undefined) s.calls.push({ seat, rank, kind: r.every(x => x == rank) ? 'tringla' : 'ronda' });
  }
  if (new Set(s.calls.map(c => sideOf(s.seats, c.seat))).size == 1) payCalls(s);
}

function payCalls(s: RondaState) {
  const worth = (c: Call) => c.rank + (c.kind == 'tringla' ? 100 : 0), best = Math.max(...s.calls.map(worth));
  const sides = [...new Set(s.calls.filter(c => worth(c) == best).map(c => sideOf(s.seats, c.seat)))];
  const each = Math.floor(s.calls.reduce((n, c) => n + (c.kind == 'tringla' ? 5 : 1), 0) / sides.length);
  s.paid = s.scores.map((_, i) => (sides.includes(i) ? each : 0));
  s.paid.forEach((p, i) => { s.scores[i] += p; });
  if (won(s)) s.phase = 'end';
}

function pack(s: RondaState, rand: Rand) {
  const d = Array.from({ length: 40 }, (_, i) => i);
  for (let i = 39; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); [d[i], d[k]] = [d[k], d[i]]; }
  s.table = []; s.cards = s.scores.map(() => 0); s.taker = -1; s.last = null; s.count = null; s.round++;
  while (s.table.length < 4) {
    const c = d.pop()!, r = [...s.table, c].map(rondaRank);
    if (new Set(r).size < r.length || (r.length == 4 && Math.max(...r) - Math.min(...r) == 3)) d.splice(Math.floor(rand() * d.length), 0, c);
    else s.table.push(c);
  }
  s.deck = d;
  deal(s);
}

const won = (s: RondaState) => s.scores.some(p => p >= RONDA_TARGET);

function count(s: RondaState) {
  const rest = s.table.length, over = s.seats == 3 ? 13 : 20;
  if (s.taker >= 0) s.cards[s.taker] += rest;
  s.table = [];
  const add = s.cards.map(n => Math.max(0, n - over));
  add.forEach((p, i) => { s.scores[i] += p; });
  s.count = { cards: [...s.cards], add, rest, to: s.taker };
  s.phase = 'count';
}

export const ronda: TableGame<RondaState, RondaMove, RondaView> = {
  id: 'ronda', min: 2, max: 4, usual: 2, seconds: 20,
  start(seats, rand) {
    const s: RondaState = { seats, dealer: Math.floor(rand() * seats), turn: 0, phase: 'play', round: 0, deck: [], hands: [], table: [], cards: [], scores: Array(seats == 4 ? 2 : seats).fill(0), taker: -1, calls: [], paid: null, hot: null, last: null, count: null };
    pack(s, rand);
    return s;
  },
  turns: s => (s.phase == 'play' ? [s.turn] : []),
  pause: s => (s.phase == 'count' ? 8 : s.phase == 'deal' ? (s.calls.length ? 4 : 2) : 0),
  next(s, rand) {
    if (s.phase == 'deal') deal(s);
    else if (s.phase == 'count') {
      if (won(s)) s.phase = 'end';
      else { s.dealer = (s.dealer + 1) % s.seats; pack(s, rand); }
    }
  },
  parse(m) {
    const card = m && typeof m == 'object' ? (m as { card?: unknown }).card : null;
    return typeof card == 'number' && Number.isInteger(card) && card >= 0 && card < 40 ? { card } : null;
  },
  play(s, seat, { card }) {
    if (s.phase != 'play' || seat != s.turn || !s.hands[seat].includes(card)) return false;
    const rank = rondaRank(card), side = sideOf(s.seats, seat), took = rondaTakes(s.table, card), hot = s.hot?.rank == rank ? s.hot : null;
    s.hands[seat] = s.hands[seat].filter(c => c != card);
    const final = !s.deck.length && s.hands.every(h => !h.length);
    let n = 1, points = 0, missa = false;
    if (took.length || (hot && hot.n > 1)) {
      n = hot ? hot.n + 1 : 0;
      if (hot && hot.n > 1) s.cards[hot.side] -= hot.cards;
      const cards = 1 + took.length + (hot?.cards ?? 0);
      s.cards[side] += cards; s.taker = side;
      s.table = s.table.filter(c => !took.includes(c));
      missa = !s.table.length && !final;
      points = CHAIN[n] + (missa ? 1 : 0);
      s.hot = n ? { rank, n, cards, side } : null;
    } else { s.table.push(card); s.hot = { rank, n: 1, cards: 0, side }; }
    s.scores[side] += points;
    s.last = { id: (s.last?.id ?? 0) + 1, seat, card, took, n, points, missa };
    if (won(s)) { s.phase = 'end'; return true; }
    s.turn = (seat + 1) % s.seats;
    if (s.hands.every(h => !h.length)) {
      s.hot = null;
      if (s.calls.length && !s.paid) { payCalls(s); if (won(s)) return true; }
      if (final) count(s); else s.phase = 'deal';
    }
    return true;
  },
  bot(s, seat, rand) {
    const v = ronda.view(s, seat), hand = v.hand!;
    if (rand() < 0.12) return { card: hand[Math.floor(rand() * hand.length)] };
    const worth = (card: RondaCard) => {
      const r = rondaRank(card), took = rondaTakes(v.table, card), chain = v.hot?.rank == r ? CHAIN[v.hot.n + 1] : 0;
      if (took.length || chain > 1) return took.length + 1 + chain * 2 + (took.length == v.table.length ? 3 : 0);
      const near = v.table.some(t => Math.abs(rondaRank(t) - r) == 1), pair = hand.some(c => c != card && rondaRank(c) == r);
      // Laid down: a pair waits to take back what the next one takes. One card alone on the table is a missa for somebody.
      return (pair ? 1 : 0) - (near ? 0.8 : 0) - (v.table.length ? 0 : 1);
    };
    let best = hand[0], top = -Infinity;
    for (const c of hand) { const w = worth(c) + rand() * 0.9; if (w > top) { top = w; best = c; } }
    return { card: best };
  },
  view(s, seat) {
    const open = s.phase != 'play';
    return {
      phase: s.phase, round: s.round, turn: s.turn, dealer: s.dealer, target: RONDA_TARGET,
      table: [...s.table], hand: seat === null ? null : [...s.hands[seat]], left: s.hands.map(h => h.length), deck: s.deck.length,
      side: s.hands.map((_, i) => sideOf(s.seats, i)), cards: [...s.cards], scores: [...s.scores],
      calls: s.calls.map(c => (open && !s.hands[c.seat].length ? { ...c } : { seat: c.seat, kind: c.kind })), paid: s.paid && [...s.paid],
      hot: s.hot && { rank: s.hot.rank, n: s.hot.n },
      last: s.last && { ...s.last, took: [...s.last.took] }, count: s.count && { ...s.count, cards: [...s.count.cards], add: [...s.count.add] },
    };
  },
  over: s => (s.phase == 'end' ? s.hands.map((_, i) => 1 + s.hands.filter((__, k) => (s.seats < 4 || k < 2) && s.scores[sideOf(s.seats, k)] > s.scores[sideOf(s.seats, i)]).length) : null),
};
