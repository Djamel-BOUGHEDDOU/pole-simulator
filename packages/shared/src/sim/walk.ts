import { giveWay, type Standing } from './crowding.ts';
import type { World } from './world.ts';

/** One simulation step. Everybody, server and phones, uses exactly this. */
export const STEP = 0.05;
export const WALK = 7, SPRINT = 13, RUN_FROM = 0.6, DEAD_ZONE = 0.12;
export const JUMP_SPEED = 8, GRAVITY = 22, BODY = 0.6;
/** A slope steeper than this slows you down. */
const STEEP = 1, STEEP_FACTOR = 0.35;

export interface Walker { x: number; z: number; ry: number; sp: number; jh: number; vy: number }
/** What the player wants: direction in the world (radians), how far the stick is pushed (0-1), jump. Never a position. */
export interface Intent { a: number; l: number; j: boolean }

export function turn(c: { ry: number }, a: number, s: number): void {
  let d = (a - c.ry) % 6.2832;
  if (d > Math.PI) d -= 6.2832;
  if (d < -Math.PI) d += 6.2832;
  c.ry += d * Math.min(1, s);
}

/** Walking speed on this ground: climbing a steep slope is slow. */
export function slope(w: Pick<World, 'height'>, x: number, z: number, gx: number, gz: number): number {
  return (w.height(x + gx * 0.8, z + gz * 0.8) - w.height(x, z)) / 0.8 > STEEP ? STEEP_FACTOR : 1;
}

const TOUCH = 1e-6, NOBODY: Standing[] = [];
/** In the air: neither on the ground nor on top of something. */
export const airborne = (w: World, c: Walker): boolean => c.vy > 0 || (c.jh > 0 && w.height(c.x, c.z) + c.jh > w.floor(c.x, c.z, w.height(c.x, c.z) + c.jh) + TOUCH);

/** jh is the height of the feet above the ground, in a jump or on top of a low wall. others: people to walk around. */
export function walk(w: World, c: Walker, i: Intent, others: Iterable<Standing> = NOBODY): void {
  let feet = w.height(c.x, c.z) + c.jh;
  if (airborne(w, c)) { c.vy -= GRAVITY * STEP; feet += c.vy * STEP; }
  else if (i.j) { c.vy = JUMP_SPEED; feet += 0.01; }
  const raised = c.vy != 0 || c.jh > 0;
  step(w, c, i, others, raised ? feet : undefined);
  if (!raised) return; // on the ground: goes up and down with it
  const ground = w.height(c.x, c.z), floor = w.floor(c.x, c.z, feet);
  if (feet <= floor && c.vy <= 0) { feet = floor; c.vy = 0; }
  c.jh = Math.max(0, feet - ground);
}

function step(w: World, c: Walker, i: Intent, others: Iterable<Standing>, feet?: number): void {
  c.sp = 0;
  if (i.l <= DEAD_ZONE) return;
  const x0 = c.x, z0 = c.z, l = Math.min(1, i.l), gx = Math.sin(i.a), gz = Math.cos(i.a);
  c.sp = (i.l > RUN_FROM ? SPRINT : WALK) * l;
  const s = c.sp * slope(w, c.x, c.z, gx, gz) * STEP;
  turn(c, i.a, STEP * 14);
  c.x += gx * s;
  c.z += gz * s;
  giveWay(c, x0, z0, others);
  w.bump(c, BODY, feet);
  if (w.blocked(x0, z0, c.x, c.z, feet)) { c.x = x0; c.z = z0; }
}
