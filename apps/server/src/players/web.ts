import { randomBytes } from 'node:crypto';
import express, { type Application, type Request, type Response } from 'express';
import { log } from '../systems/log.ts';
import { googleKeys, readCredential } from './google.ts';
import { SAVE_MOST, googleKey, isSlot, type Players } from './store.ts';

/** The public name of this game at Google. Empty: nobody can link, and the phone does not offer it. */
const CLIENT = process.env.GOOGLE_CLIENT_ID ?? '';
const NONCE = 10 * 60e3, TRIES = 20;

/** Sign in with Google, only to keep progress. The secret of a phone travels in a header, never in a cookie, so other websites cannot use it. */
export function playerRoutes(app: Application, players: Players, client = CLIENT, key = googleKeys()) {
  const asked = new Map<string, number>(), tries = new Map<string, number[]>();
  const nonce = (n: unknown) => { const at = typeof n == 'string' ? asked.get(n) : undefined; asked.delete(n as string); return at != undefined && Date.now() - at < NONCE; };
  const often = (q: Request) => {
    const who = String(q.headers['x-forwarded-for'] ?? q.socket.remoteAddress), t = Date.now(), l = (tries.get(who) ?? []).filter(x => t - x < NONCE);
    l.push(t);
    if (tries.size > 5000) tries.clear();
    tries.set(who, l);
    return l.length > TRIES;
  };
  const secret = (q: Request) => /^Bearer ([\w-]{32})$/.exec(q.headers.authorization ?? '')?.[1];
  const mine = (f: (account: string, q: Request, s: Response) => void) => (q: Request, s: Response) => { const a = players.who(secret(q)); if (a) f(a, q, s); else s.status(401).json({ error: 'Sign in again.' }); };
  app.use('/account', (_q, s, next) => { s.setHeader('Cache-Control', 'no-store'); next(); });

  app.get('/account', (q, s) => {
    const t = Date.now();
    for (const [n, at] of asked) if (t - at > NONCE || asked.size > 5000) asked.delete(n); else break;
    const n = client ? randomBytes(16).toString('base64url') : '';
    if (n) asked.set(n, t);
    s.json({ google: client, nonce: n, linked: !!players.who(secret(q)) });
  });
  app.post('/account/google', express.json({ limit: '8kb' }), async (q, s) => {
    if (!client) return void s.status(404).json({ error: 'Not possible here yet.' });
    if (often(q)) return void s.status(429).json({ error: 'That is a lot at once. Try again in ten minutes.' });
    const sub = await readCredential(q.body?.credential, client, nonce, key).catch(e => { log('error', { where: 'google', message: e?.message }); return null; });
    if (!sub) return void s.status(401).json({ error: 'Google did not confirm it. Try again.' });
    const dev = q.body?.dev;
    log('linked');
    s.json({ token: players.signIn(googleKey(sub), typeof dev == 'string' && /^[\w-]{16,40}$/.test(dev) ? dev : undefined) });
  });
  app.post('/account/out', mine((_a, q, s) => { players.signOut(secret(q)!); s.json({}); }));
  app.delete('/account', mine((a, _q, s) => { players.erase(a); log('account erased'); s.json({}); }));
  app.get('/account/save/:slot', mine((a, q, s) => { if (isSlot(q.params.slot)) s.json(players.save(a, q.params.slot) ?? { rev: 0 }); else s.status(404).end(); }));
  app.put('/account/save/:slot', express.json({ limit: SAVE_MOST }), mine((a, q, s) => {
    const { rev, data } = q.body ?? {};
    if (!isSlot(q.params.slot) || !Number.isInteger(rev) || rev < 0 || !data || typeof data != 'object' || Array.isArray(data)) return void s.status(400).json({ error: 'This cannot be saved.' });
    const next = players.keep(a, q.params.slot, rev, data);
    if (next == null) s.status(409).json(players.save(a, q.params.slot)); else s.json({ rev: next });
  }));
}
