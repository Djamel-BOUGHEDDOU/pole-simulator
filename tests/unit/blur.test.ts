import { expect, test } from 'vitest';
import { BLUR_FRAGMENT, JUMP, SWING, LONGEST, MASK_GLSL, SAMPLES, SHUTTER, SMEAR_GLSL, away, bodyInPicture, createMotionBlur, isHeld, smear } from '../../apps/client/src/render/blur.ts';

// the real Three.js, for its cameras: by a path that is not a literal, so that the types of the build are not asked for
const T: any = await import(['..', '..', 'apps', 'client', 'node_modules', 'three', 'build', 'three.module.js'].join('/'));

/** A camera at a place, turned by yaw around the vertical, and its two matrices: from the picture to the world, from the world to the picture. */
function camera(x: number, y: number, z: number, yaw: number, aspect = 390 / 844) {
  const c = new T.PerspectiveCamera(68, aspect, 0.6, 600);
  c.position.set(x, y, z); c.rotation.set(0, yaw, 0, 'YXZ'); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  const to = new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  return { c, to: to.elements as number[], back: to.clone().invert().elements as number[] };
}
/** What the depth picture holds for a point this far in front of a camera. */
const depthAt = (far: number, c: any) => { const p = new T.Vector3(0, 0, -far).applyMatrix4(c.projectionMatrix); return p.z * 0.5 + 0.5; };

test('a camera that stands still smears nothing', () => {
  const a = camera(3, 2, 5, 0.4);
  for (const uv of [[0.5, 0.5], [0.1, 0.9], [0.98, 0.02]] as const) for (const far of [1, 8, 300]) {
    const v = smear(uv, depthAt(far, a.c), a.back, a.to);
    expect(Math.hypot(...v)).toBeLessThan(1e-6);
  }
});

test('a turn smears everything alike, near and far, against the turn', () => {
  const before = camera(0, 2, 0, 0), a = camera(0, 2, 0, 0.01); // turned a little to the left since the last frame
  const near = smear([0.5, 0.5], depthAt(2, a.c), a.back, before.to), far = smear([0.5, 0.5], depthAt(400, a.c), a.back, before.to);
  expect(near[0]).toBeCloseTo(far[0], 6); expect(near[1]).toBeCloseTo(0, 6);
  // what is in the middle now was left of it: the picture came from the left, by the angle times the length of the lens, half of it for the shutter
  expect(near[0]).toBeGreaterThan(0);
  expect(near[0]).toBeCloseTo(Math.tan(0.01) * a.c.projectionMatrix.elements[0] / 2 * SHUTTER, 5);
});

test('a step to the side smears what is near and leaves the far alone', () => {
  const before = camera(0, 2, 0, 0), a = camera(0.05, 2, 0, 0); // a step to the right
  const near = smear([0.5, 0.5], depthAt(3, a.c), a.back, before.to), mid = smear([0.5, 0.5], depthAt(30, a.c), a.back, before.to), sky = smear([0.5, 0.5], 1, a.back, before.to);
  expect(near[0]).toBeLessThan(0); // the world goes left when the camera goes right
  expect(Math.abs(near[0])).toBeGreaterThan(Math.abs(mid[0]) * 9);
  expect(Math.abs(sky[0])).toBeLessThan(1e-4);
  expect(mid[0]).toBeCloseTo(-0.05 / 30 * a.c.projectionMatrix.elements[0] / 2 * SHUTTER, 6);
});

test('never longer than the longest, and nothing for what was behind the camera', () => {
  const before = camera(0, 2, 0, 0), a = camera(0, 2, 0, 0.6);
  const v = smear([0.3, 0.6], depthAt(10, a.c), a.back, before.to);
  expect(Math.hypot(...v)).toBeCloseTo(LONGEST, 9);
  const turned = camera(0, 2, 0, Math.PI);
  expect(smear([0.5, 0.5], depthAt(10, turned.c), turned.back, before.to)).toEqual([0, 0]);
});

test('the depth picture read as a distance', () => {
  const { c } = camera(0, 0, 0, 0);
  for (const far of [0.6, 1, 7.5, 120, 600]) expect(away(depthAt(far, c), 0.6, 600)).toBeCloseTo(far, 3);
});

test("the player's body in the picture: its place, its size, and what is part of it", () => {
  const { c } = camera(0, 2, 8, 0); // looks along -z at a player standing 8 in front of it, feet at y = 1
  const b = bodyInPicture({ x: 0, y: 1, z: 0 }, 2, 1, c.matrixWorldInverse.elements, c.projectionMatrix.elements)!;
  expect(b.u).toBeCloseTo(0.5, 6); expect(b.v).toBeCloseTo(0.5, 6); expect(b.away).toBeCloseTo(8, 6);
  expect(b.high).toBeGreaterThan(1 * c.projectionMatrix.elements[5] / 8 / 2); // half its height in the picture, and a margin
  expect(b.high).toBeLessThan(1.4 * c.projectionMatrix.elements[5] / 8 / 2);
  expect(isHeld([0.5, 0.5], 8, b)).toBe(true);
  expect(isHeld([0.5, 0.5 + b.high * 0.9], 8.4, b)).toBe(true); // the head
  expect(isHeld([0.5, 0.5], 40, b)).toBe(false); // a wall far behind, seen past the body
  expect(isHeld([0.5 + b.wide * 1.5, 0.5], 8, b)).toBe(false); // somebody beside
  expect(isHeld([0.5, 0.5], 8, null)).toBe(false);
  expect(bodyInPicture({ x: 0, y: 1, z: 20 }, 2, 1, c.matrixWorldInverse.elements, c.projectionMatrix.elements)).toBeNull(); // behind the camera
});

test('the shader is written with the same numbers', () => {
  expect(SMEAR_GLSL).toContain(SHUTTER.toFixed(3));
  expect(SMEAR_GLSL.split(LONGEST.toFixed(4)).length).toBe(3);
  expect(SAMPLES).toBeGreaterThanOrEqual(4);
  expect(BLUR_FRAGMENT).toContain(SMEAR_GLSL); expect(BLUR_FRAGMENT).toContain(MASK_GLSL);
});

test('the depth picture is read with all its digits', () => {
  // a sampler has low precision unless told otherwise, and this version of Three.js says nothing: on a phone the distance would have 8 bits
  expect(BLUR_FRAGMENT).toContain('uniform highp sampler2D deep;');
});

test('one frame is two passes: the world into a picture, the picture smeared onto the screen, counted as one frame', () => {
  // a renderer that counts as Three.js does: from nothing at each pass
  const log: string[] = [], render = { calls: 0, triangles: 0, points: 0, lines: 0, frame: 0 };
  const rd = { info: { render }, getDrawingBufferSize: (v: any) => v.set(780, 1688), setRenderTarget: (t: any) => log.push(t ? 'picture' : 'screen'),
    render(s: any) { const smear = s.children.length == 1 && s.children[0].material?.isShaderMaterial; log.push(smear ? 'smear' : 'world'); render.frame++; Object.assign(render, smear ? { calls: 1, triangles: 2, points: 0, lines: 0 } : { calls: 300, triangles: 150000, points: 40, lines: 7 }); } };
  const blur = createMotionBlur(T, rd), scene = new T.Scene(), { c } = camera(0, 2, 0, 0);
  blur.draw(scene, c, true, null);
  expect(log).toEqual(['picture', 'world', 'screen', 'smear']);
  expect(render).toEqual({ calls: 301, triangles: 150002, points: 40, lines: 7, frame: 1 });
  blur.draw(scene, c, true, null);
  expect(render).toEqual({ calls: 301, triangles: 150002, points: 40, lines: 7, frame: 2 });
  blur.stop();
});

test('a renderer that draws nothing, as in the tests that need no picture, counts nothing twice', () => {
  const render = { calls: 300, triangles: 150000, points: 40, lines: 7, frame: 9 };
  const blur = createMotionBlur(T, { info: { render }, getDrawingBufferSize: (v: any) => v.set(780, 1688), setRenderTarget() {}, render() {} }), { c } = camera(0, 2, 0, 0);
  for (let i = 0; i < 5; i++) blur.draw(new T.Scene(), c, true, null);
  expect(render).toEqual({ calls: 300, triangles: 150000, points: 40, lines: 7, frame: 9 });
});

test('the picture follows the size of the screen, and the frame in which it changes is not smeared', () => {
  let wide = 780, high = 1688, sent: any = null, pane: any = null;
  const rd = { info: { render: { calls: 0, triangles: 0, points: 0, lines: 0, frame: 0 } }, getDrawingBufferSize: (v: any) => v.set(wide, high), setRenderTarget() {}, render(s: any) { if (s.children[0]?.material?.isShaderMaterial) { pane = s.children[0]; sent = pane.material.uniforms; } } };
  const blur = createMotionBlur(T, rd), scene = new T.Scene(), { c } = camera(0, 2, 0, 0);
  const moves = () => { const m = new T.Matrix4().multiplyMatrices(sent.was.value, sent.back.value).elements as number[]; return m.some((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) > 1e-5); };
  blur.draw(scene, c, true, null);
  c.position.x += 0.3; blur.draw(scene, c, true, null); expect(moves()).toBe(true);
  [wide, high] = [1688, 780]; // the phone is turned on its side
  c.position.x += 0.3; blur.draw(scene, c, true, null);
  expect(moves()).toBe(false);
  expect([sent.picture.value.image.width, sent.picture.value.image.height]).toEqual([1688, 780]);
  expect([sent.pixel.value.x, sent.pixel.value.y]).toEqual([1 / 1688, 1 / 780]);
  c.position.x += 0.3; blur.draw(scene, c, true, null); expect(moves()).toBe(true); // and on it goes
  const gone: string[] = [];
  sent.deep.value.addEventListener('dispose', () => gone.push('depth')); pane.geometry.addEventListener('dispose', () => gone.push('pane')); pane.material.addEventListener('dispose', () => gone.push('shader'));
  blur.stop();
  expect(gone.sort()).toEqual(['depth', 'pane', 'shader']); // given up: what it took from the graphics chip is handed back
});

test('the first frame, a camera that was put or turned elsewhere, and a frame said to be still: none of them smears', () => {
  const rd = { info: { render: { calls: 0, triangles: 0, points: 0, lines: 0, frame: 0 } }, getDrawingBufferSize: (v: any) => v.set(780, 1688), setRenderTarget() {}, render(s: any) { if (s.children[0]?.material?.isShaderMaterial) sent = s.children[0].material.uniforms; } };
  let sent: any = null;
  const blur = createMotionBlur(T, rd), scene = new T.Scene(), { c } = camera(0, 2, 0, 0);
  const moves = () => { const m = new T.Matrix4().multiplyMatrices(sent.was.value, sent.back.value).elements as number[]; return m.some((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) > 1e-5); };
  blur.draw(scene, c, true, null); expect(moves()).toBe(false); // nothing before the first frame
  c.position.x += 0.3; blur.draw(scene, c, true, null); expect(moves()).toBe(true); // a step
  c.position.x += 0.3; blur.draw(scene, c, false, null); expect(moves()).toBe(false); // the caller says: a new view
  c.position.x += JUMP + 0.1; blur.draw(scene, c, true, null); expect(moves()).toBe(false); // too far for one frame
  c.rotation.y += SWING + 0.05; blur.draw(scene, c, true, null); expect(moves()).toBe(false); // turned too far for one frame
  c.rotation.y += 0.02; blur.draw(scene, c, true, { x: 0, y: 0, z: -8, tall: 2, wide: 1 }); expect(moves()).toBe(true); // a turn, with the body
  expect(sent.body.value.z).toBeGreaterThan(0); expect(sent.bodySize.value.x).toBeGreaterThan(0);
  expect([sent.pixel.value.x, sent.pixel.value.y]).toEqual([1 / 780, 1 / 1688]);
  expect([sent.range.value.x, sent.range.value.y]).toEqual([c.near, c.far]);
});
