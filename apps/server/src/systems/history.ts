import { cpus, loadavg, totalmem, freemem } from 'node:os';
import { statfs } from 'node:fs/promises';
import { DATA } from '../feedback/store.ts';
import { stepTime, type PlayerRow } from './meter.ts';

/** The last hour, one point every 5 seconds. In memory only. */
const EVERY = 5000, KEEP = 720;
export interface Point { at: number; players: number; /** half of the players have a lower ping */ ping: number; fps: number; step: number; stepMax: number; cpu: number; /** the whole machine, everything that runs on it */ load: number; memory: number; machine: number }
const points: Point[] = [];
let disk = { free: 0, size: 0 };
const middle = (l: number[]) => l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : -1, round = (v: number) => Math.round(v * 10) / 10;

export function startHistory(players: () => PlayerRow[]) {
  let cpu = process.cpuUsage(), at = performance.now(), n = 0;
  setInterval(() => {
    const now = performance.now(), used = process.cpuUsage(cpu), rows = players(), s = rows.length ? stepTime() : { step: 0, stepMax: 0 };
    points.push({
      at: Date.now(), players: rows.length, ping: Math.round(middle(rows.map(r => r.ping).filter(v => v >= 0))), fps: Math.round(middle(rows.map(r => r.perf?.fps ?? -1).filter(v => v >= 0))), step: s.step, stepMax: s.stepMax,
      cpu: round((used.user + used.system) / 10 / (now - at)), load: round(loadavg()[0] / cpus().length * 100), memory: Math.round(process.memoryUsage().rss / 1048576), machine: Math.round((1 - freemem() / totalmem()) * 100),
    });
    if (points.length > KEEP) points.shift();
    cpu = process.cpuUsage(); at = now;
    if (n++ % 60 == 0) statfs(DATA).then(d => { disk = { free: round(d.bavail * d.bsize / 1e9), size: round(d.blocks * d.bsize / 1e9) }; }, () => {});
  }, EVERY).unref();
}
/** after: only the points the page does not have yet. */
export const history = (after: number) => ({ points: points.filter(p => p.at > after), disk, cores: cpus().length, total: Math.round(totalmem() / 1048576) });
