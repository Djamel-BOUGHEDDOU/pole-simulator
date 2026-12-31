import type { Look, RaceMsg } from '../protocol/index.ts';
import { onFoot, travel, type Rider } from './bike.ts';
import { ACT } from './courier.ts';
import type { Rand } from './rng.ts';
import { across, along, markAt, measure, progress, steer, MARK_REACH, type Course, type Heading, type Track } from './track.ts';
import { STEP } from './walk.ts';
import type { World } from './world.ts';

/** join: how near to the line, in units. wait: how far somebody in the group may walk away. fill: the computer adds runners up to this many for somebody alone.
 *  count: seconds held at the line. auto: a group of two or more starts by itself after this long. still: seconds without a step until you are out.
 *  roll: seconds on the race bike after the finish. shown: seconds the results stay. */
export const RACE = { max: 12, fill: 4, join: 13, wait: 24, count: 5, auto: 60, still: 35, roll: 2, shown: 60 } as const;
/** The number of a race bike. The bikes of the campus are 0 to 4: these are lent by the race and nobody else can take them. */
export const RACE_BIKE = 100;
/** The next race may line up once the one before is this many seconds on its way. */
const CLEAR = 5;
const COLUMNS = 4, SIDEWAYS = 1.7, ROW = 3.2, FIRST = 1.8;

export interface RaceSetup { course: string; laps: number; bike: boolean }
export type RaceOut = 'gave' | 'left' | 'still' | 'time' | 'away';
export interface Best { name: string; seconds: number }
/** Best times of each course, laps, and way to move. */
export interface Records { top(s: RaceSetup): Best[]; add(s: RaceSetup, b: Best): void }
/** Somebody crossed the finish. metres: the length of the race. of: how many started. */
export interface RaceResult extends RaceSetup { key: string; id: number; name: string; metres: number; seconds: number; place: number; of: number }

/** One line of the list. next: the number of the next checkpoint, over all laps. */
export interface RaceRow { id: number; name: string; human: boolean; next: number; place: number | null; seconds: number | null; out: RaceOut | null }
/** you: your row. order: the rows from first to last, right now. clock: seconds until the start (gathering: 0 when nobody is waited for), then since the start. limit: when everybody still on the way is out. */
export interface RaceView { phase: 'gathering' | 'countdown' | 'racing' | 'finished'; setup: RaceSetup; rows: RaceRow[]; order: number[]; you: number; host: boolean; limit: number; best: Best[]; record: boolean }
/** waiting: who stands at the line. on: the ids of everybody in a race now: nobody walks around them. bikes: those on a race bike. */
export interface RaceState { waiting: string[]; setup: RaceSetup; on: number[]; bikes: number[]; race?: RaceView; clock: number }

/** The player's own body, moved by whoever calls this. */
export interface Entrant { id: number; name: string; body: Rider }
interface Runner extends Entrant {
  key: string | null; look?: Look; effort: number; side: number; next: number; s: number; before: number;
  seconds: number | null; place: number | null; out: RaceOut | null; still: number; roll: number; x: number; z: number; closed: boolean; record: boolean;
}
interface Race { setup: RaceSetup; track: Track; last: number; phase: 'countdown' | 'racing' | 'finished'; t: number; limit: number; runners: Runner[] }

export interface RaceHooks {
  records: Records;
  /** May this player take part now? */
  free(key: string): boolean;
  /** To the line: off the bench, the campus bike and so on. */
  prepare(key: string, bike: boolean): void;
  /** As soon as somebody finishes, usually one at a time. Never for the computer's runners. */
  onResult?(results: RaceResult[]): void;
}

/** Only in memory, the best first. One time for each name. */
export function createRecords(keep = 10, saved: (RaceSetup & Best)[] = [], onAdd?: (s: RaceSetup, b: Best) => void): Records {
  const all = new Map<string, Best[]>(), key = (s: RaceSetup) => `${s.course} ${s.laps} ${s.bike}`;
  const put = (s: RaceSetup, b: Best) => {
    const l = all.get(key(s)) ?? [], old = l.find(o => o.name == b.name);
    if (old && old.seconds <= b.seconds) return false;
    all.set(key(s), [...l.filter(o => o != old), { name: b.name, seconds: b.seconds }].sort((x, y) => x.seconds - y.seconds).slice(0, keep));
    return true;
  };
  for (const r of saved) put(r, r);
  return { top: s => all.get(key(s)) ?? [], add(s, b) { if (put(s, b)) onAdd?.(s, b); } };
}

/** Everything about the races of one campus: the group at the line and every race on its way. Runs on the server, or in the page when somebody plays alone. */
export function createRaces(w: World, courses: readonly Course[], rand: Rand, newId: () => number, h: RaceHooks) {
  const tracks = new Map(courses.map(c => [c.id, measure(c)])), first = courses[0], line = along(tracks.get(first.id)!, 0);
  const usual = (): RaceSetup => ({ course: first.id, laps: 1, bike: false });
  const sent = new Map<string, string>();
  let group: (Entrant & { key: string })[] = [], setup = usual(), wait = 0, asked = false, races: Race[] = [];

  const slot = (i: number): Heading => {
    const back = FIRST + Math.floor(i / COLUMNS) * ROW, side = (i % COLUMNS - (COLUMNS - 1) / 2) * SIDEWAYS, c = Math.cos(line.ry), s = Math.sin(line.ry);
    return { x: line.x - s * back + c * side, z: line.z - c * back - s * side, ry: line.ry };
  };
  const running = (r: Runner) => r.place == null && r.out == null;
  const find = (key: string) => { for (const race of races) { const r = race.runners.find(r => r.key == key && !r.closed); if (r) return { race, r }; } return null; };
  /** The bike goes back. */
  const release = (r: Runner) => { r.roll = 0; if (r.body.bike >= RACE_BIKE) Object.assign(r.body, { bike: -1, v: 0, sr: 0, sp: 0 }); };
  const drop = (r: Runner, why: RaceOut) => { r.out = why; release(r); };
  const near = (b: { x: number; z: number }, far: number) => Math.hypot(b.x - line.x, b.z - line.z) < far;

  function lineUp() {
    const who = group.filter(g => h.free(g.key) && near(g.body, RACE.wait)), t = tracks.get(setup.course)!, last = t.marks * setup.laps;
    group = []; wait = 0; asked = false;
    if (!who.length) return;
    const runner = (e: Entrant, key: string | null, more: Partial<Runner> = {}): Runner => ({ id: e.id, name: e.name, body: e.body, key, effort: 1, side: 0, next: 1, s: 0, before: -1, seconds: null, place: null, out: null, still: 0, roll: 0, x: 0, z: 0, closed: false, record: false, ...more });
    const runners = who.map(g => { h.prepare(g.key, setup.bike); return runner(g, g.key); });
    if (who.length == 1) for (let n = 2; n <= RACE.fill; n++) {
      const g = rand() < 0.5 ? 'm' as const : 'f' as const, id = newId(), sch = (['ai', 'math', 'cyber', 'nano', 'auto'] as const)[(rand() * 5) | 0];
      // one for each level, so that there is always somebody to beat
      runners.push(runner({ id, name: `Runner ${n}`, body: onFoot({ x: 0, z: 0, ry: 0, sp: 0, jh: 0, vy: 0 }) }, null, { look: { id, kind: 'student', seed: (rand() * 2 ** 31) | 0, name: '', g, sch }, effort: 0.7 + n * 0.055 + rand() * 0.05, side: (n - 3) * 1.3 }));
    }
    runners.forEach((r, i) => { r.body.bike = setup.bike ? RACE_BIKE + i : -1; });
    const race: Race = { setup, track: t, last, phase: 'countdown', t: RACE.count, limit: Math.round(40 + t.length * setup.laps / (setup.bike ? 6 : 5)), runners };
    races.push(race);
    hold(race);
  }
  /** Nobody moves before the start, whatever their phone says. */
  function hold(race: Race) { race.runners.forEach((r, i) => { const p = slot(i); Object.assign(r.body, p, { sp: 0, v: 0, sr: 0, jh: 0, vy: 0 }); r.x = p.x; r.z = p.z; }); }

  function move(race: Race, r: Runner) {
    const end = race.last * race.track.gap;
    if (running(r)) {
      // whoever got stuck tries the middle of the road, then with a hop
      const i = steer(race.track, r.body, r.s, r.still > 0.6 ? 0 : r.side, r.effort);
      travel(w, r.body, r.still > 1.5 ? { ...i, j: true } : i);
      return;
    }
    // a few steps past the line, out of the way of the others
    const past = across(markAt(race.track, race.last), r.body.x, r.body.z), on = past < 4 + (r.place ?? 0) * 1.6 && r.still < 1;
    travel(w, r.body, on ? steer(race.track, r.body, end + Math.max(0, past), r.side * 1.6, 0.6) : { a: Math.PI, l: r.body.v > 0.5 ? 1 : 0, j: false });
  }

  function run(race: Race) {
    race.t += STEP;
    const done: { r: Runner; at: number }[] = [], m = markAt(race.track, race.last);
    for (const r of race.runners) {
      if (!r.key) move(race, r);
      if (r.roll > 0 && (r.roll -= STEP) <= 0) release(r);
      const moved = Math.hypot(r.body.x - r.x, r.body.z - r.z);
      r.still = moved < 0.03 ? r.still + STEP : 0;
      r.x = r.body.x; r.z = r.body.z;
      if (!running(r)) continue;
      if (r.next < race.last) { const c = markAt(race.track, r.next); if (Math.hypot(c.x - r.x, c.z - r.z) < MARK_REACH) r.next++; }
      r.s = progress(race.track, r.next, r.x, r.z);
      const now = across(m, r.x, r.z);
      // the last one is a line to cross, forwards. The time is taken between two steps
      if (r.next == race.last && r.before < 0 && now >= 0 && Math.hypot(m.x - r.x, m.z - r.z) < MARK_REACH + 1) done.push({ r, at: race.t - STEP * now / (now - r.before) });
      else if (r.still > RACE.still) drop(r, 'still');
      r.before = now;
    }
    const results: RaceResult[] = [];
    for (const { r, at } of done.sort((a, b) => a.at - b.at)) {
      r.place = 1 + race.runners.filter(o => o.place != null).length;
      r.seconds = Math.round(at * 100) / 100;
      r.roll = r.body.bike >= 0 ? RACE.roll : 0;
      if (!r.key) continue;
      const best = h.records.top(race.setup)[0];
      r.record = !best || r.seconds < best.seconds;
      h.records.add(race.setup, { name: r.name, seconds: r.seconds });
      results.push({ ...race.setup, key: r.key, id: r.id, name: r.name, metres: Math.round(race.track.length * race.setup.laps * 2), seconds: r.seconds, place: r.place, of: race.runners.length });
    }
    if (results.length) h.onResult?.(results);
    if (race.t > race.limit) for (const r of race.runners) if (running(r)) drop(r, 'time');
    if (!race.runners.some(r => running(r) || r.roll > 0)) { race.phase = 'finished'; race.t = 0; }
  }

  const order = (race: Race) => race.runners.map((_, i) => i).sort((i, j) => { const a = race.runners[i], b = race.runners[j]; return (a.place ?? 99) - (b.place ?? 99) || Number(!!a.out) - Number(!!b.out) || b.s - a.s || i - j; });
  const busy = (key: string) => { const f = find(key); return !!f && (running(f.r) || f.r.roll > 0); };

  function view(key: string): RaceView | undefined {
    const f = find(key);
    if (f) {
      const { race, r } = f;
      return {
        phase: race.phase, setup: race.setup, you: race.runners.indexOf(r), host: false, order: order(race), limit: race.limit, best: running(r) ? [] : h.records.top(race.setup).slice(0, 5), record: r.record,
        rows: race.runners.map(o => ({ id: o.id, name: o.name, human: !!o.key, next: o.next, place: o.place, seconds: o.seconds, out: o.out })),
      };
    }
    const you = group.findIndex(g => g.key == key);
    if (you < 0) return;
    return { phase: 'gathering', setup, you, host: you == 0, order: group.map((_, i) => i), limit: 0, best: h.records.top(setup).slice(0, 5), record: false, rows: group.map(g => ({ id: g.id, name: g.name, human: true, next: 1, place: null, seconds: null, out: null })) };
  }

  /** Seconds until the start, or since. For the group: until it starts by itself, 0 for never. */
  const time = (key: string) => { const f = find(key); return f ? Math.abs(f.race.t) : group.length > 1 ? wait : 0; };

  return {
    line, tracks, time,
    /** In a race and not finished: no fighting, no doors, no ordering. Somebody who only waits at the line is free. */
    busy,
    /** Held at the line. */
    held: (key: string) => { const f = find(key); return !!f && f.race.phase == 'countdown' && running(f.r); },
    waits: (key: string) => group.some(g => g.key == key),
    message(key: string, who: Entrant, m: RaceMsg) {
      const mine = group.findIndex(g => g.key == key), f = find(key);
      if (m[0] == 'join') {
        if (mine >= 0 || busy(key) || group.length >= RACE.max || !near(who.body, RACE.join + 1) || !h.free(key)) return;
        if (f) f.r.closed = true;
        group.push({ id: who.id, name: who.name, body: who.body, key });
        wait = RACE.auto;
      } else if (m[0] == 'leave') {
        if (mine >= 0) group.splice(mine, 1);
        else if (f && running(f.r)) drop(f.r, 'gave');
        else if (f) { release(f.r); f.r.closed = true; }
      } else if (mine != 0) return; // only whoever came first chooses
      else if (m[0] == 'start') asked = true;
      else {
        const t = tracks.get(m[1].course);
        if (!t) return;
        setup = { course: m[1].course, laps: Math.min(m[1].laps, t.course.laps), bike: m[1].bike };
        wait = RACE.auto;
      }
    },
    /** This player is gone from the campus, or went where no race goes. */
    leave(key: string, why: RaceOut = 'left') {
      group = group.filter(g => g.key != key);
      const f = find(key);
      if (f && running(f.r)) drop(f.r, why); else if (f) release(f.r);
      if (f && why == 'left') f.r.closed = true;
      if (why == 'left') sent.delete(key);
    },
    /** The same player with a new connection and a new body, already at the place of the old one. */
    swap(from: string, to: string, who: Entrant) {
      const f = find(from), g = group.find(g => g.key == from);
      if (g) Object.assign(g, who, { key: to });
      if (!f) return;
      const { bike, v, sr } = f.r.body;
      Object.assign(who.body, { bike, v, sr });
      f.r.body.bike = -1; // the old body has nothing to give back
      Object.assign(f.r, who, { key: to });
      sent.delete(from);
    },
    /** One step, after the players were moved. */
    step() {
      group = group.filter(g => near(g.body, RACE.wait) && h.free(g.key));
      if (group.length > 1) wait = Math.max(0, wait - STEP); else wait = RACE.auto;
      if (!group.length) asked = false;
      const clear = !races.some(r => r.phase == 'countdown' || (r.phase == 'racing' && r.t < CLEAR));
      if (group.length && clear && (asked || !wait)) lineUp();
      for (const race of races) {
        if (race.phase == 'racing') run(race);
        else if (race.phase == 'finished') race.t += STEP;
        else if ((race.t -= STEP) > 1e-6) hold(race);
        else { hold(race); race.phase = 'racing'; race.t = 0; for (const r of race.runners) r.before = across(markAt(race.track, race.last), r.x, r.z); }
      }
      races = races.filter(r => r.runners.some(o => o.key && !o.closed) && (r.phase != 'finished' || r.t < RACE.shown));
    },
    /** The runners the computer moves. */
    get people() { return races.flatMap(r => r.runners.flatMap(o => o.look ? [{ look: o.look, body: o.body, act: o.body.bike >= 0 ? ACT.ride : ACT.none }] : [])); },
    view,
    /** What to send to this player, or null when nothing changed. again: the phone lost what it knew. */
    news(key: string, again = false): RaceState | null {
      const race = view(key), all = races.flatMap(r => r.runners);
      const s: Omit<RaceState, 'clock'> = { waiting: group.map(g => g.name), setup, on: all.filter(r => !r.closed && (running(r) || r.roll > 0)).map(r => r.id), bikes: all.filter(r => r.body.bike >= RACE_BIKE).map(r => r.id), ...(race && { race }) }, text = JSON.stringify(s);
      if (!again && sent.get(key) == text) return null;
      sent.set(key, text);
      return { ...s, clock: Math.round(time(key) * 100) / 100 };
    },
  };
}
export type Races = ReturnType<typeof createRaces>;
