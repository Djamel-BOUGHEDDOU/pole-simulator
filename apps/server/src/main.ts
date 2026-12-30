import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { PORT, ROOM } from '@pole/shared';
import express from 'express';
import { CampusRoom } from './rooms/campus.ts';

const port = Number(process.env.PORT) || PORT, client = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (!existsSync(client + '/index.html')) console.warn('The game is not built yet: run "pnpm online" from the project folder.');

const server = new Server({ greet: false, transport: new WebSocketTransport({ maxPayload: 4096 }), express: app => { app.use(express.static(client)); } });
server.define(ROOM, CampusRoom);
await server.listen(port);
await matchMaker.createRoom(ROOM, {});

console.log('\nPole Life is running. Stop it with Ctrl+C.\n  This computer:   http://localhost:' + port);
for (const [name, list] of Object.entries(networkInterfaces())) for (const a of list ?? []) if (a.family == 'IPv4' && !a.internal) console.log(`  Phones on Wi-Fi: http://${a.address}:${port}   (${name})`);
