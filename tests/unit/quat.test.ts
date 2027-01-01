import { expect, test } from 'vitest';
import { type Quat, type Vec3, between, onGround, slerp, spin, standing, tilt, times, turn } from '../../apps/client/src/render/quat.ts';

const near = (a: number[], b: number[], digits = 6) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], digits));
const length = (q: number[]) => Math.hypot(...q);
const X: Vec3 = [1, 0, 0], Y: Vec3 = [0, 1, 0], Z: Vec3 = [0, 0, 1];

test('a quarter turn around the vertical takes forward to the side, as Three.js does', () => {
  near(spin(turn(Y, Math.PI / 2), Z), X);
  near(spin(turn(X, Math.PI / 2), Y), Z);
  near(spin(turn(Y, 0), [0.3, -2, 5]), [0.3, -2, 5]);
});

test('two turns multiply into one, the second written first', () => {
  const a = turn(X, 0.7), b = turn(Y, -1.2), v: Vec3 = [0.2, 0.5, -1];
  near(spin(times(a, b), v), spin(a, spin(b, v)));
  expect(length(times(a, b))).toBeCloseTo(1, 9);
});

test('the shortest turn between two directions, also straight back', () => {
  for (const [from, to] of [[Y, X], [Y, [0.2, 1, -0.3]], [[1, 2, 3], [-3, 0.5, 1]], [Y, [0, -1, 0]], [X, [-1, 0, 0]]] as [Vec3, Vec3][]) {
    const q = between(from, to), l = Math.hypot(...to), got = spin(q, from.map(v => v / Math.hypot(...from)) as Vec3);
    expect(length(q)).toBeCloseTo(1, 9);
    near(got, to.map(v => v / l));
  }
  near(between(Y, Y), [0, 0, 0, 1]);
});

test('slerp starts at one, ends at the other, and is halfway in the middle', () => {
  const a = turn(Y, 0), b = turn(Y, Math.PI / 2);
  near(slerp(a, b, 0), a);
  near(slerp(a, b, 1), b);
  near(slerp(a, b, 0.5), turn(Y, Math.PI / 4));
  near(slerp(a, b, 0.25), turn(Y, Math.PI / 8)); // an even speed: a plain mix of the numbers would not give this
  for (let k = 0; k <= 1; k += 0.1) expect(length(slerp(turn(X, 0.3), turn([1, 1, 0], 2.5), k))).toBeCloseTo(1, 9);
});

test('slerp takes the short way round', () => {
  const a = turn(Y, 0.2), b = turn(Y, -0.2), far: Quat = [-b[0], -b[1], -b[2], -b[3]]; // the same turn as b, written the other way
  near(slerp(a, far, 0.5).map(Math.abs), [0, 0, 0, 1]);
  near(spin(slerp(a, far, 0.5), Z), Z);
});

test('the lean of the ground has no turn around the vertical in it, and a heading is added to it exactly', () => {
  const lean = tilt(0.2, -0.15);
  expect(lean[1]).toBeCloseTo(0, 9); // its axis lies flat
  near(standing(lean, 0.8), onGround(0.2, -0.15, 0.8));
  near(standing(tilt(0, 0), 0.8), turn(Y, 0.8));
});

test('on flat ground a thing only turns to where it heads', () => {
  near(onGround(0, 0, 1.1), turn(Y, 1.1));
});

test('on a slope it stands straight on the ground, whichever way it heads', () => {
  for (const [east, south] of [[0.3, 0], [0, -0.25], [0.2, 0.15], [-0.4, 0.3]]) {
    const normal = [-east, 1, -south].map(v => v / Math.hypot(east, 1, south));
    for (const heading of [0, 1, 2.5, -2]) {
      const q = onGround(east, south, heading);
      near(spin(q, Y), normal);
      // what it stands on stays on the ground: forward and sideways are at a right angle to the normal
      for (const v of [Z, X]) { const [x, y, z] = spin(q, v); expect(x * normal[0] + y * normal[1] + z * normal[2]).toBeCloseTo(0, 6); }
    }
  }
});

test('heading up a slope it leans back by the angle of the slope, as the old single angle did', () => {
  const rise = 0.3, q = onGround(0, rise, 0), [, y, z] = spin(q, Z); // south rises, it heads south
  expect(Math.atan2(y, z)).toBeCloseTo(Math.atan(rise), 6);
  near(q, turn(X, -Math.atan(rise)));
});
