import { describe, expect, it } from 'vitest';
import { roads, world as w } from '../../apps/server/src/world.ts';
import { ACT, BIKE_SPEED, HEALTH, BUTTONS, LIMITS, MAX_AMBULANCES, MAX_NURSES, MOVES, SAFE, SIREN, STEP, createFoot, createRescue, drive, fighter, kick, recover, revive, seeded, strike } from '../../packages/shared/src/index.ts';

const quick = [...BUTTONS.kick.tap, ...BUTTONS.punch.tap];
const HERE = { x: -20, z: -30 }; // open square
const someone = (dx: number, dz: number, ry = 0) => ({ body: { x: HERE.x + dx, z: HERE.z + dz, ry }, f: { ...fighter(), safe: 0 } });
const run = (all: ReturnType<typeof someone>[], s: number) => { const hits = []; for (let i = 0; i < Math.round(s / STEP); i++) for (const p of all) { recover(w, p); const r = strike(w, p); if (r) hits.push(r); } return hits; };
/** Nothing to bump into: only the jump is measured. */
const OPEN = { ...w, bump() {}, blocked: () => false } as unknown as typeof w;
const spots = w.graph.filter(g => g[0] > LIMITS.x0 + 20 && g[0] < LIMITS.x1 - 20 && g[1] > LIMITS.z0 + 20 && g[1] < LIMITS.z1 - 20);

describe('fights', () => {
  it('knocks out after enough kicks, not before', () => {
    const a = someone(0, 0), b = someone(0, 2);
    for (let i = 1; i <= HEALTH; i++) {
      Object.assign(b.body, { x: a.body.x, z: a.body.z + 2 });
      expect(kick(a, quick[i % quick.length], [a, b])).toBe(true);
      expect(run([a, b], 1)).toEqual([{ hit: b, out: i == HEALTH }]);
    }
    expect(kick(b, 0, [a, b])).toBe(false); // on the ground
    kick(a, 0, [a, b]); expect(a.f.aim).toBe(null); // and left in peace
  });
  it('catches somebody who rides past at full speed, from every side', () => {
    for (let m = 0; m < MOVES.length; m++) for (const [dx, dz, ry] of [[3, 0, 0], [0, 3, Math.PI / 2], [-4, 0, -Math.PI / 2], [0, 4, Math.PI], [2, -5, 0]]) {
      const a = someone(0, 0), b = someone(dx, dz, ry), c = { body: { ...b.body, bike: 2, v: BIKE_SPEED }, f: b.f };
      kick(a, m, [a, c]); let hit = 0;
      for (let t = 0; t < 1; t += STEP) { c.body.x += Math.sin(ry) * BIKE_SPEED * STEP; c.body.z += Math.cos(ry) * BIKE_SPEED * STEP; if (strike(OPEN, a)) hit++; }
      expect(hit, `move ${m} from ${dx} ${dz}`).toBe(1);
      const far = { body: { ...b.body, x: HERE.x + 30, bike: 2, v: 0 }, f: { ...fighter(), safe: 0 } }, d = someone(0, 0);
      kick(d, m, [d, far]); expect(d.f.aim).toBe(null);
    }
  });
  it('cannot kick faster by asking more often, nor with a move that does not exist', () => {
    for (let m = 0; m < MOVES.length; m++) {
      const a = someone(0, 0), b = someone(0, 2);
      let n = 0;
      for (let t = 0; t < 4; t += STEP) { for (let k = 0; k < 5; k++) if (kick(a, m, [b])) n++; run([a], STEP); }
      expect(n).toBeLessThanOrEqual(Math.floor(4 / MOVES[m].every) + 1);
    }
    for (const m of [-1, MOVES.length, 0.5, NaN]) expect(kick(someone(0, 0), m, [])).toBe(false);
  });
  it('leaps to the target, the flying kick from further', () => {
    for (const [m, d] of [[0, 4], [5, 4], [BUTTONS.kick.hold, 7], [BUTTONS.punch.hold, 7]] as const) {
      const a = someone(0, 0), b = someone(0, d);
      kick(a, m, [b]);
      expect(run([a], 1).length).toBe(1);
      expect(Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z)).toBeLessThan(2.5);
    }
    const a = someone(0, 0), b = someone(0, 7);
    kick(a, 0, [b]); expect(run([a], 1)).toEqual([]);
  });
  it('misses whoever ran away in time', () => {
    const a = someone(0, 0), b = someone(0, 3);
    kick(a, 1, [b]); b.body.z += 5;
    expect(run([a], 1)).toEqual([]);
  });
  it('protects after joining and after the ambulance', () => {
    const a = someone(0, 0), b = someone(0, 2);
    revive(b.f);
    kick(a, 0, [b]); expect(run([a, b], 1)).toEqual([]);
    run([a, b], SAFE);
    Object.assign(b.body, { x: a.body.x, z: a.body.z + 2 });
    kick(a, 0, [b]); expect(run([a, b], 1).length).toBe(1);
  });
  it('heals after a rest', () => {
    const a = someone(0, 0), b = someone(0, 2);
    kick(a, BUTTONS.kick.hold, [b]); run([a, b], 1);
    run([b], 4); expect(b.f.hp).toBe(HEALTH - 2);
    run([b], 10); expect(b.f.hp).toBe(HEALTH);
  });
});

describe('roads', () => {
  it('are one network with several ways out', () => {
    expect(roads.at.length).toBeGreaterThan(500);
    expect(roads.exits.length).toBeGreaterThan(3);
    expect(Math.max(...drive(roads, 0))).toBeLessThan(Infinity);
  });
});

describe('ambulances', () => {
  it('reach a person anywhere on the campus, staying on the roads', () => {
    const rand = seeded(3), late: string[] = [], times: number[] = [];
    for (let n = 0; n < 60; n++) {
      const g = spots[(rand() * spots.length) | 0], v = { x: g[0] + rand() * 4 - 2, z: g[1] + rand() * 4 - 2, ry: rand() * 6 };
      w.bump(v, 0.6);
      let id = 0, t = 0, up = false, seen = false, last: any = null;
      const s = createRescue(w, roads, rand, () => ++id);
      s.call(v);
      for (; t < 150; t += STEP) {
        const done = s.step(STEP, [v]).includes(v);
        const c = s.cars[0];
        if (c && !seen) { seen = true; expect(Math.hypot(c.x - v.x, c.z - v.z)).toBeGreaterThan(60); }
        if (c) {
          expect(Math.min(...roads.at.map(p => Math.hypot(p[0] - c.x, p[1] - c.z)))).toBeLessThan(4);
          if (last) expect(Math.hypot(c.x - last.x, c.z - last.z)).toBeLessThan(1.2);
          expect(!!(c.act & SIREN)).toBe(!up && !done);
          last = { x: c.x, z: c.z };
        }
        if (done) { up = true; times.push(t); expect(s.medics.some(m => m.act == ACT.press) || s.medics.length == 2).toBe(true); }
        if (up && !s.cars.length) break;
      }
      if (!up || t >= 150) late.push(`${v.x.toFixed()},${v.z.toFixed()} ${up}`);
    }
    times.sort((a, b) => a - b);
    console.log('seconds until revived: median', times[30]?.toFixed(), 'slowest', times.at(-1)?.toFixed());
    expect(late).toEqual([]);
    expect(times.at(-1)).toBeLessThan(75);
  }, 30000); // a long simulation
  it('are never more than two, and everybody is helped in the end', () => {
    const rand = seeded(5), all = Array.from({ length: 6 }, () => { const g = spots[(rand() * spots.length) | 0]; return { x: g[0], z: g[1], ry: 0 }; }), up = new Set();
    let id = 0;
    const s = createRescue(w, roads, rand, () => ++id);
    for (const v of all) { s.call(v); s.call(v); }
    for (let t = 0; t < 300 && up.size < 6; t += STEP) { for (const v of s.step(STEP, all)) { expect(up.has(v)).toBe(false); up.add(v); } expect(s.cars.length).toBeLessThanOrEqual(MAX_AMBULANCES); }
    expect(up.size).toBe(6);
  });
  it('send one nurse on a bicycle to each person the ambulances have no time for', () => {
    const slow: number[] = [];
    for (let n = 0; n < 6; n++) {
      const rand = seeded(20 + n), all = Array.from({ length: 12 }, () => { const g = spots[(rand() * spots.length) | 0], v = { x: g[0] + rand() * 6 - 3, z: g[1] + rand() * 6 - 3, ry: rand() * 6 }; w.bump(v, 0.6); return v; }), up = new Set();
      let id = 0, t = 0, most = 0;
      const s = createRescue(w, roads, rand, () => ++id);
      for (const v of all) s.call(v);
      for (; t < 200 && (up.size < 12 || s.nurses.length); t += STEP) {
        for (const v of s.step(STEP, all)) { expect(up.has(v)).toBe(false); up.add(v); const c = s.nurses.find(c => c.to == v); if (c) { expect(Math.hypot(c.body.x - v.x, c.body.z - v.z)).toBeLessThan(3.2); expect(c.act).toBe(ACT.kneel); } if (up.size == 12) slow.push(t); }
        const to = s.nurses.filter(c => c.to).map(c => c.to);
        expect(new Set(to).size).toBe(to.length);
        expect(s.cars.some(c => c.to && to.includes(c.to as never))).toBe(false);
        most = Math.max(most, s.nurses.filter(c => c.phase != 'leave').length);
      }
      expect(up.size).toBe(12); expect(s.nurses.length).toBe(0); expect(most).toBeGreaterThan(3); expect(most).toBeLessThanOrEqual(MAX_NURSES);
    }
    console.log('12 people out at once, all up after', slow.map(t => t.toFixed()).join(', '), 's');
    expect(Math.max(...slow)).toBeLessThan(75);
  }, 30000);
  it('sends no nurse while an ambulance is free, and the nurse goes home when the person leaves', () => {
    let id = 0;
    const s = createRescue(w, roads, seeded(4), () => ++id), all = [0, 1, 2].map(i => ({ x: spots[i * 9][0], z: spots[i * 9][1], ry: 0 }));
    s.call(all[0]);
    for (let t = 0; t < 10; t += STEP) { s.step(STEP, all); expect(s.nurses.length).toBe(0); }
    s.call(all[1]); s.call(all[2]);
    for (let t = 0; t < 10 && !s.nurses.length; t += STEP) s.step(STEP, all);
    const v = s.nurses[0].to!, rest = all.filter(o => o != v);
    expect(s.distance(v)).toBeGreaterThan(0);
    s.forget(v);
    for (let t = 0; t < 60 && s.nurses.length; t += STEP) expect(s.step(STEP, rest)).not.toContain(v);
    expect(s.nurses.length).toBe(0);
  });
  it('find the same way when the search is spread over many steps', () => {
    const foot = createFoot(w), from = { x: -160, z: 160 }, to = new Map([[foot.cell(110, -20), 7]]), whole = foot.begin(from, to)(Infinity);
    const search = foot.begin(from, to);
    let r = search(1500), steps = 1;
    while (r === undefined) { r = search(1500); steps++; }
    expect(steps).toBeGreaterThan(5);
    expect(r).toEqual(whole);
    expect(r!.goal).toBe(7);
  });
  it('stay next to the person who gets up, for a moment, without the siren', () => {
    let id = 0, after = -1;
    const v = { x: spots[0][0], z: spots[0][1], ry: 1 }, s = createRescue(w, roads, seeded(2), () => ++id);
    s.call(v);
    for (let t = 0; t < 90 && after < 1; t += STEP) {
      if (s.step(STEP, [v]).length) after = 0; else if (after >= 0) after += STEP;
      if (after >= 0) { expect(s.cars[0].phase).toBe('care'); expect(s.cars[0].act & SIREN).toBe(0); expect(s.medics.every(m => Math.hypot(m.body.x - v.x, m.body.z - v.z) < 3)).toBe(true); }
    }
    expect(after).toBeGreaterThanOrEqual(1);
    for (let t = 0; t < 3; t += STEP) s.step(STEP, [v]);
    expect(s.cars[0].phase).not.toBe('care');
  });
  it('go home when the person leaves the game', () => {
    let id = 0;
    const s = createRescue(w, roads, seeded(1), () => ++id), v = { x: 0, z: 0, ry: 0 };
    s.call(v); s.step(STEP, [v]); s.forget(v);
    for (let t = 0; t < 60 && s.cars.length; t += STEP) expect(s.step(STEP, [v])).toEqual([]);
    expect(s.cars.length).toBe(0);
  });
});
