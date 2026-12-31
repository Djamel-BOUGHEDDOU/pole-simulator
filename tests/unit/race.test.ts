import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import campus from '../../packages/map/data/campus.json';
import { COURSES } from '../../packages/content/src/index.ts';
import { openRecords } from '../../apps/server/src/races/store.ts';
import { openStore } from '../../apps/server/src/feedback/store.ts';
import { world as w } from '../../apps/server/src/world.ts';
import { MARK_REACH, RACE, RACE_BIKE, SPRINT, STEP, along, createRaces, createRecords, markAt, measure, onFoot, parseRace, progress, seeded, steer, travel, type RaceHooks, type RaceResult, type RaceSetup, type Rider } from '../../packages/shared/src/index.ts';

const at = (x: number, z: number, ry = 0): Rider => onFoot({ x, z, ry, sp: 0, jh: 0, vy: 0 });
const flat = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);

function setUp(more: Partial<RaceHooks> = {}, seed = 1) {
  let id = 100;
  const results: RaceResult[] = [], records = createRecords(), free = new Set<string>(['a', 'b', 'c', 'd', ...Array.from({ length: 14 }, (_, i) => 'p' + i)]);
  const races = createRaces(w, COURSES, seeded(seed), () => ++id, { records, free: k => free.has(k), prepare() {}, onResult: r => results.push(...r), ...more });
  const players = new Map<string, { id: number; name: string; body: Rider }>();
  const add = (key: string, x = races.line.x, z = races.line.z) => { const p = { id: players.size + 1, name: key.toUpperCase(), body: at(x, z) }; players.set(key, p); return p; };
  const say = (key: string, ...m: any) => races.message(key, players.get(key)!, m); // any: like from the network
  const steps = (seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds / STEP); i++) { each?.(); races.step(); } };
  /** What a good player does with the stick, through the game's own movement. */
  const drive = (key: string, effort = 1) => { const p = players.get(key)!, v = races.view(key); if (!v || v.phase != 'racing' || races.held(key) || !races.busy(key)) return; const t = races.tracks.get(v.setup.course)!; travel(w, p.body, steer(t, p.body, progress(t, v.rows[v.you].next, p.body.x, p.body.z), 0, effort)); };
  return { races, results, records, free, players, add, say, steps, drive };
}
const setup = (course: string, laps = 1, bike = false): RaceSetup => ({ course, laps, bike });

describe('courses', () => {
  it('are made of real road points, start at the same line, and end where they should', () => {
    const V = campus.r.filter((q: any) => q.t == 0).map((q: any) => q.p as [number, number][]);
    const off = (x: number, z: number) => { let m = 1e9; for (const p of V) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z)); } return m; };
    expect(new Set(COURSES.map(c => c.id)).size).toBe(COURSES.length);
    for (const c of COURSES) {
      const t = measure(c);
      expect(c.path[0]).toEqual(COURSES[0].path[0]);
      if (c.laps > 1) expect(c.path.at(-1)).toEqual(c.path[0]);
      for (let s = 0; s < t.length; s += 3) { const p = along(t, s); expect(off(p.x, p.z), `${c.id} at ${s.toFixed()}`).toBeLessThan(1.5); expect(w.near(p.x, p.z).length < 99 && w.residenceAt(p.x, p.z), c.id).toBeFalsy(); }
    }
    expect(measure(COURSES[0]).length * 2).toBeCloseTo(400, -1);
  });
  it('gain nothing from cutting corners: the straight way through the checkpoints is as long as the road', () => {
    for (const c of COURSES) {
      const t = measure(c);
      let straight = 0, p = along(t, 0);
      for (let k = 1; k <= t.marks; k++) { const q = markAt(t, k); straight += flat(p, q) - (k < t.marks ? 1 : 0); p = q; }
      expect(straight / t.length, c.id).toBeGreaterThan(0.9);
    }
  });
  for (const c of COURSES) for (const bike of [false, true]) it(`${c.id} can be ${bike ? 'ridden' : 'run'} by three on every side of the road, without getting stuck`, () => {
    const t = measure(c);
    for (const side of [-1.8, 0, 1.8]) {
      const b = { ...at(t.course.path[0][0], t.course.path[0][1], along(t, 0).ry), bike: bike ? RACE_BIKE : -1 }, last = t.marks * c.laps;
      let next = 1, n = 0, stuck = 0, still = 0, slow = '';
      while (next <= last && n < 20 * 400) {
        const { x, z } = b, m = markAt(t, next), s = progress(t, next, x, z);
        travel(w, b, steer(t, b, s, side, 1));
        n++;
        if (Math.hypot(b.x - x, b.z - z) < 0.1) { still += STEP; if (still > stuck) { stuck = still; slow = `${x.toFixed()},${z.toFixed()}`; } } else still = 0;
        if (flat(b, m) < MARK_REACH) next++;
      }
      expect(next, `side ${side}, at ${b.x.toFixed()},${b.z.toFixed()}`).toBe(last + 1);
      expect(stuck, `side ${side}, at ${slow}`).toBeLessThan(0.8);
      const pace = t.length * c.laps / (n * STEP);
      expect(pace, `side ${side}`).toBeGreaterThan(bike ? 13.5 : SPRINT * 0.9);
      expect(pace).toBeLessThan(bike ? 18.5 : SPRINT + 1);
    }
  });
});

describe('races', () => {
  it('one alone runs against three of the computer, who all finish, on every course', () => {
    for (const c of COURSES) for (const bike of [false, true]) {
      const g = setUp({}, c.path.length), me = g.add('a');
      g.say('a', 'join'); g.say('a', 'setup', setup(c.id, c.laps, bike)); g.say('a', 'start');
      g.steps(RACE.count + 0.2);
      expect(g.races.view('a')).toMatchObject({ phase: 'racing', setup: { course: c.id, laps: c.laps, bike } });
      expect(g.races.people.length).toBe(3);
      expect(g.races.people.every(p => !p.look.name)).toBe(true); // no names above their heads
      let n = 0; const still = new Map<number, number>(); let worst = 0;
      while (g.races.view('a')?.phase == 'racing' && n++ < 20 * 600) {
        const before = g.races.people.map(p => ({ x: p.body.x, z: p.body.z }));
        g.drive('a'); g.races.step();
        const v = g.races.view('a')!;
        g.races.people.forEach((p, i) => { const r = v.rows[i + 1], s = r.place == null && flat(p.body, before[i]) < 0.05 ? (still.get(i) ?? 0) + STEP : 0; still.set(i, s); worst = Math.max(worst, s); });
      }
      const v = g.races.view('a')!;
      expect(v.phase, c.id).toBe('finished');
      expect(v.rows.map(r => r.out), c.id).toEqual([null, null, null, null]);
      expect(v.rows.map(r => r.place).sort()).toEqual([1, 2, 3, 4]);
      expect(v.rows[0].place, 'somebody who runs well wins').toBe(1);
      expect(worst, c.id).toBeLessThan(1.6);
      expect(v.order.map(i => v.rows[i].seconds!)).toEqual(v.rows.map(r => r.seconds!).sort((x, y) => x - y));
      expect(me.body.bike).toBe(-1); // the bike went back
      expect(g.results).toHaveLength(1);
      expect(g.results[0]).toMatchObject({ key: 'a', name: 'A', course: c.id, laps: c.laps, bike, place: 1, of: 4, metres: Math.round(measure(c).length * c.laps * 2) });
      expect(g.results[0].seconds).toBeGreaterThan(measure(c).length * c.laps / 18.5);
    }
  }, 60000);
  it('two or more race without the computer. The first who came chooses and starts, nobody else', () => {
    const g = setUp(); g.add('a'); g.add('b'); const far = g.add('c', g.races.line.x + 60);
    g.say('a', 'join'); g.say('b', 'join'); g.say('c', 'join');
    expect(far && g.races.view('c')).toBeUndefined();
    g.say('b', 'setup', setup('ring', 2, true)); g.say('b', 'start'); g.steps(1);
    expect(g.races.view('b')).toMatchObject({ phase: 'gathering', host: false, setup: { course: 'sprint' } });
    g.say('a', 'setup', setup('ring', 9, false)); expect(g.races.view('a')!.setup.laps).toBe(3); // no more than the course has
    g.say('a', 'setup', setup('moon')); expect(g.races.view('a')!.setup.course).toBe('ring');
    g.say('a', 'start'); g.steps(0.1);
    expect(g.races.view('b')).toMatchObject({ phase: 'countdown', rows: [{ name: 'A' }, { name: 'B' }] });
    expect(g.races.people).toEqual([]);
  });
  it('starts by itself when the first one sleeps, but not while somebody is alone', () => {
    const g = setUp(); g.add('a'); g.add('b'); g.say('a', 'join'); g.steps(RACE.auto + 5);
    expect(g.races.view('a')!.phase).toBe('gathering');
    g.say('b', 'join'); g.steps(RACE.auto - 1); expect(g.races.view('a')!.phase).toBe('gathering');
    g.steps(1.5); expect(g.races.view('a')!.phase).toBe('countdown');
  });
  it('holds everybody at the line until the start, whatever a phone sends', () => {
    for (const bike of [false, true]) {
      const g = setUp(), a = g.add('a'), b = g.add('b');
      g.say('a', 'join'); g.say('b', 'join'); g.say('a', 'setup', setup('ring', 1, bike)); g.say('a', 'start'); g.steps(0.1);
      const x = a.body.x, z = a.body.z;
      expect(g.races.held('a')).toBe(true);
      g.steps(RACE.count - 0.2, () => travel(w, a.body, { a: bike ? 0 : a.body.ry, l: 1, j: true }));
      expect([a.body.x, a.body.z, a.body.v, a.body.jh]).toEqual([x, z, 0, 0]);
      expect(flat(a.body, b.body)).toBeGreaterThan(1.5);
      expect((a.body.x - g.races.line.x) * Math.sin(g.races.line.ry) + (a.body.z - g.races.line.z) * Math.cos(g.races.line.ry)).toBeLessThan(0); // behind the line
      g.steps(0.3); expect(g.races.held('a')).toBe(false); expect(g.races.busy('a')).toBe(true);
    }
  });
  it('counts checkpoints only in their order: jumping ahead to the finish gives nothing', () => {
    const g = setUp(), a = g.add('a'); g.add('b'); g.say('a', 'join'); g.say('b', 'join'); g.say('a', 'setup', setup('ring')); g.say('a', 'start'); g.steps(RACE.count + 0.2);
    const t = g.races.tracks.get('ring')!, put = (s: number) => { const p = along(t, s); a.body.x = p.x; a.body.z = p.z; g.steps(0.1); };
    put(t.length - 2); put(t.length + 0.1); put(1); // back and forth over the line
    a.body.x = g.races.line.x + 3; g.steps(0.1); a.body.x = g.races.line.x - 3; g.steps(0.1);
    expect(g.races.view('a')!.rows[0]).toMatchObject({ next: 1, place: null });
    put(t.gap * 2); put(t.gap * 5); expect(g.races.view('a')!.rows[0].next).toBe(1);
    put(t.gap); expect(g.races.view('a')!.rows[0].next).toBe(2);
    put(t.gap * 3); expect(g.races.view('a')!.rows[0].next).toBe(2);
    expect(g.results).toEqual([]);
  });
  it('the finish counts only forwards', () => {
    const g = setUp(), a = g.add('a'); g.add('b'); g.say('a', 'join'); g.say('b', 'join'); g.say('a', 'start'); g.steps(RACE.count + 0.2);
    const t = g.races.tracks.get('sprint')!;
    for (let k = 1; k < t.marks; k++) { const p = markAt(t, k); a.body.x = p.x; a.body.z = p.z; g.steps(0.05); }
    const m = markAt(t, t.marks), put = (d: number) => { a.body.x = m.x + Math.sin(m.ry) * d; a.body.z = m.z + Math.cos(m.ry) * d; g.races.step(); };
    // around the finish, and then over it from behind
    a.body.x = m.x + 40; a.body.z = m.z + 40; g.races.step(); a.body.x = m.x + 40; a.body.z = m.z - 40; g.races.step();
    put(3); put(-3); expect(g.races.view('a')!.rows[0].place).toBeNull();
    put(3); expect(g.races.view('a')!.rows[0].place).toBe(1);
  });
  it('nobody joins a race that is on its way, and nobody is in two', () => {
    const g = setUp(); for (const k of ['a', 'b', 'c', 'd']) g.add(k);
    g.say('a', 'join'); g.say('b', 'join'); g.say('a', 'join'); expect(g.races.view('a')!.rows.length).toBe(2);
    g.say('a', 'start'); g.steps(1);
    g.say('c', 'join'); g.say('a', 'join'); // too late for this one: c waits for the next, a is busy
    expect(g.races.view('a')).toMatchObject({ phase: 'countdown', rows: [{}, {}] });
    expect(g.races.view('c')).toMatchObject({ phase: 'gathering', host: true, rows: [{ name: 'C' }] });
    g.say('d', 'join'); g.say('c', 'start'); g.steps(1); // the line is not free yet
    expect(g.races.view('c')!.phase).toBe('gathering');
    g.steps(14, () => { g.drive('a'); g.drive('b'); });
    expect(g.races.view('c')!.phase).toBe('racing'); expect(g.races.view('a')!.phase).toBe('racing');
    g.steps(60, () => { for (const k of ['a', 'b', 'c', 'd']) g.drive(k, k == 'a' || k == 'c' ? 1 : 0.8); });
    expect(g.results.map(r => [r.key, r.place, r.of])).toEqual([['a', 1, 2], ['b', 2, 2], ['c', 1, 2], ['d', 2, 2]]);
  });
  it('takes twelve, not thirteen', () => {
    const g = setUp(); for (let i = 0; i < 13; i++) { g.add('p' + i); g.say('p' + i, 'join'); }
    expect(g.races.view('p0')!.rows.length).toBe(12); expect(g.races.view('p12')).toBeUndefined();
    g.say('p0', 'start'); g.steps(1);
    const P = [...g.players.values()].slice(0, 12).map(p => p.body);
    for (const p of P) { const q = { ...p }; w.bump(q, 0.6); expect(flat(p, q)).toBeLessThan(0.01); for (const o of P) if (o != p) expect(flat(p, o)).toBeGreaterThan(1.5); }
  });
  it('is over for whoever gives up, leaves, stands still or takes too long. The others go on', () => {
    const g = setUp(), all = ['a', 'b', 'c', 'd']; for (const k of all) { g.add(k); g.say(k, 'join'); }
    g.say('a', 'setup', setup('ring', 1, true)); g.say('a', 'start'); g.steps(RACE.count + 1);
    expect(all.every(k => g.players.get(k)!.body.bike >= RACE_BIKE)).toBe(true);
    expect(new Set(all.map(k => g.players.get(k)!.body.bike)).size).toBe(4);
    g.say('b', 'leave'); expect(g.races.busy('b')).toBe(false); expect(g.players.get('b')!.body.bike).toBe(-1);
    g.races.leave('c'); expect(g.races.view('c')).toBeUndefined();
    g.steps(RACE.still + 1, () => g.drive('a', 0.8));
    const v = g.races.view('a')!;
    expect(v.rows.map(r => r.out)).toEqual([null, 'gave', 'left', 'still']); expect(v.rows[0].place).toBe(1);
    const h = setUp(), slow = h.add('a'); h.say('a', 'join'); h.say('a', 'start'); h.steps(RACE.count);
    let k = 0; h.steps(h.races.view('a')!.limit + 1, () => { slow.body.x += k++ % 40 < 20 ? 0.1 : -0.1; });
    expect(h.races.view('a')!.rows[0]).toMatchObject({ out: 'time', place: null }); expect(h.results).toEqual([]);
    h.steps(RACE.shown + 1); expect(h.races.view('a')).toBeUndefined(); expect(h.races.people).toEqual([]);
  });
  it('waits for nobody who walked away or may not take part', () => {
    const g = setUp(), a = g.add('a'); g.add('b'); g.say('a', 'join'); g.say('b', 'join');
    a.body.x += 40; g.steps(0.1); expect(g.races.view('a')).toBeUndefined(); expect(g.races.view('b')!.host).toBe(true);
    g.free.delete('b'); g.steps(0.1); expect(g.races.view('b')).toBeUndefined();
  });
  it('goes on after a lost connection, with a new body and on the same bike', () => {
    const g = setUp(); g.add('a'); g.add('b'); g.say('a', 'join'); g.say('b', 'join'); g.say('a', 'setup', setup('sprint', 1, true)); g.say('a', 'start'); g.steps(RACE.count + 6, () => { g.drive('a'); g.drive('b', 0.7); });
    const next = g.races.view('a')!.rows[0].next, old = g.players.get('a')!, now = { id: old.id, name: 'A', body: at(old.body.x, old.body.z, old.body.ry) };
    expect(next).toBeGreaterThan(1);
    g.races.swap('a', 'a2', now); g.players.set('a2', now); g.races.leave('a');
    expect(g.races.view('a')).toBeUndefined(); expect(g.races.view('a2')!.rows[0].next).toBe(next); expect(now.body.bike).toBeGreaterThanOrEqual(RACE_BIKE); expect(old.body.bike).toBe(-1);
    g.steps(40, () => { g.drive('a2'); g.drive('b', 0.7); });
    expect(g.results.map(r => r.key)).toEqual(['a2', 'b']);
  });
  it('keeps the best times of each course, one for each name', () => {
    const saved: unknown[] = [], r = createRecords(3, [{ ...setup('ring'), name: 'Old', seconds: 40 }], (s, b) => saved.push([s.course, b.name, b.seconds]));
    r.add(setup('ring'), { name: 'A', seconds: 38 }); r.add(setup('ring'), { name: 'A', seconds: 39 }); r.add(setup('ring'), { name: 'A', seconds: 37 }); r.add(setup('ring', 1, true), { name: 'B', seconds: 25 });
    expect(r.top(setup('ring'))).toEqual([{ name: 'A', seconds: 37 }, { name: 'Old', seconds: 40 }]); expect(r.top(setup('ring', 2))).toEqual([]);
    expect(saved).toEqual([['ring', 'A', 38], ['ring', 'A', 37], ['ring', 'B', 25]]);
  });
  it('tells a phone only what changed', () => {
    const g = setUp(); g.add('a'); g.add('b');
    expect(g.races.news('b')).toMatchObject({ waiting: [], on: [] }); expect(g.races.news('b')).toBeNull(); expect(g.races.news('b', true)).toBeTruthy();
    g.say('a', 'join'); expect(g.races.news('b')).toMatchObject({ waiting: ['A'] }); expect(g.races.news('b')!).toBeNull();
    g.say('a', 'setup', setup('ring', 1, true)); g.say('a', 'start'); g.steps(1);
    const n = g.races.news('b')!; expect(n.waiting).toEqual([]); expect(n.on.length).toBe(4); expect(n.bikes).toEqual(n.on); expect(n.race).toBeUndefined();
  });
  it('reads only well-formed messages', () => {
    for (const m of [null, 'join', [], ['fly'], ['join', 1], ['setup'], ['setup', {}], ['setup', { course: 'ring', laps: 0, bike: true }], ['setup', { course: 'ring', laps: 1.5, bike: true }], ['setup', { course: 'x'.repeat(50), laps: 1, bike: true }], ['setup', { course: 'ring', laps: 1, bike: 1 }]]) expect(parseRace(m)).toBeNull();
    expect(parseRace(['setup', { course: 'ring', laps: 2, bike: true, more: 1 }])).toEqual(['setup', setup('ring', 2, true)]);
  });
  it('keeps the times in the database, next to the feedback, and plays on without it', () => {
    const folder = mkdtempSync(join(tmpdir(), 'pole-race-')), other = openStore(folder), a = openRecords(folder), odd = "Zed'); DROP TABLE race_best; --";
    a.add(setup('ring'), { name: 'A', seconds: 38.5 }); a.add(setup('ring'), { name: 'A', seconds: 36.25 }); a.add(setup('ring'), { name: 'A', seconds: 50 }); a.add(setup('ring', 1, true), { name: odd, seconds: 20 }); a.close(); other.close();
    const b = openRecords(folder); expect(b.top(setup('ring'))).toEqual([{ name: 'A', seconds: 36.25 }]); expect(b.top(setup('ring', 1, true))).toEqual([{ name: odd, seconds: 20 }]);
    for (let i = 0; i < 60; i++) b.add(setup('sprint'), { name: 'n' + i, seconds: 100 - i }); b.close();
    const c = openRecords(folder); expect(c.top(setup('sprint')).length).toBe(50); expect(c.top(setup('sprint'))[0]).toEqual({ name: 'n59', seconds: 41 }); c.close(); rmSync(folder, { recursive: true });
    const said: string[] = [], d = openRecords('\0', e => said.push(e.message)); d.add(setup('ring'), { name: 'A', seconds: 1 }); expect(d.top(setup('ring')).length).toBe(1); expect(said.length).toBeGreaterThan(0);
  });
});
