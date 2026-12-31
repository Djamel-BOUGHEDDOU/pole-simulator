import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createRuns, nameOf, type Body } from '../../apps/server/src/jerya/runs.ts';
import { authorOf, openActivities, UPLOADS_A_DAY, COMMENTS_A_DAY, type Upload } from '../../apps/server/src/jerya/store.ts';
import { BIKE_SPEED, WALK, sportClock, sportPace, MAX_SPLITS, RUN_REST, SPRINT, STEP, WAY_POINTS, cleanLine, newTrack, parseRun, thinWay, trackPause, trackResult, trackStep, tooLittle, type RunNews, type RunResult, type RunSpot, type RunTrack } from '../../packages/shared/src/index.ts';

const spot = (x: number, o: Partial<RunSpot> = {}): RunSpot => ({ x, z: 0, h: 0, bike: false, ...o });
/** Runs along x at full speed. Returns where it ended. */
function go(t: RunTrack, seconds: number, x = 0, speed = SPRINT, o: Partial<RunSpot> = {}): number {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { x += speed * STEP; trackStep(t, spot(x, o), STEP); }
  return x;
}

describe('measuring', () => {
  it('counts 2 m for a unit, and starts the clock with the first step', () => {
    const t = newTrack('run');
    for (let i = 0; i < 100; i++) trackStep(t, spot(0), STEP);
    expect(t).toMatchObject({ phase: 'ready', s: 0, m: 0 });
    go(t, 40);
    expect(t.phase).toBe('on');
    expect(t.s).toBeCloseTo(40, 5);
    expect(t.m).toBeCloseTo(40 * SPRINT * 2, 5);
  });
  it('times each 500 m, the best of them and the best kilometre', () => {
    const t = newTrack('run'), x = go(t, 60);
    go(t, 120, x, SPRINT / 2);
    const r = trackResult(t), quick = 500 / (SPRINT * 2);
    expect(r.splits.length).toBe(Math.floor(r.m / 500));
    expect(r.splits[0]).toBeCloseTo(quick, 1);
    expect(r.splits.at(-1)).toBeCloseTo(quick * 2, 1);
    expect(r.half).toBeCloseTo(quick, 1);
    expect(r.km).toBeCloseTo(quick * 2, 1);
  });
  it('makes splits longer on a long way, and loses no second', () => {
    const t = newTrack('run');
    go(t, 1500);
    const r = trackResult(t);
    expect(r.splits.length).toBeLessThanOrEqual(MAX_SPLITS);
    expect(r.step).toBe(2000);
    for (const s of r.splits) expect(s).toBeCloseTo(2000 / (SPRINT * 2), 0);
    expect(r.splits.length).toBe(Math.floor(r.m / r.step));
    expect(r.half).toBeCloseTo(500 / (SPRINT * 2), 1);
  });
  it('a jump through a door or anything too fast is no distance', () => {
    const t = newTrack('run'), x = go(t, 10), m = t.m;
    trackStep(t, spot(x + 300), STEP);
    expect(t.m).toBe(m);
    trackStep(t, spot(x + 300, { z: 1000, out: 'inside' }), STEP);
    expect(t.wait).toBe('inside');
    trackStep(t, spot(x + 40), STEP);
    expect(t.m).toBe(m);
    go(t, 1, x + 40);
    expect(t.m).toBeCloseTo(m + 26, 5);
    expect(trackResult(t).lines.length).toBe(2);
  });
  it('never mixes feet and wheels', () => {
    const run = newTrack('run'), x = go(run, 10), { m, s } = run;
    go(run, 10, x, 18, { bike: true });
    expect(run).toMatchObject({ m, s, wait: 'bike' });
    const ride = newTrack('ride');
    go(ride, 10);
    expect(ride).toMatchObject({ m: 0, s: 0, phase: 'ready', wait: 'foot' });
    go(ride, 10, 0, 18, { bike: true });
    expect(ride.m).toBeGreaterThan(350);
  });
  it('stops the clock when somebody rests or pauses', () => {
    const t = newTrack('run'), x = go(t, 10);
    for (let i = 0; i < 400; i++) trackStep(t, spot(x), STEP);
    expect(t.s).toBeLessThanOrEqual(10 + RUN_REST + STEP);
    const s = t.s, m = t.m;
    trackPause(t, true);
    const y = go(t, 10, x);
    expect(t).toMatchObject({ s, m, phase: 'paused' });
    trackPause(t, false);
    go(t, 2, y);
    expect(t.m).toBeCloseTo(m + 52 - 1.3, 5); // the first step only says where they go on from
  });
  it('counts real climbs only', () => {
    const t = newTrack('run');
    for (let i = 0; i < 400; i++) trackStep(t, spot(i * 0.5, { h: i < 200 ? i * 0.04 : 8 + (i % 2) * 0.3 }), STEP);
    expect(trackResult(t).up).toBeGreaterThanOrEqual(9);
    expect(trackResult(t).up).toBeLessThanOrEqual(10);
  });
  it('keeps at most 300 points, with both ends', () => {
    const t = newTrack('run');
    let a = 0;
    for (let i = 0; i < 40000; i++) { a += SPRINT * STEP / 80; trackStep(t, { x: Math.cos(a) * 80, z: Math.sin(a) * 80, h: 0, bike: false }, STEP); }
    const l = trackResult(t).lines;
    expect(l.reduce((n, p) => n + p.length / 2, 0)).toBeLessThanOrEqual(WAY_POINTS);
    expect(l[0].slice(0, 2)[0]).toBeCloseTo(80, 0);
    const many = Array.from({ length: 200 }, (_, i) => [i, 0, i, 1]);
    expect(thinWay(many, 60).length).toBeLessThanOrEqual(30);
    expect(thinWay([[0, 0, 1, 1, 2, 2, 3, 3]], 3)).toEqual([[0, 0, 2, 2, 3, 3]]);
  });
  it('asks for 100 m and 10 s of play', () => {
    expect(tooLittle({ m: 99, s: 60 })).toMatch(/100 m/);
    expect(tooLittle({ m: 400, s: 9 })).toMatch(/1:00/);
    expect(tooLittle({ m: 400, s: 9 }, true)).toBeNull();
  });
});

describe('sport time', () => {
  it('gives real paces, and time, distance and pace agree', () => {
    expect(sportPace('run', SPRINT * 2 * 60, 60)).toBe('3:50');
    expect(sportPace('run', WALK * 2 * 60, 60)).toBe('7:08');
    expect(sportPace('ride', BIKE_SPEED * 2 * 60, 60)).toBe('21.6');
    expect(sportClock(38.5)).toBe('3:51');
    expect(sportPace('run', 1000, 38.5)).toBe('3:51');
    expect(sportClock(600.5)).toBe('1:00:03');
    const t = newTrack('run');
    go(t, 100);
    const r = trackResult(t), all = r.splits.reduce((a, b) => a + b, 0);
    expect(all / (r.splits.length * r.step)).toBeCloseTo(r.s / r.m, 4);
    expect(r.s).toBeCloseTo(100, 1); // measured and stored in seconds of play
  });
});

describe('what a phone sends', () => {
  it('is an order with the right shape or nothing', () => {
    const k = 'a'.repeat(32);
    expect(parseRun(['hello', k])).toEqual(['hello', k]);
    expect(parseRun(['start', 'run', 1])).toEqual(['start', 'run', 1]);
    expect(parseRun(['upload', '  My\u202e run\n'])).toEqual(['upload', 'My run']);
    for (const m of [null, 'go', [], ['hello', 'short'], ['hello', { length: 32 }], ['start', 'fly', 0], ['start', 'run', true], ['join', -1], ['join', '1'], ['finish', 900], ['upload'], ['upload', 'x'.repeat(41)], ['upload', 5], ['m', 5000]]) expect(parseRun(m)).toBeNull();
  });
  it('text is one plain line', () => {
    expect(cleanLine(' a\n\nb\u0000\u200b ', 10)).toBe('a b');
    expect(cleanLine('جرية جميلة 🏃', 20)).toBe('جرية جميلة 🏃');
    expect(cleanLine('Z' + '\u0301'.repeat(50), 20)!.length).toBeLessThan(5);
    for (const t of ['', '   ', '\u200b\u200b', 'x'.repeat(21), 5, null]) expect(cleanLine(t, 20)).toBeNull();
  });
});

const folder = mkdtempSync(join(tmpdir(), 'pole-'));
let clock = Date.UTC(2026, 11, 31, 12);
const db = openActivities(folder, () => clock, 30);
afterAll(() => { db.close(); rmSync(folder, { recursive: true }); });
const ran = (m = 1200, s = 60): RunResult => ({ sport: 'run', m, s, up: 4, splits: [25, 25], step: 500, half: 25, km: 50, lines: [[0, 0, 10, 10, 20, 0]] });
const up = (author: string, o: Partial<Upload> = {}) => db.add({ author, name: 'Ali', title: 'Ring road', result: ran(), ...o }) as { id: number };

describe('the feed', () => {
  it('shows an activity without its author, and marks my own', () => {
    const { id } = up('A', { title: "'); DROP TABLE activities; --" });
    expect(db.feed('B')[0]).toMatchObject({ id, by: 'Ali', title: "'); DROP TABLE activities; --", mine: false, liked: false, way: [[0, 0, 10, 10, 20, 0]] });
    expect(db.feed('A')[0].mine).toBe(true);
    for (const v of [db.feed('B')[0], db.get(id, 'B')!]) expect(Object.keys(v)).not.toContain('author');
    expect(JSON.stringify(db.get(id, 'B'))).not.toContain('"A"');
  });
  it('refuses what is too short or impossible', () => {
    expect(up('A', { result: ran(80) })).toHaveProperty('wrong');
    expect(up('A', { result: ran(120, 9) })).toHaveProperty('wrong');
    expect(up('A', { result: ran(9000, 60) })).toHaveProperty('wrong');
    expect(up('A', { result: ran(NaN, 60) })).toHaveProperty('wrong');
  });
  it('bravo once for each person, never for oneself', () => {
    const { id } = up('A');
    for (let i = 0; i < 3; i++) expect(db.bravo(id, 'B', 'Omar', true)).toBeNull();
    expect(db.bravo(id, 'A', 'Ali', true)).toBeTruthy();
    expect(db.get(id, 'B')).toMatchObject({ bravos: 1, liked: true, fans: ['Omar'] });
    db.bravo(id, 'B', 'Omar', false);
    expect(db.get(id, 'B')).toMatchObject({ bravos: 0, liked: false });
    expect(db.bravo(99999, 'B', 'Omar', true)).toBeTruthy();
  });
  it('only the author deletes, and the comments go too', () => {
    const { id } = up('A'), c = db.comment(id, 'B', 'Omar', 'Nice') as { id: number };
    expect(db.remove('comment', c.id, 'A')).toBe(false);
    expect(db.remove('activity', id, 'B')).toBe(false);
    expect(db.comments(id, 'B')).toMatchObject([{ by: 'Omar', text: 'Nice', mine: true }]);
    expect(db.remove('activity', id, 'A')).toBe(true);
    expect(db.get(id, 'A')).toBeNull();
    expect(db.comments(id, 'B')).toEqual([]);
  });
  it('says who ran together, while they are there', () => {
    const a = up('A', { party: 'p1' }), b = up('B', { party: 'p1', name: 'Omar' });
    up('C', { name: 'Zed' });
    expect(db.get(a.id, '')!.with).toEqual(['Omar']);
    db.remove('activity', b.id, 'B');
    expect(db.get(a.id, '')!.with).toEqual([]);
  });
  it('a report hides it for whoever reported, and tells the owner how many, not who', () => {
    const { id } = up('A'), c = db.comment(id, 'A', 'Ali', 'rude') as { id: number };
    expect(db.report('comment', c.id, 'SECRETB')).toBe(true);
    db.report('comment', c.id, 'SECRETB');
    expect(db.report('comment', c.id, 'A')).toBe(false);
    expect(db.comments(id, 'SECRETB')).toEqual([]);
    expect(db.comments(id, 'C').length).toBe(1);
    expect(db.review()[0]).toMatchObject({ what: 'comment', id: c.id, reports: 1, text: 'rude', numbers: '' });
    expect(db.review().find(r => r.what == 'activity' && r.id == id)!.numbers).toBe('1.20 km, 6:00, 5:00 min/km');
    expect(JSON.stringify(db.review())).not.toContain('SECRETB');
    expect(db.judge('comment', c.id, true)).toBe(true);
    expect(db.review().every(r => !r.reports)).toBe(true);
    db.judge('activity', id, false);
    expect(db.get(id, 'A')).toBeNull();
  });
  it('takes the result of a race, with the place, also a quick one', () => {
    const r = db.fromRace({ author: 'R', name: 'Sara', title: '', result: ran(400, 16), race: { course: 'Short course', place: 2, of: 5 } }) as { id: number };
    expect(db.get(r.id, '')).toMatchObject({ by: 'Sara', title: 'Run on the campus', race: { course: 'Short course', place: 2, of: 5 } });
    expect(db.fromRace({ author: 'R', name: 'Sara', title: '', result: ran(), race: { course: 'x', place: 6, of: 5 } })).toHaveProperty('wrong');
  });
  it('has limits for a day, and deleting gives nothing back', () => {
    for (let i = 0; i < UPLOADS_A_DAY; i++) db.remove('activity', up('L').id, 'L');
    expect(up('L')).toHaveProperty('wrong');
    const { id } = up('M');
    for (let i = 0; i < COMMENTS_A_DAY; i++) expect(db.comment(id, 'L', 'Lina', 'x')).toHaveProperty('id');
    expect(db.comment(id, 'L', 'Lina', 'x')).toHaveProperty('wrong');
    clock += 864e5;
    expect(up('L')).toHaveProperty('id');
  });
  it('gives pages of ten, and keeps the sums of what is too old to keep', () => {
    for (let i = 0; i < 20; i++) up('S');
    clock += 864e5;
    for (let i = 0; i < 20; i++) up('S', { result: ran(2000 + i, 100) });
    clock += 864e5;
    for (let i = 0; i < 5; i++) up('T');
    const seen: number[] = [];
    for (let before = 0; ;) { const l = db.feed('', before); expect(l.length).toBeLessThanOrEqual(10); if (!l.length) break; seen.push(...l.map(a => a.id)); before = l.at(-1)!.id; }
    expect(seen.length).toBe(30);
    expect(new Set(seen).size).toBe(30);
    const t = db.totals('S');
    expect(t.all).toMatchObject({ n: 40, m: 20 * 1200 + 20 * 2000 + 190 });
    expect(t.longest).toBe(2019);
    expect(t.week.n).toBe(25);
    clock += 30 * 864e5;
    expect(db.totals('S').week.n).toBe(0);
    expect(db.totals('nobody')).toMatchObject({ all: { n: 0, m: 0 }, longest: 0, half: null });
  });
});

describe('in the room', () => {
  const runs = createRuns(db), K = (c: string) => c.repeat(32);
  function player(id: number, name: string) {
    const p = { x: 0, z: id, bike: false, out: null as RunSpot['out'], heard: [] as RunNews[] };
    const body: Body = { id, name: () => name, at: () => ({ x: p.x, z: p.z, h: 0, bike: p.bike, out: p.out }), send: m => p.heard.push(JSON.parse(JSON.stringify(m))) };
    return Object.assign(p, { r: runs.join(body), last: () => p.heard.at(-1)! });
  }
  const pass = (seconds: number, ...who: ReturnType<typeof player>[]) => { for (let i = 0; i < seconds / STEP; i++) { for (const p of who) p.x += SPRINT * STEP; runs.step(); } };
  it('two start together, run and upload. Neither sees a secret', () => {
    const a = player(1, 'Ali'), b = player(2, 'Omar'), c = player(3, 'Far');
    c.x = 200;
    runs.message(a.r, ['hello', K('a')]);
    runs.message(a.r, ['hello', K('z')]);
    expect(a.r.athlete).toBe(authorOf(K('a'))); // the first one stays
    expect(nameOf(authorOf(K('a')))).toBe('Ali');
    expect(nameOf('')).toBeNull();
    runs.message(b.r, ['hello', K('b')]);
    pass(1);
    runs.message(a.r, ['start', 'run', 1]);
    pass(1);
    expect(b.last().near).toEqual([{ id: 1, name: 'Ali', sport: 'run', n: 1 }]);
    expect(c.last().near).toEqual([]);
    runs.message(c.r, ['join', 1]);
    expect(c.last().no).toBeTruthy();
    runs.message(b.r, ['join', 1]);
    expect(b.r.party).toBe(a.r.party);
    pass(40, a, b);
    expect(a.last().me).toMatchObject({ phase: 'on', group: 1, with: [['Omar', expect.any(Number)]] });
    for (const [p, t] of [[a, 'With Omar'], [b, '']] as const) {
      runs.message(p.r, ['upload', 'too early']);
      expect(p.r.track).toBeTruthy();
      runs.message(p.r, ['finish']);
      expect(p.last().result!.m).toBeGreaterThan(1000);
      pass(1);
      runs.message(p.r, ['upload', t]);
      expect(p.last().sent).toBeGreaterThan(0);
      expect(p.r.track).toBeNull();
    }
    expect(db.feed('')[0].with).toEqual(['Ali']);
    expect(JSON.stringify([a.heard, b.heard, c.heard])).not.toMatch(/aaaaaaaa|bbbbbbbb/);
    expect(JSON.stringify([b.heard])).not.toContain(authorOf(K('a')));
    for (const p of [a, b, c]) runs.leave(p.r);
    expect(nameOf(authorOf(K('a')))).toBeNull();
  });
  it('goes on after an update of the server, and the way between is no distance', () => {
    const a = player(7, 'Ali');
    pass(1);
    runs.message(a.r, ['start', 'run', 0]);
    pass(20, a);
    const kept = JSON.parse(JSON.stringify(runs.keep(a.r))), m = kept.track.m;
    runs.leave(a.r);
    a.x += 100;
    const r = runs.join(a.r.body, kept);
    runs.step();
    expect(r.track!.m).toBe(m);
    pass(1, a);
    expect(r.track!.m).toBeGreaterThan(m + 20);
    runs.leave(r);
  });
});
