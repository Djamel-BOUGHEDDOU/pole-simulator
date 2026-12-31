import { expect, test } from 'vitest';
import { world as w } from '../../apps/server/src/world.ts';
import { SPRINT, STEP, airborne, giveWay, walk, type Solid, type Walker } from '../../packages/shared/src/index.ts';

const at = (x: number, z: number): Walker => ({ x, z, ry: 0, sp: 0, jh: 0, vy: 0 });
const near = (a: Walker, b: Walker) => Math.hypot(a.x - b.x, a.z - b.z);
const X = -20, Z = -42; // open, flat ground

test('two people do not walk through each other', () => {
  for (const off of [0, 0.2, -0.5]) for (const l of [0.5, 1]) {
    const b = at(X + off, Z), c = at(X, Z + 4);
    let closest = 9;
    for (let i = 0; i < 60; i++) { walk(w, c, { a: Math.PI, l, j: false }, [b, c]); closest = Math.min(closest, near(b, c)); }
    expect(closest, `${off} ${l}`).toBeGreaterThan(0.55);
    expect(c.z, 'gets past').toBeLessThan(Z - 2);
    expect([b.x, b.z], 'whoever stands is not pushed').toEqual([X + off, Z]);
  }
});
test('a whole group on one spot does not close a passage either', () => {
  for (const many of [1, 5, 12]) {
    // straight ahead, as between two walls, where no step to the side is left
    const c = { x: 0, z: 0.5, jh: 0 };
    giveWay(c, 0, 0, Array.from({ length: many }, () => ({ x: 0, z: 1.1 })));
    expect(c.z, `${many} people`).toBeGreaterThanOrEqual(0.1 - 1e-9);
    expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(0.5 + 1e-9);
  }
});
test('nobody can be locked in: three people side by side let you through', () => {
  const wall = [-1, 0, 1].map(i => at(X + i, Z)), c = at(X, Z + 3);
  for (let i = 0; i < 80; i++) walk(w, c, { a: Math.PI, l: 1, j: false }, wall);
  expect(c.z).toBeLessThan(Z - 2);
});
test('people around you never make you faster', () => {
  for (let n = 0; n < 400; n++) {
    const c = { x: 0.6, z: 0 }, others = [0, 1, 2].map(i => ({ x: Math.sin(n * 7 + i * 2) * 1.2, z: Math.cos(n * 3 + i) * 1.2 }));
    giveWay(c, 0, 0, others);
    expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(0.6 + 1e-9);
  }
});
test('two people on the same spot can both leave', () => {
  const b = at(X, Z), c = at(X, Z);
  for (let i = 0; i < 20; i++) walk(w, c, { a: 1, l: 1, j: false }, [b, c]);
  expect(near(b, c)).toBeGreaterThan(5);
});

const middle = (s: Solid) => [(s.seg![0] + s.seg![2]) / 2, (s.seg![1] + s.seg![3]) / 2];
const all = new Set<Solid>();
for (let x = -210; x < 260; x += 12) for (let z = -190; z < 235; z += 12) for (const s of w.near(x, z)) all.add(s);
/** Runs straight at the middle of a wall, and jumps at this step. */
const cross = (s: Solid, jumpAt: number) => {
  const [mx, mz] = middle(s), [ax, az, bx, bz] = s.seg!, L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, c = at(mx - nx * 5, mz - nz * 5), a = Math.atan2(nx, nz);
  let top = 0;
  for (let i = 0; i < 40; i++) { walk(w, c, { a, l: 1, j: i == jumpAt }); top = Math.max(top, c.jh); }
  return { past: (c.x - mx) * nx + (c.z - mz) * nz, c, top };
};
const low = [...all].filter(s => s.hop && s.seg && Math.hypot(s.seg[2] - s.seg[0], s.seg[3] - s.seg[1]) > 3).filter(s => { const [x, z] = middle(s); return w.near(x, z).filter(o => o != s && !o.hop && Math.max(o.x0 - x, x - o.x1, o.z0 - z, z - o.z1) < 6).length == 0; });
test('the low walls between the schools: a jump goes over, walking does not', () => {
  expect(low.length).toBeGreaterThan(5);
  let over = 0;
  for (const s of low) {
    expect(cross(s, -1).past, `walks into ${s.seg}`).toBeLessThan(0);
    if ([2, 3, 4, 5, 6, 7].some(j => cross(s, j).past > 0.5)) over++;
  }
  expect(over / low.length).toBeGreaterThan(0.8); // some have a steep slope on one side
});
test('you can stand on a low wall, jump from it and step off', () => {
  const s = low[0], [x, z] = middle(s), [ax, az, bx, bz] = s.seg!, across = Math.atan2(-(bz - az), bx - ax), c = at(x, z);
  c.jh = 2;
  for (let i = 0; i < 40; i++) walk(w, c, { a: 0, l: 0, j: false });
  expect(c.jh).toBeCloseTo(s.hop!, 6);
  expect(airborne(w, c)).toBe(false);
  walk(w, c, { a: 0, l: 0, j: true });
  expect(airborne(w, c)).toBe(true);
  for (let i = 0; i < 60; i++) walk(w, c, { a: across, l: i < 20 ? 1 : 0, j: false });
  expect(c.jh).toBe(0);
});
test('speed limit in the air too', () => {
  const c = at(X, Z);
  for (let i = 0; i < 60; i++) { const { x, z } = c; walk(w, c, { a: 1.5, l: 1, j: true }); expect(Math.hypot(c.x - x, c.z - z)).toBeLessThan(SPRINT * STEP * 1.6); }
});
