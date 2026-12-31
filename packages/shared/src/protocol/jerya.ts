import { SPORTS, type RunResult, type Sport, type RunTrack, type RunWait } from '../jerya/measure.ts';

/** Room message 'y', both ways: starting, stopping and uploading, because the server measures. The feed itself comes over the web, see apps/server/src/jerya/web.ts */

/** 'y' from the phone. hello: the secret key of this phone, once for each connection. start: what, and whether others may join. join: the number of a group near me. look: send the way so far too. upload: with this title. drop: throw it away. */
export type RunMsg = ['hello', string] | ['start', Sport, 0 | 1] | ['join', number] | ['pause'] | ['go'] | ['finish'] | ['look'] | ['upload', string] | ['drop'];

export interface RunLive { sport: Sport; phase: RunTrack['phase']; wait: RunWait | null; s: number; m: number; up: number; splits: number[]; step: number; /** this kilometre-or-so: metres since the last split */ part: number; group: 0 | 1; /** who runs with me, and how far they are */ with: [name: string, m: number][] }
/** A group near me that I can join. */
export interface OpenRun { id: number; name: string; sport: Sport; n: number }
/** 'y' to the phone. me null: nothing is running. result: once it is finished. way: only after ['look']. sent: the number of the activity in the feed. no: why not. hi: the key is known, so writing works now. */
export interface RunNews { me?: RunLive | null; near?: OpenRun[]; result?: RunResult; /** the result is of a race */ race?: RaceNote | null; way?: number[][]; sent?: number; no?: string; hi?: 1 }

export const TITLE_MAX = 40, COMMENT_MAX = 200;
export const GROUP_MAX = 12;
/** One page of the feed or of the comments. The phone cannot ask for more. */
export const FEED_PAGE = 10;
/** Points of the small drawing in the feed. */
export const SMALL_WAY = 60;

/** In the header "x-jerya" of web requests, never in an address: addresses end up in logs. */
export const RUN_KEY = /^[\w-]{32}$/;
export const isKey = (k: unknown): k is string => typeof k == 'string' && RUN_KEY.test(k);

/** One line of plain text. No control or invisible characters, no towers of accents. null: empty, or longer than allowed. */
export function cleanLine(t: unknown, most: number): string | null {
  if (typeof t != 'string' || t.length > most * 4) return null;
  const l = t.normalize('NFC').replace(/\s+/g, ' ').replace(/\p{C}/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/ {2,}/g, ' ').trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(l) && [...l].length <= most ? l : null;
}

export function parseRun(m: unknown): RunMsg | null {
  if (!Array.isArray(m) || m.length > 3) return null;
  const [k, a, b] = m;
  if (m.length == 1 && ['pause', 'go', 'finish', 'look', 'drop'].includes(k)) return [k] as RunMsg;
  if (k == 'hello' && m.length == 2) return isKey(a) ? [k, a] : null;
  if (k == 'start' && m.length == 3) return SPORTS.includes(a) && (b === 0 || b === 1) ? [k, a, b] : null;
  if (k == 'join' && m.length == 2) return Number.isSafeInteger(a) && a > 0 ? [k, a] : null;
  // no title is fine: it gets a plain one
  if (k == 'upload' && m.length == 2) return typeof a == 'string' && [...a].length <= TITLE_MAX ? [k, cleanLine(a, TITLE_MAX) ?? ''] : null;
  return null;
}

/** One activity in the feed. by: the username at that time. No key, no hash. ago: seconds. with: the others of the group who uploaded too. race: course, place, of how many. */
export interface Activity { id: number; ago: number; by: string; title: string; sport: Sport; s: number; m: number; up: number; way: number[][]; with: string[]; race: RaceNote | null; bravos: number; comments: number; mine: boolean; liked: boolean }
export interface RaceNote { course: string; place: number; of: number }
export interface ActivityMore extends Activity { splits: number[]; step: number; half: number | null; km: number | null; /** the newest names who said bravo */ fans: string[] }
export interface RunComment { id: number; ago: number; by: string; text: string; mine: boolean }
export interface RunSum { n: number; m: number; s: number }
export interface RunTotals { week: RunSum; all: RunSum; longest: number; half: number | null; km: number | null; up: number }
