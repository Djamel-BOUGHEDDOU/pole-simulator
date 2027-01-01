import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import type { Strikes } from './respect.ts';
import type { Look } from '@pole/shared';
import { DATA } from '../feedback/store.ts';
import type { KeptRun } from '../jerya/runs.ts';

/** What a player gets back after an update or a crash of the server. Written by the server, never sent by a phone. */
export interface Seat { look: Look; at: [x: number, z: number, ry: number]; hp: number; down: boolean; item?: string; silenced?: true; run?: KeptRun; /** For the chat: the same person, whatever number they carry. */ who?: string; /** Warnings and reports of this visit. */ strikes?: Strikes }
interface File { at: number; clock: number; ids: number; seats: Record<string, Seat> }

const FOLDER = DATA + '/seats', MINE = `${process.pid}-${Date.now()}.json`, KEEP = 120000;
/** Two versions run side by side during an update: their numbers must not meet. Up to 6 digits, because they travel in every message. */
const APART = 50000, MOST = 900000;

/** Files of the other servers, the newest first. */
function files(): File[] {
  let names: string[];
  try { names = readdirSync(FOLDER).filter(n => n.endsWith('.json') && n != MINE); } catch { return []; }
  return names.flatMap(n => { try { return [JSON.parse(readFileSync(`${FOLDER}/${n}`, 'utf8')) as File]; } catch { return []; } }).sort((a, b) => b.at - a.at);
}

export function saveSeats(clock: number, ids: number, seats: Record<string, Seat>) {
  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(`${FOLDER}/${MINE}.new`, JSON.stringify({ at: Date.now(), clock, ids, seats } satisfies File), { mode: 0o600 });
  renameSync(`${FOLDER}/${MINE}.new`, `${FOLDER}/${MINE}`); // never half written
}

/** Where the server before this one stopped. */
export function lastTime(): { clock: number; ids: number } | null {
  const [f] = files();
  try { for (const n of readdirSync(FOLDER)) if (n != MINE && Date.now() - Number(/-(\d+)\.json/.exec(n)?.[1] ?? 0) > 7 * 864e5) rmSync(`${FOLDER}/${n}`); } catch { /* the first start */ }
  return f ? { clock: f.clock, ids: (f.ids + APART) % MOST } : null;
}

const used = new Set<string>();
/** Each ticket works once per server, and only for two minutes. */
export function takeSeat(ticket: string): { seat: Seat; clock: number; at: number } | null {
  if (used.has(ticket)) return null;
  for (const f of files()) if (Date.now() - f.at < KEEP && Object.hasOwn(f.seats, ticket)) { used.add(ticket); return { seat: f.seats[ticket], clock: f.clock, at: f.at }; }
  return null;
}
