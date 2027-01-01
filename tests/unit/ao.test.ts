import { expect, test } from 'vitest';
import { bakeSky, groundShade, skyline, skySeen } from '../../apps/client/src/render/ao.ts';

const flat = () => 0;
/** A wall 10 high along x = 0, on its east side the open ground. */
const wall = (high: number) => (x: number) => (x < 0 ? high : 0);

test('open ground sees the whole sky, a hollow sees less', () => {
  expect(skySeen(flat, 3, 4, 0, 12)).toBe(1);
  expect(skySeen((x, z) => 0.3 * x - 0.1 * z, 5, 5, 0.3 * 5 - 0.1 * 5, 12)).toBeGreaterThan(0.93); // a slope hides only a little, uphill
  const bowl = (x: number, z: number) => 0.05 * (x * x + z * z);
  expect(skySeen(bowl, 0, 0, 0, 12)).toBeLessThan(0.8);
});

test('the foot of a wall is darker than a step away, and far from it nothing is left', () => {
  const at = (x: number) => skySeen(wall(10), x, 0, 0, 12);
  expect(at(0.3)).toBeLessThan(0.62); // half of the sky is wall
  expect(at(0.3)).toBeGreaterThan(0.45); // but the other half is all there
  for (const [near, far] of [[0.3, 1], [1, 3], [3, 6], [6, 11]]) expect(at(near)).toBeLessThan(at(far));
  expect(at(13)).toBe(1); // out of reach
  expect(at(0.3)).toBeLessThan(skySeen(wall(2), 0.3, 0, 0, 12) - 0.02); // a low wall hides less
});

test('a corner between two walls is darker than one wall, a lane between two darker again', () => {
  const corner = (x: number, z: number) => (x < 0 || z < 0 ? 10 : 0), lane = (x: number) => (x < 0 || x > 3 ? 10 : 0);
  const one = skySeen(wall(10), 1.5, 40, 0, 12);
  expect(skySeen(corner, 1.5, 1.5, 0, 12)).toBeLessThan(one - 0.1);
  expect(skySeen(lane, 1.5, 40, 0, 12)).toBeLessThan(one - 0.2);
});

test('it is the same whichever way the world is turned, and the same every time', () => {
  const east = skySeen(wall(10), 2, 0, 0, 12), north = skySeen((_, z) => (z < 0 ? 10 : 0), 0, 2, 0, 12), west = skySeen(x => (x > 0 ? 10 : 0), -2, 0, 0, 12);
  expect(north).toBeCloseTo(east, 6);
  expect(west).toBeCloseTo(east, 6);
  expect(skySeen(wall(10), 2, 0, 0, 12)).toBe(east);
});

test('the skyline: what stands where, from the outlines of the buildings', () => {
  // a square building 6 high with a courtyard, on ground that rises to the east
  const ground = (x: number) => x * 0.1;
  const top = skyline([{ p: [[2, 2], [10, 2], [10, 10], [2, 10]], q: [[[5, 5], [7, 5], [7, 7], [5, 7]]], h: 6 }], ground, 0, 0, 1, 12, 12);
  expect(top.length).toBe(144);
  const at = (x: number, z: number) => top[Math.floor(z) * 12 + Math.floor(x)];
  expect(at(0.5, 0.5)).toBeCloseTo(0.05, 6); // outside: the ground
  expect(at(3.5, 3.5)).toBeCloseTo(0.35 + 6, 6); // on the building: its roof
  expect(at(6.5, 6.5)).toBeCloseTo(0.65, 6); // in the courtyard: the ground again
  expect(at(10.5, 6.5)).toBeCloseTo(1.05, 6); // just outside the east wall
  expect(top.filter((v, i) => v > ground((i % 12) + 0.5) + 1).length).toBe(64 - 4); // 8 x 8 cells less the 2 x 2 of the courtyard
  // a building that says where its foot is has a level roof, whatever the ground does under it
  const level = skyline([{ p: [[2, 2], [10, 2], [10, 10], [2, 10]], h: 6, y: 1 }], ground, 0, 0, 1, 12, 12);
  expect(level[3 * 12 + 3]).toBeCloseTo(7, 6); expect(level[3 * 12 + 9]).toBeCloseTo(7, 6); expect(level[0]).toBeCloseTo(0.05, 6);
});

test('the picture of the ground: bright in the open, dark at the walls, nothing darker than the limit', () => {
  const nx = 20, nz = 16, top = skyline([{ p: [[8, 6], [14, 6], [14, 12], [8, 12]], h: 8 }], flat, 0, 0, 1, nx, nz);
  const shade = bakeSky((x, z) => top[Math.min(nz - 1, Math.max(0, Math.floor(z))) * nx + Math.min(nx - 1, Math.max(0, Math.floor(x)))], flat, 0, 0, 2, nx / 2, nz / 2, { reach: 8, strength: 0.6 });
  expect(shade.length).toBe(nx / 2 * nz / 2);
  expect(shade[0]).toBeGreaterThan(240); // a far corner of the map
  const next = shade[4 * 10 + 3]; // the cell just west of the building, x 6 to 8, z 8 to 10
  expect(next).toBeLessThan(215);
  expect(next).toBeGreaterThan(255 * 0.4);
  expect(Math.min(...shade)).toBeGreaterThanOrEqual(Math.round(255 * 0.4)); // strength 0.6: never darker than 0.4
  // under the roof: along the walls the shade of the ground outside, so that stretching the picture does not pull any dark out, and
  // deeper in nothing at all
  expect(Math.abs(shade[4 * 10 + 4] - next)).toBeLessThan(25);
  expect(shade[4 * 10 + 5]).toBe(255);
});

test('the shade as a picture: grey, opaque, and the root of the light when the shader squares it', () => {
  const blocks = [{ p: [[8, 6], [14, 6], [14, 12], [8, 12]], h: 8 }];
  const s = groundShade(blocks, flat, 0, 0, 20, 16, 2, { reach: 8 });
  expect([s.nx, s.nz, s.rgba.length]).toEqual([10, 8, 320]);
  for (let k = 0; k < 80; k++) { expect(s.rgba[k * 4 + 1]).toBe(s.rgba[k * 4]); expect(s.rgba[k * 4 + 2]).toBe(s.rgba[k * 4]); expect(s.rgba[k * 4 + 3]).toBe(255); }
  const west = s.rgba[(4 * 10 + 3) * 4] / 255, plain = groundShade(blocks, flat, 0, 0, 20, 16, 2, { reach: 8, squared: false }).rgba[(4 * 10 + 3) * 4] / 255;
  expect(plain).toBeLessThan(0.85);
  expect(west * west).toBeCloseTo(plain, 1);
  expect(s.rgba[0]).toBe(255); // and in the open nothing is changed
});
