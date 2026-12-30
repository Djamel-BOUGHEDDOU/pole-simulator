import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { PORT, ROOM } from '@pole/shared';
import { CampusRoom, playerRows } from './rooms/campus.ts';
import { CLIENT, web } from './web.ts';

const port = Number(process.env.PORT) || PORT;
if (!existsSync(CLIENT + '/index.html')) console.warn('The game is not built yet: run "pnpm online" from the project folder.');

const server = new Server({ greet: false, transport: new WebSocketTransport({ maxPayload: 4096 }), express: app => { web(app, playerRows); } });
server.define(ROOM, CampusRoom);
await server.listen(port);
await matchMaker.createRoom(ROOM, {});

console.log('\nPole Life is running. Stop it with Ctrl+C.\n  This computer:   http://localhost:' + port + '\n  Inspector:       http://localhost:' + port + '/inspector');
for (const [name, list] of Object.entries(networkInterfaces())) for (const a of list ?? []) if (a.family == 'IPv4' && !a.internal) console.log(`  Phones on Wi-Fi: http://${a.address}:${port}   (${name})`);
