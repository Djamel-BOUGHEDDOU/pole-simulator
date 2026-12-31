import type { Rand } from '../sim/rng.ts';
import type { TableGame } from './table.ts';

/**
 * Ludo. The server throws the die as soon as a turn begins: the number is part of the state and everybody sees it, a move is only the choice of a piece.
 * When no piece can move, nobody is in `turns`: `pause` leaves time to read the die, then `next` goes on.
 *
 * Where a piece is, counted along its own way: -1 in the yard, 0 to 50 on the ring, 51 to 55 in its own lane, 56 home.
 */
/** win: how many pieces must be home. Four is the traditional match, and long; fewer makes it shorter. */
export const LUDO = { ring: 52, quarter: 13, lane: 51, home: 56, win: 4 } as const;
/** Squares of the ring where nobody is sent home: the four starts, and eight further. */
export const ludoSafe = (square: number) => square % LUDO.quarter == 0 || square % LUDO.quarter == 8;
/** Two people sit opposite each other. */
export const ludoCorner = (seat: number, seats: number) => (seats == 2 ? seat * 2 : seat);
/** The square of the ring, the same for everybody. -1: not on the ring. */
export const ludoSquare = (corner: number, p: number) => (p < 0 || p >= LUDO.lane ? -1 : (corner * LUDO.quarter + p) % LUDO.ring);

export interface LudoMove { piece: number }
export interface LudoEvent { seat: number; piece: number; from: number; to: number; /** Sent back to the yard: [seat, piece]. */ hit: [number, number][] }
/** Everything is on the board, so everybody may see all of it. */
export interface LudoState {
  /** For each seat, where its four pieces are. */ at: number[][];
  turn: number; roll: number; /** Sixes in a row, with this one. The third is lost. */ sixes: number;
  /** Grows with every throw. */ n: number;
  last: LudoEvent | null; done: boolean;
}
export interface LudoView extends LudoState { /** Pieces of the one whose turn it is that can move. */ can: number[] }

function movable(s: LudoState): number[] {
  if (s.done || s.sixes == 3) return [];
  return [0, 1, 2, 3].filter(i => { const p = s.at[s.turn][i]; return p < 0 ? s.roll == 6 : p + s.roll <= LUDO.home; });
}
/** Whom a piece would meet there, and send home. */
function meets(s: LudoState, seat: number, to: number): [number, number][] {
  const n = s.at.length, q = ludoSquare(ludoCorner(seat, n), to);
  if (q < 0 || ludoSafe(q)) return [];
  return s.at.flatMap((l, o) => (o == seat ? [] : l.flatMap((p, i): [number, number][] => (ludoSquare(ludoCorner(o, n), p) == q ? [[o, i]] : []))));
}
function toss(s: LudoState, rand: Rand) { s.roll = 1 + ((rand() * 6) | 0); s.sixes = s.roll == 6 ? s.sixes + 1 : 0; s.n++; }
function pass(s: LudoState, rand: Rand) { s.turn = (s.turn + 1) % s.at.length; s.sixes = 0; toss(s, rand); }

const view = (s: LudoState): LudoView => ({ ...s, at: s.at.map(l => [...l]), last: s.last && { ...s.last, hit: s.last.hit.map(([a, b]) => [a, b]) }, can: movable(s) });

/** How many pieces of others stand less than seven squares behind. */
function threats(v: LudoView, p: number): number {
  const n = v.at.length, q = ludoSquare(ludoCorner(v.turn, n), p);
  if (q < 0 || ludoSafe(q)) return 0;
  return v.at.reduce((sum, l, o) => sum + (o == v.turn ? 0 : l.filter(e => { const b = ludoSquare(ludoCorner(o, n), e), d = (q - b + LUDO.ring) % LUDO.ring; return b >= 0 && d > 0 && d < 7 && e + d < LUDO.lane; }).length), 0);
}
/** Hits, runs away and looks for safe squares. One time in eight it moves the first piece it touches. */
function think(v: LudoView, rand: Rand): LudoMove {
  if (rand() < 0.125) return { piece: v.can[(rand() * v.can.length) | 0] };
  let piece = v.can[0], best = -Infinity;
  for (const i of v.can) {
    const from = v.at[v.turn][i], to = from < 0 ? 0 : from + v.roll, q = ludoSquare(ludoCorner(v.turn, v.at.length), to);
    const p = meets(v, v.turn, to).reduce((sum, [o, k]) => sum + 30 + v.at[o][k], 0) + (to == LUDO.home ? 28 : 0) + (from < 0 ? 26 : 0) + (from < LUDO.lane && to >= LUDO.lane ? 14 : 0)
      + (q >= 0 && ludoSafe(q) ? 9 : 0) + threats(v, from) * (6 + from / 5) - threats(v, to) * (6 + to / 5) + to / 12 + rand() * 3;
    if (p > best) { best = p; piece = i; }
  }
  return { piece };
}

export const ludo: TableGame<LudoState, LudoMove, LudoView> = {
  id: 'ludo', min: 2, max: 4, usual: 4, seconds: 15,
  start(seats, rand) {
    const s: LudoState = { at: Array.from({ length: seats }, () => [-1, -1, -1, -1]), turn: (rand() * seats) | 0, roll: 0, sixes: 0, n: 0, last: null, done: false };
    toss(s, rand);
    return s;
  },
  turns: s => (movable(s).length ? [s.turn] : []),
  pause: s => (s.done || movable(s).length ? 0 : 1.6),
  next(s, rand) { if (!s.done && !movable(s).length) pass(s, rand); },
  parse(m) {
    const p = typeof m == 'object' && m ? (m as Record<string, unknown>).piece : null;
    return p === 0 || p === 1 || p === 2 || p === 3 ? { piece: p } : null;
  },
  play(s, seat, m, rand) {
    if (seat != s.turn || !movable(s).includes(m.piece)) return false;
    const mine = s.at[seat], from = mine[m.piece], to = from < 0 ? 0 : from + s.roll, hit = meets(s, seat, to);
    mine[m.piece] = to;
    for (const [o, i] of hit) s.at[o][i] = -1;
    s.last = { seat, piece: m.piece, from, to, hit };
    if (mine.filter(p => p == LUDO.home).length >= LUDO.win) { s.done = true; s.n++; } else if (s.roll == 6) toss(s, rand); else pass(s, rand);
    return true;
  },
  bot: (s, _seat, rand) => think(view(s), rand),
  view,
  /** It ends with the first person who has all four home. The others are placed by how far they came. */
  over(s) {
    if (!s.done) return null;
    const far = s.at.map(l => l.reduce((a, p) => a + p + 1, 0));
    return far.map(f => 1 + far.filter(o => o > f).length);
  },
};
