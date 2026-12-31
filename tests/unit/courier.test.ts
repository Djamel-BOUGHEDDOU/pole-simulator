import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { worldData, type Places } from '../../packages/map/src/index.ts';
import { ACT, RIDERS_APART, STEP, createFleet, createWorld, inP, seeded, type Customer } from '../../packages/shared/src/index.ts';
import { createCrowd, stepCrowd } from '../../apps/server/src/systems/crowd.ts';

const read = (n: string) => JSON.parse(readFileSync(`packages/map/data/${n}.json`, 'utf8'));
const places: Places = read('places'), data = worldData(read('campus'), read('town').h, read('solids')), w = createWorld(data);

test('an order arrives in seconds, by bike, from out of sight, anywhere on campus', () => {
  const r = seeded(3), times: number[] = [], late: unknown[] = [];
  const spots = [...Object.values(places.spawn).map(s => [s[0], s[1]]), ...Array.from({ length: 120 }, (_, i) => w.graph[(i * 7) % w.graph.length])];
  for (const [x, z] of spots) {
    const me: Customer = { x: x as number, z: z as number, ry: 0 }, f = createFleet(w, r, () => 1, 0), c = f.order(me)!;
    w.bump(me, 0.6);
    expect(Math.hypot(c.body.x - me.x, c.body.z - me.z)).toBeGreaterThan(45);
    expect(f.order(me)).toBeNull(); // one at a time
    let t = 0, got = 0;
    while (!got && t < 30) { got = f.step(STEP, [], [me]).length; t += STEP; }
    expect(got).toBe(1); expect(me.hold).toBeGreaterThan(0);
    times.push(t); if (t > 17) late.push([Math.round(me.x), Math.round(me.z)]);
    for (let i = 0; i < 1000 && f.riders.length; i++) f.step(STEP, [], [me]);
    expect(f.riders.length).toBe(0);
  }
  times.sort((a, b) => a - b);
  console.log(`order: median ${times[times.length >> 1].toFixed(1)} s, 90% ${times[(times.length * 0.9) | 0].toFixed(1)} s, max ${times.at(-1)!.toFixed(1)} s, late ${JSON.stringify(late)}`);
  expect(times[times.length >> 1]).toBeLessThan(10);
  expect(late.length).toBeLessThan(spots.length * 0.05);
}, 30000); // a long simulation: a busy computer needs more than the usual 5 s

test('now and then a rider brings something to somebody near the player, never two together, never through walls', () => {
  let id = 0, n = 0, near = 0, inside = 0, jumps = 0, close = 0, most = 0, touch = 0;
  const r = seeded(9), crowd = createCrowd(w, places, r, () => ++id), f = createFleet(w, r, () => ++id, 2), me: Customer = { x: 0, z: -29, ry: 0 };
  const people = crowd.filter(c => c.walks && c.look.kind == 'student').map(c => Object.assign(c.body, { npc: true }));
  for (let i = 0; i < 12000; i++) {
    const was = new Map(f.riders.map(c => [c, { x: c.body.x, z: c.body.z }])), before = f.riders.length;
    stepCrowd(w, crowd, r, [me]);
    for (const d of f.step(STEP, people, [me])) { n++; if (Math.hypot(d.to.x - me.x, d.to.z - me.z) < 60) near++; expect(d.rider.act).toBe(ACT.gave); }
    if (f.riders.length > before) { const c = f.riders.at(-1)!; for (const o of f.riders) if (o != c && Math.hypot((o.to ?? o.body).x - c.to!.x, (o.to ?? o.body).z - c.to!.z) < RIDERS_APART) close++; }
    most = Math.max(most, f.riders.length);
    f.riders.forEach((c, k) => {
      const b = was.get(c);
      if (data.solids.some(s => s.p && c.body.x > s.x0 && c.body.x < s.x1 && inP(s.p, c.body.x, c.body.z))) inside++;
      if (b && Math.hypot(c.body.x - b.x, c.body.z - b.z) > 1.5 && Math.hypot(b.x - me.x, b.z - me.z) < 60) jumps++;
      for (const o of f.riders.slice(0, k)) if (Math.hypot(o.body.x - c.body.x, o.body.z - c.body.z) < 1.8) touch++;
    });
  }
  console.log(`crowd: ${n} deliveries in 10 minutes, ${near} near the player, at most ${most} riders`);
  expect(n).toBeGreaterThan(6); expect(n).toBeLessThan(25); expect(near).toBeGreaterThan(4);
  expect(most).toBeLessThanOrEqual(2); expect(close).toBe(0); expect(touch).toBeLessThan(20);
  expect(inside).toBe(0); expect(jumps).toBe(0);
}, 30000); // a long simulation: a busy computer needs more than the usual 5 s

test('two friends who order side by side get two riders, not one inside the other', () => {
  const r = seeded(6), a: Customer = { x: 0, z: -29, ry: 0 }, b: Customer = { x: 1.2, z: -29, ry: 0 }; let id = 0, touch = 0, got = 0;
  const f = createFleet(w, r, () => ++id, 0), x = f.order(a)!, y = f.order(b)!;
  for (let i = 0; i < 800 && f.riders.length == 2; i++) { got += f.step(STEP, [], [a, b]).length; if (x.phase == 'give' && y.phase == 'give' && Math.hypot(x.body.x - y.body.x, x.body.z - y.body.z) < 1.8) touch++; }
  expect(got).toBe(2); expect(touch).toBeLessThan(12);
});
