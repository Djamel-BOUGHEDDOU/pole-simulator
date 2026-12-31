import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { worldData } from '../../packages/map/src/index.ts';
import { doors, restaurants, seats, world } from '../../apps/server/src/world.ts';
import { DISHES } from '../../packages/content/src/index.ts';
import { ACT, BENCH_SPOTS, BODY, DISH_LOOKS, EATERY, LIMITS, MEAL, SHOP, STEP, TABLE_SET, atCounter, beforeBench, chairsOf, createService, createWorld, freeSpot, groundOf, inP, openRestaurants, roomAt, roomCentre, siteAt, siteProblem, tablesOf, throughDoor, withRestaurants, type RestaurantFile } from '../../packages/shared/src/index.ts';

const read = (n: string) => JSON.parse(readFileSync(`packages/map/data/${n}.json`, 'utf8'));
const campus = read('campus'), empty = createWorld(worldData(campus, read('town').h, read('solids')));
const file: RestaurantFile = JSON.parse(readFileSync('places/sidi-abdellah/lookmah/restaurant.json', 'utf8'));
const open = (change: Partial<RestaurantFile> = {}) => openRestaurants([['test', { ...file, ...change }]]);

describe('every restaurant of the campus', () => {
  it.each(restaurants.map(r => [r.key, r] as const))('%s stands on free, flat ground', (_, r) => expect(siteProblem(empty, campus.r, r)).toBeNull());
  it.each(restaurants.map(r => [r.key, r] as const))('%s is not on a path that students walk, nor in a residence', (_, r) => {
    const g = groundOf(r);
    for (const p of g) expect(world.residenceAt(p[0], p[1])).toBeUndefined();
    for (const [x, z, next] of world.graph) for (const n of next) for (let t = 0; t <= 1; t += 0.02) expect(inP(g, x + (world.graph[n][0] - x) * t, z + (world.graph[n][1] - z) * t)).toBe(false);
  });
  it('they do not stand in each other', () => restaurants.forEach((a, i) => restaurants.slice(i + 1).forEach(b => {
    for (const p of [{ x: a.at[0], z: a.at[1] }, ...tablesOf(a)]) for (const q of [{ x: b.at[0], z: b.at[1] }, ...tablesOf(b)]) expect(Math.hypot(p.x - q.x, p.z - q.z), `${a.key} and ${b.key}`).toBeGreaterThan(SHOP.w);
  })));
  it('people reach the door from outside, and the room is the right one', () => restaurants.forEach(r => {
    const d = doors.find(d => d.key == r.key)!, b = { x: d.x, z: d.z };
    world.bump(b, BODY);
    expect(Math.hypot(b.x - d.x, b.z - d.z)).toBeLessThan(0.01);
    const inn = throughDoor(doors, d.x, d.z)!;
    expect(doors[roomAt(inn.x, inn.z)]).toBe(d);
    const out = throughDoor(doors, inn.x, inn.z)!;
    expect([out.x, out.z]).toEqual([d.x, d.z]);
  }));
  it('whoever gets up from a chair stands free, and can sit down again', () => seats.slice(BENCH_SPOTS.length).forEach((c, i) => {
    const s = beforeBench(c), b = { ...s };
    world.bump(b, BODY);
    expect(Math.hypot(b.x - s.x, b.z - s.z)).toBeLessThan(0.01);
    expect(freeSpot(b, [], undefined, seats)).toBe(BENCH_SPOTS.length + i);
  }));
  it('every kind of food is known to the game', () => expect(Object.keys(DISHES).sort()).toEqual([...DISH_LOOKS].sort()));
});

it('a bad place is refused, and says why', () => {
  expect(siteProblem(empty, campus.r, open({ at: [-90, 50] })[0])).toMatch(/road|stands/); // on the ring road
  expect(siteProblem(empty, campus.r, open({ at: [-60, 45] })[0])).toMatch(/stands/); // in ENSTSA
  expect(LIMITS.x0).toBeLessThan(-111);
});
it('a mistake in the file is said with the name of the folder', () => {
  for (const bad of [{ color: 'pink' }, { style: 'castle' as 'tent' }, { staff: { skin: 'dark' } }, { staff: { hat: '#ffffff' } as object }, { tables: 0 }, { tables: 1.5 }, { menu: [] }, { menu: [{ name: 'Soup', price: 10, look: 'soup' as 'cake' }] }, { menu: [{ name: 'Free', price: 0, look: 'cake' as const }] }, { name: '' }, { at: [1] as unknown as [number, number] }]) expect(() => open(bad), JSON.stringify(bad)).toThrow(/Restaurant "test"/);
  expect(() => withRestaurants(doors, openRestaurants([['lib', file]]))).toThrow(/already a door/);
});
it('orders are taken at the counter, not from the door or from outside', () => {
  const i = doors.findIndex(d => d.key == 'lookmah'), m = roomCentre(i), of = restaurants.findIndex(r => r.key == 'lookmah');
  expect(atCounter(doors, restaurants, { x: m.x, z: m.z - 1.7 })).toBe(of);
  expect(atCounter(doors, restaurants, { x: m.x, z: m.z + EATERY.d / 2 - 2 })).toBe(-1);
  expect(atCounter(doors, restaurants, { x: roomCentre(0).x, z: roomCentre(0).z - 1.7 })).toBe(-1);
  expect(atCounter(doors, restaurants, { x: doors[i].x, z: doors[i].z })).toBe(-1);
});

describe('service', () => {
  const two = openRestaurants([['b', { ...file, tables: 8 }], ['a', { ...file, at: [0, 0], facing: 0 }]]);
  const start = () => { let n = 0; return createService(two, () => ++n); };
  /** Runs until something is said, and gives the seconds it took. */
  const until = (s: ReturnType<typeof start>, sits: Record<string, number>, most = 300) => { for (let t = 0; t < most; t += STEP) { const n = s.step(STEP, w => sits[w] ?? -1); if (n.length) return { t, n }; } return { t: most, n: [] }; };
  const chair = (s: ReturnType<typeof start>, of: number, table: number, i = 0) => s.chairs.findIndex(c => c.of == of && c.table == table) + i;

  it('the order of the files does not matter', () => expect(two.map(r => r.key)).toEqual(['a', 'b']));
  it('order, sit, wait, eat', () => {
    const s = start(), c = chair(s, 0, 0);
    expect(s.order('ali', 0, 1)).toBe(true);
    expect(s.meal('ali')).toMatchObject({ of: 0, dish: 1, state: 'unseated' });
    expect(s.order('ali', 0, 0)).toBe(false); // one at a time
    const served = until(s, { ali: c });
    expect(served.n).toEqual([{ who: 'ali', of: 0, dish: 1, what: 'served' }]);
    expect(served.t).toBeGreaterThan(MEAL.cook);
    expect(served.t).toBeLessThan(MEAL.cook + 6);
    expect(s.plates()).toEqual([[c, 0, 1]]);
    expect(s.eats('ali')).toBe(true);
    const done = until(s, { ali: c });
    expect(done.n[0].what).toBe('done');
    expect(done.t).toBeCloseTo(MEAL.eat, 0);
    expect(s.plates()).toEqual([]);
    expect(s.order('ali', 0, 0)).toBe(true);
  });
  it('what is not on the menu is refused', () => { const s = start(); for (const d of [-1, 3, 0.5, NaN]) expect(s.order('x', 0, d)).toBe(false); expect(s.order('x', 9, 0)).toBe(false); });
  it('nobody sits down: given up after three minutes, also on a bench or at another restaurant', () => {
    for (const seat of [-1, -20]) { const s = start(); s.order('x', 0, 0); const r = until(s, { x: seat }); expect(r.n[0].what).toBe('cancelled'); expect(r.t).toBeCloseTo(MEAL.keep, 0); }
    const s = start(); s.order('x', 0, 0); expect(until(s, { x: chair(s, 1, 0) }).n[0].what).toBe('cancelled');
  });
  it('getting up while the waiter comes sends them back, sitting down again starts over', () => {
    const s = start(), c = chair(s, 0, 3), sits: Record<string, number> = { x: c };
    s.order('x', 0, 0);
    while (s.meal('x')!.state != 'coming') s.step(STEP, w => sits[w]);
    expect(s.waiters[0].act).toBe(ACT.tray);
    sits.x = -1; s.step(STEP, w => sits[w]);
    expect(s.meal('x')!.state).toBe('unseated');
    expect(s.waiters[0].act).toBe(ACT.none);
    sits.x = c;
    expect(until(s, sits).n[0].what).toBe('served');
  });
  it('whoever leaves the game is forgotten', () => { const s = start(), c = chair(s, 0, 0); s.order('x', 0, 0); for (let i = 0; i < 230; i++) s.step(STEP, () => c); s.forget('x'); expect(until(s, {}, 20).n).toEqual([]); expect(s.meal('x')).toBeNull(); });
  it('a full terrace is served, one after the other, and the waiter never walks through a table or the shop', () => {
    const s = start(), sits: Record<string, number> = {}, r = two[1], w = s.waiters[1].body, done = new Set<string>();
    s.chairs.forEach((c, i) => { if (c.of == 1) { sits['p' + i] = i; s.order('p' + i, 1, i % 3); } });
    for (let t = 0; t < 400 && done.size < 32; t += STEP) {
      for (const n of s.step(STEP, k => sits[k])) if (n.what == 'served') done.add(n.who);
      for (const q of tablesOf(r)) expect(Math.hypot(q.x - w.x, q.z - w.z)).toBeGreaterThan(TABLE_SET.around);
      const dx = w.x - r.at[0], dz = w.z - r.at[1];
      expect(dx * Math.sin(r.ry) + dz * Math.cos(r.ry)).toBeGreaterThan(SHOP.d / 2);
    }
    expect(done.size).toBe(32);
  });
  it('chairs look at their table', () => chairsOf(two).forEach(c => { const t = tablesOf(two[c.of])[c.table]; expect(Math.hypot(c.x + Math.sin(c.ry) * TABLE_SET.ring - t.x, c.z + Math.cos(c.ry) * TABLE_SET.ring - t.z)).toBeLessThan(1e-9); }));
  it('ahead is where the door looks', () => { expect(siteAt(two[0], 0, 5)).toEqual({ x: 0, z: 5 }); });
});
