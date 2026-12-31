import express, { type Application, type ErrorRequestHandler, type Request, type RequestHandler } from 'express';
import { parseFeedback, parseProblem } from '@pole/shared';
import { log } from '../systems/log.ts';
import { requests, type Store } from './store.ts';

const WINDOW = 10 * 6e4, PER_PHONE = 10, PER_SERVER = 100;

/** POST /feedback from the game, alone or online. The address of the phone is only counted in memory, never saved. */
export function feedbackRoutes(app: Application, store: Store, owner: RequestHandler) {
  let sent = new Map<string, number>(), total = 0, until = 0;
  let broken = 0, brokenUntil = 0;
  app.post('/problem', express.json({ limit: '4kb' }), (q, s) => {
    const p = parseProblem(q.body), now = Date.now();
    if (now > brokenUntil) { broken = 0; brokenUntil = now + WINDOW; }
    if (p && broken++ < PER_SERVER) log('problem', { ...p });
    s.status(204).end();
  });
  const tooMany = (q: Request) => {
    const now = Date.now(), who = String(q.headers['cf-connecting-ip'] ?? q.headers['x-forwarded-for'] ?? q.socket.remoteAddress);
    if (now > until) { sent = new Map(); total = 0; until = now + WINDOW; }
    if (total >= PER_SERVER || (sent.get(who) ?? 0) >= PER_PHONE) return true;
    sent.set(who, (sent.get(who) ?? 0) + 1);
    total++;
    return false;
  };
  app.post('/feedback', express.json({ limit: '8kb' }), (q, s) => {
    const m = parseFeedback(q.body);
    if (!m) return void s.status(400).json({ error: 'Write a little more, 600 letters at most.' });
    if (tooMany(q)) return void s.status(429).json({ error: 'That is a lot at once. Try again in ten minutes.' });
    s.status(201).json({ id: store.add(m) });
  });
  app.get('/inspector/wishes', (_q, s) => { s.json(store.list()); });
  app.get('/inspector/requests', (_q, s) => { s.json(requests(store)); });
  app.post('/inspector/wishes/:id', owner, express.json({ limit: '8kb' }), (q, s) => {
    const { status, priority, plan } = q.body ?? {}, wrong = store.change(Number(q.params.id), { status, priority, plan }, 'owner');
    s.status(wrong ? 400 : 200).json({ error: wrong });
  });
  // broken or too large: a short answer, nothing about the server
  const refuse: ErrorRequestHandler = (e, _q, s, next) => { if (s.headersSent || !(e.status >= 400 && e.status < 500)) next(e); else s.status(e.status).json({ error: 'This message could not be read.' }); };
  app.use(['/feedback', '/problem', '/inspector/login', '/inspector/password', '/inspector/accounts', '/inspector/wishes'], refuse);
}
