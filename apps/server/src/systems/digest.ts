import { readFile, readdir } from 'node:fs/promises';
import { LOGS } from './log.ts';

/** What a day of logs says. For the panel, and for `pnpm logs`. */
export interface Digest { day: string; days: string[]; counts: Record<string, number>; players: { player: string; minutes: number; ping: number; pingBad: number; fps: number; fpsBad: number; kbs: number; device: string }[]; problems: { message: string; stack: string; times: number; last: string; devices: string[]; build: string }[]; events: { at: string; event: string; text: string }[]; server: { most: number; step: number; stepMax: number; memory: number } | null }
const at = (l: number[], k: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))] ?? -1;
export const DAY = /^\d{4}-\d\d-\d\d$/;

export async function digest(want?: string): Promise<Digest | null> {
  const days = (await readdir(LOGS).catch(() => [] as string[])).filter(f => f.endsWith('.jsonl')).map(f => f.slice(0, 10)).sort().reverse(), day = want ?? days[0];
  if (!day || !DAY.test(day) || !days.includes(day)) return null;
  const rows: any[] = (await readFile(`${LOGS}/${day}.jsonl`, 'utf8')).split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }); // any: our own lines, one shape per event
  const counts: Record<string, number> = {}, who = new Map<string, any[]>(), device = new Map<number, string>(), name = new Map<number, string>(), problems = new Map<string, Digest['problems'][number]>();
  let server = null as Digest['server'];
  const steps: number[] = [];
  for (const r of rows) {
    counts[r.event] = (counts[r.event] ?? 0) + 1;
    if (r.event == 'join') name.set(r.id, r.name);
    if (r.event == 'device') device.set(r.id, `${r.device}, ${r.screen}, ${r.quality}`);
    if (r.event == 'minute') {
      for (const p of r.players) { const k = `${p.name} (${p.id})`; if (!who.has(k)) who.set(k, []); who.get(k)!.push(p); }
      steps.push(r.step);
      server = { most: Math.max(server?.most ?? 0, r.players.length), step: 0, stepMax: Math.max(server?.stepMax ?? 0, r.stepMax), memory: r.memory };
    }
    if (r.event == 'problem' || r.event == 'error') {
      const k = r.message + '|' + String(r.stack).split('\n')[0], p: Digest['problems'][number] = problems.get(k) ?? { message: (r.event == 'error' ? `Server, ${r.where}: ` : '') + r.message, stack: String(r.stack ?? ''), times: 0, last: '', devices: [], build: r.build ?? '' };
      p.times++; p.last = r.at; if (r.device && !p.devices.includes(r.device) && p.devices.length < 5) p.devices.push(r.device);
      problems.set(k, p);
    }
  }
  if (server) server.step = at(steps, 0.5);
  const text = (r: any) => [r.id && (name.get(r.id) ?? 'player ' + r.id), r.contributor && 'contributor ' + r.contributor, r.by && 'by ' + (name.get(r.by) ?? r.by), r.message, r.why, r.ms && `${r.ms} ms, mostly ${r.part}`, r.event == 'device' && r.device, r.event == 'leave' && `after ${r.minutes} min`].filter(Boolean).join(', ');
  return {
    day, days, counts, server,
    players: [...who].map(([player, l]) => { const ping = l.map(p => p.ping).filter(v => v >= 0), fps = l.map(p => p.fps).filter(v => v >= 0); return { player, minutes: l.length, ping: at(ping, 0.5), pingBad: at(ping, 0.95), fps: at(fps, 0.5), fpsBad: at(fps, 0.05), kbs: Math.round(l.reduce((a, p) => a + p.kbs, 0) / l.length * 10) / 10, device: device.get(l[0].id) ?? '' }; }),
    problems: [...problems.values()].sort((a, b) => b.times - a.times).slice(0, 50),
    events: rows.filter(r => r.event != 'minute').slice(-150).reverse().map(r => ({ at: r.at, event: r.event, text: text(r) })),
  };
}
