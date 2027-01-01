import { expect, test } from 'vitest';
import { DENSITY, FUR_FRAGMENT, FUR_VERTEX, createFur, furShader, groom, hairAt } from '../../apps/client/src/render/fur.ts';
import { linearLight } from '../../apps/client/src/render/daylight.ts';

type Vec3 = [number, number, number];
const len = (v: ArrayLike<number>, i = 0) => Math.hypot(v[i], v[i + 1], v[i + 2]);
const dot = (a: ArrayLike<number>, b: ArrayLike<number>, i = 0) => a[i] * b[0] + a[i + 1] * b[1] + a[i + 2] * b[2];
/** The real Three.js of the game. Its path is not written as a literal: it has no types, and the tests need none. */
const three = async (): Promise<any> => import(['..', '..', 'apps', 'client', 'node_modules', 'three', 'build', 'three.module.js'].join('/'));

test('every hair is as long as its coat says, and a part without a coat has none', () => {
  // two corners of a back (looking up), one of a collar, two of a belly (looking down)
  const normals = [0, 1, 0, 0.6, 0.8, 0, 1, 0, 0, 0, -1, 0, 0, -0.8, 0.6];
  const g = groom(normals, [2, 1, 2], [{ long: 0.07, lay: 0.6 }, null, { long: 0.04, lay: 0.3 }], [0, -0.35, -1]);
  expect(g.length).toBe(20);
  for (const i of [0, 1]) { expect(len(g, i * 4)).toBeCloseTo(0.07, 6); expect(g[i * 4 + 3]).toBeCloseTo(0.07, 6); }
  expect([...g.slice(8, 12)]).toEqual([0, 0, 0, 0]);
  for (const i of [3, 4]) { expect(len(g, i * 4)).toBeCloseTo(0.04, 6); expect(g[i * 4 + 3]).toBeCloseTo(0.04, 6); }
});

test('hair is combed towards the tail, and never into the body', () => {
  const normals = [0, 1, 0, 1, 0, 0, -1, 0, 0, 0, -1, 0, 0, 0.6, 0.8];
  const g = groom(normals, [5], [{ long: 0.1, lay: 0.6 }], [0, -0.35, -1]);
  for (let i = 0; i < 5; i++) {
    const n = normals.slice(i * 3, i * 3 + 3);
    expect(dot(g, n, i * 4)).toBeGreaterThan(0.1 * 0.35); // it stands out of the skin
    expect(g[i * 4 + 2]).toBeLessThan(0); // and leans back
  }
  expect(g[4 * 0 + 2]).toBeLessThan(-0.05); // on the back: well towards the tail
});

test('where the comb goes straight into the skin or out of it, the hair stands straight', () => {
  const g = groom([0, 0, 1, 0, 0, -1], [2], [{ long: 0.05, lay: 0.9 }], [0, 0, -1]);
  expect([...g].every(Number.isFinite)).toBe(true);
  expect(g[2]).toBeCloseTo(0.05, 6); // the chest: straight forward
  expect(g[6]).toBeCloseTo(-0.05, 6); // under the tail: straight back
});

test('packed normals need no unit, and a list that does not fit the model is refused', () => {
  const g = groom(new Int16Array([0, 32767, 0]), [1], [{ long: 0.08, lay: 0 }], [0, 0, -1]);
  expect(g[1]).toBeCloseTo(0.08, 5);
  expect(() => groom([0, 1, 0, 0, 1, 0], [1], [null], [0, 0, -1])).toThrow(/corners/);
  expect(() => groom([0, 1, 0], [1], [null, null], [0, 0, -1])).toThrow(/coats/);
});

test('a hair leaves the skin straight, ends at its tip, and is never longer than the coat', () => {
  const normal: Vec3 = [0, 1, 0], long = 0.07, tip = [...groom(normal, [1], [{ long, lay: 0.7 }], [0, -0.35, -1]).slice(0, 3)] as Vec3;
  hairAt(normal, tip, long, 0).forEach(v => expect(Math.abs(v)).toBe(0));
  hairAt(normal, tip, long, 1).forEach((v, i) => expect(v).toBeCloseTo(tip[i], 9));
  const first = hairAt(normal, tip, long, 0.01);
  expect(dot(first, normal) / len(first)).toBeGreaterThan(0.999); // out of the skin along the normal
  let before = 0;
  for (let s = 0.05; s <= 1.0001; s += 0.05) {
    const far = len(hairAt(normal, tip, long, s));
    expect(far).toBeGreaterThan(before); // each shell lies outside the one before
    expect(far).toBeLessThanOrEqual(long + 1e-9);
    before = far;
  }
});

test('the shader text moves a corner as hairAt does, with the same numbers', () => {
  expect(FUR_VERTEX).toContain('objectNormal*(furGroom.w*furLayer*(1.0-furLayer))+furGroom.xyz*(furLayer*furLayer)');
  expect(FUR_FRAGMENT).toContain(`*${DENSITY.toFixed(1)}`);
  for (const text of [FUR_VERTEX, FUR_FRAGMENT]) expect(text).not.toMatch(/[^.\d]\d+[,)*;]/); // no whole numbers where a phone wants 1.0
});

test('the fur goes into the lit shader of this version of Three.js, after the light was made linear', async () => {
  const T = await three();
  expect(T.REVISION).toBe('128');
  linearLight(T);
  const shader = { vertexShader: T.ShaderLib.lambert.vertexShader as string, fragmentShader: T.ShaderLib.lambert.fragmentShader as string, uniforms: {} as Record<string, unknown> };
  const solid = { value: 0 };
  furShader.call({ userData: { solid } }, shader);
  expect(shader.uniforms.furSolid).toBe(solid);
  expect(shader.vertexShader.split('furGroom.xyz*(furLayer*furLayer)').length).toBe(2);
  expect(shader.vertexShader).toContain('attribute vec4 furGroom;');
  expect(shader.fragmentShader.split('discard;').length).toBe(2);
  // the hairs are painted before the colour is squared into light, and before the film curve
  expect(shader.fragmentShader.indexOf('furShade')).toBeGreaterThan(0);
  expect(shader.fragmentShader.lastIndexOf('furShade')).toBeLessThan(shader.fragmentShader.indexOf('diffuseColor.rgb*=diffuseColor.rgb;'));
});

test('a shader without the places the fur hooks into is refused, not drawn as a fat animal', () => {
  const ok = { vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>', uniforms: {} };
  expect(() => furShader.call({ userData: { solid: { value: 0 } } }, { ...ok })).not.toThrow();
  for (const gone of ['#include <begin_vertex>', '#include <project_vertex>']) expect(() => furShader.call({ userData: { solid: { value: 0 } } }, { ...ok, vertexShader: ok.vertexShader.replace(gone, '') })).toThrow(/Three.js changed/);
  expect(() => furShader.call({ userData: { solid: { value: 0 } } }, { ...ok, fragmentShader: '#include <common>' })).toThrow(/Three.js changed/);
});

test('a coat is one draw: as many copies of the body as there are layers, sharing its corners', async () => {
  const T = await three(), body = new T.SphereGeometry(0.3, 8, 6), n = body.attributes.position.count;
  const fur = createFur(T, 5), coat = fur.coat(), shell = fur.shell(body, groom(body.attributes.normal.array, [n], [{ long: 0.07, lay: 0.6 }], [0, -0.35, -1]), 0.07, coat.material);
  expect(shell.isInstancedMesh).toBe(true);
  expect(shell.count).toBe(5);
  expect(shell.castShadow).toBe(false);
  expect(shell.geometry.attributes.position).toBe(body.attributes.position); // no second copy in the memory of the graphics chip
  expect(shell.geometry.index).toBe(body.index);
  expect([...shell.geometry.attributes.furLayer.array].map(v => +v.toFixed(3))).toEqual([0.2, 0.4, 0.6, 0.8, 1]);
  expect(shell.geometry.attributes.furLayer.isInstancedBufferAttribute).toBe(true);
  expect(shell.geometry.attributes.furGroom.count).toBe(n);
  const m = new T.Matrix4();
  for (let i = 0; i < 5; i++) { shell.getMatrixAt(i, m); expect(m.equals(new T.Matrix4())).toBe(true); }
  expect(shell.geometry.boundingSphere.radius).toBeCloseTo(body.boundingSphere.radius + 0.07, 6); // the hair is not cut off at the edge of the screen
  expect(body.attributes.furGroom).toBeUndefined(); // the body itself is left as it was
});

test('a coat that is given back takes nothing of the body with it', async () => {
  const T = await three(), body = new T.SphereGeometry(0.3, 8, 6), n = body.attributes.position.count, before = Object.keys(body.attributes).sort(), corners = body.attributes.position, order = body.index;
  const fur = createFur(T, 5), coat = fur.coat(), shell = fur.shell(body, groom(body.attributes.normal.array, [n], [{ long: 0.07, lay: 0.6 }], [0, -0.35, -1]), 0.07, coat.material);
  const gone: string[] = []; let forgotten: string[] = [], list: unknown = 0;
  // what the renderer is told to forget is what the shape still holds at that moment
  shell.geometry.addEventListener('dispose', () => { gone.push('shape'); forgotten = Object.keys(shell.geometry.attributes).sort(); list = shell.geometry.index; });
  shell.addEventListener('dispose', () => gone.push('copies'));
  fur.drop(shell);
  expect(gone.sort()).toEqual(['copies', 'shape']);
  expect(forgotten).toEqual(['furGroom', 'furLayer']); // the hair, and not the corners another dog of the same kind is drawn with
  expect(list).toBeNull();
  expect(Object.keys(body.attributes).sort()).toEqual(before);
  expect(body.attributes.position).toBe(corners); expect(body.index).toBe(order);
});

test('each animal has its own coat, all coats share one program, and far away the hairs close into a smooth coat', async () => {
  const T = await three(), fur = createFur(T, 5), a = fur.coat(), b = fur.coat();
  expect(a.material).not.toBe(b.material);
  expect(a.material.customProgramCacheKey()).toBe(b.material.customProgramCacheKey());
  expect(a.material.vertexColors).toBe(true);
  a.near(2); b.near(30);
  expect(a.material.userData.solid.value).toBe(0);
  expect(b.material.userData.solid.value).toBeGreaterThanOrEqual(1);
  let before = -1;
  for (let far = 0; far < 40; far += 0.5) { a.near(far); expect(a.material.userData.solid.value).toBeGreaterThanOrEqual(before); before = a.material.userData.solid.value; }
  expect(createFur(T, 0).layers).toBe(0);
});
