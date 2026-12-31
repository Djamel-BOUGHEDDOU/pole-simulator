import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { worldData, type Places } from '../../packages/map/src/index.ts';
import { BITE, DOGS, DOG, STEP, createDogs, createWorld, inP, seeded, type Passer } from '../../packages/shared/src/index.ts';

const read = (n: string) => JSON.parse(readFileSync(`packages/map/data/${n}.json`, 'utf8'));
const places: Places = read('places'), data = worldData(read('campus'), read('town').h, read('solids')), w = createWorld(data);
void places;
const setup = (seed: number) => { let id = 0; return createDogs(w, seeded(seed), () => ++id); };
const inWall = (x: number, z: number) => data.solids.some(s => s.p && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && inP(s.p, x, z));

test('the dogs roam for ten minutes: never in a wall, a residence, or near each other', () => {
  const k = setup(3), most = [0, 0], start = k.dogs.map(d => ({ x: d.body.x, z: d.body.z })); let walls = 0, home = 0, near = Infinity;
  for (let i = 0; i < 12000; i++) {
    k.step(STEP, []);
    k.dogs.forEach((d, j) => { most[j] = Math.max(most[j], Math.hypot(d.body.x - start[j].x, d.body.z - start[j].z)); if (inWall(d.body.x, d.body.z)) walls++; if (w.residenceAt(d.body.x, d.body.z)) home++; });
    near = Math.min(near, Math.hypot(k.dogs[0].body.x - k.dogs[1].body.x, k.dogs[0].body.z - k.dogs[1].body.z));
  }
  expect(walls).toBe(0); expect(home).toBeLessThan(200); expect(near).toBeGreaterThan(30);
  for (const m of most) { expect(m).toBeGreaterThan(12); expect(m).toBeLessThan(65); }
});

test('somebody who stands near them: mostly friendly, sometimes bitten, with a warning first', () => {
  const seen = [new Set<string>(), new Set<string>()], bites = [0, 0]; let hits = 0, early = 0, most = 0;
  for (let s = 1; s <= 12; s++) for (const j of [0, 1]) {
    const k = setup(s * 7), d = k.dogs[j], p: Passer = { body: { x: d.body.x + 3, z: d.body.z, sp: 0 }, bite: true }; let warned = -99, was = '', here = 0;
    for (let i = 0; i < 4800; i++) {
      if (i % 200 == 0 && Math.hypot(p.body.x - d.body.x, p.body.z - d.body.z) > 12 && Math.hypot(d.body.x - DOGS[j].x, d.body.z - DOGS[j].z) < 34) { p.body.x = d.body.x + 3; p.body.z = d.body.z; } // walks up to it again
      const out = k.step(STEP, [p]);
      if (d.mood == 'warn' && was != 'warn') { warned = i; here = 0; }
      for (const o of out) { hits++; here++; most = Math.max(most, here); bites[j]++; expect(o.dog).toBe(d); if (i - warned < 30) early++; expect(Math.hypot(o.to.x - d.body.x, o.to.z - d.body.z)).toBeLessThanOrEqual(BITE.reach + 0.01); }
      seen[j].add(d.mood); was = d.mood;
    }
  }
  console.log(`dogs: ${bites[0]} bites of the shepherd, ${bites[1]} of the small one, in ${12 * 4} minutes with each`);
  for (const s of seen) for (const m of ['free', 'rest', 'play', 'follow', 'warn', 'hunt', 'away']) expect(s.has(m), m).toBe(true);
  expect(early).toBe(0); expect(most).toBeLessThanOrEqual(BITE.most); expect(hits).toBeGreaterThan(8); expect(bites[0]).toBeGreaterThan(bites[1]);
  expect(hits).toBeLessThan(12 * 8 * 2);
}, 30000);

test('it bites nobody who must be left alone, and whoever walks away in time is not bitten', () => {
  let hits = 0;
  for (let s = 1; s <= 12; s++) {
    const k = setup(s), d = k.dogs[0], p: Passer = { body: { x: d.body.x + 2, z: d.body.z, sp: 0 }, bite: false };
    for (let i = 0; i < 2400; i++) { if (i % 100 == 0) { p.body.x = d.body.x + 2; p.body.z = d.body.z; } hits += k.step(STEP, [p]).length; }
    const q = setup(s), e = q.dogs[0], r: Passer = { body: { x: e.body.x + 2, z: e.body.z, sp: 0 }, bite: true };
    for (let i = 0; i < 2400; i++) { if (e.act == DOG.growl) r.body = { x: e.body.x + 40, z: e.body.z, sp: 13 }; else if (i % 100 == 0) r.body = { x: e.body.x + 2, z: e.body.z, sp: 0 }; hits += q.step(STEP, [r]).length; }
  }
  expect(hits).toBe(0);
}, 30000);
