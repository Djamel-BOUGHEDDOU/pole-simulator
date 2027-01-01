import { expect, test } from 'vitest';
import { AIR_GLSL, RISE, ROWS, SET, TOWARDS_GLSL, cloudLight, skyColour, skyLight, skyParts, sunDirection, sunHeight, towards } from '../../apps/client/src/render/sky.ts';
import { aces } from '../../apps/client/src/render/tone.ts';

type Vec3 = [number, number, number];
const NOON = (RISE + SET) / 2, UP: Vec3 = [0, 1, 0];
/** The sun in the south, as high as it is at this minute. */
const sun = (minute: number) => sunDirection(minute, 0, 1);
/** Towards the horizon in the south (1) or in the north (-1), this many degrees up. */
const look = (side: number, degrees = 0): Vec3 => [0, Math.sin(degrees * Math.PI / 180), side * Math.cos(degrees * Math.PI / 180)];
/** A little above the horizon, this many degrees to the side of the south. */
const aside = (degrees: number): Vec3 => { const a = degrees * Math.PI / 180, e = 2 * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
const bright = ([r, g, b]: Vec3) => 0.3 * r + 0.59 * g + 0.11 * b;

test('the sun is up between sunrise and sunset, and highest in the middle', () => {
  expect(sunHeight(RISE)).toBeCloseTo(0, 5);
  expect(sunHeight(SET)).toBeCloseTo(0, 5);
  expect(sunHeight(RISE - 30)).toBeLessThan(0);
  expect(sunHeight(SET + 30)).toBeLessThan(0);
  expect(sunHeight(0)).toBeLessThan(-0.16); // deep night on both sides of midnight
  expect(sunHeight(1439)).toBeLessThan(-0.16);
  for (const m of [500, 700, 900, 1100]) expect(sunHeight(m)).toBeLessThanOrEqual(sunHeight(NOON));
});

test('the sun stands where the light comes from', () => {
  for (const m of [300, 430, NOON, 1140, 1300]) {
    const [x, y, z] = sunDirection(m, -3, 4);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6);
    expect(y).toBeCloseTo(sunHeight(m), 6);
    expect(x / z).toBeCloseTo(-3 / 4, 6);
    expect(z).toBeGreaterThan(0);
  }
});

test('air scatters blue light far more than red: the reason the sky is blue', () => {
  const [r, g, b] = skyLight(look(-1, 60), sun(NOON));
  expect(b / r).toBeGreaterThan(2.5);
  expect(b).toBeGreaterThan(g);
  expect(g).toBeGreaterThan(r);
});

test('at noon the sky is blue overhead and pale at the horizon', () => {
  const top = skyColour(UP, sun(560)), low = skyColour(look(-1), sun(560));
  expect(top[2]).toBeGreaterThan(top[0] + 0.25);
  expect(bright(low)).toBeGreaterThan(bright(top) + 0.2);
  expect(low[2]).toBeGreaterThan(low[0]); // pale, but still air
});

test('at sunset the light has crossed so much air that the blue is gone from it', () => {
  const s = sun(SET - 6), near = skyColour(aside(30), s), away = skyColour(aside(180), s), top = skyColour(UP, s);
  expect(near[0]).toBeGreaterThan(near[2] + 0.12); // warm on the side of the sun
  expect(near[0] - near[2]).toBeGreaterThan(away[0] - away[2]); // more than away from it
  expect(top[2]).toBeGreaterThan(top[0]); // and still blue overhead
  expect(bright(top)).toBeLessThan(bright(skyColour(UP, sun(560))));
});

test('the night is dark and blue, wherever the sun is hiding', () => {
  for (const m of [0, 200, 1300, 1439]) {
    const a = skyColour(look(1, 20), sun(m)), b = skyColour(look(-1, 20), sun(m));
    expect(bright(a)).toBeLessThan(0.16);
    expect(a[2]).toBeGreaterThan(a[0]);
    for (let i = 0; i < 3; i++) expect(a[i]).toBeCloseTo(b[i], 6);
  }
});

test('nothing jumps: not from one minute to the next, not from one degree to the next', () => {
  const views = [UP, look(1), look(-1), look(1, 25), look(-1, 40)];
  for (const d of views) {
    let last = skyColour(d, sun(0));
    for (let m = 1; m < 1440; m++) {
      const now = skyColour(d, sun(m));
      for (let i = 0; i < 3; i++) { expect(Number.isFinite(now[i])).toBe(true); expect(Math.abs(now[i] - last[i])).toBeLessThan(0.1); }
      last = now;
    }
  }
  // across the sky, through the place where the sun is: the formula divides by a difference that is zero there
  for (const m of [430, 520, NOON, 1000, 1140]) {
    let last = skyColour(look(-1), sun(m));
    for (let a = 1; a <= 180; a++) {
      const now = skyColour(a <= 90 ? look(-1, a) : look(1, 180 - a), sun(m));
      for (let i = 0; i < 3; i++) { expect(now[i]).toBeGreaterThanOrEqual(0); expect(now[i]).toBeLessThanOrEqual(1); expect(Math.abs(now[i] - last[i])).toBeLessThan(0.12); }
      last = now;
    }
  }
});

test('no ring where the view crosses as much air as the sunlight did', () => {
  // there the light along the view is 0 / 0 on paper. Looked for with steps of a hundredth of a degree, at five heights of the sun
  for (const minute of [RISE + 25, 520, 600, NOON, SET - 40]) {
    const s = sunDirection(minute, -1, 1);
    let last = skyColour([0, 0, 1], s), worst = 0;
    for (let degrees = 0.01; degrees <= 90; degrees += 0.01) {
      const a = degrees * Math.PI / 180, now = skyColour([0, Math.sin(a), Math.cos(a)], s);
      worst = Math.max(worst, ...now.map((v, i) => Math.abs(v - last[i])));
      last = now;
    }
    expect(worst * 255).toBeLessThan(0.25);
  }
});

test('the two parts of the sky put together are the sky', () => {
  const s = sunDirection(SET - 30, -1, 1), d: [number, number, number] = [0.48, 0.6, 0.64], { through, rest } = skyParts(d, s);
  expect(towards(through, rest, d[0] * s[0] + d[1] * s[1] + d[2] * s[2])).toEqual(skyLight(d, s));
  expect(towards(through, rest, 1)[0]).toBeGreaterThan(towards(through, rest, 0)[0] * 2); // towards the sun the haze is far brighter
});

test('the sky stretched between the corners of the dome is the sky worked out at every pixel', () => {
  // the slow part is known at the corners, one row apart. Half-way between two rows the stretched sky is furthest from the real one
  const row = Math.PI / ROWS, half = (a: number[], b: number[]) => a.map((v, i) => (v + b[i]) / 2) as [number, number, number];
  let worst = 0;
  for (const minute of [RISE + 10, 500, NOON, 1000, SET - 30, SET + 5, 1320]) {
    const s = sunDirection(minute, -1, 1);
    for (const turn of [0, 0.7, 1.6, 2.4, 3.1, 4.5, 5.5]) for (let k = 0; k < ROWS / 2; k++) {
      const at = (a: number): [number, number, number] => [Math.sin(turn) * Math.cos(a), Math.sin(a), Math.cos(turn) * Math.cos(a)];
      const low = skyParts(at(k * row), s), high = skyParts(at((k + 1) * row), s), mid = at((k + 0.5) * row);
      const stretched = aces(towards(half(low.through, high.through), half(low.rest, high.rest), mid[0] * s[0] + mid[1] * s[1] + mid[2] * s[2])).map(Math.sqrt), real = skyColour(mid, s);
      worst = Math.max(worst, ...real.map((v, i) => Math.abs(v - stretched[i])));
    }
  }
  expect(worst * 255).toBeLessThan(1.5);
});

test('clouds take the colour of the light that reaches them', () => {
  const noon = cloudLight(sunHeight(NOON)), dusk = cloudLight(sunHeight(SET - 4)), night = cloudLight(sunHeight(1320));
  expect(Math.max(...noon) / Math.min(...noon)).toBeLessThan(1.25); // white
  expect(Math.min(...noon)).toBeGreaterThan(0.7);
  expect(dusk[0]).toBeGreaterThan(dusk[2] * 1.3); // warm
  expect(bright(night)).toBeLessThan(0.08);
});

test('the shader is written from the same numbers as the function', () => {
  for (const n of [0.0464, 0.108, 0.2648, 0.0098, 0.0282, 0.0013]) expect(AIR_GLSL).toContain(String(n));
  expect(AIR_GLSL).not.toMatch(/[^.\d]\d+[,)*]/); // no whole numbers: a phone refuses them where it expects a decimal
  expect(AIR_GLSL).toContain('void air(vec3 d,out vec3 through,out vec3 rest)');
  for (const text of [AIR_GLSL, TOWARDS_GLSL]) expect(text).not.toMatch(/[^.\d]\d+[,)*]/);
  for (const n of [0.0464, 0.108, 0.2648]) expect(TOWARDS_GLSL).toContain(String(n));
  expect(AIR_GLSL).not.toContain('/(m-'); // nothing is divided by a difference of two amounts of air
});
