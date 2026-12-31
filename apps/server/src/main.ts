import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { PORT, ROOM, SECURE_PORT } from '@pole/shared';
import { CampusRoom, banVoice, handOver, playerRows, voiceReports } from './rooms/campus.ts';
import { openStore } from './feedback/store.ts';
import { openSecureDoor } from './secure.ts';
import { CLIENT, web } from './web.ts';

const port = Number(process.env.PORT) || PORT;
if (!existsSync(CLIENT + '/index.html')) console.warn('The game is not built yet: run "pnpm online" from the project folder.');

const server = new Server({ greet: false, transport: new WebSocketTransport({ maxPayload: 16384 }), express: app => { web(app, playerRows, voiceReports, banVoice, openStore()); } });
// only pages of this same machine name may read an answer (pnpm dev uses another port). Every other website is left without permission
const { 'Access-Control-Allow-Origin': _any, 'Access-Control-Allow-Credentials': _login, ...cors } = matchMaker.controller.DEFAULT_CORS_HEADERS;
Object.assign(matchMaker.controller, { DEFAULT_CORS_HEADERS: cors, getCorsHeaders(h: Headers) {
  const from = h.get('origin') ?? '';
  return URL.canParse(from) && new URL(from).hostname == (h.get('host') ?? '').split(':')[0] ? { 'Access-Control-Allow-Origin': from, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin' } : {};
} });
server.define(ROOM, CampusRoom);
await server.listen(port);
await matchMaker.createRoom(ROOM, {});
process.prependListener('SIGTERM', () => { handOver(false); });

const home = Object.entries(networkInterfaces()).flatMap(([name, list]) => (list ?? []).filter(a => a.family == 'IPv4' && !a.internal).map(a => ({ name, ip: a.address })));
const secure = Number(process.env.SECURE_PORT) || (port == PORT ? SECURE_PORT : 0); // on another port, only when asked
const door = !!secure && await openSecureDoor(secure, port, home.map(a => a.ip)).then(() => true, e => { console.warn('No https address, so no microphone on phones:', e.message); return false; });

console.log('\nPole Simulator is running. Stop it with Ctrl+C.\n  This computer:   http://localhost:' + port + '\n  Inspector:       http://localhost:' + port + '/inspector');
for (const a of home) console.log(`  Phones on Wi-Fi: ${door ? `https://${a.ip}:${secure}   with microphone. The phone warns once: Advanced, then Proceed` : ''}\n                   http://${a.ip}:${port}    without microphone   (${a.name})`);
