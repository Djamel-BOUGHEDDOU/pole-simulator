import { ACT } from './courier.ts';
import { BODY, STEP } from './walk.ts';
import type { World } from './world.ts';

/** Quick hits needed to knock somebody out. A big one counts double. */
export const HEALTH = 6;
/** Every kick and punch. Seconds: time the whole stunt lasts, hit when it arrives, every before the next one. reach in units: the attacker leaps to the target. */
export const MOVES = [
  { act: ACT.spin, time: 0.6, hit: 0.3, every: 0.7, reach: 4.6, damage: 1, push: 7 },
  { act: ACT.flip, time: 0.7, hit: 0.4, every: 0.8, reach: 5, damage: 1, push: 7 },
  { act: ACT.wheel, time: 0.7, hit: 0.35, every: 0.8, reach: 4.8, damage: 1, push: 7 },
  { act: ACT.fly, time: 1, hit: 0.5, every: 1.4, reach: 8, damage: 2, push: 18 },
  { act: ACT.drop, time: 0.8, hit: 0.35, every: 0.9, reach: 5.2, damage: 1, push: 11 },
  { act: ACT.upper, time: 0.7, hit: 0.3, every: 0.8, reach: 4.4, damage: 1, push: 4 },
  { act: ACT.mill, time: 0.75, hit: 0.45, every: 0.85, reach: 4.6, damage: 1, push: 9 },
  { act: ACT.flurry, time: 0.8, hit: 0.55, every: 0.9, reach: 4.4, damage: 1, push: 8 },
  { act: ACT.rocket, time: 1, hit: 0.5, every: 1.4, reach: 8, damage: 2, push: 18 },
] as const;
/** What each button does. tap: one of these, never the same twice. hold: the big one. */
export const BUTTONS = { kick: { tap: [0, 1, 2, 4], hold: 3 }, punch: { tap: [5, 6, 7], hold: 8 } } as const;
export type HitButton = keyof typeof BUTTONS;
export const HOLD_FOR_BIG = 0.4;
/** Where the attacker stops, and how far the foot reaches at that moment: whoever ran away in time is missed. */
const STOP = 1.7, FOOT = 3, KO_PUSH = 24, HOP = 1.2;
/** Somebody on a bike is fast: the attacker jumps to where the bike will be, LEAP further away than others, with a jump CHASE longer, and the foot reaches this far. */
const BIKE_LEAP = 2.5, BIKE_CHASE = 5, BIKE_FOOT = 5;
const REST = 7, HEAL_EVERY = 1.5;
/** Seconds during which nobody can hit you: after joining, and after the ambulance. */
export const SAFE = 5;

/** move: the kick in progress, -1 for none. t: since it began. vx, vz: the leap. */
export interface Fighter { hp: number; down: boolean; cool: number; safe: number; rest: number; kx: number; kz: number; move: number; t: number; vx: number; vz: number; aim: Target | null }
export const fighter = (): Fighter => ({ hp: HEALTH, down: false, cool: 0, safe: SAFE, rest: 0, kx: 0, kz: 0, move: -1, t: 0, vx: 0, vz: 0, aim: null });
/** bike, v: see Rider. */
interface Place { x: number; z: number; ry: number; bike?: number; v?: number }
export interface Target { body: Place; f: Fighter }
const rides = (b: Place) => (b.bike ?? -1) >= 0;
const open = (t: Target) => !t.f.down && t.f.safe <= 0;
/** While leaping nobody steers. */
export const leaping = (f: Fighter) => f.move >= 0 && f.t < MOVES[f.move].hit;

/** Starts a kick towards the nearest person, those in front first. False: too early, or knocked out. */
export function kick(a: Target, move: number, others: Iterable<Target>): boolean {
  const m = MOVES[move], f = a.f;
  if (!m || f.down || f.cool > 0) return false;
  f.cool = m.every; f.move = move; f.t = 0; f.aim = null;
  f.safe = 0; // whoever attacks can be attacked
  let best = Infinity, leap = HOP, ry = a.body.ry;
  for (const o of others) {
    if (o == a || !open(o)) continue;
    const dx = o.body.x - a.body.x, dz = o.body.z - a.body.z, d = Math.hypot(dx, dz), front = (dx * Math.sin(a.body.ry) + dz * Math.cos(a.body.ry)) / (d || 1), score = d - front * 1.5;
    const bike = rides(o.body), on = bike ? (o.body.v ?? 0) * m.hit : 0, tx = dx + Math.sin(o.body.ry) * on, tz = dz + Math.cos(o.body.ry) * on, then = Math.hypot(tx, tz), reach = m.reach + (bike ? BIKE_LEAP : 0);
    if (Math.min(d, then) < reach && score < best) { best = score; f.aim = o; leap = Math.min(m.reach + BIKE_CHASE, Math.max(0, then - STOP)); ry = Math.atan2(tx, tz); }
  }
  a.body.ry = ry;
  f.vx = Math.sin(a.body.ry) * leap / m.hit;
  f.vz = Math.cos(a.body.ry) * leap / m.hit;
  return true;
}

/** One step of the kick. Returns who was hit, at the moment the foot arrives. */
export function strike(w: World, a: Target): { hit: Target; out: boolean } | null {
  const f = a.f, m = MOVES[f.move];
  if (!m) return null;
  if (f.down) { f.move = -1; return null; }
  const before = f.t;
  f.t += STEP;
  if (before < m.hit) shove(w, a.body, f.vx * STEP, f.vz * STEP);
  if (f.t >= m.time) f.move = -1;
  const o = f.aim;
  if (before >= m.hit || f.t < m.hit || !o || !open(o)) return null;
  const dx = o.body.x - a.body.x, dz = o.body.z - a.body.z, h = o.f;
  if (Math.hypot(dx, dz) > (rides(o.body) ? BIKE_FOOT : FOOT)) return null;
  return { hit: o, out: harm(h, dx, dz, m) };
}

/** Somebody is hit and pushed in the direction dx, dz. Returns whether that knocks them out. */
export function harm(f: Fighter, dx: number, dz: number, m: { damage: number; push: number }): boolean {
  f.hp = Math.max(0, f.hp - m.damage);
  f.rest = 0;
  f.down = !f.hp;
  const push = f.down ? KO_PUSH : m.push, angle = Math.atan2(dx, dz);
  f.kx = Math.sin(angle) * push;
  f.kz = Math.cos(angle) * push;
  return f.down;
}

function shove(w: World, b: Place, dx: number, dz: number) {
  const x = b.x, z = b.z;
  b.x += dx; b.z += dz;
  w.bump(b, BODY);
  if (w.blocked(x, z, b.x, b.z)) { b.x = x; b.z = z; }
}

/** Every step: gets pushed, gets better after a while without being hit. */
export function recover(w: World, t: Target): void {
  const f = t.f, b = t.body;
  f.cool = Math.max(0, f.cool - STEP);
  f.safe = Math.max(0, f.safe - STEP);
  if (Math.abs(f.kx) + Math.abs(f.kz) > 0.3) {
    shove(w, b, f.kx * STEP, f.kz * STEP);
    f.kx *= 0.75; f.kz *= 0.75;
  } else f.kx = f.kz = 0;
  if (f.down || f.hp >= HEALTH) return;
  f.rest += STEP;
  if (f.rest > REST + HEAL_EVERY) { f.rest = REST; f.hp++; }
}

export function revive(f: Fighter): void { f.hp = HEALTH; f.down = false; f.safe = SAFE; f.rest = 0; }
