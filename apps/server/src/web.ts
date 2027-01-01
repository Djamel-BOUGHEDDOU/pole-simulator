import { existsSync } from 'node:fs';
import { chatDesk, forgive, handOver, judgeChat, ready, respectDesk, tellRules } from './rooms/campus.ts';
import { rules, setRules } from './systems/rules.ts';
import { keepAssets } from './systems/assets.ts';
import { fileURLToPath } from 'node:url';
import express, { type Application, type Request } from 'express';
import { feedbackRoutes } from './feedback/web.ts';
import type { Store } from './feedback/store.ts';
import { openPlayers } from './players/store.ts';
import { playerRoutes } from './players/web.ts';
import { activities } from './jerya/index.ts';
import { jeryaRoutes } from './jerya/web.ts';
import { relayed } from './secure.ts';
import { MAX_PLAYERS } from './limits.ts';
import { report, type PlayerRow } from './systems/meter.ts';
import { openAccounts } from './accounts.ts';
import { adminDoor, owner } from './admin.ts';
import { DAY, digest, type Digest } from './systems/digest.ts';
import { history, startHistory } from './systems/history.ts';
import { LOGS, log } from './systems/log.ts';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export const CLIENT = process.env.CLIENT_DIR || here('../../client/dist'); // CLIENT_DIR: test a build without touching the one being played

/** Only this computer. A tunnel (ngrok, Cloudflare) also connects from here, but adds a forwarding header and another host name. */
function isLocal(q: Request) {
  const from = q.socket.remoteAddress ?? '', host = (q.headers.host ?? '').split(':')[0];
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(from) && ['localhost', '127.0.0.1'].includes(host) && !relayed.has(q.socket.remotePort!) && !q.headers['x-forwarded-for'] && !q.headers['cf-connecting-ip'];
}

export function web(app: Application, players: () => PlayerRow[], ban: (id: number) => void, store: Store) {
  adminDoor(app, isLocal, openAccounts(), { login: here('./login.html'), password: here('./password.html'), contributor: here('./contributor.html') });
  startHistory(players);
  app.get('/health', (_q, s) => { s.status(ready() ? 200 : 503).json({ ok: ready() }); });
  app.get('/inspector', (_q, s) => s.sendFile(here('./inspector.html')));
  app.get('/inspector/data', (q, s) => { s.json({ ...report(players()), local: isLocal(q), most: MAX_PLAYERS, history: history(Number(q.query.after) || 0) }); });
  // deploy/update.sh, from inside the container: the next version is running. Says how many players are still here
  app.post('/handover', (q, s) => { if (isLocal(q) && q.headers['x-inspector'] == '1') s.json({ left: handOver() }); else s.status(404).end(); });
  const kept = new Map<string, { at: number; d: Digest | null }>(); // reading a whole day takes a moment: at most every 20 s
  app.get('/inspector/logs', async (q, s) => {
    const day = typeof q.query.day == 'string' && DAY.test(q.query.day) ? q.query.day : undefined, k = day ?? '', old = kept.get(k);
    if (!old || Date.now() - old.at > 20000) { if (kept.size > 20) kept.clear(); kept.set(k, { at: Date.now(), d: await digest(day) }); }
    s.json(kept.get(k)!.d);
  });
  app.get('/inspector/logs/:day', (q, s) => { const day = String(q.params.day); if (DAY.test(day)) s.download(`${LOGS}/${day}.jsonl`, `pole-simulator-${day}.jsonl`, e => { if (e && !s.headersSent) s.status(404).end(); }); else s.status(404).end(); });
  feedbackRoutes(app, store, owner);
  playerRoutes(app, openPlayers());
  jeryaRoutes(app, activities, owner);
  // the chat, for the owner only. What somebody wrote never goes to the log
  app.get('/inspector/chat', (_q, s) => { if (s.locals.owner === true) s.json(chatDesk()); else s.status(403).end(); });
  app.post('/inspector/chat/:what/:n', owner, (q, s) => {
    const what = (['remove', 'mute', 'allow', 'keep'] as const).find(w => w == q.params.what), done = !!what && judgeChat(what, Number(q.params.n));
    if (done && what != 'keep') log('chat ' + what);
    s.status(done ? 200 : 404).json(done ? {} : { error: 'This is not there any more.' });
  });
  // the switches of the owner
  app.get('/inspector/rules', (_q, s) => { if (s.locals.owner === true) s.json(rules()); else s.status(403).end(); });
  app.post('/inspector/rules', owner, express.json({ limit: '1kb' }), (q, s) => {
    const brawl: unknown = q.body?.brawl;
    if (typeof brawl != 'boolean') return void s.status(400).json({ error: 'On or off?' });
    if (brawl != rules().brawl) { setRules({ brawl }); tellRules(); log(brawl ? 'fights everywhere' : 'fights in the ring'); }
    s.json(rules());
  });
  // who was reported, for what and by whom, and who is on a break: for the owner only
  app.get('/inspector/respect', (_q, s) => { if (s.locals.owner === true) s.json(respectDesk()); else s.status(403).end(); });
  app.post('/inspector/respect/forgive/:n', owner, (q, s) => { const done = forgive(Number(q.params.n)); if (done) log('break lifted'); s.status(done ? 200 : 404).json(done ? {} : { error: 'This break is over.' }); });
  app.post('/inspector/remove/:id', owner, (q, s) => { ban(Number(q.params.id)); s.json({}); });

  const older = keepAssets(CLIENT);
  // the build leaves a compressed copy next to every big file: a quarter of the size to send
  app.get(/^\/assets\/[\w.-]+\.(js|css)$/, (q, s, next) => {
    s.setHeader('Vary', 'Accept-Encoding');
    s.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // the name changes whenever the content does
    const from = existsSync(CLIENT + q.path) ? CLIENT : older;
    for (const [name, end] of [['br', '.br'], ['gzip', '.gz']]) if (q.acceptsEncodings(name) && existsSync(from + q.path + end)) {
      s.setHeader('Content-Encoding', name);
      s.type(q.path.endsWith('.js') ? 'text/javascript' : 'text/css');
      return s.sendFile(from + q.path + end);
    }
    next();
  });
  // the page, the list of the installed app and its worker are asked again every time: a new version arrives at once
  app.use(express.static(CLIENT, { setHeaders(s, p) { if (/\.(html|webmanifest|json)$|[\\/]sw\.js$/.test(p)) s.setHeader('Cache-Control', p.endsWith('version.json') ? 'no-store' : 'no-cache'); } }));
  app.use('/assets', express.static(older + '/assets'));
}
