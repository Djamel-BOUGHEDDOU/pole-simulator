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

export function walk(w: World, c: Walker, i: Intent): void {
  if (c.jh > 0) { c.vy -= GRAVITY * STEP; c.jh += c.vy * STEP; if (c.jh <= 0) c.jh = c.vy = 0; }
  else if (i.j) { c.vy = JUMP_SPEED; c.jh = 0.01; }
  c.sp = 0;
  if (i.l <= DEAD_ZONE) return;
  const x0 = c.x, z0 = c.z, l = Math.min(1, i.l), gx = Math.sin(i.a), gz = Math.cos(i.a);
  c.sp = (i.l > RUN_FROM ? SPRINT : WALK) * l;
  const s = c.sp * slope(w, c.x, c.z, gx, gz) * STEP;
  turn(c, i.a, STEP * 14);
  c.x += gx * s;
  c.z += gz * s;
  w.bump(c, BODY);
  if (w.blocked(x0, z0, c.x, c.z)) { c.x = x0; c.z = z0; }
}
