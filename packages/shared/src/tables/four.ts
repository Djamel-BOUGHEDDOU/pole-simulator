import type { Rand } from '../sim/rng.ts';
import type { TableGame } from './table.ts';

/** Four in a row, best of three. Cells are counted from the top left, row by row. */
export const FOUR = { cols: 7, rows: 6, rounds: 3 } as const;
const { cols: W, rows: H } = FOUR;

export interface FourMove { col: number }
/** Everything is on the board, so everybody may see all of it. */
export interface FourState {
  /** -1: empty, else the seat. */ cells: number[];
  turn: number; /** Who began this round. */ first: number; round: number; wins: [number, number];
  /** The cell played last, -1 at the beginning. */ last: number;
  /** The four (or more) that won this round. */ line: number[];
  /** playing; or the round is over, won or full; or the whole match. */ phase: 'play' | 'round' | 'done';
  n: number;
}
export type FourView = FourState;

/** Every group of four cells. */
const LINES: number[][] = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const ex = x + 3 * dx, ey = y + 3 * dy;
  if (ex < W && ey < H && ey >= 0) LINES.push([0, 1, 2, 3].map(k => (y + k * dy) * W + x + k * dx));
}
const THROUGH = Array.from({ length: W * H }, (_, c) => LINES.filter(l => l.includes(c)));

/** Where a piece falls, or -1 when the column is full. */
export function fourDrop(cells: readonly number[], col: number): number {
  for (let y = H - 1; y >= 0; y--) if (cells[y * W + col] < 0) return y * W + col;
  return -1;
}
const won = (cells: readonly number[], c: number) => THROUGH[c].filter(l => l.every(i => cells[i] == cells[c]));
const view = (s: FourState): FourView => ({ ...s, cells: [...s.cells], wins: [...s.wins], line: [...s.line] });

const MIDDLE = [3, 2, 4, 1, 5, 0, 6];
function worth(cells: number[], me: number): number {
  let sum = 0;
  for (const l of LINES) {
    let a = 0, b = 0;
    for (const c of l) if (cells[c] == me) a++; else if (cells[c] >= 0) b++;
    if (!b) sum += [0, 1, 4, 12, 0][a]; else if (!a) sum -= [0, 1, 4, 12, 0][b];
  }
  return sum;
}
/** How good a cell just played is for the one who played it, some moves ahead. */
function look(cells: number[], c: number, depth: number, low: number, high: number): number {
  const me = cells[c], other = 1 - me;
  if (won(cells, c).length) return 1000 + depth;
  if (!depth) return worth(cells, me);
  let best = -Infinity; // of the other
  for (const col of MIDDLE) {
    const d = fourDrop(cells, col);
    if (d < 0) continue;
    cells[d] = other;
    best = Math.max(best, look(cells, d, depth - 1, -high, -Math.max(low, best)));
    cells[d] = -1;
    if (best >= high) break;
  }
  return best == -Infinity ? 0 : -best;
}
/** Looks three moves ahead. One time in seven it is distracted, plays quickly, and may miss three of the other in a row. */
function think(v: FourView, rand: Rand): FourMove {
  const cells = [...v.cells], depth = rand() < 0.14 ? 0 : 3;
  let col = -1, best = -Infinity;
  for (const x of MIDDLE) {
    const d = fourDrop(cells, x);
    if (d < 0) continue;
    cells[d] = v.turn;
    const p = look(cells, d, depth, -Infinity, Infinity) + rand() * (depth ? 5 : 30);
    cells[d] = -1;
    if (p > best) { best = p; col = x; }
  }
  return { col };
}

export const four: TableGame<FourState, FourMove, FourView> = {
  id: 'four', min: 2, max: 2, usual: 2, seconds: 25,
  start(_seats, rand) {
    const first = rand() < 0.5 ? 0 : 1;
    return { cells: Array(W * H).fill(-1), turn: first, first, round: 1, wins: [0, 0], last: -1, line: [], phase: 'play', n: 0 };
  },
  turns: s => (s.phase == 'play' ? [s.turn] : []),
  pause: s => (s.phase == 'round' ? 4 : 0),
  next(s) {
    if (s.phase != 'round') return;
    s.first = 1 - s.first;
    Object.assign(s, { cells: Array(W * H).fill(-1), turn: s.first, round: s.round + 1, last: -1, line: [], phase: 'play', n: s.n + 1 });
  },
  parse(m) {
    const c = typeof m == 'object' && m ? (m as Record<string, unknown>).col : null;
    return Number.isInteger(c) && (c as number) >= 0 && (c as number) < W ? { col: c as number } : null;
  },
  play(s, seat, m) {
    if (s.phase != 'play' || seat != s.turn) return false;
    const c = fourDrop(s.cells, m.col);
    if (c < 0) return false;
    s.cells[c] = seat; s.last = c; s.n++;
    s.line = [...new Set(won(s.cells, c).flat())];
    if (s.line.length) s.wins[seat]++;
    if (s.line.length || s.cells.every(x => x >= 0)) s.phase = s.round == FOUR.rounds || s.wins[seat] == 2 ? 'done' : 'round';
    else s.turn = 1 - seat;
    return true;
  },
  bot: (s, _seat, rand) => think(view(s), rand),
  view,
  /** Two rounds won, or more rounds than the other after three. Else a draw. */
  over: s => (s.phase == 'done' ? s.wins.map((w, i) => (w < s.wins[1 - i] ? 2 : 1)) : null),
};
