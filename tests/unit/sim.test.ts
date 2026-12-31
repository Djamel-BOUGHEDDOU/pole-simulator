import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { worldData, type Places } from '../../packages/map/src/index.ts';
import { SPRINT, STEP, cleanName, createWorld, inP, parseInput, parseJoin, seeded, walk, type Walker } from '../../packages/shared/src/index.ts';
import { createCrowd, stepCrowd } from '../../apps/server/src/systems/crowd.ts';

const read = (n: string) => JSON.parse(readFileSync(`packages/map/data/${n}.json`, 'utf8'));
const campus = read('campus'), places: Places = read('places'), data = worldData(campus, read('town').h, read('solids')), w = createWorld(data);
const at = (x: number, z: number): Walker => ({ x, z, ry: 0, sp: 0, jh: 0, vy: 0 });
const inWall = (x: number, z: number) => data.solids.some(s => s.p && inP(s.p, x, z));

test('running speed is never above the limit, whatever the phone asks', () => {
  const c = at(0, -29), d = [];
  for (let i = 0; i < 100; i++) { const { x, z } = c; walk(w, c, { a: i / 9, l: 50, j: false }); d.push(Math.hypot(c.x - x, c.z - z)); }
  expect(Math.max(...d)).toBeLessThan(SPRINT * STEP * 1.6); // being pushed out of a corner adds a little
});

test('nobody runs through the wall of a residence', () => {
  let runs = 0;
  for (const f of campus.f.filter((f: number[]) => f[0] == 1)) {
    const [, ax, az, bx, bz] = f, L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (L < 1.5) continue;
    for (const e of [-1, 1]) for (const jump of [0, 3, 6]) {
      const c = at(mx + nx * e, mz + nz * e);
      w.bump(c, 0.6);
      const s0 = Math.sign((c.x - mx) * nx + (c.z - mz) * nz);
      for (let i = 0; i < 12; i++) walk(w, c, { a: Math.atan2(-nx * e, -nz * e), l: 1, j: i == jump });
      const along = Math.abs((c.x - mx) * nz - (c.z - mz) * nx), s1 = Math.sign((c.x - mx) * nx + (c.z - mz) * nz);
      if (along < L / 2) { runs++; expect(s1, `wall ${f}`).toBe(s0); }
    }
  }
  expect(runs).toBeGreaterThan(100);
});

test('a jump goes up and comes back down', () => {
  const c = at(0, -29); let top = 0;
  walk(w, c, { a: 0, l: 0, j: true });
  for (let i = 0; i < 30; i++) { walk(w, c, { a: 0, l: 0, j: false }); top = Math.max(top, c.jh); }
  expect(top).toBeGreaterThan(1); expect(c.jh).toBe(0);
});

test('same inputs, same result', () => {
  const run = () => { const c = at(...places.spawn[3].slice(0, 2) as [number, number]), r = seeded(5); for (let i = 0; i < 400; i++) walk(w, c, { a: r() * 6, l: r(), j: r() < 0.1 }); return c; };
  expect(run()).toEqual(run());
});

test('every start is free', () => { for (const [x, z] of Object.values(places.spawn)) { const c = at(x, z); w.bump(c, 0.6); expect(Math.hypot(c.x - x, c.z - z)).toBeLessThan(0.05); } });

test('the crowd walks for ten minutes without getting stuck in a wall or the wrong residence', () => {
  let id = 0; const r = seeded(1), crowd = createCrowd(w, places, r, () => ++id), start = crowd.map(c => ({ ...c.body }));
  for (let i = 0; i < 12000; i++) stepCrowd(w, crowd, r, []);
  const st = crowd.filter(c => c.look.kind == 'student');
  expect(st.length).toBe(30);
  expect(st.filter(c => inWall(c.body.x, c.body.z)).length).toBe(0);
  expect(crowd.filter((c, i) => c.walks && Math.hypot(c.body.x - start[i].x, c.body.z - start[i].z) < 1).length).toBeLessThan(3);
  expect(st.filter(c => { const d = w.residenceAt(c.body.x, c.body.z); return d && !c.mayGo(w.nearest(c.body.x, c.body.z)); }).length).toBe(0);
});

test('the server refuses anything that is not an intention', () => {
  for (const m of [null, 'x', {}, [1, 2, 3], [1, 0, 500, 0], [1, NaN, 50, 0], [0, 0, 50, 0], [1.5, 0, 50, 0], [1, 0, 50, 2], [1, 0, 50, 0, 9]]) expect(parseInput(m)).toBeNull();
  expect(parseInput([1, -3141, 100, 1])).toEqual([1, -3141, 100, 1]);
  expect(parseJoin({ v: 1, name: '<b>Ali</b>', g: 'm', sch: 'ai', hj: 1 })).toMatchObject({ v: 1, name: 'bAlib', g: 'm', sch: 'ai', hj: 0 });
  expect(parseJoin({ v: 1, g: 'm', sch: 'x' })).toBeNull();
  expect(cleanName('  سارة   ب ')).toBe('سارة ب'); expect(cleanName(5)).toBe('Student');
});

test('the map data is the same as the prototype map', () => {
  for (const [file, name] of [['campus', 'CAMPUS'], ['town', 'TOWN']]) expect(read(file)).toEqual(JSON.parse(JSON.stringify(new Function(readFileSync(`web/${file}.js`, 'utf8') + `;return ${name}`)())));
});
