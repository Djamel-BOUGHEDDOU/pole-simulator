import type { Rand } from './rng.ts';
import { BODY, turn } from './walk.ts';
import type { World } from './world.ts';

/** Somebody the computer moves: strolls along the real paths, goes around obstacles when stuck. */
export interface Stroller {
  x: number; z: number; ry: number; sp: number;
  node: number; last: number; off: number; wait: number; tm: number; side: number; sd: number; stuck: number;
}

export const stroller = (x: number, z: number, node: number, rand: Rand): Stroller =>
  ({ x, z, ry: rand() * 6, sp: 0, node, last: -1, off: rand() * 2 - 1, wait: rand() * 3, tm: 0, side: 0, sd: 1, stuck: 0 });

export function go(w: World, c: Stroller, x: number, z: number, sp: number, dt: number, rand: Rand): void {
  let a = Math.atan2(x - c.x, z - c.z);
  if (c.side > 0) { c.side -= dt; a += c.sd * 1.5; }
  turn(c, a, dt * 9);
  const ox = c.x, oz = c.z;
  c.x += Math.sin(a) * sp * dt;
  c.z += Math.cos(a) * sp * dt;
  w.bump(c, BODY);
  if (Math.hypot(c.x - ox, c.z - oz) < sp * dt * 0.45) {
    c.stuck += dt;
    if (c.stuck > 0.25) { c.stuck = 0; c.side = 0.7 + rand() * 1.2; c.sd = rand() < 0.5 ? -1 : 1; }
  } else c.stuck = 0;
  c.sp = sp;
}

/** mayGo: may this person walk to that node? tooFar: time to turn back towards home? */
export function stroll(w: World, c: Stroller, dt: number, rand: Rand, o: { mayGo(node: number): boolean; tooFar(x: number, z: number): boolean; home: { x: number; z: number } }): void {
  c.sp = 0;
  if (c.wait > 0) { c.wait -= dt; return; }
  const G = w.graph, n = G[c.node];
  go(w, c, n[0] + c.off, n[1] + c.off, 3.2, dt, rand);
  c.tm += dt;
  if (Math.hypot(c.x - n[0], c.z - n[1]) >= 2.2 && c.tm <= 12) return;
  c.tm = 0;
  let next = n[2].filter(i => i != c.last && o.mayGo(i));
  if (!next.length) next = n[2];
  const d = (i: number) => Math.hypot(G[i][0] - o.home.x, G[i][1] - o.home.z);
  const m = o.tooFar(n[0], n[1]) ? n[2].reduce((a, b) => (d(b) < d(a) ? b : a)) : next[(rand() * next.length) | 0];
  c.last = c.node;
  c.node = m;
  if (rand() < 0.06) c.wait = rand() * 5;
}
