import type { Body, Solid } from './world.ts';

/** Two straight rows of benches on the central square, one on each side of the rectangle with the palm trees, facing each other. Units. */
export interface Spot { x: number; z: number; ry: number }
/** Length and depth of a bench. */
export const BENCH = { w: 4.2, d: 1.1 };
/** From the middle of one bench to the next: 3 units free in between. */
const APART = BENCH.w + 3, MIDDLE = -20, PEOPLE = 3, ELBOWS = 1.3;
/** The second row stands between the palm trees and the Loup-Garou circle. */
const ROWS = [{ z: -86.4, ry: 0 }, { z: -62.5, ry: Math.PI }];
export const BENCHES: readonly Spot[] = ROWS.flatMap(r => [-1, 0, 1].map(i => ({ x: MIDDLE + i * APART, ...r })));
/** Where people sit, three on each bench. */
export const BENCH_SPOTS: readonly Spot[] = BENCHES.flatMap(b => Array.from({ length: PEOPLE }, (_, i) => ({ ...b, x: b.x + (i - (PEOPLE - 1) / 2) * ELBOWS })));
export const BENCH_REACH = 1.9;
const FRONT = 1.2;

export const benchSolids = (): Solid[] => BENCHES.map(({ x, z }) => ({ low: 1, x, z, w: BENCH.w, d: BENCH.d, x0: x - BENCH.w / 2, x1: x + BENCH.w / 2, z0: z - BENCH.d / 2, z1: z + BENCH.d / 2 }));

/** The nearest place in reach where nobody sits, -1 for none. */
export function freeSpot(b: Body, taken: Iterable<number>, reach = BENCH_REACH): number {
  const no = new Set(taken);
  let best = -1, near = reach;
  BENCH_SPOTS.forEach((c, i) => { const d = Math.hypot(c.x - b.x, c.z - b.z); if (d < near && !no.has(i)) { near = d; best = i; } });
  return best;
}

/** Where you stand after getting up. */
export const beforeBench = (c: Spot): Spot => ({ x: c.x + Math.sin(c.ry) * FRONT, z: c.z + Math.cos(c.ry) * FRONT, ry: c.ry });
