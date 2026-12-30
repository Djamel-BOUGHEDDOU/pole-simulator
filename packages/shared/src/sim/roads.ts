import { crosses, inP, type Pt } from './geom.ts';
import type { World } from './world.ts';

/** Points along the real roads, at most SPACING apart, all connected to each other. Stairs, paths and squares are not in it. */
export interface Roads {
  at: Pt[];
  next: number[][];
  /** Where the roads leave the campus. */
  exits: number[];
}
const SPACING = 5;

export function createRoads(w: World, lines: Pt[][], inside: { x0: number; x1: number; z0: number; z1: number }): Roads {
  const at: Pt[] = [], next: number[][] = [], ids = new Map<string, number>();
  const id = (p: Pt) => { const k = p[0].toFixed(1) + ',' + p[1].toFixed(1); let i = ids.get(k); if (i == null) { ids.set(k, i = at.length); at.push(p); next.push([]); } return i; };
  // a closed gate or a wall cuts the road
  const shut = (a: Pt, b: Pt) => w.near(a[0], a[1]).some(o => (o.seg && crosses(o.seg, a[0], a[1], b[0], b[1])) || (o.p && inP(o.p, a[0], a[1])));
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / SPACING));
    let p = a;
    for (let k = 1; k <= n; k++) {
      const q: Pt = k == n ? b : [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (!shut(p, q)) { const u = id(p), v = id(q); if (u != v && !next[u].includes(v)) { next[u].push(v); next[v].push(u); } }
      p = q;
    }
  }
  // keep the largest connected part: the others cannot be reached
  const part = new Int32Array(at.length).fill(-1);
  let best = -1, size = 0;
  for (let s = 0; s < at.length; s++) {
    if (part[s] >= 0) continue;
    const open = [s];
    part[s] = s;
    for (let k = 0; k < open.length; k++) for (const j of next[open[k]]) if (part[j] < 0) { part[j] = s; open.push(j); }
    if (open.length > size) { size = open.length; best = s; }
  }
  const keep = at.map((_, i) => i).filter(i => part[i] == best), now = new Map(keep.map((o, i) => [o, i])), P = keep.map(i => at[i]);
  const N = keep.map(i => next[i].map(j => now.get(j)!));
  return {
    at: P, next: N,
    exits: P.flatMap((p, i) => (N[i].length == 1 && (p[0] < inside.x0 || p[0] > inside.x1 || p[1] < inside.z0 || p[1] > inside.z1) ? [i] : [])),
  };
}

/** Driving distance from every point to point n. closed: a point nobody may drive through. */
export function drive(r: Roads, n: number, closed = -1): Float64Array {
  const f = new Float64Array(r.at.length).fill(Infinity), heap: [number, number][] = [[0, n]];
  f[n] = 0;
  while (heap.length) {
    const [d, i] = heap[0], end = heap.pop()!;
    if (heap.length) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= end[0]) break;
        heap[k] = heap[c]; k = c;
      }
      heap[k] = end;
    }
    if (d > f[i]) continue;
    for (const j of r.next[i]) {
      if (j == closed) continue;
      const e = d + Math.hypot(r.at[i][0] - r.at[j][0], r.at[i][1] - r.at[j][1]);
      if (e >= f[j]) continue;
      f[j] = e;
      let k = heap.push([e, j]) - 1;
      while (k && heap[(k - 1) >> 1][0] > e) { heap[k] = heap[(k - 1) >> 1]; k = (k - 1) >> 1; }
      heap[k] = [e, j];
    }
  }
  return f;
}

/** The points from a to where f is 0. */
export function downhill(r: Roads, f: Float64Array, a: number): number[] {
  const path = [a];
  while (f[a] > 0 && path.length < r.at.length) { a = r.next[a].reduce((x, y) => (f[y] < f[x] ? y : x)); path.push(a); }
  return path;
}
