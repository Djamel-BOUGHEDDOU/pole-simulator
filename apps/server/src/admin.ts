import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import express, { type Application, type Request, type RequestHandler } from 'express';
import { DATA } from './feedback/store.ts';
import { log } from './systems/log.ts';

/** The owner's door to the inspector from outside. Without a password file, there is no door: everybody else gets "not found". */
/** ADMIN_HOST: outside, the panel answers only under this name, and this name shows nothing else. */
const HOST = process.env.ADMIN_HOST;
const FILE = DATA + '/admin.json', COOKIE = 'pole_admin', DAYS = 14, WINDOW = 15 * 6e4, PER_ADDRESS = 5, PER_SERVER = 40;
interface Keys { salt: string; hash: string; secret: string }
const slow = promisify(scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;

const mix = (email: string, password: string, salt: string) => slow(email.trim().toLowerCase() + '\n' + password, salt, 32);

/** Only a hash is kept. A new secret each time, so everybody who was logged in is logged out. */
export async function makeKeys(email: string, password: string): Promise<Keys> {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: (await mix(email, password, salt)).toString('hex'), secret: randomBytes(32).toString('hex') };
}
function keys(): Keys | null { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return null; } }
const same = (a: Buffer, b: Buffer) => a.length == b.length && timingSafeEqual(a, b);
const sign = (k: Keys, until: string) => createHmac('sha256', k.secret).update(until).digest();

function loggedIn(q: Request, k: Keys): boolean {
  const c = /(?:^|;\s*)pole_admin=(\d{13})\.([0-9a-f]{64})(?:;|$)/.exec(q.headers.cookie ?? '');
  return !!c && Number(c[1]) > Date.now() && same(Buffer.from(c[2], 'hex'), sign(k, c[1]));
}

/** isLocal: this computer needs no password. page: where the login page is. */
export function adminDoor(app: Application, isLocal: (q: Request) => boolean, page: string) {
  let tries = new Map<string, number>(), total = 0, until = 0;
  const guard: RequestHandler = (q, s, next) => {
    s.set({ 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
    if (isLocal(q)) return next();
    const k = q.headers['x-forwarded-proto'] == 'https' && keys(); // a password never travels without https
    if (!k) return void s.status(404).end();
    if (loggedIn(q, k)) return next();
    if (q.method == 'GET' && q.path == '/') return void s.status(401).sendFile(page);
    if (q.method == 'POST' && q.path == '/login') return next();
    s.status(401).json({ error: 'Log in first.' });
  };
  if (HOST) app.use((q, s, next) => {
    const panel = /^\/inspector(\/|$)/i.test(q.path);
    if (q.hostname == HOST && q.path == '/') s.redirect('/inspector');
    else if (isLocal(q) || panel == (q.hostname == HOST)) next();
    else s.status(404).end();
  });
  app.use('/inspector', guard);
  app.post('/inspector/login', express.json({ limit: '1kb' }), async (q, s) => {
    const k = keys(), now = Date.now(), who = String(q.headers['x-forwarded-for'] ?? q.socket.remoteAddress);
    if (!k) return void s.status(404).end();
    if (now > until) { tries = new Map(); total = 0; until = now + WINDOW; }
    if (total >= PER_SERVER || (tries.get(who) ?? 0) >= PER_ADDRESS) return void s.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    tries.set(who, (tries.get(who) ?? 0) + 1); total++;
    const text = (v: unknown) => (typeof v == 'string' ? v.slice(0, 200) : '');
    if (!same(await mix(text(q.body?.email), text(q.body?.password), k.salt), Buffer.from(k.hash, 'hex'))) { log('admin refused'); return void s.status(403).json({ error: 'Wrong email or password.' }); }
    tries.delete(who); total--;
    log('admin in');
    const end = String(now + DAYS * 864e5);
    s.cookie(COOKIE, `${end}.${sign(k, end).toString('hex')}`, { httpOnly: true, secure: true, sameSite: 'strict', path: '/inspector', maxAge: DAYS * 864e5 }).json({});
  });
  app.post('/inspector/logout', (_q, s) => { s.clearCookie(COOKIE, { httpOnly: true, secure: true, sameSite: 'strict', path: '/inspector' }).json({}); });
}
