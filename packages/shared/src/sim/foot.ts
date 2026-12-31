import type { Pt } from './geom.ts';
import { BODY } from './walk.ts';
import { LIMITS, type World } from './world.ts';

/** Finds the way on foot over the real ground: around walls and benches, across squares, up the stairs. Squares of 1 unit. */
/** Looks at that many more squares. undefined: not finished, ask again at the next step. null: there is no way. Only one search at a time. */
export type Search = (budget: number) => { goal: number; path: Pt[] } | null | undefined;
export interface Foot {
  /** Searches outwards from a place until it reaches one of the goals. Returns which, and the way from the goal back to the place. */
  begin(from: { x: number; z: number }, goals: Map<number, number>): Search;
  cell(x: number, z: number): number;
}
const NX = LIMITS.x1 - LIMITS.x0 + 1, NZ = LIMITS.z1 - LIMITS.z0 + 1, SQRT2 = Math.SQRT2;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
/** Steeper than this (stairs are not) costs a detour. */
const STEEP = 0.8, STEEP_COST = 3;

/** r: how wide the person is. */
export function createFoot(w: World, r = BODY * 0.8): Foot {
  const cost = new Float32Array(NX * NZ), prev = new Int32Array(NX * NZ); // kept: 2 MB for each search is too much to throw away
  let turn = 0;
  const known = new Uint8Array(NX * NZ), X = (c: number) => LIMITS.x0 + (c % NX), Z = (c: number) => LIMITS.z0 + Math.floor(c / NX); // known: 0 not looked at, 1 free, 2 not
  const free = (c: number) => {
    if (!known[c]) { const b = { x: X(c), z: Z(c) }; w.bump(b, r); known[c] = Math.hypot(b.x - X(c), b.z - Z(c)) < 0.05 ? 1 : 2; }
    return known[c] == 1;
  };
  const cell = (x: number, z: number) => {
    const i = Math.round(x - LIMITS.x0), k = Math.round(z - LIMITS.z0);
    return i < 0 || k < 0 || i >= NX || k >= NZ ? -1 : k * NX + i;
  };
  return {
    cell,
    begin(from, goals) {
      cost.fill(Infinity); prev.fill(-1);
      const rings: number[][] = [], mine = ++turn;
      const push = (c: number, d: number) => { (rings[Math.floor(d)] ??= []).push(c); };
      // the place itself may be against a wall: start from the free squares around it
      for (let r = 0; r <= 3 && !rings.length; r++) for (let k = -r; k <= r; k++) for (let i = -r; i <= r; i++) {
        const c = cell(from.x + i, from.z + k);
        if (c >= 0 && Math.max(Math.abs(i), Math.abs(k)) == r && free(c) && !w.blocked(from.x, from.z, X(c), Z(c))) { cost[c] = r; push(c, r); }
      }
      let d = 0, n = 0;
      return budget => {
        if (mine != turn) return null; // another search took over the memory
        for (; d < rings.length; d++, n = 0) {
          const ring = rings[d];
          if (!ring) continue;
          for (; n < ring.length; n++) { // grows while we read it
            const c = ring[n];
            if (Math.floor(cost[c]) < d) continue;
            if (budget-- <= 0) return undefined;
            const g = goals.get(c);
            if (g != null) {
              const path: Pt[] = [];
              for (let q = c; q >= 0; q = prev[q]) path.push([X(q), Z(q)]);
              path.push([from.x, from.z]);
              return { goal: g, path };
            }
            const x = X(c), z = Z(c), h = w.height(x, z);
            for (const [i, k] of AROUND) {
              const e = cell(x + i, z + k);
              if (e < 0 || !free(e) || (i && k && !(free(c + i) && free(c + k * NX))) || w.blocked(x, z, x + i, z + k)) continue;
              const L = i && k ? SQRT2 : 1, s = cost[c] + L * (Math.abs(w.height(x + i, z + k) - h) / L > STEEP ? STEEP_COST : 1);
              if (s < cost[e] - 1e-3) { cost[e] = s; prev[e] = c; push(e, s); }
            }
          }
          rings[d] = [];
        }
        return null;
      };
    },
  };
}
