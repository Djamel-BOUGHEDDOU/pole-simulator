import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type Application, type Request, type RequestHandler } from 'express';
import { feedbackRoutes } from './feedback/web.ts';
import type { Store } from './feedback/store.ts';
import { relayed } from './secure.ts';
import { report, type PlayerRow } from './systems/meter.ts';
import type { Report } from './systems/voice.ts';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export const CLIENT = process.env.CLIENT_DIR || here('../../client/dist'); // CLIENT_DIR: test a build without touching the one being played

/** Only this computer. A tunnel (ngrok, Cloudflare) also connects from here, but adds a forwarding header and another host name. */
function isLocal(q: Request) {
  const from = q.socket.remoteAddress ?? '', host = (q.headers.host ?? '').split(':')[0];
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(from) && ['localhost', '127.0.0.1'].includes(host) && !relayed.has(q.socket.remotePort!) && !q.headers['x-forwarded-for'] && !q.headers['cf-connecting-ip'];
}

export function web(app: Application, players: () => PlayerRow[], reports: () => Report[], ban: (id: number) => void, store: Store) {
  app.use('/inspector', (q, s, next) => { if (isLocal(q)) next(); else s.status(404).end(); });
  app.get('/inspector', (_q, s) => s.sendFile(here('./inspector.html')));
  app.get('/inspector/data', (_q, s) => { s.json({ ...report(players()), reports: reports() }); });
  // another website open on this computer cannot send this header, so it cannot press the buttons
  const owner: RequestHandler = (q, s, next) => { if (q.headers['x-inspector'] == '1') next(); else s.status(403).end(); };
  feedbackRoutes(app, store, owner);
  app.post('/inspector/remove/:id', owner, (q, s) => { ban(Number(q.params.id)); s.json({}); });

  // the build leaves a compressed copy next to every big file: a quarter of the size to send
  app.get(/^\/assets\/[\w.-]+\.(js|css)$/, (q, s, next) => {
    s.setHeader('Vary', 'Accept-Encoding');
    s.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); // the name changes whenever the content does
    for (const [name, end] of [['br', '.br'], ['gzip', '.gz']]) if (q.acceptsEncodings(name) && existsSync(CLIENT + q.path + end)) {
      s.setHeader('Content-Encoding', name);
      s.type(q.path.endsWith('.js') ? 'text/javascript' : 'text/css');
      return s.sendFile(CLIENT + q.path + end);
    }
    next();
  });
  app.use(express.static(CLIENT));
}
