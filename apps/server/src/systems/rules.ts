import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { DATA } from '../feedback/store.ts';

/** What the owner can switch in the admin panel while people play. Kept beside the database, so a new version keeps it. */
export interface Rules { /** Fights everywhere, not only in the ring. */ brawl: boolean }
const FILE = DATA + '/rules.json';
/** FIGHTS=everywhere: where it starts when the owner never touched the switch. */
let now: Rules = { brawl: process.env.FIGHTS == 'everywhere' };
try { now = { brawl: JSON.parse(readFileSync(FILE, 'utf8')).brawl === true }; } catch { /* never switched */ }

export const rules = (): Readonly<Rules> => now;
/** First on the disk, then in the game: what the panel shows is what stays after a restart. */
export function setRules(next: Rules) {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(FILE + '.new', JSON.stringify(next));
  renameSync(FILE + '.new', FILE);
  now = next;
}
