import { Room, ServerError, type Client } from '@colyseus/core';
import { ANIMATOR, ITEMS, RESIDENCES, WOLF_BOTS } from '@pole/content';
import { ACT, BODY, PROTOCOL_VERSION, RECONNECT_SECONDS, SEE, STEP, TICK_RATE, UNSEE, createCircle, createFleet, freeName, parseDress, parseInput, parseLoad, parsePerf, parseJoin, parseVoice, parseWolf, seeded, walk, type InputMsg, type Courier, type Customer, type Delivered, type Fleet, type JoinOptions, type Look, type PerfReport, type Pose, type Snapshot, type Walker, type Welcome } from '@pole/shared';
import { createCrowd, stepCrowd, type Npc } from '../systems/crowd.ts';
import { addLoad, measure, type PlayerRow } from '../systems/meter.ts';
import { createVoice, type Report } from '../systems/voice.ts';
import { places, world } from '../world.ts';

const MINUTES_PER_SECOND = 1.4, START_CLOCK = 480;
/** Inputs a phone may catch up after a network hiccup. Beyond that they are dropped, so nobody can run faster than the game allows. */
const BURST = 6;
/** Steps run at once after the computer was busy. */
const MAX_CATCH_UP = 5;
const RIDERS = 3;
/** Only for tests: everybody starts at this place, "x,z". */
const TEST_SPAWN = process.env.TEST_SPAWN?.split(',').map(Number);

interface Player { look: Look; dressed: number; body: Walker & Customer; order: { item: string; rider: Courier } | null; client: Client; queue: InputMsg[]; ack: number; credit: number; idle: number; sees: Set<number>; again: boolean; perf: PerfReport | null; loaded: boolean; since: number; bytes: [number, number, number, number, number] }

const pose = (id: number, b: { x: number; z: number; ry: number; sp: number; jh?: number; hold?: number }, act?: number): Pose =>
  [id, Math.round(b.x * 100), Math.round(b.z * 100), Math.round((b.ry % 6.2832) * 1000), Math.round(b.sp * 10), Math.round((b.jh ?? 0) * 100), act ?? (b.hold ? ACT.hold : ACT.none)];

const rooms = new Set<CampusRoom>();
/** For the inspector. */
export const playerRows = (): PlayerRow[] => [...rooms].flatMap(r => r.rows());
export const voiceReports = (): Report[] => [...rooms].flatMap(r => r.voice.reports);
export const banVoice = (id: number) => { for (const r of rooms) r.voice.ban(id); };

export class CampusRoom extends Room {
  maxClients = 20;
  autoDispose = false;
  maxMessagesPerSecond = 150; // 20 inputs, and short bursts while voices connect
  patchRate = null; // positions go out as snapshots, one per player, with only what is near that player
  private players = new Map<string, Player>();
  readonly voice = createVoice(id => {
    for (const p of this.players.values()) if (p.look.id == id) return { id, name: p.look.name!, body: p.body, send: m => p.client.send('v', m) };
  });
  private crowd: Npc[] = [];
  private fleet!: Fleet;
  private eaters: Customer[] = [];
  private circle!: ReturnType<typeof createCircle>;
  private riderLook = new Map<number, Look>();
  private loop?: NodeJS.Timeout;
  private ids = 0;
  private tick = 0;
  private clockMin = START_CLOCK;
  private rand = seeded(20261230);

  onCreate() {
    rooms.add(this);
    this.onMessage('n', (client: Client, t: unknown) => { if (typeof t == 'number') client.send('n', t); });
    this.onMessage('p', (client: Client, m: unknown) => { const p = this.players.get(client.sessionId); if (p) p.perf = parsePerf(m); });
    this.onMessage('l', (client: Client, m: unknown) => {
      const p = this.players.get(client.sessionId), l = parseLoad(m);
      if (p && l && !p.loaded) { p.loaded = true; addLoad(p.look.name!, l); }
    });
    this.onMessage('v', (client: Client, raw: unknown) => {
      const p = this.players.get(client.sessionId), m = parseVoice(raw);
      if (p && m) this.voice.message({ id: p.look.id, name: p.look.name!, body: p.body, send: n => client.send('v', n) }, m);
    });
    this.crowd = createCrowd(world, places, this.rand, () => ++this.ids);
    this.eaters = this.crowd.filter(c => c.look.kind == 'student').map(c => Object.assign(c.body, { npc: true }));
    this.fleet = createFleet(world, this.rand, () => ++this.ids, RIDERS);
    this.circle = createCircle(this.rand, () => ++this.ids, { players: WOLF_BOTS, animator: ANIMATOR });
    this.onMessage('a', (client, raw) => {
      const p = this.players.get(client.sessionId), m = parseDress(raw);
      if (!p || !m || this.tick - p.dressed < TICK_RATE) return; // at most once a second: everybody around has to redraw them
      p.dressed = this.tick;
      p.look = { ...p.look, hj: p.look.g == 'f' ? m[0] : 0, av: m[1] };
      for (const o of this.players.values()) o.sees.delete(p.look.id); // sends the new look with the next snapshot
    });
    this.onMessage('g', (client: Client, raw: unknown) => {
      const p = this.players.get(client.sessionId), m = parseWolf(raw);
      if (p && m) this.circle.message(client.sessionId, { id: p.look.id, name: p.look.name!, body: p.body }, m);
    });
    this.onMessage('o', (client: Client, id: unknown) => {
      const p = this.players.get(client.sessionId);
      if (!p || p.order || typeof id != 'string' || !ITEMS.some(i => i.id == id)) return;
      const rider = this.fleet.order(p.body);
      if (rider) p.order = { item: id, rider };
    });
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
      for (; due >= STEP * 1000; due -= STEP * 1000) try { measure('Whole step', () => this.step()); } catch (e) { console.error('room error in step', e); }
    }, 10);
  }

  onDispose() { clearInterval(this.loop); rooms.delete(this); }

  rows(): PlayerRow[] {
    const now = performance.now();
    return [...this.players.values()].map(p => {
      const s = (p.client as any).ref?._socket, out = s?.bytesWritten ?? 0, got = s?.bytesRead ?? 0, b = p.bytes, dt = now - b[0]; // any: the plain socket under Colyseus, only to count bytes
      if (dt > 900) p.bytes = [now, out, got, Math.max(0, (out - b[1]) / dt), Math.max(0, (got - b[2]) / dt)]; // bytes per ms = KB/s
      return { id: p.look.id, name: p.look.name!, ping: p.perf?.ping ?? -1, perf: p.perf, waiting: p.queue.length, seesPeople: p.sees.size, out: Math.round(p.bytes[3] * 10) / 10, in: Math.round(p.bytes[4] * 10) / 10, minutes: Math.round((now - p.since) / 6e4), voice: this.voice.state(p.look.id) };
    });
  }

  onAuth(_c: Client, o: unknown): JoinOptions {
    const j = parseJoin(o);
    if (!j) throw new ServerError(400, 'Bad join request');
    if (j.v !== PROTOCOL_VERSION) throw new ServerError(426, 'The game was updated. Reload the page.');
    return j;
  }

  onJoin(client: Client, _o: unknown, j: JoinOptions) {
    const home = Object.keys(RESIDENCES).find(n => RESIDENCES[+n].g == j.g && RESIDENCES[+n].schools.includes(j.sch))!;
    const [x, z, ry] = TEST_SPAWN ? [TEST_SPAWN[0], TEST_SPAWN[1], 0] : places.spawn[home], id = ++this.ids, side = [0, 1.6, -1.6, 3.2, -3.2][id % 5];
    const body: Walker = { x: x + Math.cos(ry) * side, z: z - Math.sin(ry) * side, ry, sp: 0, jh: 0, vy: 0 };
    world.bump(body, BODY);
    this.players.set(client.sessionId, { look: { id, kind: 'player', seed: id * 7919, name: freeName(j.name, [...this.players.values()].map(p => p.look.name!)), g: j.g, sch: j.sch, hj: j.hj, av: j.av }, dressed: 0, body, client, order: null, queue: [], ack: 0, credit: BURST, idle: 0, sees: new Set(), again: true, perf: null, loaded: false, since: performance.now(), bytes: [performance.now(), 0, 0, 0, 0] });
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
    if (p) { p.client = client; p.sees.clear(); p.again = true; this.voice.again(p.look.id); }
  }

  onLeave(client: Client) {
    const p = this.players.get(client.sessionId);
    this.circle.forget(client.sessionId);
    this.players.delete(client.sessionId);
    if (p) this.voice.forget(p.look.id);
    if (p) console.log(`- player ${p.look.id} (${this.players.size} online)`);
  }

  onUncaughtException(e: Error, where: string) { console.error('room error in', where, e); }

  private step() {
    this.tick++;
    this.clockMin = (this.clockMin + STEP * MINUTES_PER_SECOND) % 1440;
    if (!this.players.size) return; // nobody to show the world to
    measure('Players walk', () => { for (const [key, p] of this.players) if (this.circle.has(key)) this.sit(p); else this.move(p); });
    measure('Loup-Garou', () => this.circle.step());
    const bodies = [...this.players.values()].map(p => p.body);
    measure('Students and guards', () => stepCrowd(world, this.crowd, this.rand, bodies));
    for (const { rider, to } of measure('Delivery riders', () => this.fleet.step(STEP, this.eaters, bodies))) {
      const p = [...this.players.values()].find(p => p.body == to);
      if (p?.order?.rider == rider) { p.client.send('d', { item: p.order.item, rider: rider.id } satisfies Delivered); p.order = null; }
    }
    for (const p of this.players.values()) if (p.order && !this.fleet.riders.includes(p.order.rider)) p.order = null;
    for (const id of this.riderLook.keys()) if (!this.fleet.riders.some(r => r.id == id)) this.riderLook.delete(id);
    if (this.tick % 5 == 0) measure('Who hears whom', () => this.voice.step());
    measure('Send to phones', () => { for (const [key, p] of this.players) {
      p.client.send('s', this.snapshot(p));
      const g = this.tick % 4 == 0 || p.again ? this.circle.news(key, p.again) : null;
      if (g) p.client.send('g', g);
      p.again = false;
    } });
  }

  private lookOf(c: Courier): Look {
    let l = this.riderLook.get(c.id);
    if (!l) this.riderLook.set(c.id, l = { id: c.id, kind: 'courier', seed: c.id * 7919 });
    return l;
  }

  /** In the circle nobody walks: what the stick says is thrown away. */
  private sit(p: Player) {
    p.ack = p.queue.at(-1)?.[0] ?? p.ack;
    p.queue = [];
    p.idle = 0;
    p.body.still = false;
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
    p.body.still = ++p.idle > 4;
    if (p.body.still) p.body.sp = 0;
  }

  private snapshot(p: Player): Snapshot {
    const add: Look[] = [], del: number[] = [], poses: Pose[] = [], there = new Set<number>();
    const visit = (look: Look, b: { x: number; z: number; ry: number; sp: number; jh?: number; hold?: number }, everyTick: boolean, act?: number) => {
      const known = p.sees.has(look.id), d = Math.hypot(b.x - p.body.x, b.z - p.body.z);
      if (d > (known ? UNSEE : SEE)) return;
      there.add(look.id);
      if (!known) { add.push(look); p.sees.add(look.id); }
      if (!known || everyTick || (this.tick + look.id) % 2 == 0) poses.push(pose(look.id, b, act));
    };
    for (const o of this.players.values()) if (o != p) visit(o.look, o.body, true);
    for (const c of this.crowd) visit(c.look, c.body, false);
    for (const c of this.circle.people) visit(c.look, c.body, false, c.act);
    for (const c of this.fleet.riders) visit(this.lookOf(c), c.body, true, c.act);
    for (const id of p.sees) if (!there.has(id)) { p.sees.delete(id); del.push(id); }
    const b = p.body, r = p.order?.rider.body;
    return { t: this.tick, clock: Math.round(this.clockMin * 10) / 10, online: this.players.size, ack: p.ack, me: [b.x, b.z, b.ry, b.jh, b.vy], p: poses, ...(add.length && { add }), ...(del.length && { del }), ...(r && { order: [p.order!.rider.id, Math.round(Math.hypot(r.x - b.x, r.z - b.z))] as [number, number] }) };
  }
}
