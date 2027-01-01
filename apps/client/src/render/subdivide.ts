/* Subdivision surfaces, after Catmull and Clark: a few corners say roughly what a shape is (the cage), and every pass lays a smoother skin
   of four times as many faces inside it. Edges marked sharp stay where they are, as a crease. Pure sums: no Three.js here. */

type Vec3 = [number, number, number];
/** points: the corners. faces: each a ring of corner numbers, counter-clockwise seen from outside. sharp: edges that stay a crease, as pairs
 *  of corner numbers. of: what each face is made of (paint, glass), any number: the faces that come out of it are of the same. */
export interface Cage { points: Vec3[]; faces: number[][]; sharp?: [number, number][]; of?: number[] }
/** One part of a skin to draw: its corners, which way each faces, and its triangles. */
export interface Piece { of: number; position: number[]; normal: number[]; index: number[] }

const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
const mean = (list: Vec3[]): Vec3 => { const s: Vec3 = [0, 0, 0]; for (const p of list) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; } return [s[0] / list.length, s[1] / list.length, s[2] / list.length]; };

/** One pass. The old corners keep their numbers, then come the middles of the faces, then those of the edges. Every new face has four corners. */
export function subdivide(cage: Cage): Cage {
  const { points, faces } = cage, n = points.length;
  interface Edge { a: number; b: number; faces: number[]; sharp: boolean; point: number }
  const edges = new Map<string, Edge>(), seen = new Set<string>(), around: Edge[][] = points.map(() => []), facesAt: number[][] = points.map(() => []);
  faces.forEach((f, i) => { for (const a of f) if (!points[a]) throw new Error(`Face ${i} names corner ${a}, and there are ${n}`); });
  faces.forEach((f, i) => f.forEach((a, j) => {
    const b = f[(j + 1) % f.length];
    if (seen.has(`${a}>${b}`)) throw new Error(`The edge ${a} to ${b} is used twice the same way: the faces are not turned alike`);
    seen.add(`${a}>${b}`);
    const k = key(a, b), e = edges.get(k) ?? { a, b, faces: [], sharp: false, point: -1 };
    if (!edges.has(k)) { edges.set(k, e); around[a].push(e); around[b].push(e); }
    e.faces.push(i);
    facesAt[a].push(i);
  }));
  for (const [a, b] of cage.sharp ?? []) { const e = edges.get(key(a, b)); if (!e) throw new Error(`No edge from ${a} to ${b} to keep sharp`); e.sharp = true; }
  for (const e of edges.values()) if (e.faces.length == 1) e.sharp = true; // the rim of an open skin

  const out: Vec3[] = points.map(p => [...p] as Vec3), middle = faces.map(f => mean(f.map(i => points[i])));
  out.push(...middle);
  for (const e of edges.values()) {
    e.point = out.length;
    out.push(e.sharp ? mean([points[e.a], points[e.b]]) : mean([points[e.a], points[e.b], ...e.faces.map(i => middle[i])]));
  }
  points.forEach((p, i) => {
    const E = around[i], creases = E.filter(e => e.sharp);
    if (creases.length > 2 || !E.length) return; // a corner stays
    if (creases.length == 2) { // on a crease: rounded along it only
      const [a, b] = creases.map(e => points[e.a == i ? e.b : e.a]);
      out[i] = [(6 * p[0] + a[0] + b[0]) / 8, (6 * p[1] + a[1] + b[1]) / 8, (6 * p[2] + a[2] + b[2]) / 8];
      return;
    }
    const k = E.length, f = mean(facesAt[i].map(j => middle[j])), r = mean(E.map(e => mean([points[e.a], points[e.b]])));
    out[i] = [(f[0] + 2 * r[0] + (k - 3) * p[0]) / k, (f[1] + 2 * r[1] + (k - 3) * p[1]) / k, (f[2] + 2 * r[2] + (k - 3) * p[2]) / k];
  });

  const made: number[][] = [], of: number[] = [], sharp: [number, number][] = [];
  faces.forEach((f, i) => f.forEach((a, j) => {
    const next = edges.get(key(a, f[(j + 1) % f.length]))!, last = edges.get(key(f[(j + f.length - 1) % f.length], a))!;
    made.push([a, next.point, n + i, last.point]);
    if (cage.of) of.push(cage.of[i]);
  }));
  for (const e of edges.values()) if (e.sharp && (cage.sharp || e.faces.length == 1)) sharp.push([e.a, e.point], [e.point, e.b]);
  return { points: out, faces: made, ...(cage.of ? { of } : {}), ...(sharp.length ? { sharp } : {}) };
}

/** Several passes. */
export function smooth(cage: Cage, passes: number): Cage {
  let s = cage;
  for (let i = 0; i < passes; i++) s = subdivide(s);
  return s;
}

/** A skin cut into what a graphics chip draws: triangles, one piece for each kind of face, in the order of their numbers. A corner on the
 *  border of two kinds is in both pieces and faces the same way in both, so that light does not show the border. */
export function pieces(cage: Cage): Piece[] {
  const normals: Vec3[] = cage.points.map(() => [0, 0, 0]);
  for (const f of cage.faces) {
    // the sum of the cross products around the ring: the face's direction times its size, whatever its number of corners
    const n: Vec3 = [0, 0, 0];
    f.forEach((i, j) => { const a = cage.points[i], b = cage.points[f[(j + 1) % f.length]]; n[0] += a[1] * b[2] - a[2] * b[1]; n[1] += a[2] * b[0] - a[0] * b[2]; n[2] += a[0] * b[1] - a[1] * b[0]; });
    for (const i of f) { normals[i][0] += n[0]; normals[i][1] += n[1]; normals[i][2] += n[2]; }
  }
  const kinds = [...new Set(cage.of ?? [0])].sort((a, b) => a - b);
  return kinds.map(kind => {
    const piece: Piece = { of: kind, position: [], normal: [], index: [] }, at = new Map<number, number>();
    const corner = (i: number) => {
      let j = at.get(i);
      if (j === undefined) {
        const n = normals[i], l = Math.hypot(n[0], n[1], n[2]) || 1;
        at.set(i, j = piece.position.length / 3);
        piece.position.push(...cage.points[i]);
        piece.normal.push(n[0] / l, n[1] / l, n[2] / l);
      }
      return j;
    };
    cage.faces.forEach((f, i) => {
      if ((cage.of ? cage.of[i] : 0) != kind) return;
      for (let j = 1; j + 1 < f.length; j++) piece.index.push(corner(f[0]), corner(f[j]), corner(f[j + 1]));
    });
    return piece;
  });
}
