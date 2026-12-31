import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { DATA } from './feedback/store.ts';

/** People who may read what players ask for, and nothing else. The owner is not in here: see admin.ts. */
const TABLE = `
CREATE TABLE IF NOT EXISTS contributors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,       -- never used twice: an old cookie cannot open a new account
  email TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  secret TEXT NOT NULL,                       -- signs this person's cookies: a new one logs only them out
  temporary_until INTEGER,                    -- a password made by the server, to be changed at the first login
  created_at TEXT NOT NULL,
  last_login TEXT
);`;
const MOST = 100, TEMPORARY = 7 * 864e5, LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
export const SHORTEST = 12;

const slow = promisify(scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;
export const mix = (email: string, password: string, salt: string) => slow(email.trim().toLowerCase() + '\n' + password, salt, 32);
export const same = (a: Buffer, b: Buffer) => a.length == b.length && timingSafeEqual(a, b);
const temporary = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');

interface Row { id: number; email: string; salt: string; hash: string; secret: string; temporary_until: number | null; created_at: string; last_login: string | null }
export interface Contributor { id: number; email: string; mustChange: boolean }
export interface Listed extends Contributor { expired: boolean; created_at: string; last_login: string | null }

export function openAccounts(folder = DATA) {
  const db = new DatabaseSync(folder + '/pole.db');
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 2000;' + TABLE);
  const now = () => new Date().toISOString();
  const byId = (id: number) => db.prepare('SELECT * FROM contributors WHERE id = ?').get(id) as unknown as Row | undefined;
  const short = (r: Row): Contributor => ({ id: r.id, email: r.email, mustChange: r.temporary_until != null });
  const sign = (r: Row, until: string) => createHmac('sha256', r.secret).update(`${r.id}.${until}`).digest();
  const fresh = async (email: string, password: string) => { const salt = randomBytes(16).toString('hex'); return { salt, hash: (await mix(email, password, salt)).toString('hex'), secret: randomBytes(32).toString('hex') }; };
  return {
    list: (): Listed[] => (db.prepare('SELECT * FROM contributors ORDER BY email').all() as unknown as Row[]).map(r => ({ ...short(r), expired: r.temporary_until != null && r.temporary_until < Date.now(), created_at: r.created_at, last_login: r.last_login })),
    /** The temporary password is returned once and kept nowhere. */
    async add(email: string): Promise<{ password: string } | { error: string }> {
      email = email.trim().toLowerCase();
      if (email.length > 120 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return { error: 'This is not an email address.' };
      if ((db.prepare('SELECT COUNT(*) AS n FROM contributors').get() as { n: number }).n >= MOST) return { error: `${MOST} contributors at most.` };
      const password = temporary(), k = await fresh(email, password);
      const done = db.prepare('INSERT INTO contributors (email, salt, hash, secret, temporary_until, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').run(email, k.salt, k.hash, k.secret, Date.now() + TEMPORARY, now());
      return done.changes ? { password } : { error: 'This person already has an account.' };
    },
    async reset(id: number): Promise<{ password: string } | { error: string }> {
      const r = byId(id);
      if (!r) return { error: 'This account does not exist any more.' };
      const password = temporary(), k = await fresh(r.email, password);
      const done = db.prepare('UPDATE contributors SET salt = ?, hash = ?, secret = ?, temporary_until = ? WHERE id = ?').run(k.salt, k.hash, k.secret, Date.now() + TEMPORARY, id);
      return done.changes ? { password } : { error: 'This account does not exist any more.' };
    },
    remove: (id: number) => !!db.prepare('DELETE FROM contributors WHERE id = ?').run(id).changes,
    /** Takes as long for an unknown email as for a wrong password, so nobody can find out who has an account. */
    async login(email: string, password: string): Promise<Contributor | null> {
      const r = db.prepare('SELECT * FROM contributors WHERE email = ?').get(email.trim().toLowerCase()) as unknown as Row | undefined;
      const right = same(await mix(email, password, r?.salt ?? 'nobody'), Buffer.from(r?.hash ?? '', 'hex'));
      if (!r || !right || (r.temporary_until != null && r.temporary_until < Date.now())) return null;
      db.prepare('UPDATE contributors SET last_login = ? WHERE id = ?').run(now(), r.id);
      return short(r);
    },
    /** Their own choice. Returns what is wrong, or null. Logs out every other phone or computer of this person. */
    async change(id: number, old: string, password: string): Promise<string | null> {
      const r = byId(id);
      if (!r || !same(await mix(r.email, old, r.salt), Buffer.from(r.hash, 'hex'))) return 'The current password is wrong.';
      if (password.length < SHORTEST) return `At least ${SHORTEST} characters.`;
      if (password.length > 200) return 'Too long.';
      if (password == old) return 'Choose another one than the current one.';
      const k = await fresh(r.email, password);
      return db.prepare('UPDATE contributors SET salt = ?, hash = ?, secret = ?, temporary_until = NULL WHERE id = ? AND hash = ?').run(k.salt, k.hash, k.secret, id, r.hash).changes ? null : 'Somebody changed this account just now. Log in again.';
    },
    cookie(id: number, until: number): string { const r = byId(id); return r ? `c${id}.${until}.${sign(r, String(until)).toString('hex')}` : ''; },
    /** Asked at every request, so a removed person is out at once. */
    from(cookie: string): Contributor | null {
      const c = /^c(\d{1,9})\.(\d{13})\.([0-9a-f]{64})$/.exec(cookie), r = c && Number(c[2]) > Date.now() ? byId(Number(c[1])) : undefined;
      return c && r && same(Buffer.from(c[3], 'hex'), sign(r, c[2])) ? short(r) : null;
    },
    close() { db.close(); },
  };
}
export type Accounts = ReturnType<typeof openAccounts>;
