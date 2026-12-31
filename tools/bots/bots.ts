/** Simulated players, to see how many the server can hold. They walk, run, fight and turn the microphone on.
 *
 *   node --import ./apps/server/node_modules/tsx/dist/loader.mjs tools/bots/bots.ts [players] [seconds] [crowd|spread] [address]
 *
 * crowd: everybody stays around one square, the worst case. spread: they wander over the campus.
 * Only against your own server on your own computer, never against the public one.
 */
import { createRequire } from 'node:module';
import { PROTOCOL_VERSION, ROOM, SCHOOLS, newAvatar, packAvatar } from '../../packages/shared/src/index.ts';

const { Client } = createRequire(new URL('../../apps/client/package.json', import.meta.url))('@colyseus/sdk');
const [count = '20', seconds = '30', how = 'crowd', address = 'http://localhost:2567'] = process.argv.slice(2);
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(address)) { console.error('Only against a server on this computer.'); process.exit(1); }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms)), N = Number(count), stop = Date.now() + Number(seconds) * 1000 + N * 60;
let messages = 0, poses = 0, most = 0, refused = 0, hits = 0, gone = 0;

async function bot(n: number) {
  const g = n % 2 ? 'f' : 'm';
  const room = await new Client(address).joinOrCreate(ROOM, { v: PROTOCOL_VERSION, name: 'Bot' + n, g, sch: SCHOOLS[n % 5], hj: 0, av: packAvatar(newAvatar(Math.random, g)) }).catch(() => null);
  if (!room) { refused++; return; }
  let x = 0, z = 0, a = Math.random() * 6.28, seq = 0, turnAt = 0, over = false;
  room.onMessage('*', (type: string, m: any) => { // any: the server's own messages
    messages++;
    if (type == 's') { poses += m.p.length; most = Math.max(most, m.p.length); [x, z] = m.me; }
    if (type == 'f') hits++;
  });
  room.onLeave(() => { if (!over) gone++; over = true; });
  room.send('v', ['on', 1]);
  while (Date.now() < stop && !over) {
    if (seq >= turnAt) { turnAt = seq + 20 + Math.random() * 60; a = how == 'crowd' ? Math.atan2(-20 - x, -50 - z) + Math.random() * 2 - 1 : Math.random() * 6.28; }
    room.send('i', [++seq, Math.round(a * 1000) % 4000, how == 'crowd' && Math.hypot(x + 20, z + 50) < 14 ? 40 : 100, Math.random() < 0.01 ? 1 : 0]);
    if (Math.random() < 0.02) room.send('f', Math.floor(Math.random() * 9));
    await wait(50);
  }
  over = true;
  await room.leave();
}
const all: Promise<void>[] = [];
for (let n = 0; n < N; n++) { all.push(bot(n)); await wait(60); }
const m0 = messages, p0 = poses, t0 = Date.now();
await Promise.all(all);
const s = (Date.now() - t0) / 1000;
console.log(JSON.stringify({ players: N, how, refused, gone, messagesPerSecond: Math.round((messages - m0) / s), posesPerPlayerPerSecond: Math.round((poses - p0) / s / N), mostAtOnce: most, hits }));
process.exit(0);
