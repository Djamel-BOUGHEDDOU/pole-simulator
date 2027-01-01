import { describe, expect, it } from 'vitest';
import { doors, world as w } from '../../apps/server/src/world.ts';
import { BIKE_BACK, BIKE_IDLE, BIKE_LOST, BIKE_REACH, BIKE_SPEED, STEP, bikeStands, createBikes, onFoot, seeded, travel, type Rider } from '../../packages/shared/src/index.ts';

const stands = bikeStands(doors);
const at = (x: number, z: number, ry = 0): Rider => onFoot({ x, z, ry, sp: 0, jh: 0, vy: 0 });
const HERE = { x: -20, z: -30 }; // open square
const onBike = (x: number, z: number, ry = 0): Rider => ({ ...at(x, z, ry), bike: 0 });
const go = (c: Rider, seconds: number, a = 0, l = 1) => { for (let i = 0; i < Math.round(seconds / STEP); i++) travel(w, c, { a, l, j: false }); return c; };

describe('campus bikes', () => {
  it('somebody can stand next to every one of them, and ride away', () => {
    expect(stands.length).toBe(36);
    stands.forEach((s, i) => stands.slice(0, i).forEach(o => expect(Math.hypot(s.x - o.x, s.z - o.z), `${i}`).toBeGreaterThan(1.5)));
    for (const s of stands) {
      const near = [0, 1, 2, 3, 4, 5, 6, 7].some(i => { const c = at(s.x + Math.sin(i * 0.785) * 1.5, s.z + Math.cos(i * 0.785) * 1.5); w.bump(c, 0.6); return Math.hypot(c.x - s.x, c.z - s.z) < BIKE_REACH && !w.blocked(c.x, c.z, s.x, s.z); });
      expect(near, JSON.stringify(s)).toBe(true);
      const b = createBikes(w, stands), c = at(s.x, s.z);
      expect(b.getOn(c, 1)).toBe(true);
      const most = Math.max(...[-1.2, 0, 1.2].map(a => { const q = go({ ...c }, 4, a); return Math.hypot(q.x - s.x, q.z - s.z); }));
      expect(most, JSON.stringify(s)).toBeGreaterThan(4);
    }
  });
  it('goes faster than running, brakes, rolls out and never passes its top speed', () => {
    const c = onBike(HERE.x, HERE.z, -Math.PI / 2);
    go(c, 1.5); expect(c.v).toBeGreaterThan(13);
    const v = c.v; go(c, 0.5, 0, 0); expect(c.v).toBeLessThan(v); expect(c.v).toBeGreaterThan(0);
    go(c, 1, Math.PI); expect(c.v).toBeLessThanOrEqual(0); expect(c.v).toBeGreaterThanOrEqual(-3.5);
    go(c, 4, 0, 0); expect(c.v).toBe(0);
    const r = seeded(3), q = onBike(HERE.x, HERE.z), d: number[] = [];
    for (let i = 0; i < 2000; i++) { const { x, z } = q; travel(w, q, { a: r() * 1.5 - 0.75, l: 5, j: r() < 0.05 }); d.push(Math.hypot(q.x - x, q.z - z)); expect(q.v).toBeLessThanOrEqual(BIKE_SPEED); }
    expect(Math.max(...d)).toBeLessThan(BIKE_SPEED * STEP * 1.8); // being pushed out of a corner adds a little
  });
  it('turns right when the stick goes right', () => {
    const c = onBike(HERE.x, HERE.z), q = onBike(HERE.x, HERE.z);
    go(c, 1, 0.8); go(q, 1, -0.8);
    expect(c.ry).toBeLessThan(-0.3); expect(q.ry).toBeCloseTo(-c.ry, 1);
  });
  it('does not ride through the walls of a residence', async () => {
    const { default: campus } = await import('../../packages/map/data/campus.json');
    let runs = 0;
    for (const [kind, ax, az, bx, bz] of campus.f as number[][]) {
      const L = Math.hypot(bx - ax, bz - az);
      if (kind != 1 || L < 2.5) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L, mx = (ax + bx) / 2, mz = (az + bz) / 2, side = (c: Rider) => (c.x - mx) * nx + (c.z - mz) * nz;
      for (const e of [-1, 1]) {
        const c = { ...onBike(mx + nx * e, mz + nz * e, Math.atan2(-nx * e, -nz * e)), v: BIKE_SPEED };
        w.bump(c, 0.55);
        const s = Math.sign(side(c));
        for (let i = 0; i < 40; i++) { travel(w, c, { a: 0, l: 1, j: i == 3 }); if (Math.abs((c.x - mx) * nz - (c.z - mz) * nx) > L / 2) break; expect(Math.sign(side(c)), `wall ${[ax, az, bx, bz]}`).toBe(s); }
        runs++;
      }
    }
    expect(runs).toBeGreaterThan(20);
  });
  it('carries one person, only from near, and stays where it is left', () => {
    const b = createBikes(w, [{ ...HERE, ry: 1 }]), one = at(HERE.x + 1, HERE.z), two = at(HERE.x - 1, HERE.z), far = at(HERE.x + 9, HERE.z);
    expect(b.changed()).toBe(false);
    expect(b.getOn(far, 3)).toBe(false);
    expect(b.getOn(one, 1)).toBe(true); expect(b.getOn(one, 1)).toBe(false); expect(b.getOn(two, 2)).toBe(false);
    expect([b.changed(), b.changed()]).toEqual([true, false]);
    go(one, 1);
    const { x, z } = one;
    expect(b.getOff(one)).toBe(true); expect(b.getOff(one)).toBe(false);
    expect(one).toMatchObject({ bike: -1, v: 0 });
    expect(b.bikes[0]).toMatchObject({ x, z, by: 0 });
    expect(Math.hypot(one.x - x, one.z - z)).toBeLessThan(BIKE_REACH);
    expect(b.getOn(two, 2)).toBe(Math.hypot(two.x - x, two.z - z) < BIKE_REACH + 0.6);
  });
  it('goes back to its stand when it is forgotten and nobody is looking', () => {
    const b = createBikes(w, [{ ...HERE, ry: 1 }]), c = at(HERE.x, HERE.z), wait = (p: Rider[]) => { for (let i = 0; i <= BIKE_BACK; i++) b.tidy(1, p); };
    b.getOn(c, 1); go(c, 1); wait([]); expect(b.bikes[0].by).toBe(1); // in use
    b.getOff(c); b.changed();
    wait([c]); expect(b.changed()).toBe(false); // somebody would see it jump
    wait([at(HERE.x + 200, HERE.z)]); expect(b.changed()).toBe(true); expect(b.bikes[0]).toMatchObject(HERE);
  });
  it('goes back after a long time on a full campus too, but not from under somebody', () => {
    const b = createBikes(w, [{ ...HERE, ry: 1 }]), c = at(HERE.x, HERE.z), wait = (p: Rider[], n: number) => { for (let i = 0; i <= n; i++) b.tidy(1, p); };
    b.getOn(c, 1); go(c, 1); b.getOff(c); b.changed();
    wait([c], BIKE_LOST); expect(b.changed()).toBe(false); // right beside it
    const far = at(b.bikes[0].x + 20, b.bikes[0].z); wait([far], 1); expect(b.changed()).toBe(true); expect(b.bikes[0]).toMatchObject(HERE);
  });
  it('whoever only sits on it gets off, whoever rides does not', () => {
    const b = createBikes(w, [{ ...HERE, ry: 1 }]), c = at(HERE.x, HERE.z);
    b.getOn(c, 1); c.v = 5; for (let i = 0; i <= BIKE_IDLE + 5; i++) b.tidy(1, [c]);
    expect(c.bike).toBe(0);
    c.v = 0; for (let i = 0; i < BIKE_IDLE - 1; i++) b.tidy(1, [c]);
    expect(c.bike).toBe(0);
    b.tidy(1, [c]); expect(c.bike).toBe(-1); expect(b.bikes[0].by).toBe(0);
  });
  it('same inputs, same result', () => {
    const run = () => { const c = onBike(HERE.x, HERE.z), r = seeded(5); for (let i = 0; i < 600; i++) travel(w, c, { a: r() * 6 - 3, l: r(), j: r() < 0.1 }); return c; };
    expect(run()).toEqual(run());
  });
});
