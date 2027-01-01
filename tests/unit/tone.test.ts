import { expect, test } from 'vitest';
import { ACES_GLSL, EXPOSURE, aces, dec } from '../../apps/client/src/render/tone.ts';

const grey = (v: number) => aces([v, v, v])[0];

test('black stays black, and nothing leaves what a screen can show', () => {
  expect(grey(0)).toBe(0);
  for (const v of [0.001, 0.18, 1, 4, 64, 1e4]) for (const c of aces([v, v * 0.5, v * 0.1])) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1); }
});

test('more light is never darker', () => {
  let last = -1;
  for (let v = 0; v < 12; v += 0.01) { const now = grey(v); expect(now).toBeGreaterThanOrEqual(last); last = now; }
});

test('middle grey stays in the middle, and white rolls off instead of being cut', () => {
  expect(grey(0.18)).toBeGreaterThan(0.14);
  expect(grey(0.18)).toBeLessThan(0.26);
  expect(grey(1)).toBeGreaterThan(0.6);
  expect(grey(1)).toBeLessThan(0.9); // room is left above a white wall in the sun
  expect(grey(3)).toBeGreaterThan(grey(1) + 0.05); // and what is brighter still looks brighter
  expect(grey(16)).toBeGreaterThan(0.97);
});

test('shadows keep their depth', () => {
  expect(grey(0.02)).toBeLessThan(0.02);
});

test('a very bright colour goes towards white, as on film', () => {
  const [r, g, b] = aces([8, 0.4, 0.1]);
  expect(r).toBeGreaterThan(0.9);
  expect(g).toBeGreaterThan(0.25);
  expect(b).toBeGreaterThan(0.1);
  expect(r).toBeGreaterThan(g);
});

test('the shader is written from the same numbers as the function', () => {
  for (const n of [0.59719, 0.35458, 0.83777, 1.60475, -0.53108, 1.07602, 0.0245786, 0.983729, 0.238081, EXPOSURE]) expect(ACES_GLSL).toContain(dec(n));
  expect(ACES_GLSL).not.toMatch(/[^.\d]\d+[,)*]/); // no whole numbers: a phone refuses them where it expects a decimal
});

test('a number is written the way a shader reads it', () => {
  expect(dec(2)).toBe('2.0');
  expect(dec(-1)).toBe('-1.0');
  expect(dec(0.5)).toBe('0.5');
  expect(dec(0.1 + 0.2)).toBe('0.3');
  expect(dec(1e-7)).toBe('1e-7');
});
