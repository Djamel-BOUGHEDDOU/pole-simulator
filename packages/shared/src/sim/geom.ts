export type Pt = [number, number];
export type Seg = [number, number, number, number];

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Is (x, z) inside the polygon? */
export function inP(p: Pt[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if (a[1] > z != b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

export interface Edge { d: number; x: number; z: number; a: Pt; b: Pt; L: number }

/** Nearest point of the polygon outline to (x, z). */
export function edge(p: Pt[], x: number, z: number): Edge {
  let best = { d: 1e9 } as Edge;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L, 0, 1), X = a[0] + dx * t, Z = a[1] + dz * t;
    const d = Math.hypot(X - x, Z - z);
    if (d < best.d) best = { d, x: X, z: Z, a, b, L: Math.sqrt(L) };
  }
  return best;
}

const side = (a: number, b: number, c: number, d: number, e: number, f: number) => (c - a) * (f - b) - (d - b) * (e - a);

/** Does the step from (x0, z0) to (x1, z1) go through the wall line? */
export const crosses = ([a, b, c, d]: Seg, x0: number, z0: number, x1: number, z1: number) =>
  side(a, b, c, d, x0, z0) * side(a, b, c, d, x1, z1) < 0 && side(x0, z0, x1, z1, a, b) * side(x0, z0, x1, z1, c, d) < 0;
