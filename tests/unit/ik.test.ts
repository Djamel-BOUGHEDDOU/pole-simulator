import { expect, test } from 'vitest';
import { APART, SHIN, SINK, THIGH, type Walker, footAt, plant, reach, step } from '../../apps/client/src/render/ik.ts';

test('a straight leg puts the sole straight under the hip', () => {
  const [forward, down] = footAt(0, 0);
  expect(forward).toBeCloseTo(0, 9);
  expect(down).toBeCloseTo(THIGH + SHIN, 9);
});

test('the angles found put the sole where it was asked', () => {
  for (const [forward, down] of [[0, 1.5], [0.4, 1.3], [-0.5, 1.2], [0.2, 0.9], [0.9, 0.6], [-0.3, 0.5], [0, 0.4]]) {
    const [hip, knee] = reach(forward, down), [f, d] = footAt(hip, knee);
    expect(f).toBeCloseTo(forward, 6);
    expect(d).toBeCloseTo(down, 6);
    expect(knee).toBeGreaterThanOrEqual(0); // a knee does not bend forward
  }
});

test('a walk drawn by hand comes back unchanged: for a knee that bends backward there is one answer', () => {
  for (const [hip, knee] of [[-0.5, 0.3], [0.4, 0.08], [0, 0.6], [-1.02, 1.28], [0.3, 1.1]]) {
    const [h, k] = reach(...footAt(hip, knee));
    expect(h).toBeCloseTo(hip, 6);
    expect(k).toBeCloseTo(knee, 6);
  }
});

test('too far, the leg stretches towards the place; too near, it folds and does not break', () => {
  const [hip, knee] = reach(3, 3);
  expect(knee).toBeLessThan(0.05);
  expect(hip).toBeCloseTo(-Math.PI / 4, 1);
  for (const v of reach(0, 0.001)) expect(Number.isFinite(v)).toBe(true);
  for (const v of reach(0, 0)) expect(Number.isFinite(v)).toBe(true);
});

/** A body with joints that only remember their angle. */
function walker(pose: Partial<Record<number, number>> = {}) {
  const z = new Float32Array(14);
  for (const [i, v] of Object.entries(pose)) z[+i] = v!;
  const joint = (i: number) => ({ rotation: { x: z[i] } });
  const c: Walker = { x: 0, z: 0, ry: 0, sp: 0, jh: 0, g: { scale: { x: 0.8 } }, bd: { position: { y: 0 } }, J: Array.from({ length: 8 }, (_, i) => joint(i)) };
  const settle = (ground: (x: number, z: number) => number, free = false, steps = 300) => { for (let i = 0; i < steps; i++) { c.bd.position.y = 0; plant(c, z, ground, 1 / 60, free); } };
  return { c, z, settle, angles: () => [4, 5, 6, 7].map(i => c.J[i].rotation.x as number) };
}

test('on flat ground nothing changes', () => {
  const w = walker({ 4: -0.4, 5: 0.1, 6: 0.4, 7: 0.5 });
  w.settle(() => 0);
  [-0.4, 0.1, 0.4, 0.5].forEach((v, i) => expect(w.angles()[i]).toBeCloseTo(v, 5));
  expect(w.c.bd.position.y).toBeCloseTo(0, 6);
});

test('across a slope the hips come down to the lower foot and the knee of the higher one bends', () => {
  const w = walker({ 5: 0.05, 7: 0.05 }), rise = 0.5; // the ground rises to the east, the body faces south: one foot stands higher
  w.settle(x => x * rise);
  const [, leftKnee, , rightKnee] = w.angles(), step = rise * APART; // what the ground rises over half the width of the feet, in the units of the body
  expect(w.c.bd.position.y).toBeCloseTo(-step, 3);
  expect(Math.max(leftKnee, rightKnee)).toBeGreaterThan(0.3);
  expect(Math.min(leftKnee, rightKnee)).toBeCloseTo(0.05, 2);
  // both soles are on the ground: each sole is as far under the hips as the ground under it
  const f = w.c.feet!;
  [0, 1].forEach(i => { const [, down] = footAt(w.angles()[i * 2], w.angles()[i * 2 + 1]); expect(down).toBeCloseTo(footAt(0, 0.05)[1] + f[2] - f[i], 4); });
});

test('the body turned round, it is the other knee that bends', () => {
  const a = walker({ 5: 0.05, 7: 0.05 }), b = walker({ 5: 0.05, 7: 0.05 });
  b.c.ry = Math.PI;
  a.settle(x => x * 0.5); b.settle(x => x * 0.5);
  expect(a.angles()[1] > a.angles()[3]).toBe(b.angles()[1] < b.angles()[3]);
});

test('a ledge is not a step: the foot does not go down a wall, and nobody crouches beside one', () => {
  const w = walker({ 5: 0.05, 7: 0.05 });
  w.settle(x => (x > 0.05 ? -5 : 0));
  expect(w.c.bd.position.y).toBeCloseTo(0, 6);
  [0, 0.05, 0, 0.05].forEach((v, i) => expect(w.angles()[i]).toBeCloseTo(v, 5));
});

test('between a step and a ledge the foot follows less and less, without a jump', () => {
  expect(step(0.3)).toBe(0.3);
  expect(step(-0.4)).toBe(-0.4);
  expect(step(0.6)).toBe(0);
  expect(step(-3)).toBe(0);
  for (let g = -0.7; g < 0.7; g += 0.01) expect(Math.abs(step(g + 0.01) - step(g))).toBeLessThan(0.05);
});

test('walking up an ordinary slope, the walk stays exactly as it was drawn', () => {
  const w = walker();
  w.c.sp = 3;
  for (let i = 0; i < 300; i++) {
    const q = Math.sin(i * 0.12) * 0.55, bend = Math.max(0, Math.cos(i * 0.12)) * 0.5 + 0.08; // the legs swing, as in the walk of pose()
    w.z[4] = -q; w.z[6] = q; w.z[5] = bend; w.z[7] = 0.08;
    w.c.bd.position.y = 0; plant(w.c, w.z, (_x, z) => z * 0.15, 1 / 60, false);
    [4, 5, 6, 7].forEach((joint, n) => expect(w.angles()[n]).toBeCloseTo(w.z[joint], 5));
    expect(w.c.bd.position.y).toBeCloseTo(0, 6);
  }
});

test('walking into ground that rises steeply, the foot in front is lifted out of it, and no further', () => {
  const w = walker({ 4: -0.5, 5: 0.08, 6: 0.5, 7: 0.08 }), rise = 0.45, HIPS = 1.56; // the left foot far in front
  w.c.sp = 3;
  const drawn = footAt(-0.5, 0.08);
  expect(HIPS - drawn[1]).toBeLessThan(drawn[0] * rise - SINK); // as drawn, it would be deep in the ground
  w.settle((_x, z) => z * rise);
  const [forward, down] = footAt(w.angles()[0], w.angles()[1]);
  expect(forward).toBeCloseTo(drawn[0], 4);
  expect(HIPS - down).toBeCloseTo(drawn[0] * rise - SINK, 3); // the sole at the ground, not above it
  [0.5, 0.08].forEach((v, n) => expect(w.angles()[2 + n]).toBeCloseTo(v, 5)); // the foot behind is left alone
  expect(w.c.bd.position.y).toBeCloseTo(0, 6);
});

test('when it stops, the hips come down; when it walks off, they come back up', () => {
  const w = walker({ 5: 0.05, 7: 0.05 });
  w.settle(x => x * 0.5);
  const standing = w.c.bd.position.y;
  expect(standing).toBeLessThan(-0.05);
  w.c.sp = 3; w.settle(x => x * 0.5);
  expect(w.c.bd.position.y).toBeCloseTo(0, 4);
  expect(Math.max(w.angles()[1], w.angles()[3])).toBeGreaterThan(0.3); // the higher foot still stands on its ground
  w.c.sp = 0; w.settle(x => x * 0.5);
  expect(w.c.bd.position.y).toBeCloseTo(standing, 4);
});

test('sitting, lying, in the air or on a bike, the feet are left alone', () => {
  for (const [pose, free, jump] of [[{ 11: -0.67 }, true, 0], [{ 12: -1.5 }, false, 0], [{}, true, 0], [{}, false, 0.4]] as [Record<number, number>, boolean, number][]) {
    const w = walker({ 4: -0.3, 5: 0.4, 6: 0.2, 7: 0.1, ...pose });
    w.c.jh = jump;
    w.settle(x => x * 0.5, free);
    [-0.3, 0.4, 0.2, 0.1].forEach((v, i) => expect(w.angles()[i]).toBeCloseTo(v, 6));
    expect(w.c.bd.position.y).toBe(0);
  }
});

test('the guard of a fighter goes up and down: the feet stay planted, nothing switches on and off', () => {
  const w = walker({ 4: -0.3, 5: 0.35, 6: 0.25, 7: 0.35 }), drops: number[] = [];
  for (let i = 0; i < 600; i++) {
    w.z[11] = -0.08 + Math.sin(i * 0.1) * 0.03; // as in pose(): from -0.11 to -0.05
    w.c.bd.position.y = 0; plant(w.c, w.z, x => x * 0.5, 1 / 60, false);
    if (i > 300) drops.push(w.c.bd.position.y);
  }
  expect(Math.max(...drops)).toBeLessThan(-0.05);
  expect(Math.max(...drops) - Math.min(...drops)).toBeLessThan(0.002);
  expect(w.c.feet![3]).toBeCloseTo(1, 3);
});

test('it comes and goes softly, never in one picture', () => {
  const w = walker({ 5: 0.05, 7: 0.05 });
  w.settle(x => x * 0.5, false, 1);
  const first = Math.abs(w.c.bd.position.y);
  w.settle(x => x * 0.5, false, 200);
  const full = Math.abs(w.c.bd.position.y);
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(full * 0.2);
  w.settle(x => x * 0.5, true, 1);
  expect(Math.abs(w.c.bd.position.y)).toBeGreaterThan(full * 0.5);
  w.settle(x => x * 0.5, true, 200);
  expect(w.c.bd.position.y).toBe(0);
});
