import type { Standing } from './crowding.ts';
import type { Door } from './rooms.ts';
import { BODY, GRAVITY, STEP, turn, walk, type Intent, type Walker } from './walk.ts';
import type { World } from './world.ts';

/** Somebody who may be on a campus bike. bike: its number, -1 on foot. v: speed, below 0 backwards. sr: how far the handlebar is turned. */
export interface Rider extends Walker { bike: number; v: number; sr: number }
/** by: who rides it, 0 for nobody. free: seconds since somebody got off, or since the rider stopped. */
export interface Bike { x: number; z: number; ry: number; by: number; free: number }
export interface Stand { x: number; z: number; ry: number }

export const BIKE_SPEED = 18, BIKE_REACH = 2.9;
const BACKWARDS = 3.5, WIDTH = 0.55, HOP = 8.5, START = 8, ASIDE = 1.2, TURN = 2.5, MARGIN = 0.05;
/** The phone draws you a little behind or ahead of where the server has you. */
const SLACK = 0.6;
/** A bike left somewhere goes back to its stand after this many seconds, once nobody is near enough to see it. */
export const BIKE_BACK = 90;
const UNSEEN = 70;
/** On a full campus somebody always sees it: after this long it goes back all the same, unless somebody stands right there. */
export const BIKE_LOST = 300;
const BESIDE = 5;
/** Whoever stands still on a bike this long gets off: there are only a few, and others wait. */
export const BIKE_IDLE = 90;

export const onFoot = (w: Walker): Rider => ({ ...w, bike: -1, v: 0, sr: 0 });

/** Where the bikes stand: door, how far in front of it, and how far to the side of it for each bike. */
const AT: [door: string, out: number, ...sides: number[]][] = [
  ['d0', -3, 18, 16, 14.4, 12.8], ['ai', -0.6, -15.95, -17.6, -19.2, 7, 8.6], ['lib', 14, -11.7, -13.3, -10.1], ['math', -0.6, 15.95, 14.3, 12.7], ['resto', -0.6, 15.95, 17.6, 14.3],
  ['cyber', -0.6, -15.95, -14.3, -17.6], ['nano', -0.6, 10, 11.6, 13.2], ['auto', -0.6, 7, 8.6],
  ['dorm', -3, 8, 9.6], ['d1', -3, 8, 9.6], ['d2', -3, 8, 9.6], ['d3', -3, 8, 9.6], ['d4', -3, 8, 9.6],
];
export const bikeStands = (doors: readonly Door[]): Stand[] => AT.flatMap(([key, out, ...sides]) => sides.map(side => [key, side, out] as const)).map(([key, side, out]) => {
  const d = doors.find(d => d.key == key);
  if (!d) throw new Error(`No door "${key}" for a bike stand`);
  return { x: d.x + d.nx * out - d.nz * side, z: d.z + d.nz * out + d.nx * side, ry: Math.atan2(d.nx, d.nz) + 1.2 };
});

/** One step on the bike. Here i.a is not a direction in the world but the stick itself: 0 is up (go), a quarter turn is right, half a turn is down (brake). */
function pedal(w: World, c: Rider, i: Intent): void {
  if (c.jh > 0) { c.vy -= GRAVITY * STEP; c.jh += c.vy * STEP; if (c.jh <= 0) c.jh = c.vy = 0; }
  else if (i.j) { c.vy = HOP; c.jh = 0.01; }
  const l = i.l < 0.15 ? 0 : Math.min(1, i.l), x = Math.sin(i.a) * l, y = -Math.cos(i.a) * l, back = y > 0.5 && Math.abs(x) < 0.7 * l + 0.05;
  let v = c.v;
  if (!l) { v *= Math.exp(-1.3 * STEP); if (Math.abs(v) < 0.25) v = 0; }
  else if (back) v = v > 0.4 ? Math.max(0, v - 24 * STEP) : Math.max(-BACKWARDS, v - 7 * STEP);
  else {
    const want = BIKE_SPEED * Math.min(1, Math.max(0.35, -y, Math.abs(x) * 0.55));
    v = v < 0 ? Math.min(0, v + 22 * STEP) : v + (want - v) * STEP * (v < want ? 1.7 : 1.1);
  }
  const bar = Math.sign(x) * Math.max(0, Math.abs(x) - 0.08) / 0.92;
  c.sr += ((back ? x * 0.6 : bar) - c.sr) * Math.min(1, STEP * 8);
  c.ry -= c.sr * TURN / (1 + Math.abs(v) * 0.045) * Math.min(1, Math.abs(v) / 2.5) * STEP * (v < 0 ? -1 : 1);
  const up = (w.height(c.x + Math.sin(c.ry), c.z + Math.cos(c.ry)) - w.height(c.x, c.z)) * Math.sign(v || 1);
  if (up > 0.15) v *= 1 - Math.min(0.9, up * 0.5) * STEP * 2;
  // two half steps, so that a fast bike does not skip a corner
  for (let n = 0; n < 2 && v; n++) {
    const s = v * STEP / 2, x0 = c.x, z0 = c.z, gx = Math.sin(c.ry), gz = Math.cos(c.ry);
    c.x += gx * s; c.z += gz * s;
    w.bump(c, WIDTH);
    if (w.blocked(x0, z0, c.x, c.z)) { c.x = x0; c.z = z0; v *= 0.55; continue; }
    const got = ((c.x - x0) * gx + (c.z - z0) * gz) / s;
    if (Math.abs(s) < 0.02 || got >= 0.6) continue;
    // a wall slows you down and you slide along it
    v *= Math.max(0.55, got);
    const px = c.x - x0 - gx * s, pz = c.z - z0 - gz * s, d = Math.hypot(px, pz);
    if (d < 1e-4) continue;
    const tx = -pz / d, tz = px / d, along = tx * gx + tz * gz, e = (Math.abs(along) < 0.05 ? (c.sr < 0 ? 1 : -1) : along) < 0 ? -1 : 1;
    turn(c, Math.atan2(tx * e, tz * e), STEP * 7);
  }
  c.v = v;
  c.sp = Math.abs(v);
}

/** One step of a player, on foot or on a bike. Server and phones both use exactly this. */
export const travel = (w: World, c: Rider, i: Intent, others?: Iterable<Standing>): void => c.bike < 0 ? walk(w, c, i, others) : pedal(w, c, i);

/** The campus bikes. Lives on the server. */
export function createBikes(w: World, stands: readonly Stand[]) {
  const bikes: Bike[] = stands.map(s => ({ ...s, by: 0, free: 0 }));
  let news = false;
  return {
    bikes,
    /** On the nearest free bike in reach. False when there is none. */
    getOn(c: Rider, id: number): boolean {
      if (c.bike >= 0) return false;
      let best = -1, near = BIKE_REACH + SLACK;
      bikes.forEach((b, i) => { const d = Math.hypot(b.x - c.x, b.z - c.z); if (!b.by && d < near && !w.blocked(c.x, c.z, b.x, b.z)) { near = d; best = i; } });
      if (best < 0) return false;
      const b = bikes[best];
      b.by = id;
      b.free = 0;
      Object.assign(c, { x: b.x, z: b.z, ry: b.ry, bike: best, v: Math.min(c.sp, START), sr: 0 });
      return news = true;
    },
    /** The bike stays where it is, the rider steps to its side. */
    getOff(c: Rider): boolean {
      const b = bikes[c.bike];
      if (!b) return false;
      Object.assign(b, { x: c.x, z: c.z, ry: c.ry, by: 0, free: 0 });
      Object.assign(c, { bike: -1, v: 0, sr: 0, sp: 0 });
      for (const side of [ASIDE, -ASIDE]) {
        const to = { x: b.x + Math.cos(b.ry) * side, z: b.z - Math.sin(b.ry) * side };
        w.bump(to, BODY + MARGIN);
        if (w.blocked(b.x, b.z, to.x, to.z)) continue;
        c.x = to.x; c.z = to.z;
        break;
      }
      return news = true;
    },
    /** Every so often: whoever only sits on one gets off, and the forgotten ones go back to their stand. */
    tidy(dt: number, people: Iterable<{ x: number; z: number; bike?: number; v?: number }>): void {
      const all = [...people];
      for (const p of all) {
        const b = bikes[p.bike ?? -1];
        if (!b) continue;
        b.free = p.v ? 0 : b.free + dt;
        if (b.free >= BIKE_IDLE) this.getOff(p as Rider);
      }
      bikes.forEach((b, i) => {
        const s = stands[i], alone = (q: Stand, far: number) => all.every(p => Math.hypot(p.x - q.x, p.z - q.z) > far);
        if (b.by || (b.x == s.x && b.z == s.z)) return;
        b.free += dt;
        if ((b.free >= BIKE_BACK && alone(b, UNSEEN) && alone(s, UNSEEN)) || (b.free >= BIKE_LOST && alone(b, BESIDE))) { Object.assign(b, s, { free: 0 }); news = true; }
      });
    },
    /** Did anything change since the last time this was asked? */
    changed(): boolean { const n = news; news = false; return n; },
  };
}
