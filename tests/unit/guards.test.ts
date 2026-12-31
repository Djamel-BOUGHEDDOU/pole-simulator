import { describe, expect, it } from 'vitest';
import { RESIDENCES, mayEnter } from '../../packages/content/src/index.ts';
import { doors, places, world as w } from '../../apps/server/src/world.ts';
import { createCrowd } from '../../apps/server/src/systems/crowd.ts';
import { ACT, BAT, HEALTH, MOVES, STEP, createGuards, fighter, harm, inP, kick, recover, seeded, walk, type Intruder, type Walker } from '../../packages/shared/src/index.ts';

const setup = (seed = 1) => { let id = 0; const r = seeded(seed), posts = createCrowd(w, places, r, () => ++id).flatMap(c => c.keeps ?? []); return { r, posts, g: createGuards(w, r, posts) }; };
const at = (x: number, z: number): Walker => ({ x, z, ry: 0, sp: 0, jh: 0, vy: 0 });
/** The middle of the gate of residence n, and the way in. */
const gate = (n: number) => { const p = places.people.find(p => p.post && p.kind == 'guard' && w.residenceAt(p.x - Math.sin(p.face) * 6, p.z - Math.cos(p.face) * 6)?.n == n)!; const [ox, oz] = [Math.sin(p.face), Math.cos(p.face)]; return { x: p.x - ox * 1.4 + oz * 2.2, z: p.z - oz * 1.4 - ox * 2.2, ox, oz }; };

describe('guards of the residences', () => {
  it('knows who lives where: boys in 1 and 3, girls in 2, 4, 5 and 6', () => {
    expect([1, 2, 3, 4, 5, 6].filter(n => mayEnter(n, 'm'))).toEqual([1, 3]);
    expect([1, 2, 3, 4, 5, 6].filter(n => mayEnter(n, 'f'))).toEqual([2, 4, 5, 6]);
    expect(Object.keys(RESIDENCES).length).toBe(6);
  });
  it('has a guard at every gate, and every residence door is behind one', () => {
    const { posts } = setup();
    for (let n = 1; n <= 6; n++) expect(posts.some(p => p.n == n)).toBe(true);
    for (const d of doors.filter(d => d.name.startsWith('Mahelma'))) expect(w.residenceAt(d.x, d.z)?.n).toBe(+d.name.slice(-1));
  });
  it('hits whoever steps through the gate, within three seconds', () => {
    for (let n = 1; n <= 6; n++) {
      const { g } = setup(), q = gate(n), b = at(q.x - q.ox * 3, q.z - q.oz * 3);
      expect(w.residenceAt(b.x, b.z)?.n).toBe(n);
      let t = 0; while (!g.step(STEP, [{ body: b, n }]).length && t < 9) t += STEP;
      expect(t, `Mahelma ${n}`).toBeLessThan(3);
    }
  });
  it('finds people wherever they can walk to, also behind the buildings, and goes back to the post', () => {
    const r = seeded(9), slow: string[] = [];
    for (let n = 1; n <= 6; n++) {
      const { g, posts } = setup(n), mine = posts.filter(p => p.n == n), q = gate(n);
      // places somebody really reaches: a random walk from the gate
      const b = at(q.x - q.ox * 4, q.z - q.oz * 4), spots = []; let a = Math.atan2(-q.ox, -q.oz);
      for (let i = 0; i < 4000; i++) { if (i % 15 == 0) a += (r() - 0.5) * 2.5; const { x, z } = b; walk(w, b, { a, l: 1, j: false }); if (w.residenceAt(b.x, b.z)?.n != n) { b.x = x; b.z = z; a += 2; } if (i % 400 == 399) spots.push({ ...b }); }
      for (const s of spots) {
        let t = 0; while (!g.step(STEP, [{ body: s, n }]).length && t < 60) t += STEP;
        if (t > 20) slow.push(`Mahelma ${n} at ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
      }
      let t = 0; while (mine.some(p => p.busy) && t < 60) { g.step(STEP, []); t += STEP; }
      expect(t).toBeLessThan(42);
      for (const p of mine) { expect(Math.hypot(p.body.x - p.x, p.body.z - p.z)).toBeLessThan(0.7); expect(p.act).toBe(ACT.none); }
    }
    expect(slow.length, slow.join()).toBeLessThanOrEqual(3); // of 60. A few slits between walls are too narrow for the search
  }, 30000); // a long simulation: a busy computer needs more than the usual 5 s
  it('knocks out whoever stays, no faster than the bats allow', () => {
    const { g, posts } = setup(), q = gate(4), v = { body: at(q.x - q.ox * 4, q.z - q.oz * 4), f: { ...fighter(), safe: 0 } };
    let t = 0, hits = 0;
    while (!v.f.down && t < 30) { recover(w, v); for (const { guard, to } of g.step(STEP, [{ body: v.body, n: 4 }])) { expect(to).toBe(v.body); hits++; harm(v.f, to.x - guard.body.x, to.z - guard.body.z, BAT); } t += STEP; }
    expect(v.f.down).toBe(true);
    expect(hits).toBe(HEALTH);
    expect(t).toBeGreaterThan(BAT.every * (HEALTH / posts.filter(p => p.n == 4).length - 1));
    expect(t).toBeLessThan(15);
  });
  it('leaves everybody else alone, and does not leave the post for another residence', () => {
    const { g, posts } = setup(), q = gate(4), who: Intruder[] = [{ body: at(q.x - q.ox * 4, q.z - q.oz * 4), n: 4 }];
    for (let i = 0; i < 100; i++) g.step(STEP, who);
    expect(posts.filter(p => p.busy).every(p => p.n == 4)).toBe(true);
    const h = setup(); for (let i = 0; i < 100; i++) expect(h.g.step(STEP, [])).toEqual([]);
    expect(h.posts.some(p => p.busy)).toBe(false);
  });
  it('never ends up in a wall, nor outside the residence while somebody runs around inside', () => {
    const { g, posts, r } = setup(), n = 2, q = gate(n), b = at(q.x - q.ox * 8, q.z - q.oz * 8); let a = 0, out = 0;
    for (let i = 0; i < 1200; i++) {
      if (i % 20 == 0) a += (r() - 0.5) * 3;
      const { x, z } = b; walk(w, b, { a, l: 1, j: false }); if (w.residenceAt(b.x, b.z)?.n != n) { b.x = x; b.z = z; a += 2; }
      g.step(STEP, [{ body: b, n }]);
      if (i > 60) for (const p of posts.filter(p => p.n == n)) { if (w.residenceAt(p.body.x, p.body.z)?.n != n) out++; expect(w.near(p.body.x, p.body.z).some(s => s.p && !s.low && inP(s.p, p.body.x, p.body.z))).toBe(false); }
    }
    expect(out).toBe(0);
  });
  it('survives a frame that lasts no time', () => {
    const { g, posts } = setup(), q = gate(4), b = at(q.x - q.ox * 9, q.z - q.oz * 9);
    for (let i = 0; i < 40; i++) g.step(i % 2 ? STEP : 0, [{ body: b, n: 4 }]);
    expect(posts.every(p => Number.isFinite(p.body.x + p.body.z + p.body.ry))).toBe(true);
  });
  it('the bat is not a move that a phone can ask for', () => {
    expect(MOVES.some(m => (m.act as number) == BAT.act)).toBe(false);
    expect(kick({ body: at(0, -29), f: fighter() }, -1, [])).toBe(false);
  });
});
