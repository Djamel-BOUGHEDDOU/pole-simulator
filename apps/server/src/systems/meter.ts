import { monitorEventLoopDelay } from 'node:perf_hooks';
import type { LoadReport, PerfReport } from '@pole/shared';

const KEEP = 200; // steps: 10 seconds
const parts = new Map<string, number[]>();
const lag = monitorEventLoopDelay({ resolution: 10 });
lag.enable();

/** Runs a part of the world step and remembers how long it took. */
export function measure<T>(name: string, f: () => T): T {
  const t = performance.now(), r = f();
  let l = parts.get(name);
  if (!l) parts.set(name, l = []);
  l.push(performance.now() - t);
  if (l.length > KEEP) l.shift();
  return r;
}

/** The world step over the last 10 seconds, ms. */
export function stepTime() {
  const l = parts.get('Whole step') ?? [0];
  return { step: Math.round(l.reduce((a, b) => a + b, 0) / l.length * 100) / 100, stepMax: Math.round(Math.max(...l) * 100) / 100 };
}

/** Which part took longest in the last step. */
export const slowest = () => [...parts].filter(([n]) => n != 'Whole step').reduce((a, b) => (b[1].at(-1)! > a[1].at(-1)! ? b : a), ['nothing', [0]] as [string, number[]])[0];

export interface PlayerRow { id: number; name: string; ping: number; perf: PerfReport | null; waiting: number; seesPeople: number; out: number; in: number; minutes: number; voice: string }
export interface Loaded { at: string; name: string; load: LoadReport }
const loads: Loaded[] = [];
export function addLoad(name: string, load: LoadReport) {
  loads.unshift({ at: new Date().toLocaleTimeString('en-GB'), name, load });
  loads.length = Math.min(loads.length, 20);
}

let last = process.cpuUsage(), lastAt = performance.now();
/** Everything the inspector shows. rooms: asked when somebody looks, so it costs nothing otherwise. */
export function report(players: PlayerRow[]) {
  const now = performance.now(), cpu = process.cpuUsage(last), percent = (cpu.user + cpu.system) / 10 / (now - lastAt);
  last = process.cpuUsage(); lastAt = now;
  const ms = (v: number) => Math.round(v * 100) / 100;
  const out = {
    memory: Math.round(process.memoryUsage().rss / 1048576), cpu: Math.round(percent), uptime: Math.round(process.uptime()),
    late: ms(Math.max(0, lag.percentile(95) / 1e6 - 10)), lateMax: ms(Math.max(0, lag.max / 1e6 - 10)),
    parts: [...parts].map(([name, l]) => { const s = [...l].sort((a, b) => a - b); return { name, mean: ms(l.reduce((a, b) => a + b, 0) / l.length), slow: ms(s[Math.floor(s.length * 0.95)]), max: ms(s[s.length - 1]) }; }),
    players, loads,
  };
  lag.reset();
  return out;
}
