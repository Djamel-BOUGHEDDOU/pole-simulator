import type { Rand } from './rng.ts';
import { go, stroller, type Stroller } from './stroll.ts';
import { BODY, turn } from './walk.ts';
import type { World } from './world.ts';

/** What somebody is doing. Sent to every phone, which picks the animation. 5 to 8 are the POSTURE of the Loup-Garou circle. */
export const ACT = { none: 0, ride: 1, give: 2, gave: 3, hold: 4, spin: 9, flip: 10, down: 11, kneel: 12, press: 13, wheel: 14, fly: 15, drop: 16, upper: 17, mill: 18, flurry: 19, rocket: 20, bench: 21, garantita: 22, pizza: 23, bat: 24, dine: 25, tray: 26 } as const;

/** Somebody who can receive a package. npc: stops for the rider. still: stands, so turns to the rider to take the package. */
export interface Customer { x: number; z: number; ry: number; wait?: number; hold?: number; npc?: boolean; still?: boolean }
export interface Courier { id: number; body: Stroller; act: number; to: Customer | null; path: number[]; goal: number; phase: 'ride' | 'give' | 'leave'; t: number; age: number; express: boolean }
export interface Delivery { rider: Courier; to: Customer }

const CRUISE = 9, RUSH = 15, REACH = 2.8, HAND_OVER = 1.1, GIVE_TIME = 2.8;
/** Nobody sees further than this (units), so a rider may appear or disappear there. */
const OUT_OF_SIGHT = 58, FAR = 70;
/** Seconds after which an order is brought next to the customer whatever happened on the road. */
const LATE = 18;
export const HOLD_TIME = 5;
/** What a rider does once there. */
export interface Job { /** Where to stop, and how close to it is close enough. */ at(to: Customer): { x: number; z: number }; reach: number; /** Where to look. */ face(to: Customer): { x: number; z: number }; /** The animation before it is done, and after. */ act: number; after: number; /** Seconds until it is done, and until they leave. */ done: number; time: number; /** The person holds a package afterwards. */ package: boolean; /** Somebody on the way home within this distance (units) goes, instead of one more rider. 0: never. */ again: number }
const PARCEL: Job = { at: to => to, reach: REACH, face: to => to, act: ACT.give, after: ACT.gave, done: HAND_OVER, time: GIVE_TIME, package: true, again: 0 };
/** Seconds between two ordinary riders, and how far apart (units) their customers are. */
export const RIDER_GAP = [25, 55] as const, RIDERS_APART = 45;
/** Two bikes never stand in each other. */
const BIKE_ROOM = 2.6;

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Walking distance from every node to node n. */
export function distances(w: World, n: number): Float64Array {
  const G = w.graph, f = new Float64Array(G.length).fill(Infinity), open = new Set([n]);
  f[n] = 0;
  while (open.size) {
    let a = -1, m = Infinity;
    for (const i of open) if (f[i] < m) { m = f[i]; a = i; }
    open.delete(a);
    for (const j of G[a][2]) { const d = m + Math.hypot(G[a][0] - G[j][0], G[a][1] - G[j][1]); if (d < f[j]) { f[j] = d; open.add(j); } }
  }
  return f;
}

export function route(w: World, from: number, to: number): number[] {
  const f = distances(w, to), path = [from];
  for (let n = from; n != to && path.length < w.graph.length;) { n = w.graph[n][2].reduce((a, b) => (f[b] < f[a] ? b : a)); path.push(n); }
  return path;
}

export interface Fleet {
  riders: Courier[];
  /** Send an express rider to this person. Null if one is already coming. */
  order(to: Customer): Courier | null;
  /** people: who may receive ordinary deliveries. players: riders stay near them, where they are seen. Returns the packages handed over in this step. */
  step(dt: number, people: Customer[], players: Customer[]): Delivery[];
}

/** count: how many ordinary riders there may be at the same time. Orders come on top. */
export function createFleet(w: World, rand: Rand, newId: () => number, count: number, job: Job = PARCEL): Fleet {
  const G = w.graph, riders: Courier[] = [];
  let pause = 3 + rand() * 4;
  const add = (node: number, express: boolean): Courier => {
    const c: Courier = { id: newId(), body: stroller(G[node][0], G[node][1], node, rand), act: ACT.ride, to: null, path: [], goal: -1, phase: 'ride', t: 0, age: 0, express };
    riders.push(c);
    return c;
  };

  /** A node on the way to this person, just out of their sight. */
  function hidden(p: Customer): number {
    const f = distances(w, w.nearest(p.x, p.z)), ok: number[] = [];
    G.forEach((n, i) => { if (f[i] < 200 && Math.hypot(n[0] - p.x, n[1] - p.z) > OUT_OF_SIGHT) ok.push(i); });
    ok.sort((a, b) => f[a] - f[b]);
    return ok.length ? ok[(rand() * Math.min(4, ok.length)) | 0] : w.nearest(p.x, p.z);
  }
  function send(c: Courier, to: Customer) { c.to = to; c.phase = 'ride'; c.act = ACT.ride; c.age = 0; c.path = []; c.goal = -1; }

  function ride(c: Courier, dt: number, target: { x: number; z: number }) {
    const b = c.body, goal = w.nearest(target.x, target.z), d = dist(b, target);
    if (goal != c.goal) { c.goal = goal; c.path = route(w, w.nearest(b.x, b.z), goal); }
    // skip nodes already behind: the first node is the nearest one, which may be the wrong way
    if (c.path.length > 1) { const [p, q] = c.path.map(i => ({ x: G[i][0], z: G[i][1] })); if (dist(b, q) < dist(p, q)) c.path.shift(); }
    const top = c.express ? RUSH : CRUISE, v = Math.min(top, 4 + d * 1.1);
    if (d < 7 || !c.path.length) return go(w, b, target.x, target.z, Math.min(v, Math.max(0, d) / dt), dt, rand);
    const n = G[c.path[0]];
    go(w, b, n[0], n[1], v, dt, rand);
    if (Math.hypot(b.x - n[0], b.z - n[1]) < 1.6) c.path.shift();
  }

  /** An ordinary delivery near a player, so that somebody sees it, and far from every other rider. */
  function depart(people: Customer[], players: Customer[]) {
    const near = players.length ? players[(rand() * players.length) | 0] : null;
    if (!near || riders.filter(r => !r.express).length >= count) return;
    const free = people.filter(p => !p.hold && dist(p, near) < OUT_OF_SIGHT && riders.every(r => dist(r.to ?? r.body, p) > RIDERS_APART)).sort((x, y) => dist(x, near) - dist(y, near)).slice(0, 4);
    if (!free.length) return;
    const from = hidden(near);
    if (riders.some(r => dist(r.body, { x: G[from][0], z: G[from][1] }) < RIDERS_APART / 2)) return;
    send(add(from, false), free[(rand() * free.length) | 0]);
    pause = RIDER_GAP[0] + rand() * (RIDER_GAP[1] - RIDER_GAP[0]);
  }

  return {
    riders,
    order(to) {
      if (riders.some(r => r.express && r.to == to && r.phase != 'leave')) return null;
      const free = riders.filter(r => r.phase == 'leave' && dist(r.body, to) < job.again).sort((a, b) => dist(a.body, to) - dist(b.body, to))[0];
      if (free) { send(free, to); return free; }
      const c = add(hidden(to), true);
      send(c, to);
      return c;
    },
    step(dt, people, players) {
      const out: Delivery[] = [];
      for (const p of [...people, ...players]) if (p.hold) p.hold = Math.max(0, p.hold - dt);
      const seen = (b: { x: number; z: number }) => players.some(p => dist(p, b) < FAR);
      for (const c of [...riders]) {
        const b = c.body, to = c.to;
        b.sp = 0;
        c.age += dt;
        if (to && !(c.express ? players : people).includes(to)) { // the customer went away
          c.to = null; c.age = 0; c.path = []; c.goal = -1; c.phase = 'leave'; c.act = ACT.ride;
        } else if (c.phase == 'ride' && to) {
          const spot = job.at(to), d = dist(b, spot);
          if (to.npc && d < 9) to.wait = Math.max(to.wait ?? 0, 0.4);
          if (d < job.reach) { c.phase = 'give'; c.t = 0; c.act = job.act; }
          else if (c.age > (c.express ? LATE : 60)) {
            if (c.express) { b.x = spot.x + (job.package ? 2 : 0); b.z = spot.z; w.bump(b, BODY); c.phase = 'give'; c.t = 0; c.act = job.act; } else { c.to = null; c.phase = 'leave'; c.age = 0; c.path = []; c.goal = -1; }
          } else ride(c, dt, spot);
        } else if (c.phase == 'give' && to) {
          const look = job.face(to), a = Math.atan2(look.x - b.x, look.z - b.z), before = c.t;
          c.t += dt;
          turn(b, a, dt * 9);
          if (to.npc) { to.wait = Math.max(to.wait ?? 0, 0.6); }
          if (to.npc || to.still) turn(to, a + Math.PI, dt * 7);
          if (before < job.done && c.t >= job.done) { c.act = job.after; if (job.package) to.hold = HOLD_TIME; if (to.npc) to.wait = 2.5; out.push({ rider: c, to }); }
          if (c.t > job.time) { c.to = null; c.act = ACT.ride; c.phase = 'leave'; c.age = 0; c.goal = -1; c.path = []; }
        } else if (c.phase == 'leave') {
          if (!seen(b) || c.age > 40) { riders.splice(riders.indexOf(c), 1); continue; }
          if (c.path.length < 2) { c.goal = -1; c.path = []; b.last = hidden(players.reduce((x, y) => (dist(y, b) < dist(x, b) ? y : x))); }
          const n = G[b.last];
          ride(c, dt, { x: n[0], z: n[1] });
        }
      }
      // whoever came later makes room, also when two people order side by side
      riders.forEach((c, i) => {
        for (const o of riders.slice(0, i)) {
          const d = dist(c.body, o.body);
          if (d >= BIKE_ROOM) continue;
          const a = d > 0.01 ? Math.atan2(c.body.x - o.body.x, c.body.z - o.body.z) : i, by = Math.min(BIKE_ROOM - d, dt * 6);
          c.body.x += Math.sin(a) * by; c.body.z += Math.cos(a) * by;
          w.bump(c.body, BODY);
        }
      });
      if ((pause -= dt) <= 0) { pause = 2; depart(people, players); }
      return out;
    },
  };
}
