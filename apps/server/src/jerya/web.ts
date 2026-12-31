import express, { type Application, type ErrorRequestHandler, type Request, type RequestHandler, type Response } from 'express';
import { COMMENT_MAX, cleanLine, isKey } from '@pole/shared';
import { nameOf } from './runs.ts';
import { authorOf, type Activities, type What } from './store.ts';

const WINDOW = 10 * 6e4;
/** In ten minutes. A whole residence can share one address, so the limit for an address is wide and the one for an author is narrow. */
const WRITES = { author: 60, address: 400, server: 3000 }, READS = { address: 6000, server: 60000 };

/** How often each one asked, only in memory. */
function counter(most: { author?: number; address: number; server: number }) {
  let seen = new Map<string, number>(), total = 0, until = 0;
  const more = (k: string, n: number) => { const c = seen.get(k) ?? 0; seen.set(k, c + 1); return c >= n; };
  return (address: string, author: string): boolean => {
    const now = Date.now();
    if (now > until) { seen = new Map(); total = 0; until = now + WINDOW; }
    if (total >= most.server) return true;
    if (more('@' + address, most.address) || (author && most.author && more(author, most.author))) return true;
    total++;
    return false;
  };
}

/** The feed. Reading works for everybody with the game open; writing only for somebody who is on the campus now. */
export function jeryaRoutes(app: Application, activities: Activities, owner: RequestHandler) {
  const tooRead = counter(READS), tooWritten = counter(WRITES), body = express.json({ limit: '2kb' });
  /** The hash of the key in the header, '' without one. The key itself goes no further than this line. */
  const who = (q: Request) => { const k = q.headers['x-jerya']; return isKey(k) ? authorOf(k) : ''; };
  const address = (q: Request) => String(q.headers['x-forwarded-for'] ?? q.socket.remoteAddress);
  const number = (v: unknown) => typeof v == 'string' && /^\d{1,15}$/.test(v) ? Number(v) : 0;
  const no = (s: Response, code: number, error: string) => void s.status(code).json({ error });

  const reads: RequestHandler = (q, s, next) => { s.set('Cache-Control', 'no-store'); s.locals.me = who(q); if (tooRead(address(q), '')) no(s, 429, 'Slow down a little.'); else next(); };
  const writes: RequestHandler = (q, s, next) => {
    s.locals.me = who(q);
    if (!s.locals.me) return no(s, 401, 'Not allowed.');
    if (tooWritten(address(q), s.locals.me)) return no(s, 429, 'That is a lot at once. Try again in ten minutes.');
    next();
  };
  /** The name comes from the game, never from the request. */
  const playing: RequestHandler = (_q, s, next) => { s.locals.name = nameOf(s.locals.me); if (s.locals.name == null) no(s, 409, 'Play online to do this.'); else next(); };

  app.get('/jerya/feed', reads, (q, s) => { s.json(activities.feed(s.locals.me, number(q.query.before))); });
  app.get('/jerya/mine', reads, (q, s) => { if (!s.locals.me) return no(s, 401, 'Not allowed.'); s.json({ list: activities.feed(s.locals.me, number(q.query.before), true), totals: activities.totals(s.locals.me) }); });
  app.get('/jerya/a/:id', reads, (q, s) => {
    const id = number(q.params.id), a = activities.get(id, s.locals.me);
    if (a) s.json({ ...a, talk: activities.comments(id, s.locals.me) }); else no(s, 404, 'This activity is gone.');
  });
  app.get('/jerya/a/:id/comments', reads, (q, s) => { s.json(activities.comments(number(q.params.id), s.locals.me, number(q.query.before))); });
  app.post('/jerya/a/:id/bravo', writes, playing, body, (q, s) => {
    if (typeof q.body?.on != 'boolean') return no(s, 400, 'Not understood.');
    const wrong = activities.bravo(number(q.params.id), s.locals.me, s.locals.name, q.body.on);
    if (wrong) no(s, 400, wrong); else s.json({});
  });
  app.post('/jerya/a/:id/comments', writes, playing, body, (q, s) => {
    const text = cleanLine(q.body?.text, COMMENT_MAX);
    if (!text) return no(s, 400, `Write something, ${COMMENT_MAX} letters at most.`);
    const r = activities.comment(number(q.params.id), s.locals.me, s.locals.name, text);
    if ('wrong' in r) no(s, 400, r.wrong); else s.status(201).json(r);
  });
  const what = (v: unknown): What | null => v === 'activity' || v === 'comment' ? v : null;
  app.post('/jerya/report', writes, playing, body, (q, s) => {
    const w = what(q.body?.what), id = q.body?.id;
    if (!w || !Number.isSafeInteger(id) || !activities.report(w, id, s.locals.me)) return no(s, 400, 'This is gone.');
    s.json({});
  });
  // taking back your own words always works: without being in the game, and after too many messages
  app.delete('/jerya/:what/:id', reads, (q, s) => {
    if (!s.locals.me) return no(s, 401, 'Not allowed.');
    const w = what(q.params.what);
    if (w && activities.remove(w, number(q.params.id), s.locals.me)) s.json({}); else no(s, 404, 'This is gone.');
  });

  // only the owner: contributors are already refused by the door, because these pages are not on their list
  app.get('/inspector/jerya', (_q, s) => { if (s.locals.owner === true) s.json(activities.review()); else s.status(403).end(); });
  app.post('/inspector/jerya', owner, body, (q, s) => {
    const w = what(q.body?.what), id = q.body?.id;
    if (!w || !Number.isSafeInteger(id) || typeof q.body?.keep != 'boolean') return no(s, 400, 'Not understood.');
    s.json({ done: activities.judge(w, id, q.body.keep) });
  });
  const refuse: ErrorRequestHandler = (e, _q, s, next) => { if (s.headersSent || !(e.status >= 400 && e.status < 500)) next(e); else no(s, e.status, 'This message could not be read.'); };
  app.use(['/jerya', '/inspector/jerya'], refuse);
}
