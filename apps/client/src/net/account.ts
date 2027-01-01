import type { SaveSlot } from '@pole/shared';
import { device } from './device.ts';

const KEY = 'polelife-account', KNOWN = 'polelife-saved-';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* only for this visit then */ } };

let secret = read(KEY) ?? '';
/** The secret of this phone when it is linked, sent with every join. */
export const accountKey = () => (/^[\w-]{32}$/.test(secret) ? secret : undefined);

export class AccountError extends Error { constructor(readonly status: number, text: string) { super(text); } }
async function ask(path: string, method = 'GET', body?: unknown, keepalive = false): Promise<any> { // any: answers of our own server
  const r = await fetch('/account' + path, { method, keepalive, headers: { ...(accountKey() && { Authorization: 'Bearer ' + secret }), ...(body !== undefined && { 'Content-Type': 'application/json' }) }, ...(body !== undefined && { body: JSON.stringify(body) }) });
  const a = await r.json().catch(() => ({}));
  if (r.status == 401 && path != '/google') forget();
  if (!r.ok && r.status != 409) throw new AccountError(r.status, a.error ?? 'No answer.');
  return { ...a, status: r.status };
}
function forget() { secret = ''; write(KEY, null); for (const s of ['story', 'sim']) write(KNOWN + s, null); }

export const account = {
  /** google: '' when linking is not possible here. */
  info: (): Promise<{ google: string; nonce: string; linked: boolean }> => ask(''),
  async link(credential: string) { const { token } = await ask('/google', 'POST', { credential, dev: device() }); forget(); secret = token; write(KEY, token); },
  async signOut() { await ask('/out', 'POST').catch(() => {}); forget(); },
  async erase() { await ask('', 'DELETE'); forget(); },
};

/** Keeps one saved game the same on the phone and in the account.
 *  ask: the two differ and both changed: true to keep the one of this phone. take: the one of the account replaces that of the phone. */
export function createSync<T extends object>(slot: SaveSlot, h: { mine(): T | null; ask(mine: T, theirs: T): Promise<boolean>; take(theirs: T): void }) {
  const WAIT = 15000;
  let timer = 0, busy = false;
  /** The number of the copy this phone knows, and whether something changed here since. */
  const known = (): { rev: number; dirty: boolean } => { try { return { rev: 0, dirty: true, ...JSON.parse(read(KNOWN + slot) ?? '{}') }; } catch { return { rev: 0, dirty: true }; } };
  const remember = (rev: number, dirty: boolean) => write(KNOWN + slot, JSON.stringify({ rev, dirty }));

  async function settle(rev: number, theirs: T) {
    const mine = h.mine();
    if (mine && known().dirty && JSON.stringify(mine) != JSON.stringify(theirs) && await h.ask(mine, theirs)) { remember(rev, true); return push(); }
    remember(rev, false);
    h.take(theirs);
  }
  async function push(last = false): Promise<void> {
    clearTimeout(timer); timer = 0;
    const data = h.mine(), { rev, dirty } = known();
    if (!accountKey() || !data || !dirty) return;
    remember(rev, false);
    try {
      const a = await ask('/save/' + slot, 'PUT', { rev, data }, last);
      if (a.status == 409) { remember(rev, true); await settle(a.rev, a.data); } else remember(a.rev, known().dirty);
    } catch { remember(rev, true); }
  }
  addEventListener('visibilitychange', () => { if (document.hidden && timer) void push(true); });
  return {
    /** After opening the game, and after linking. */
    async start() {
      if (!accountKey() || busy) return;
      busy = true;
      try {
        const a = await ask('/save/' + slot);
        if (a.rev && a.rev != known().rev) await settle(a.rev, a.data); else await push();
      } catch { /* no network: the phone has its own copy */ } finally { busy = false; }
    },
    /** The game was saved on the phone. */
    changed() { if (!accountKey()) return; const k = known(); if (!k.dirty) remember(k.rev, true); timer ||= window.setTimeout(() => void push(), WAIT); },
  };
}
