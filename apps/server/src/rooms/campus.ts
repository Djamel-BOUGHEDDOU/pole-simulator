import { Room, ServerError, type Client } from '@colyseus/core';
import { RESIDENCES } from '@pole/content';
import { BODY, PROTOCOL_VERSION, RECONNECT_SECONDS, SEE, STEP, TICK_RATE, UNSEE, parseInput, parseJoin, seeded, walk, type InputMsg, type JoinOptions, type Look, type Pose, type Snapshot, type Walker, type Welcome } from '@pole/shared';
import { createCrowd, stepCrowd, type Npc } from '../systems/crowd.ts';
import { places, world } from '../world.ts';

const MINUTES_PER_SECOND = 1.4, START_CLOCK = 480;
/** Inputs a phone may catch up after a network hiccup. Beyond that they are dropped, so nobody can run faster than the game allows. */
const BURST = 6;
/** Steps run at once after the computer was busy. */
const MAX_CATCH_UP = 5;

interface Player { look: Look; body: Walker; client: Client; queue: InputMsg[]; ack: number; credit: number; idle: number; sees: Set<number> }

const pose = (id: number, b: { x: number; z: number; ry: number; sp: number; jh?: number }): Pose =>
  [id, Math.round(b.x * 100), Math.round(b.z * 100), Math.round((b.ry % 6.2832) * 1000), Math.round(b.sp * 10), Math.round((b.jh ?? 0) * 100)];

export class CampusRoom extends Room {
  maxClients = 20;
  autoDispose = false;
  maxMessagesPerSecond = 60;
  patchRate = null; // positions go out as snapshots, one per player, with only what is near that player
  private players = new Map<string, Player>();
  private crowd: Npc[] = [];
  private loop?: NodeJS.Timeout;
  private ids = 0;
  private tick = 0;
  private clockMin = START_CLOCK;
  private rand = seeded(20261230);

  onCreate() {
    this.crowd = createCrowd(world, places, this.rand, () => ++this.ids);
    this.onMessage('i', (client: Client, m: unknown) => {
      const p = this.players.get(client.sessionId), i = parseInput(m);
      if (p && i && i[0] > (p.queue.at(-1)?.[0] ?? p.ack) && p.queue.length < TICK_RATE) p.queue.push(i);
    });
    // Own loop on purpose: with patchRate = null, Colyseus runs a second timer on the room clock,
    // and setFixedTimestep then loses most of the elapsed time (about 4 steps a second instead of 20).
    let last = performance.now(), due = 0;
    this.loop = setInterval(() => {
      const now = performance.now();
      due = Math.min(due + now - last, MAX_CATCH_UP * STEP * 1000);
      last = now;
      for (; due >= STEP * 1000; due -= STEP * 1000) try { this.step(); } catch (e) { console.error('room error in step', e); }
    }, 10);
  }

  onDispose() { clearInterval(this.loop); }

  onAuth(_c: Client, o: unknown): JoinOptions {
    const j = parseJoin(o);
    if (!j) throw new ServerError(400, 'Bad join request');
    if (j.v !== PROTOCOL_VERSION) throw new ServerError(426, 'The game was updated. Reload the page.');
    return j;
  }

  onJoin(client: Client, _o: unknown, j: JoinOptions) {
    const home = Object.keys(RESIDENCES).find(n => RESIDENCES[+n].g == j.g && RESIDENCES[+n].schools.includes(j.sch))!;
    const [x, z, ry] = places.spawn[home], id = ++this.ids, side = [0, 1.6, -1.6, 3.2, -3.2][id % 5];
    const body: Walker = { x: x + Math.cos(ry) * side, z: z - Math.sin(ry) * side, ry, sp: 0, jh: 0, vy: 0 };
    world.bump(body, BODY);
    this.players.set(client.sessionId, { look: { id, kind: 'player', seed: id * 7919, name: j.name, g: j.g, sch: j.sch, hj: j.hj }, body, client, queue: [], ack: 0, credit: BURST, idle: 0, sees: new Set() });
    client.send('w', { id, seed: id * 7919, spawn: [body.x, body.z, ry] } satisfies Welcome);
    console.log(`+ player ${id} (${this.players.size} online)`);
  }

  async onDrop(client: Client) {
    const p = this.players.get(client.sessionId);
    if (p) { p.queue = []; p.body.sp = 0; }
    try { await this.allowReconnection(client, RECONNECT_SECONDS); } catch { /* did not come back: onLeave removes them */ }
  }

  onReconnect(client: Client) {
    const p = this.players.get(client.sessionId);
    if (p) { p.client = client; p.sees.clear(); }
  }

  onLeave(client: Client) {
    const p = this.players.get(client.sessionId);
    this.players.delete(client.sessionId);
    if (p) console.log(`- player ${p.look.id} (${this.players.size} online)`);
  }

  onUncaughtException(e: Error, where: string) { console.error('room error in', where, e); }

  private step() {
    this.tick++;
    this.clockMin = (this.clockMin + STEP * MINUTES_PER_SECOND) % 1440;
    if (!this.players.size) return; // nobody to show the world to
    for (const p of this.players.values()) this.move(p);
    stepCrowd(world, this.crowd, this.rand, [...this.players.values()].map(p => p.body));
    for (const p of this.players.values()) p.client.send('s', this.snapshot(p));
  }

  private move(p: Player) {
    p.credit = Math.min(BURST, p.credit + 1);
    // one input per tick; when some are waiting after a hiccup, use the saved credit to catch up
    for (let n = p.queue.length > 2 ? 2 : 1; n > 0 && p.credit >= 1 && p.queue.length; n--) {
      const [seq, a, l, j] = p.queue.shift()!;
      walk(world, p.body, { a: a / 1000, l: l / 100, j: j == 1 });
      p.ack = seq;
      p.credit--;
      p.idle = 0;
    }
    if (++p.idle > 4) p.body.sp = 0;
  }

  private snapshot(p: Player): Snapshot {
    const add: Look[] = [], del: number[] = [], poses: Pose[] = [], there = new Set<number>();
    const visit = (look: Look, b: { x: number; z: number; ry: number; sp: number; jh?: number }, everyTick: boolean) => {
      const known = p.sees.has(look.id), d = Math.hypot(b.x - p.body.x, b.z - p.body.z);
      if (d > (known ? UNSEE : SEE)) return;
      there.add(look.id);
      if (!known) { add.push(look); p.sees.add(look.id); }
      if (!known || everyTick || (this.tick + look.id) % 2 == 0) poses.push(pose(look.id, b));
    };
    for (const o of this.players.values()) if (o != p) visit(o.look, o.body, true);
    for (const c of this.crowd) visit(c.look, c.body, false);
    for (const id of p.sees) if (!there.has(id)) { p.sees.delete(id); del.push(id); }
    const b = p.body;
    return { t: this.tick, clock: Math.round(this.clockMin * 10) / 10, online: this.players.size, ack: p.ack, me: [b.x, b.z, b.ry, b.jh, b.vy], p: poses, ...(add.length && { add }), ...(del.length && { del }) };
  }
}
