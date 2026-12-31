import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import express, { type Application, type Request, type RequestHandler, type Response } from 'express';
import { mix, same, type Accounts, type Contributor } from './accounts.ts';
import { DATA } from './feedback/store.ts';
import { log } from './systems/log.ts';

/** The door to the inspector from outside. Without the owner's password file, there is no door: everybody gets "not found". */
/** ADMIN_HOST: outside, the panel answers only under this name, and this name shows nothing else. */
const HOST = process.env.ADMIN_HOST;
const FILE = DATA + '/admin.json', COOKIE = 'pole_admin', KNOWN = 'pole_known', DAYS = 14, KNOWN_DAYS = 180, WINDOW = 15 * 6e4, PER_ADDRESS = 5, PER_SERVER = 40;
interface Keys { salt: string; hash: string; secret: string }

/** Everything a contributor may ask for. What is not here is refused, so a new page is closed to them until somebody adds it. */
const CONTRIBUTOR = ['GET /', 'GET /requests', 'GET /password', 'POST /password', 'POST /logout'];
/** And before they have chosen their own password. */
const NEWCOMER = ['GET /', 'POST /password', 'POST /logout'];

/** Only a hash is kept. A new secret each time, so the owner is logged out everywhere. */
export async function makeKeys(email: string, password: string): Promise<Keys> {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: (await mix(email, password, salt)).toString('hex'), secret: randomBytes(32).toString('hex') };
}
function keys(): Keys | null { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return null; } }
const sign = (k: Keys, until: string) => createHmac('sha256', k.secret).update(until).digest();
/** Given to a browser after a good login. who: o for the owner, or the number of a contributor. It opens nothing: it only keeps strangers' wrong tries from closing the door for this person. */
const knownAs = (k: Keys, who: string) => `${who}.${sign(k, 'known ' + who).toString('hex')}`;
function known(q: Request, k: Keys): string {
  const c = /(?:^|;\s*)pole_known=(o|\d{1,9})\.([0-9a-f]{64})(?:;|$)/.exec(q.headers.cookie ?? '');
  return c && same(Buffer.from(c[2], 'hex'), sign(k, 'known ' + c[1])) ? c[1] : '';
}
/** Another website, open in the same browser, asks. Its name is in this header, and pages cannot change it. */
function foreign(q: Request): boolean {
  const from = q.headers.origin;
  if (!from) return false;
  try { return new URL(from).host != q.headers.host; } catch { return true; }
}
const cookie = (q: Request) => /(?:^|;\s*)pole_admin=([\w.]+)(?:;|$)/.exec(q.headers.cookie ?? '')?.[1] ?? '';

function isOwner(q: Request, k: Keys): boolean {
  const c = /^(\d{13})\.([0-9a-f]{64})$/.exec(cookie(q));
  return !!c && Number(c[1]) > Date.now() && same(Buffer.from(c[2], 'hex'), sign(k, c[1]));
}

/** For everything that changes something. The header: another website open in this browser cannot send it, so it cannot press the buttons. */
export const owner: RequestHandler = (q, s, next) => { if (s.locals.owner === true && q.headers['x-inspector'] == '1') next(); else s.status(403).json({ error: 'Not allowed.' }); };

/** isLocal: this computer needs no password. pages: login, choose a password, and what a contributor sees. */
export function adminDoor(app: Application, isLocal: (q: Request) => boolean, accounts: Accounts, pages: { login: string; password: string; contributor: string }) {
  let tries = new Map<string, number>(), total = 0, until = 0;
  /** Counts a try before it is checked, so that many at once do not slip through. Returns null when it is one too many. own: a person we know, whom the tries of strangers do not stop. */
  const attempt = (who: string, own: boolean) => {
    const now = Date.now();
    if (now > until) { tries = new Map(); total = 0; until = now + WINDOW; }
    if ((!own && total >= PER_SERVER) || (tries.get(who) ?? 0) >= PER_ADDRESS) return null;
    const all = tries;
    all.set(who, (all.get(who) ?? 0) + 1);
    if (!own) total++;
    // a good login gives back its own try only, not the wrong ones before it
    return () => { all.set(who, all.get(who)! - 1); if (!own && all == tries) total--; };
  };
  const give = (s: Response, value: string) => s.cookie(COOKIE, value, { httpOnly: true, secure: true, sameSite: 'strict', path: '/inspector', maxAge: DAYS * 864e5 });
  const remember = (s: Response, k: Keys, who: string) => s.cookie(KNOWN, knownAs(k, who), { httpOnly: true, secure: true, sameSite: 'strict', path: '/inspector', maxAge: KNOWN_DAYS * 864e5 });
  const guard: RequestHandler = (q, s, next) => {
    s.set({ 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
    s.locals.owner = false;
    if (foreign(q)) return void s.status(403).json({ error: 'Not allowed.' });
    if (isLocal(q)) { s.locals.owner = true; return next(); }
    const k = q.headers['x-forwarded-proto'] == 'https' && keys(); // a password never travels without https
    if (!k) return void s.status(404).end();
    if (isOwner(q, k)) { s.locals.owner = true; if (q.path == '/' && known(q, k) != 'o') remember(s, k, 'o'); return next(); }
    const c = accounts.from(cookie(q)), what = `${q.method} ${q.path}`;
    if (c && what != 'POST /login') {
      if (!(c.mustChange ? NEWCOMER : CONTRIBUTOR).includes(what)) return void s.status(403).json({ error: c.mustChange ? 'Choose your own password first.' : 'Not allowed.' });
      s.locals.contributor = c;
      if (what == 'GET /') return void s.sendFile(c.mustChange ? pages.password : pages.contributor);
      return next();
    }
    if (what == 'GET /') return void s.status(401).sendFile(pages.login);
    if (what == 'POST /login') return next();
    s.status(401).json({ error: 'Log in first.' });
  };
  if (HOST) app.use((q, s, next) => {
    const panel = /^\/inspector(\/|$)/i.test(q.path);
    if (q.hostname == HOST && q.path == '/') s.redirect('/inspector');
    else if (isLocal(q) || panel == (q.hostname == HOST)) next();
    else s.status(404).end();
  });
  app.use('/inspector', guard);
  const text = (v: unknown) => (typeof v == 'string' ? v.slice(0, 201) : '');
  app.post('/inspector/login', express.json({ limit: '1kb' }), async (q, s) => {
    const k = keys();
    if (!k) return void s.status(404).end();
    const me = known(q, k), forgive = attempt(me ? 'known ' + me : String(q.headers['x-forwarded-for'] ?? q.socket.remoteAddress), !!me);
    if (!forgive) return void s.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    const email = text(q.body?.email), password = text(q.body?.password), end = Date.now() + DAYS * 864e5;
    // both are always checked, so the time it takes says nothing about who has an account
    const [boss, c] = await Promise.all([mix(email, password, k.salt).then(h => same(h, Buffer.from(k.hash, 'hex'))), accounts.login(email, password)]);
    if (!boss && !c) { log('admin refused'); return void s.status(403).json({ error: 'Wrong email or password.' }); }
    forgive();
    log(boss ? 'admin in' : 'contributor in', boss ? {} : { contributor: c!.id });
    give(s, boss ? `${end}.${sign(k, String(end)).toString('hex')}` : accounts.cookie(c!.id, end));
    remember(s, k, boss ? 'o' : String(c!.id)).json({});
  });
  app.post('/inspector/logout', (_q, s) => { s.clearCookie(COOKIE, { httpOnly: true, secure: true, sameSite: 'strict', path: '/inspector' }).json({}); });

  app.get('/inspector/password', (_q, s) => { if (s.locals.contributor) s.sendFile(pages.password); else s.status(404).end(); });
  app.post('/inspector/password', express.json({ limit: '2kb' }), async (q, s) => {
    const c = s.locals.contributor as Contributor | undefined;
    if (!c || q.headers['x-inspector'] != '1') return void s.status(403).json({ error: 'Not allowed.' });
    if (!attempt('account ' + c.id, true)) return void s.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    const wrong = await accounts.change(c.id, text(q.body?.old), text(q.body?.password));
    if (wrong) return void s.status(400).json({ error: wrong });
    tries.delete('account ' + c.id);
    give(s, accounts.cookie(c.id, Date.now() + DAYS * 864e5)).json({});
  });

  app.get('/inspector/accounts', (_q, s) => { if (s.locals.owner === true) s.json(accounts.list()); else s.status(403).end(); });
  app.post('/inspector/accounts', owner, express.json({ limit: '1kb' }), async (q, s) => { const r = await accounts.add(text(q.body?.email)); if ('password' in r) log('contributor added'); s.status('error' in r ? 400 : 201).json(r); });
  app.post('/inspector/accounts/:id/reset', owner, async (q, s) => { const r = await accounts.reset(Number(q.params.id)); tries.delete('account ' + Number(q.params.id)); s.status('error' in r ? 400 : 200).json(r); });
  app.post('/inspector/accounts/:id/remove', owner, (q, s) => { if (accounts.remove(Number(q.params.id))) log('contributor removed'); s.json({}); });
}
