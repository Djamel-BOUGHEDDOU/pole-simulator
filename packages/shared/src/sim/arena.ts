import type { Pt } from './geom.ts';
import type { Grid, Solid } from './world.ts';

/* The arena: the only place where players can hit each other. It is invented, it does not exist on the real campus.
 * It stands in a clearing between the trees in the north, next to the wide road. Units: 1 = 2 m. */
export const ARENA = {
  x: 4, z: -158.5,
  /** Whoever is inside this circle takes part. */
  r: 9,
  /** The height of the floor. */
  y: 2.8,
  /** The gate, towards the road, and half of its width. */
  gate: { x: 3, z: -167.8, half: 3.3 },
  /** The board with the best of the week, beside the gate. half: half of its width. */
  board: { x: 9, z: -167.9, half: 1.9 },
} as const;
export const inArena = (p: { x: number; z: number }) => Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.r;
/** The edge holds whoever is pushed, like the ropes of a ring. Out one walks. */
export function ropes(p: { x: number; z: number }) {
  const dx = p.x - ARENA.x, dz = p.z - ARENA.z, d = Math.hypot(dx, dz), most = ARENA.r - 0.6;
  if (d > most) { p.x = ARENA.x + dx / d * most; p.z = ARENA.z + dz / d * most; }
}
/** While a fight is on the ring belongs to the fighters: whoever only watches stays outside. */
export function keepOut(p: { x: number; z: number }) {
  const dx = p.x - ARENA.x, dz = p.z - ARENA.z, d = Math.hypot(dx, dz), least = ARENA.r + 0.5;
  if (d < least) { p.x = ARENA.x + (d ? dx / d : 0) * least; p.z = ARENA.z + (d ? dz / d : -1) * least; }
}
/** Seconds on the floor after a knock-out in the ring. No ambulance comes: people get up by themselves. */
export const COUNT_OUT = 3;

/** Three stands, each with three rows. at: the middle of the stand, 0 = east, a quarter turn = south. Every row takes one jump. */
export const STANDS = { at: [0, Math.PI / 2, Math.PI], wide: 0.56, from: 10.1, row: 0.8, step: 0.62, rows: 3 } as const;
export const MASTS: readonly Pt[] = [0.25, 0.75, 1.25, 1.75].map(a => [ARENA.x + Math.cos(a * Math.PI) * 10.7, ARENA.z + Math.sin(a * Math.PI) * 10.7]);

/** One row of a stand, seen from above: from its front to the back of the stand. */
export function rowShape(at: number, row: number, n = 8): Pt[] {
  const r0 = STANDS.from + row * STANDS.row, r1 = STANDS.from + STANDS.rows * STANDS.row, p: Pt[] = [];
  const point = (r: number, i: number): Pt => { const a = at + (i / n - 0.5) * 2 * STANDS.wide; return [ARENA.x + Math.cos(a) * r, ARENA.z + Math.sin(a) * r]; };
  for (let i = 0; i <= n; i++) p.push(point(r0, i));
  for (let i = n; i >= 0; i--) p.push(point(r1, i));
  return p;
}
const around = (p: Pt[], hop?: number): Solid => ({ p, ...(hop && { hop }), x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) });
const post = (x: number, z: number, h = 0.3) => around([[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]]);
export const arenaSolids = (): Solid[] => [
  ...STANDS.at.flatMap(a => Array.from({ length: STANDS.rows }, (_, i) => around(rowShape(a, i), (i + 1) * STANDS.step))),
  ...MASTS.map(([x, z]) => post(x, z)),
  ...[-1, 1].map(e => post(ARENA.gate.x + e * ARENA.gate.half, ARENA.gate.z)),
  around([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]): Pt => [ARENA.board.x + e * ARENA.board.half, ARENA.board.z + f * 0.25])),
];

const FLAT = 12.5, SOFT = 15;
/** The map has a few trees here. They made room. */
export const cleared = (x: number, z: number) => z > ARENA.z - 9 && Math.hypot(x - ARENA.x, z - ARENA.z) < FLAT;
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Makes the ground flat under the arena, and leaves the road as it was measured. */
export function levelArena(g: Grid): Grid {
  const v = Int16Array.from(g.v);
  for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) {
    const x = g.x + i * g.c, z = g.z + j * g.c, w = (1 - ease(FLAT, SOFT, Math.hypot(x - ARENA.x, z - ARENA.z))) * ease(-171, -168, z), n = j * g.nx + i;
    if (w > 0) v[n] = Math.round(v[n] + (ARENA.y * 100 - v[n]) * w);
  }
  return { ...g, v };
}
