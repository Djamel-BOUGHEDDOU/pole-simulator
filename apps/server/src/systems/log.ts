import { appendFile, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** One file a day, one JSON object a line. Never in Git, never an address or what somebody says. */
export const LOGS = (process.env.DATA_DIR || fileURLToPath(new URL('../../../../data', import.meta.url))) + '/logs';
let ready = false;

export function log(event: string, data: Record<string, unknown> = {}) {
  if (!ready) { mkdirSync(LOGS, { recursive: true }); ready = true; }
  const at = new Date().toISOString();
  appendFile(`${LOGS}/${at.slice(0, 10)}.jsonl`, JSON.stringify({ at, event, ...data }) + '\n', e => { if (e) console.warn('The log could not be written:', e.message); });
}
