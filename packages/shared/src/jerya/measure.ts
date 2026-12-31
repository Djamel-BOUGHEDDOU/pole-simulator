import { BIKE_SPEED } from '../sim/bike.ts';
import { SPRINT } from '../sim/walk.ts';
import { sportClock } from './show.ts';

/** Jerya measures runs and rides. Online this runs on the server, alone in the page. Everything here is plain JSON, so that a run survives an update of the server. */
export const SPORTS = ['run', 'ride'] as const;
export type Sport = (typeof SPORTS)[number];
/** 1 unit of the map. */
export const METRES = 2;
/** Heights are drawn at 0.8 units for a metre. */
const UP = 0.8;
/** m. The campus is about 1 km wide: a kilometre alone would say little about a run here. */
export const SPLIT_M = 500;
/** So many splits are shown. A longer way gets longer splits: 1 km, 2 km... */
export const MAX_SPLITS = 24;
export const WAY_POINTS = 300;
/** s. Whoever stands still for longer stops the clock, until they move again. */
export const RUN_REST = 0.5;
/** s. Then it ends by itself. */
export const RUN_LONGEST = 4 * 3600;
/** m. Smaller ups and downs are not climbing. */
const RISE = 1;
/** A late message makes the server do two steps at once. Anything beyond that is no running but a door, an ambulance or a repair. */
const CATCH_UP = 2.2;
const TOP: Record<Sport, number> = { run: SPRINT, ride: BIKE_SPEED };

/** Why nothing is counted: on a bike during a run, on foot during a ride, in a building, on the ground. */
export type RunWait = 'bike' | 'foot' | 'inside' | 'down';
export interface RunSpot { x: number; z: number; /** height of the ground, in units */ h: number; bike: boolean; out?: 'inside' | 'down' | null }

export interface RunTrack {
  sport: Sport;
  /** ready: waits for the first step. */
  phase: 'ready' | 'on' | 'paused' | 'done';
  wait: RunWait | null;
  /** Seconds of play on the move (show.ts makes sport time of them), metres, metres up. */
  s: number; m: number; up: number;
  /** Seconds for each full split of `step` metres. */
  splits: number[]; step: number;
  /** Fastest 500 m and fastest kilometre, in seconds. */
  half: number | null; km: number | null;
  /** The way: a new line after each break. x, z, x, z... */
  lines: number[][];
  // only for the measuring
  at: [number, number] | null; low: number; still: number; gap: number; next: number; mark: number; last: number | null; part: number;
}

export const newTrack = (sport: Sport): RunTrack => ({ sport, phase: 'ready', wait: null, s: 0, m: 0, up: 0, splits: [], step: SPLIT_M, half: null, km: null, lines: [], at: null, low: 0, still: RUN_REST + 1, gap: 1.5, next: SPLIT_M, mark: 0, last: null, part: 0 });

const tenth = (v: number) => Math.round(v * 10) / 10;
/** For times: a tenth would already be half a second of sport time. */
const fine = (v: number) => Math.round(v * 100) / 100;
const count = (l: number[][]) => l.reduce((n, p) => n + p.length / 2, 0);

/** Every second point of each line goes, never its ends. */
export function thinWay(lines: number[][], most: number): number[][] {
  let l = lines;
  while (count(l) > most) {
    const n = l.map(p => p.length <= 4 ? p : p.filter((_, i) => { const k = i >> 1; return k % 2 == 0 || k == p.length / 2 - 1; }));
    l = count(n) < count(l) ? n : l.slice(1); // only breaks and no way: the oldest go
  }
  return l;
}

function point(t: RunTrack, x: number, z: number, fresh: boolean): void {
  if (fresh) {
    if (t.lines.at(-1)?.length == 2) t.lines.pop(); // nobody moved since the last break
    t.lines.push([tenth(x), tenth(z)]);
  } else {
    const l = t.lines.at(-1)!;
    if (Math.hypot(x - l[l.length - 2], z - l[l.length - 1]) < t.gap) return;
    l.push(tenth(x), tenth(z));
  }
  if (count(t.lines) > WAY_POINTS) { t.gap *= 2; t.lines = thinWay(t.lines, WAY_POINTS); }
}

function split(t: RunTrack, at: number): void {
  const d = at - t.mark;
  t.mark = at;
  t.next += SPLIT_M;
  t.half = Math.min(t.half ?? Infinity, d);
  if (t.last != null) t.km = Math.min(t.km ?? Infinity, t.last + d);
  t.last = d;
  t.part += d;
  if ((t.next - SPLIT_M) % t.step) return;
  t.splits.push(fine(t.part));
  t.part = 0;
  if (t.splits.length <= MAX_SPLITS) return;
  // an odd one at the end waits for its second half
  const s = t.splits, rest = s.length % 2 ? s.pop()! : 0;
  t.splits = s.filter((_, i) => i % 2 == 0).map((v, i) => fine(v + s[2 * i + 1]));
  t.part = rest;
  t.step *= 2;
}

/** One step of `dt` seconds, with where the person really is now. */
export function trackStep(t: RunTrack, p: RunSpot, dt: number): void {
  if (t.phase != 'ready' && t.phase != 'on') { t.at = null; return; }
  t.wait = p.out ?? (t.sport == 'run' ? (p.bike ? 'bike' : null) : p.bike ? null : 'foot');
  if (t.wait) { t.at = null; return; }
  const from = t.at, h = p.h / UP;
  t.at = [p.x, p.z];
  if (!from) { point(t, p.x, p.z, true); t.low = h; return; }
  const d = Math.hypot(p.x - from[0], p.z - from[1]);
  if (d > TOP[t.sport] * dt * CATCH_UP + 0.05) { point(t, p.x, p.z, true); t.low = h; return; }
  if (d < 1e-3) t.still += dt; else { t.still = 0; t.phase = 'on'; }
  if (t.still > RUN_REST) return;
  const s = t.s, m = t.m;
  t.s += dt;
  t.m += d * METRES;
  while (t.m >= t.next) split(t, s + dt * (t.next - m) / (t.m - m));
  if (h - t.low >= RISE) { t.up += h - t.low; t.low = h; } else t.low = Math.min(t.low, h);
  point(t, p.x, p.z, false);
  if (t.s >= RUN_LONGEST) t.phase = 'done';
}

export function trackPause(t: RunTrack, on: boolean): void {
  if (on && (t.phase == 'on' || t.phase == 'ready')) t.phase = 'paused';
  else if (!on && t.phase == 'paused') { t.phase = t.s ? 'on' : 'ready'; t.still = RUN_REST + 1; }
  t.at = null;
}

/** What is kept of an activity. */
export interface RunResult { sport: Sport; s: number; m: number; up: number; splits: number[]; step: number; half: number | null; km: number | null; lines: number[][] }
export function trackResult(t: RunTrack): RunResult {
  const lines = t.lines.map(l => [...l]), end = lines.at(-1), n = (v: number | null) => v == null ? null : fine(v);
  if (end && t.at && (end.at(-2) != tenth(t.at[0]) || end.at(-1) != tenth(t.at[1]))) end.push(tenth(t.at[0]), tenth(t.at[1]));
  return { sport: t.sport, s: fine(t.s), m: Math.floor(t.m), up: Math.round(t.up), splits: [...t.splits], step: t.step, half: n(t.half), km: n(t.km), lines: thinWay(lines.filter(l => l.length > 2), WAY_POINTS) };
}

/** Metres a second that nobody in the game can beat. */
export const topSpeed = (s: Sport) => TOP[s] * METRES * 1.2; // on a bad line the clock rests a little before the steps arrive
export const LEAST_M = 100, LEAST_S = 10;
/** Why it cannot be uploaded, or null. quick: a race over a short course may last less. */
export function tooLittle(r: Pick<RunResult, 'm' | 's'>, quick = false): string | null {
  return r.m < LEAST_M ? `Go at least ${LEAST_M} m to upload it.` : r.s < (quick ? 3 : LEAST_S) ? `Go on until the clock shows ${sportClock(LEAST_S)} to upload it.` : null;
}
