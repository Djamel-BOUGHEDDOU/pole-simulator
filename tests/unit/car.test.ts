import { expect, test } from 'vitest';
import { GLASS, PAINT, carBody, carCage } from '../../apps/client/src/render/car.ts';
import { pieces, smooth } from '../../apps/client/src/render/subdivide.ts';

const span = (values: number[]) => [Math.min(...values), Math.max(...values)];
const axis = (list: { position: number[] }[], k: number) => list.flatMap(p => p.position.filter((_, i) => i % 3 == k));

test('the cage of a car is closed, turned outwards and the same on both sides', () => {
  const cage = carCage(), used = new Map<string, number>();
  for (const f of cage.faces) f.forEach((a, i) => used.set(`${a}>${f[(i + 1) % f.length]}`, (used.get(`${a}>${f[(i + 1) % f.length]}`) ?? 0) + 1));
  for (const [k, n] of used) { expect(n).toBe(1); expect(used.get(k.split('>').reverse().join('>'))).toBe(1); }
  // six times the volume, from the faces: positive when they are seen counter-clockwise from outside
  let volume = 0;
  for (const f of cage.faces) for (let i = 1; i + 1 < f.length; i++) { const [a, b, c] = [f[0], f[i], f[i + 1]].map(j => cage.points[j]); volume += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  expect(volume / 6).toBeGreaterThan(4);
  for (const p of cage.points) expect(cage.points.some(q => Math.abs(q[0] + p[0]) < 1e-9 && q[1] == p[1] && q[2] == p[2])).toBe(true);
});

test('the skin is as large as the car it replaces', () => {
  for (const passes of [1, 2]) {
    const body = carBody(passes), x = span(axis(body, 0)), y = span(axis(body, 1)), z = span(axis(body, 2));
    expect(z[1] - z[0]).toBeGreaterThan(4.15); expect(z[1] - z[0]).toBeLessThan(4.45); // the old one: 4.4 long
    expect(x[1] - x[0]).toBeGreaterThan(1.66); expect(x[1] - x[0]).toBeLessThan(1.84); // 1.74 wide
    expect(y[1]).toBeGreaterThan(1.58); expect(y[1]).toBeLessThan(1.72); // the roof at 1.66
    expect(y[0]).toBeGreaterThan(0.36); expect(y[0]).toBeLessThan(0.5); // room for the wheels under it
    expect(x[0]).toBeCloseTo(-x[1], 9);
  }
});

test('four times the faces for each pass, and few enough for a phone', () => {
  const faces = (passes: number) => carBody(passes).reduce((n, p) => n + p.index.length / 3, 0);
  expect(faces(1)).toBe(912);
  expect(faces(2)).toBe(3648);
});

test('glass all around the cabin and nowhere else', () => {
  const [paint, glass] = carBody(2);
  expect([paint.of, glass.of]).toEqual([PAINT, GLASS]);
  const x = span(axis([glass], 0)), y = span(axis([glass], 1)), z = span(axis([glass], 2));
  expect(y[0]).toBeGreaterThan(0.95); // above the doors
  expect(x[0]).toBeLessThan(-0.6); expect(x[1]).toBeGreaterThan(0.6); // both sides
  expect(z[1]).toBeGreaterThan(0.9); expect(z[1]).toBeLessThan(1.3); // a windscreen, not a glass bonnet
  expect(z[0]).toBeLessThan(-0.9); expect(z[0]).toBeGreaterThan(-1.5); // a rear window
  expect(glass.index.length).toBeLessThan(paint.index.length / 2);
});

test('the lines of the car are creases of its cage, and hold the shoulder where a soft skin would be pulled in', () => {
  const cage = carCage(), edges = new Set(cage.faces.flatMap(f => f.map((a, i) => [a, f[(i + 1) % f.length]].sort((x, y) => x - y).join(' '))));
  expect(cage.sharp!.length).toBeGreaterThan(60);
  for (const [a, b] of cage.sharp!) expect(edges.has([a, b].sort((x, y) => x - y).join(' '))).toBe(true);
  // without its lines the skin would be pulled in: at the shoulder of the cabin it stays out, as wide as the cage has it
  const { sharp: _none, ...soft } = cage, places = (list: { position: number[] }[]) => list.flatMap(p => Array.from({ length: p.position.length / 3 }, (_, i) => p.position.slice(i * 3, i * 3 + 3)));
  const shoulder = (list: { position: number[] }[]) => Math.max(...places(list).filter(q => q[1] > 0.95 && q[1] < 1.05 && Math.abs(q[2]) < 0.5).map(q => q[0]));
  for (const passes of [1, 2]) expect(shoulder(carBody(passes))).toBeGreaterThan(shoulder(pieces(smooth(soft, passes))) + 0.015);
  expect(shoulder(carBody(1))).toBeCloseTo(0.88 * 0.99, 3);
  // light runs over the lines: one corner for each place, but for the border of paint and glass
  const corners = carBody(1).reduce((n, p) => n + p.position.length / 3, 0);
  expect(corners).toBeGreaterThan(458); expect(corners).toBeLessThan(458 + 110);
});

test('a window on each side of each door, and a post between them', () => {
  const [, glass] = carBody(2), at = (i: number) => glass.position.slice(i * 3, i * 3 + 3);
  // glass on the sides: corners far from the middle of the car
  const side = Array.from({ length: glass.position.length / 3 }, (_, i) => at(i)).filter(p => p[0] > 0.72);
  const z = side.map(p => p[2]).sort((a, b) => a - b);
  expect(z[0]).toBeLessThan(-1.0); expect(z[z.length - 1]).toBeGreaterThan(0.8); // from the rear quarter to the front quarter
  let gap = 0; for (let i = 1; i < z.length; i++) gap = Math.max(gap, z[i] - z[i - 1]);
  expect(gap).toBeGreaterThan(0.1); expect(gap).toBeLessThan(0.3); // the post
});
