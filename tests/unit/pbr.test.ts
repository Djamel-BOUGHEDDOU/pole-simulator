import { expect, test } from 'vitest';
import { createShine, metalnessOf, roughnessOf } from '../../apps/client/src/render/pbr.ts';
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
  // the shader folds the light as the square root of (light / range); Three.js unfolds it by squaring (GammaEncoding, checked below) and the material multiplies by the range
  expect(PROBE_GLSL).toContain(`sqrt(min(q,${PROBE_RANGE}.0)/${PROBE_RANGE}.0)`);
  expect(PROBE_RANGE).toBe(4);
});

/** Three.js, as far as createShine uses it. pictures counts the pictures of the sky. */
function fakeThree() {
  const seen = { pictures: 0 };
  class Target { texture = { sky: true }; constructor(public size: number, public options: Record<string, unknown>) {} }
  class CubeCamera { constructor(public near: number, public far: number, public target: Target) {} update(_renderer: unknown, world: Scene) { if (world.children.length) seen.pictures++; } }
  class Scene { children: unknown[] = []; add(o: unknown) { this.children.push(o); } }
  class Standard { physical = true; constructor(public given: Record<string, any>) {} }
  class Phong { physical = false; constructor(public given: Record<string, any>) {} }
  return { seen, T: { WebGLCubeRenderTarget: Target, CubeCamera, Scene, MeshStandardMaterial: Standard, MeshPhongMaterial: Phong, LinearMipmapLinearFilter: 1008, GammaEncoding: 3007, DoubleSide: 2 } };
}

test('on a small phone nothing changes: the old shine, no picture of the sky', () => {
  const { T, seen } = fakeThree(), shine = createShine(T, 0);
  expect(shine.physical).toBe(false);
  for (const m of [shine.solid(0x445566, 60, 0x59636b), shine.glass({}), shine.paint()]) { expect(m.physical).toBe(false); expect(m.given.envMap).toBeUndefined(); }
  expect(shine.solid(0x445566, 60, 0x59636b).given).toMatchObject({ color: 0x445566, shininess: 60, specular: 0x59636b });
  shine.watch({}); shine.update({}, 700); shine.update({}, 900);
  expect(seen.pictures).toBe(0);
});

test('elsewhere the three kinds of surface reflect one picture of the sky, unfolded to four times white', () => {
  const { T } = fakeThree(), shine = createShine(T, 32), all = [shine.solid(0x445566, 60, 0x59636b), shine.glass({}), shine.paint()];
  expect(shine.physical).toBe(true);
  for (const m of all) { expect(m.physical).toBe(true); expect(m.given.envMap).toBe(all[0].given.envMap); expect(m.given.envMapIntensity).toBe(PROBE_RANGE); }
  expect(all[0].given.envMap.sky).toBe(true);
  expect(all[0].given).toMatchObject({ roughness: roughnessOf(60), metalness: metalnessOf(0x59636b) });
  expect(all[2].given.vertexColors).toBe(true);
});

test('the sky is photographed 32 pixels wide, squared back by Three.js, and again only when the clock has moved, forwards or back', () => {
  const made: any[] = [], { T, seen } = fakeThree(), Target = T.WebGLCubeRenderTarget;
  T.WebGLCubeRenderTarget = class extends Target { constructor(size: number, options: Record<string, unknown>) { super(size, options); made.push(this); } };
  const shine = createShine(T, 32);
  expect(made[0].size).toBe(32);
  expect(made[0].options).toMatchObject({ generateMipmaps: true, encoding: T.GammaEncoding });
  shine.watch({});
  shine.update({}, 700); expect(seen.pictures).toBe(1);
  shine.update({}, 700.4); shine.update({}, 701.2); expect(seen.pictures).toBe(1);
  shine.update({}, 701.6); expect(seen.pictures).toBe(2);
  shine.update({}, 1300); expect(seen.pictures).toBe(3);
  shine.update({}, 2); expect(seen.pictures).toBe(4); // past midnight online, or a new day: the clock went back
  shine.update({}, 2.5); expect(seen.pictures).toBe(4);
});
