import { edge, inP, sampleHeight, type Grid, type Pt, type Solid } from '@pole/shared';

/** The square between the Library and the Auditorium: one flat slab, with a wall around it and openings for the stairs.
 *  One shape for the picture, the walls and the height under the feet, on both sides. */
const MID: Pt = [-14, -72.5], HALF: Pt = [80.5 * 0.945, 55.5 * 0.945], STEPS = 240;
/** From the middle of the ring road to the wall: half of the road and its pavement. */
const CLEAR = 4.2;
/** How fast the edge may leave the ellipse, per step. */
const BEND = 0.012;
/** Beside the steps, up to the rail. */
const SIDE = 0.35;
const THICK = 0.35;

/** parapet: stands above the slab. Without it, it is the side of an opening. */
export interface SquareWall { a: Pt; b: Pt; parapet: boolean }
export interface Square { top: number; edge: Pt[]; walls: SquareWall[]; solids: Solid[]; holds(x: number, z: number): boolean; /** The slab or the steps here, -Infinity next to them. */ height(x: number, z: number): number; cut(g: Grid): Grid }

type Stair = [x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, w: number];
const made = new WeakMap<object, Square>();

export function squareOf(campus: any): Square { // any: generated JSON
  const old = made.get(campus);
  if (old) return old;
  const top: number = campus.pt, stairs = (campus.es as number[]).map(i => {
    const [x0, z0, y0, x1, z1, y1, w] = campus.s[i] as Stair, l = Math.hypot(x1 - x0, z1 - z0);
    return { x0, z0, y0, y1, ux: (x1 - x0) / l, uz: (z1 - z0) / l, l, half: w / 2 + SIDE };
  });
  const roads: Pt[][] = campus.r.filter((q: any) => q.t == 0).map((q: any) => q.p), ring = roads.reduce((a, b) => b.length > a.length && near(b, 9) ? b : a, [] as Pt[]);
  function near(p: Pt[], d: number) { return p.every(([x, z]) => Math.abs(Math.hypot((x - MID[0]) / HALF[0], (z - MID[1]) / HALF[1]) - 1) * HALF[1] < d); }
  const toRoad = (x: number, z: number) => { let d = 1e9; for (let i = 1; i < ring.length; i++) d = Math.min(d, edge([ring[i - 1], ring[i]], x, z).d); return d; };
  const at = (k: number, r: number): Pt => { const a = k / STEPS * 2 * Math.PI; return [MID[0] + Math.sin(a) * HALF[0] * r, MID[1] + Math.cos(a) * HALF[1] * r]; };

  // where the ring road comes too near, the edge steps back, gently
  const r = Array.from({ length: STEPS }, (_, k) => { let m = 1; while (m > 0.85 && toRoad(...at(k, m)) < CLEAR) m -= 0.002; return m; });
  for (let n = 0; n < 2; n++) {
    for (let k = 0; k < STEPS; k++) r[(k + 1) % STEPS] = Math.min(r[(k + 1) % STEPS], r[k] + BEND);
    for (let k = STEPS; k > 0; k--) r[k - 1] = Math.min(r[k - 1], r[k % STEPS] + BEND);
  }
  const line = r.map((m, k) => at(k, m)), X = line.map(p => p[0]), Z = line.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z);
  const inside = (x: number, z: number) => x > x0 && x < x1 && z > z0 && z < z1 && inP(line, x, z);
  const open = (x: number, z: number, more = 0) => stairs.some(s => { const a = (x - s.x0) * s.ux + (z - s.z0) * s.uz; return a > -9 && a < s.l + more && Math.abs((x - s.x0) * s.uz - (z - s.z0) * s.ux) < s.half + more; });

  const walls: SquareWall[] = [], PARTS = 8;
  line.forEach((p, k) => {
    const q = line[(k + 1) % STEPS], on = (t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    let from = -1;
    for (let i = 0; i <= PARTS; i++) {
      const free = i < PARTS && !open(...on((i + 0.5) / PARTS));
      if (free && from < 0) from = i;
      if (!free && from >= 0) { walls.push({ a: on(from / PARTS), b: on(i / PARTS), parapet: true }); from = -1; }
    }
  });
  // the sides of the openings, from the edge to the top of the stairs
  for (const s of stairs) for (const e of [-1, 1]) {
    const on = (a: number): Pt => [s.x0 + s.ux * a + s.uz * e * s.half, s.z0 + s.uz * a - s.ux * e * s.half];
    let a = -9;
    while (a < s.l && !inside(...on(a))) a += 0.1;
    if (a < s.l) walls.push({ a: on(a), b: on(s.l), parapet: false });
  }
  const solids = walls.map(({ a, b }): Solid => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * THICK, nz = -(b[0] - a[0]) / l * THICK;
    const p: Pt[] = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], X = p.map(q => q[0]), Z = p.map(q => q[1]);
    return { p, seg: [a[0], a[1], b[0], b[1]], x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) };
  });
  const square: Square = {
    top, edge: line, walls, solids,
    holds: (x, z) => inside(x, z) && !open(x, z),
    height(x, z) {
      if (x < x0 - 9 || x > x1 + 9 || z < z0 - 9 || z > z1 + 9) return -Infinity;
      for (const s of stairs) {
        const a = (x - s.x0) * s.ux + (z - s.z0) * s.uz;
        if (a >= 0 && a <= s.l && Math.abs((x - s.x0) * s.uz - (z - s.z0) * s.ux) < s.half) return s.y0 + (s.y1 - s.y0) * a / s.l;
      }
      return square.holds(x, z) ? top : -Infinity;
    },
    /** The earth under the edge of the slab goes down inside, where nobody sees it, so none of it comes out of the wall. */
    cut(g) {
      const v = Int16Array.from(g.v);
      for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) {
        const x = g.x + i * g.c, z = g.z + j * g.c, dx = x - MID[0], dz = z - MID[1], m = Math.hypot(dx / HALF[0], dz / HALF[1]);
        if (m < 0.8 || m > 1.12) continue;
        const k = Math.round((Math.atan2(dx / HALF[0], dz / HALF[1]) / (2 * Math.PI) + 1) * STEPS) % STEPS, reach = Math.hypot(dx, dz) / m, away = (m - r[k]) * reach;
        if (away < -g.c * 1.5 || away > g.c * 1.5) continue;
        const out = (r[k] + g.c * 1.6 / reach) / m;
        v[j * g.nx + i] = Math.min(v[j * g.nx + i], Math.round(sampleHeight(g, MID[0] + dx * out, MID[1] + dz * out) * 100));
      }
      return { ...g, v, flat: square.height };
    },
  };
  made.set(campus, square);
  return square;
}

/** Walls of the old edge, which the map data still holds. */
export const oldEdge = (o: Solid): boolean => !!o.p && !o.seg && o.p.length == 4 && o.x1 - o.x0 < 3 && o.z1 - o.z0 < 3 && o.p.every(([x, z]) => Math.abs(Math.hypot((x - MID[0]) / HALF[0], (z - MID[1]) / HALF[1]) - 1) < 0.015);
