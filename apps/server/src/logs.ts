/** pnpm logs [YYYY-MM-DD]   how a day of playing went: ping and frames of each player, problems, the server itself. */
import { readFileSync, readdirSync } from 'node:fs';
import { LOGS } from './systems/log.ts';

const days = (() => { try { return readdirSync(LOGS).filter(f => f.endsWith('.jsonl')).sort(); } catch { return []; } })(), day = process.argv[2] ? process.argv[2] + '.jsonl' : days.at(-1);
if (!day || !days.includes(day)) { console.log('No log' + (process.argv[2] ? ' for that day. ' : ' yet. ') + 'Days: ' + (days.map(d => d.slice(0, 10)).join(', ') || 'none')); process.exit(); }
const rows: any[] = readFileSync(`${LOGS}/${day}`, 'utf8').split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }); // any: our own lines, one shape per event
const of = (e: string) => rows.filter(r => r.event == e), at = (l: number[], k: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))] ?? -1;
const who = new Map<string, any[]>();
for (const m of of('minute')) for (const p of m.players) { const k = `${p.name} (${p.id})`; who.set(k, [...(who.get(k) ?? []), p]); }
console.log(`${day.slice(0, 10)}: ${of('join').length} joined, ${of('drop').length} connections cut, ${of('back').length} came back, ${of('error').length} errors, ${of('out').length} knocked out, ${of('up').length} revived`);
if (!who.size) console.log('Nobody played for a whole minute.'); else console.table([...who].map(([player, l]) => { const ping = l.map(p => p.ping).filter(v => v >= 0), fps = l.map(p => p.fps).filter(v => v >= 0); return { player, minutes: l.length, 'ping, usual': at(ping, 0.5), 'ping, bad': at(ping, 0.95), 'FPS, usual': at(fps, 0.5), 'FPS, bad': at(fps, 0.05), 'KB/s': Math.round(l.reduce((a, p) => a + p.kbs, 0) / l.length * 10) / 10 }; }));
const s = of('minute');
if (s.length) console.log(`Server: at most ${Math.max(...s.map(m => m.players.length))} players, step usually ${at(s.map(m => m.step), 0.5)} ms, slowest ${Math.max(...s.map(m => m.stepMax))} ms of 50, memory ${s.at(-1).memory} MB`);
for (const e of of('error').slice(-10)) console.log('error', e.at.slice(11, 19), e.where, e.message);
