import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { DATA } from '../feedback/store.ts';

const DAYS = 2;
/** A page opened before an update still asks for the files of its own version. They stay two days next to the data. Returns the folder. */
export function keepAssets(client: string): string {
  const folder = DATA + '/client', to = folder + '/assets', from = client + '/assets', now = new Date();
  try {
    mkdirSync(to, { recursive: true });
    if (existsSync(from)) for (const f of readdirSync(from)) if (existsSync(`${to}/${f}`)) utimesSync(`${to}/${f}`, now, now); else { copyFileSync(`${from}/${f}`, `${to}/${f}`); utimesSync(`${to}/${f}`, now, now); }
    for (const f of readdirSync(to)) if (now.getTime() - statSync(`${to}/${f}`).mtimeMs > DAYS * 864e5) rmSync(`${to}/${f}`);
  } catch (e) { console.warn('Older versions of the game are not kept:', (e as Error).message); }
  return folder;
}
