import { randomBytes } from 'node:crypto';
import { GROUP_MAX, STEP, TICK_RATE, newTrack, parseRun, trackPause, trackResult, trackStep, type OpenRun, type RunLive, type RunNews, type RunSpot, type RunTrack, type RaceNote, type Sport } from '@pole/shared';
import { authorOf, type Activities } from './store.ts';

/** What the room says about a player. */
export interface Body { id: number; name(): string; at(): RunSpot; send(m: RunNews): void }
/** Kept through an update of the server or a new line of the same phone. */
export interface KeptRun { track: RunTrack; party: string; race?: RaceNote | null }
/** One player in Jerya. athlete: the hash of their key, '' until the phone has said it. */
export interface Runner { body: Body; athlete: string; track: RunTrack | null; party: string; /** The track is a finished race. */ race: RaceNote | null; /** A race that is going on, measured beside everything else. */ racing: RunTrack | null; told: string; look: boolean; busy: number }

/** Units. Whoever starts together stands together. */
const NEAR = 25;
/** Steps between two orders of one phone that cost something. */
const EVERY = 4;

/** Everybody of this server who is in the game now. Only they can write in the feed, under the name they carry there. */
const here = new Set<Runner>();
export const nameOf = (athlete: string): string | null => { for (const r of here) if (r.athlete && r.athlete == athlete) return r.body.name(); return null; };

/** Runs and rides of one room. The phone says start, pause and finish; how far and how fast is seen here. */
export function createRuns(activities: Activities) {
  const runners = new Set<Runner>();
  let tick = 0;
  const party = (key: string) => [...runners].filter(r => r.party == key && r.track);

  const live = (r: Runner): RunLive | null => {
    const t = r.track;
    return t && { sport: t.sport, phase: t.phase, wait: t.wait, s: Math.round(t.s * 100) / 100, m: Math.floor(t.m), up: Math.round(t.up), splits: t.splits, step: t.step, part: Math.floor(t.m - t.splits.length * t.step), group: r.party ? 1 : 0, with: r.party ? party(r.party).filter(o => o != r).slice(0, GROUP_MAX).map(o => [o.body.name(), Math.floor(o.track!.m)]) : [] };
  };
  /** Groups with somebody near who has started. Known by the number of the player who is nearest. */
  function near(r: Runner): OpenRun[] {
    if (r.track) return [];
    const p = r.body.at(), found = new Map<string, OpenRun & { d: number }>();
    if (p.out) return [];
    for (const o of runners) {
      if (!o.party || !o.track || o.track.phase == 'done') continue;
      const q = o.body.at(), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < NEAR && d < (found.get(o.party)?.d ?? Infinity)) found.set(o.party, { id: o.body.id, name: o.body.name(), sport: o.track.sport, n: party(o.party).length, d });
    }
    return [...found.values()].filter(g => g.n < GROUP_MAX).sort((a, b) => a.d - b.d).slice(0, 3).map(({ d: _, ...g }) => g);
  }
  function tell(r: Runner, more: RunNews = {}): void {
    const m: RunNews = { me: live(r), near: near(r) }, k = JSON.stringify(m);
    if (r.look && r.track) more = { ...more, way: r.track.lines };
    r.look = false;
    if (k == r.told && !Object.keys(more).length) return;
    r.told = k;
    r.body.send({ ...m, ...more });
  }
  const done = (r: Runner) => ({ result: trackResult(r.track!), race: r.race });
  const drop = (r: Runner) => { r.track = null; r.party = ''; r.race = null; };

  return {
    join(body: Body, kept?: KeptRun | null): Runner {
      const r: Runner = { body, athlete: '', track: kept?.track ?? null, party: kept?.party ?? '', race: kept?.race ?? null, racing: null, told: '', look: false, busy: -EVERY };
      if (r.track) r.track.at = null; // the way between then and now is no distance
      runners.add(r);
      here.add(r);
      return r;
    },
    leave(r: Runner): void { runners.delete(r); here.delete(r); },
    keep: (r: Runner): KeptRun | undefined => r.track ? { track: r.track, party: r.party, race: r.race } : undefined,
    /** A race begins. */
    race(r: Runner, sport: Sport): void { r.racing = newTrack(sport); },
    /** A race is over for them. seconds and place: from the race. note null: gave up. Then it waits like a run to be uploaded, unless they measure a run of their own. */
    raced(r: Runner, seconds: number, note: RaceNote | null): void {
      const t = r.racing;
      r.racing = null;
      if (!t || !note || (r.track && !r.race)) return;
      Object.assign(t, { s: seconds, phase: 'done' });
      Object.assign(r, { track: t, race: note, party: '' });
      tell(r, done(r));
    },
    /** The phone lost its line for a moment: tell it everything again. */
    again(r: Runner): void { r.told = ''; if (r.track) r.track.at = null; if (r.track?.phase == 'done') tell(r, done(r)); },
    message(r: Runner, raw: unknown): void {
      const m = parseRun(raw), t = r.track;
      if (!m) return;
      if (m[0] == 'hello') {
        // one key for each connection, so nobody changes it to get around the limits
        r.athlete ||= authorOf(m[1]);
        return tell(r, { hi: 1, ...(t?.phase == 'done' && done(r)) });
      }
      if (m[0] == 'look') { r.look = true; return; } // with the next news
      if (m[0] == 'start' || m[0] == 'join' || m[0] == 'upload') {
        if (tick - r.busy < EVERY) return tell(r, { no: 'Try again in a moment.' });
        r.busy = tick;
      }
      if (m[0] == 'start' && !t) {
        r.track = newTrack(m[1]);
        r.party = m[2] ? randomBytes(9).toString('base64url') : '';
      } else if (m[0] == 'join' && !t) {
        const g = near(r).find(g => g.id == m[1]), o = g && [...runners].find(o => o.body.id == g.id);
        if (!o) return tell(r, { no: 'They are too far away now.' });
        r.track = newTrack(o.track!.sport);
        r.party = o.party;
      } else if (m[0] == 'pause' && t) trackPause(t, true);
      else if (m[0] == 'go' && t) trackPause(t, false);
      else if (m[0] == 'finish' && t) {
        if (!t.s) drop(r); // never moved: nothing to show
        else { t.phase = 'done'; return tell(r, done(r)); }
      } else if (m[0] == 'drop' && t) drop(r);
      else if (m[0] == 'upload' && t?.phase == 'done') {
        if (!r.athlete) return tell(r, { no: 'Try again in a moment.' });
        const u = { author: r.athlete, name: r.body.name(), title: m[1], result: trackResult(t) }, s = r.race ? activities.fromRace({ ...u, race: r.race }) : activities.add({ ...u, party: r.party || null });
        if ('wrong' in s) return tell(r, { no: s.wrong });
        drop(r);
        return tell(r, { sent: s.id });
      }
      tell(r);
    },
    /** Once per step of the world, after everybody has moved. */
    step(): void {
      tick++;
      for (const r of runners) if (r.racing) trackStep(r.racing, r.body.at(), STEP);
      for (const r of runners) if (r.track && r.track.phase != 'done') {
        trackStep(r.track, r.body.at(), STEP);
        if ((r.track.phase as string) == 'done') tell(r, done(r)); // ended by itself
      }
      for (const r of runners) if ((tick + r.body.id) % TICK_RATE == 0) tell(r);
    },
  };
}
