import { expect, test } from 'vitest';
import { metalnessOf, roughnessOf } from '../../apps/client/src/render/pbr.ts';
import { PROBE_GLSL, PROBE_RANGE } from '../../apps/client/src/render/sky.ts';

test('the shinier a surface was, the smoother it is now', () => {
  let last = 2;
  for (const shininess of [1, 12, 30, 60, 95, 400]) {
    const r = roughnessOf(shininess);
    expect(r).toBeGreaterThan(0);
    expect(r).toBeLessThanOrEqual(1);
    expect(r).toBeLessThan(last);
    last = r;
  }
  expect(roughnessOf(0)).toBe(1);
  expect(roughnessOf(95)).toBeLessThan(0.4); // glass
  expect(roughnessOf(12)).toBeGreaterThan(0.6); // a painted dome
});

test('what reflected much light is metal, what reflected little is not', () => {
  expect(metalnessOf(0x59636b)).toBeGreaterThan(0.4); // the shell of the library
  expect(metalnessOf(0x20241c)).toBeLessThan(0.1); // paint
  expect(metalnessOf(0x000000)).toBe(0);
  expect(metalnessOf(0xffffff)).toBe(1);
});

test('the picture of the sky that surfaces reflect keeps light up to four times white', () => {
  // the shader folds the light as the square root of (light / range): Three.js unfolds it by squaring, and the material multiplies by the range
  const fold = (light: number) => Math.sqrt(Math.min(light, PROBE_RANGE) / PROBE_RANGE), unfold = (v: number) => v * v * PROBE_RANGE;
  for (const light of [0, 0.02, 0.5, 1, 3.9]) expect(unfold(fold(light))).toBeCloseTo(light, 6);
  expect(unfold(fold(40))).toBe(PROBE_RANGE);
  expect(PROBE_GLSL).toContain(`sqrt(min(q,${PROBE_RANGE}.0)/${PROBE_RANGE}.0)`);
});
