import { expect, test } from 'vitest';
import { type Cage, pieces, smooth, subdivide } from '../../apps/client/src/render/subdivide.ts';

type Vec3 = [number, number, number];
const CUBE: Cage = {
  points: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]],
  faces: [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], // seen from outside, counter-clockwise
};
const BOTTOM: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 0]];
const ALL: [number, number][] = [...BOTTOM, [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** How often each edge is used in each direction: a closed skin uses every edge once each way. */
function edges(cage: Cage) {
  const used = new Map<string, number>();
  for (const f of cage.faces) f.forEach((a, i) => { const k = `${a}>${f[(i + 1) % f.length]}`; used.set(k, (used.get(k) ?? 0) + 1); });
  return used;
}
const closed = (cage: Cage) => [...edges(cage)].every(([k, n]) => n == 1 && edges(cage).get(k.split('>').reverse().join('>')) == 1);
const has = (cage: Cage, p: Vec3) => cage.points.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-9);
/** The sharpest fold between two faces that touch, in degrees: 0 is flat. */
function fold(cage: Cage) {
  const normal = (f: number[]): Vec3 => { const [a, b, , d] = f.map(i => cage.points[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]); return [n[0] / l, n[1] / l, n[2] / l]; };
  const of = new Map<string, Vec3>();
  let worst = 0;
  for (const f of cage.faces) { const n = normal(f); f.forEach((a, i) => of.set(`${a}>${f[(i + 1) % f.length]}`, n)); }
  for (const [k, n] of of) { const m = of.get(k.split('>').reverse().join('>'))!; worst = Math.max(worst, Math.acos(Math.min(1, n[0] * m[0] + n[1] * m[1] + n[2] * m[2])) * 180 / Math.PI); }
  return worst;
}

test('one pass over a cube gives the points of the books', () => {
  const s = subdivide(CUBE);
  expect(s.points.length).toBe(8 + 6 + 12);
  expect(s.faces.length).toBe(24);
  expect(s.faces.every(f => f.length == 4)).toBe(true);
  expect(has(s, [1, 0, 0])).toBe(true); // the middle of a face
  expect(has(s, [0.75, 0.75, 0])).toBe(true); // an edge: its two ends and the two middles next to it
  expect(has(s, [5 / 9, 5 / 9, 5 / 9])).toBe(true); // a corner of valence 3
  s.points.slice(0, 8).forEach((p, i) => expect(Math.sign(p[0])).toBe(Math.sign(CUBE.points[i][0]))); // the old corners keep their numbers
});

test('the skin stays closed and turned the same way, pass after pass', () => {
  let s = CUBE;
  for (let pass = 1; pass <= 3; pass++) {
    s = subdivide(s);
    expect(closed(s)).toBe(true);
    expect(s.faces.length).toBe(6 * 4 ** pass);
    expect(s.points.length - edges(s).size / 2 + s.faces.length).toBe(2); // corners - edges + faces of a ball
  }
});

test('each pass makes it smoother, and it never leaves the cage', () => {
  let s = CUBE, before = fold(CUBE);
  expect(before).toBeCloseTo(90, 6);
  for (let pass = 0; pass < 3; pass++) {
    s = subdivide(s);
    const now = fold(s);
    expect(now).toBeLessThan(before * 0.75);
    before = now;
    for (const p of s.points) for (const v of p) expect(Math.abs(v)).toBeLessThanOrEqual(1 + 1e-12);
  }
  expect(before).toBeLessThan(20);
});

test('a face with five corners becomes five faces with four', () => {
  // a prism on a pentagon
  const ring = (y: number): Vec3[] => [0, 1, 2, 3, 4].map(i => [Math.cos(i * 1.2566), y, Math.sin(i * 1.2566)]);
  const prism: Cage = { points: [...ring(-1), ...ring(1)], faces: [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5], ...[0, 1, 2, 3, 4].map(i => [i, i + 5, (i + 1) % 5 + 5, (i + 1) % 5])] };
  expect(closed(prism)).toBe(true);
  const s = subdivide(prism);
  expect(s.faces.length).toBe(5 + 5 + 5 * 4);
  expect(closed(s)).toBe(true);
});

test('sharp edges stay where they are: a cube with all of them sharp stays a cube', () => {
  const s = smooth({ ...CUBE, sharp: ALL }, 3);
  for (const p of s.points) expect(Math.max(...p.map(Math.abs))).toBeCloseTo(1, 12);
  expect(s.sharp!.length).toBe(12 * 8); // each is cut in two by every pass
});

test('a sharp line is a crease: it stays in its plane and is rounded along itself only', () => {
  const s = smooth({ ...CUBE, sharp: BOTTOM }, 3), floor = s.points.filter(p => Math.abs(p[1] + 1) < 1e-9);
  expect(floor.length).toBeGreaterThanOrEqual(4 * 8); // the crease itself, at least
  const onCrease = new Set(s.sharp!.flat());
  for (const i of onCrease) expect(s.points[i][1]).toBeCloseTo(-1, 12);
  expect(Math.max(...[...onCrease].map(i => Math.abs(s.points[i][0])))).toBeLessThan(1); // its corners are cut, in the plane
  expect(Math.min(...s.points.map(p => p[1]))).toBeCloseTo(-1, 12); // nothing hangs below
  expect(closed(s)).toBe(true);
});

test('what is the same on both sides stays the same on both sides', () => {
  const s = smooth({ ...CUBE, sharp: BOTTOM }, 2);
  for (const p of s.points) expect(has(s, [-p[0], p[1], p[2]])).toBe(true);
});

test('the new faces are of what the old one was of', () => {
  const s = smooth({ ...CUBE, of: [0, 1, 0, 0, 2, 0] }, 2);
  expect(s.of!.length).toBe(s.faces.length);
  expect(s.of!.filter(t => t == 1).length).toBe(16);
  expect(s.of!.filter(t => t == 2).length).toBe(16);
  expect(s.of!.slice(16, 32).every(t => t == 1)).toBe(true); // in the order of the old faces
});

test('an edge that three faces share, or a corner number that does not exist, is refused', () => {
  expect(() => subdivide({ points: CUBE.points, faces: [...CUBE.faces, [0, 1, 5, 4]] })).toThrow(/edge/);
  expect(() => subdivide({ points: CUBE.points, faces: [[0, 1, 2, 9]] })).toThrow(/corner/);
});

test('an open edge is kept as a sharp one: a sheet stays flat and inside its outline', () => {
  const sheet: Cage = { points: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], faces: [[0, 3, 2, 1]] };
  expect(has(subdivide(sheet), [0.5, 0, 0])).toBe(true); // the middle of a side stays on the side
  for (const p of smooth(sheet, 2).points) { expect(p[1]).toBe(0); for (const v of [p[0], p[2]]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } }
});

test('the pieces to draw: two triangles for each face, one piece for each kind, smooth across their border', () => {
  const list = pieces(smooth({ ...CUBE, of: [0, 1, 0, 0, 0, 0] }, 2));
  expect(list.map(p => p.of)).toEqual([0, 1]);
  expect(list[0].index.length).toBe(5 * 16 * 6);
  expect(list[1].index.length).toBe(16 * 6);
  for (const piece of list) {
    expect(piece.position.length).toBe(piece.normal.length);
    expect(Math.max(...piece.index)).toBe(piece.position.length / 3 - 1);
    for (let i = 0; i < piece.position.length; i += 3) {
      const p = [piece.position[i], piece.position[i + 1], piece.position[i + 2]], n = [piece.normal[i], piece.normal[i + 1], piece.normal[i + 2]];
      expect(Math.hypot(n[0], n[1], n[2])).toBeCloseTo(1, 6);
      expect(n[0] * p[0] + n[1] * p[1] + n[2] * p[2]).toBeGreaterThan(0); // outwards
    }
    // triangles turn the way the faces did: their own normal agrees with the smooth one
    for (let t = 0; t < piece.index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(j => piece.position[piece.index[t + k] * 3 + j]));
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      expect(n[0] * piece.normal[piece.index[t] * 3] + n[1] * piece.normal[piece.index[t] * 3 + 1] + n[2] * piece.normal[piece.index[t] * 3 + 2]).toBeGreaterThan(0);
    }
  }
  // a corner on the border of the two kinds is in both pieces, with one normal
  const at = (piece: (typeof list)[0], i: number) => [0, 1, 2, 3, 4, 5].map(j => (j < 3 ? piece.position : piece.normal)[i * 3 + (j % 3)].toFixed(6)).join();
  const first = new Set(Array.from({ length: list[0].position.length / 3 }, (_, i) => at(list[0], i)));
  expect(Array.from({ length: list[1].position.length / 3 }, (_, i) => at(list[1], i)).filter(k => first.has(k)).length).toBe(16);
});
