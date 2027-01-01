import { expect, test } from 'vitest';
import { STEEPEST, slopeAt } from '../../apps/client/src/render/lamps.ts';

test('flat ground does not lean', () => {
  expect(slopeAt(() => 7, 3, 4, 2)).toEqual([0, 0]);
});

test('a slope is found again, whatever the place and the reach', () => {
  const hill = (x: number, z: number) => 5 + 0.1 * x - 0.2 * z;
  for (const [x, z, reach] of [[0, 0, 1], [40, -12, 2.5], [-7, 90, 0.5]]) {
    const [east, south] = slopeAt(hill, x, z, reach);
    expect(east).toBeCloseTo(0.1, 6);
    expect(south).toBeCloseTo(-0.2, 6);
  }
});

test('a wall or a step next to the lamp does not tip the light over', () => {
  const step = (x: number) => (x > 0.5 ? 3 : 0);
  const [east, south] = slopeAt(step, 0, 0, 2);
  expect(east).toBe(STEEPEST);
  expect(south).toBe(0);
  expect(slopeAt((x) => -step(x), 0, 0, 2)[0]).toBe(-STEEPEST);
});
