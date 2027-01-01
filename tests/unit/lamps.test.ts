import { expect, test } from 'vitest';
import { STEEPEST, createLampLight, nightOf, slopeAt } from '../../apps/client/src/render/lamps.ts';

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

test('the lamps are on the whole night, also after midnight, and off all day', () => {
  for (const minute of [0, 1, 200, 349, 1210, 1300, 1439.9]) expect(nightOf(minute)).toBe(1);
  for (const minute of [430, 465, 780, 1000, 1080]) expect(nightOf(minute)).toBe(0);
  expect(nightOf(1145)).toBeCloseTo(0.5, 6); // coming on, as before
  expect(nightOf(390)).toBeCloseTo(0.5, 6); // going off at dawn
  for (let minute = 0; minute < 1440; minute += 0.5) expect(Math.abs(nightOf(minute + 0.5) - nightOf(minute))).toBeLessThan(0.01);
});

/** Three.js, as far as createLampLight uses it. */
function fakeThree() {
  class Material { visible = true; constructor(given: object) { Object.assign(this, given); } }
  class Geometry { attributes: Record<string, unknown> = {}; rotateX() { return this; } translate() { return this; } setAttribute(name: string, a: unknown) { this.attributes[name] = a; } setIndex() {} }
  class InstancedMesh { frustumCulled = true; matrixAutoUpdate = true; renderOrder = 0; placed = 0; constructor(public geometry: Geometry, public material: Material, public count: number) {} setMatrixAt() { this.placed++; } }
  class Object3D { position = { set() {} }; rotation = { y: 0 }; matrix = {}; updateMatrix() {} }
  class Vector2 { constructor(public x: number, public y: number) {} set(x: number, y: number) { this.x = x; this.y = y; } }
  class Attribute { constructor(public array: ArrayLike<number>, public size: number) {} }
  return { ShaderMaterial: Material, CircleGeometry: Geometry, BufferGeometry: Geometry, InstancedMesh, Object3D, Vector2, Float32BufferAttribute: Attribute, InstancedBufferAttribute: Attribute,
    AdditiveBlending: 2, CustomBlending: 5, AddEquation: 100, DstColorFactor: 208, OneFactor: 201, DoubleSide: 2 };
}

test('by day the lights are not drawn at all, except in the first picture, which builds their shaders', () => {
  const light = createLampLight(fakeThree(), [[0, 0, 0], [10, 4, 1]], () => 0, false), shown = () => light.meshes.map(m => m.material.visible);
  expect(light.meshes.map(m => m.count)).toEqual([2, 2]);
  expect(light.meshes.map(m => m.placed)).toEqual([2, 2]);
  expect(shown()).toEqual([false, false]);
  light.set(0, 100, 300);
  expect(shown()).toEqual([true, true]); // once, with no light in them
  expect(light.meshes[0].material.uniforms.power.value).toBe(0);
  light.set(0, 100, 300);
  expect(shown()).toEqual([false, false]);
  light.set(0.4, 80, 250);
  expect(shown()).toEqual([true, true]);
  expect(light.meshes[1].material.uniforms.power.value).toBe(0.4);
  expect([light.meshes[1].material.uniforms.fade.value.x, light.meshes[1].material.uniforms.fade.value.y]).toEqual([80, 250]);
  light.set(0, 80, 250);
  expect(shown()).toEqual([false, false]);
});
