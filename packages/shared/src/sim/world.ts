import { inRoom, keepInRoom, type Door } from './rooms.ts';
import { clamp, crosses, edge, inP, type Pt, type Seg } from './geom.ts';

/** Height grid: v holds centimetres (already scaled to game units x 100). */
/** flat: something built that carries people above the ground, or -Infinity. */
export interface Grid { x: number; z: number; c: number; nx: number; nz: number; v: ArrayLike<number>; flat?(x: number, z: number): number }
/** A box (low) or a polygon that nobody can walk through. seg = thin wall that must not be crossed in one step.
 *  hop = low enough to jump over or stand on: its height above the ground. Without it, nobody gets over. */
export interface Solid { hop?: number; low?: number; x?: number; z?: number; w?: number; d?: number; p?: Pt[]; seg?: Seg; x0: number; x1: number; z0: number; z1: number }
/** Walking graph node: x, z, neighbours. */
export type GraphNode = [number, number, number[]];
export interface Residence { n: number; p: Pt[]; g: Pt; o: Pt; x0?: number; x1?: number; z0?: number; z1?: number }
export interface Body { x: number; z: number }

export const LIMITS = { x0: -218, x1: 262, z0: -198, z1: 238 };

export function sampleHeight(g: Grid, x: number, z: number): number {
  const f = clamp((x - g.x) / g.c, 0, g.nx - 1.001), k = clamp((z - g.z) / g.c, 0, g.nz - 1.001);
  const i = f | 0, j = k | 0, a = f - i, b = k - j, n = j * g.nx + i, v = g.v;
  const y = (v[n] * (1 - a) * (1 - b) + v[n + 1] * a * (1 - b) + v[n + g.nx] * (1 - a) * b + v[n + g.nx + 1] * a * b) / 100;
  return g.flat ? Math.max(y, g.flat(x, z)) : y;
}

/** Feet this far below a top still make it: you pull yourself up. A jump lifts the feet 1.27, a low wall is 1.6. */
export const LEDGE = 0.5;
const topOf = (o: Solid, ground: number) => o.hop ? ground + o.hop : Infinity;

/** Push a body of radius r out of the obstacles around it, and keep it on the map. With the ground and its feet, it passes over what is lower. */
export function pushOut(c: Body, r: number, near: Iterable<Solid>, ground = 0, feet = -Infinity): void {
  for (const o of near) {
    if (topOf(o, ground) <= feet + LEDGE) continue;
    if (c.x < o.x0 - r || c.x > o.x1 + r || c.z < o.z0 - r || c.z > o.z1 + r) continue;
    if (o.low) {
      const hx = o.w! / 2 + r, hz = o.d! / 2 + r, dx = c.x - o.x!, dz = c.z - o.z!;
      if (hx - Math.abs(dx) < hz - Math.abs(dz)) c.x = o.x! + Math.sign(dx || 1) * hx;
      else c.z = o.z! + Math.sign(dz || 1) * hz;
      continue;
    }
    const e = edge(o.p!, c.x, c.z), i = inP(o.p!, c.x, c.z);
    if (!i && e.d >= r) continue;
    let nx = (c.x - e.x) / (e.d || 1), nz = (c.z - e.z) / (e.d || 1);
    if (i) { nx = -nx; nz = -nz; }
    c.x = e.x + nx * r;
    c.z = e.z + nz * r;
  }
  c.x = clamp(c.x, LIMITS.x0, LIMITS.x1);
  c.z = clamp(c.z, LIMITS.z0, LIMITS.z1);
}

/** The highest top under this point that feet at this height can stand on, or the ground. */
export function floorOf(near: Iterable<Solid>, x: number, z: number, ground: number, feet: number): number {
  let y = ground;
  for (const o of near) {
    const t = topOf(o, ground);
    if (t > y && t <= feet + LEDGE && x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1 && (o.low || inP(o.p!, x, z))) y = t;
  }
  return y;
}

const CELL = 12, NONE: Solid[] = [];

export interface World {
  graph: GraphNode[];
  height(x: number, z: number): number;
  near(x: number, z: number): Solid[];
  /** What carries somebody whose feet are at this height: the ground, or something low they are above. */
  floor(x: number, z: number, feet: number): number;
  /** feet: their height, for somebody who can jump over low things. */
  bump(c: Body, r: number, feet?: number): void;
  /** Did this step pass through a thin wall? */
  blocked(x0: number, z0: number, x1: number, z1: number, feet?: number): boolean;
  nearest(x: number, z: number): number;
  residenceAt(x: number, z: number): Residence | undefined;
}

export function createWorld(m: { ground: Grid; around: Grid; graph: GraphNode[]; residences: Residence[]; solids: Solid[] }, doors: readonly Door[] = []): World {
  const { ground: g, around, graph } = m, X1 = g.x + (g.nx - 1) * g.c, Z1 = g.z + (g.nz - 1) * g.c;
  const cells = new Map<string, Solid[]>();
  for (const o of m.solids)
    for (let i = Math.floor((o.x0 - 2) / CELL); i <= Math.floor((o.x1 + 2) / CELL); i++)
      for (let j = Math.floor((o.z0 - 2) / CELL); j <= Math.floor((o.z1 + 2) / CELL); j++) {
        const k = i + ',' + j, c = cells.get(k);
        if (c) c.push(o); else cells.set(k, [o]);
      }
  const near = (x: number, z: number) => cells.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) ?? NONE;
  const height = (x: number, z: number) => inRoom(z) ? 0 : sampleHeight(x > g.x && x < X1 && z > g.z && z < Z1 ? g : around, x, z);
  return {
    graph, near, height,
    floor: (x, z, feet) => { const y = height(x, z); return feet <= y || inRoom(z) ? y : floorOf(near(x, z), x, z, y, feet); },
    bump: (c, r, feet) => inRoom(c.z) ? keepInRoom(c, r, doors) : pushOut(c, r, near(c.x, c.z), feet === undefined ? 0 : height(c.x, c.z), feet),
    blocked: (x0, z0, x1, z1, feet = -Infinity) => near(x0, z0).some(o => o.seg && crosses(o.seg, x0, z0, x1, z1) && topOf(o, height(x1, z1)) > feet + LEDGE),
    nearest(x, z) {
      let b = 0, bd = 1e9;
      graph.forEach((n, i) => { const d = (n[0] - x) ** 2 + (n[1] - z) ** 2; if (d < bd) { bd = d; b = i; } });
      return b;
    },
    residenceAt: (x, z) => m.residences.find(d => inP(d.p, x, z)),
  };
}
