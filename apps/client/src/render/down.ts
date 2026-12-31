import { ACT } from '@pole/shared';

/** Whoever is knocked out: flat on their back on the real ground, treated, then helped up. Joint numbers: see pose() in game.js. */
interface Body { x: number; y?: number; z: number; ry: number; act?: number; sp: number; bd: any; g: any; lain?: number; landed?: boolean; treated?: boolean; rise?: number; tilted?: boolean; slide?: number; asleep?: unknown; size?: number } // any: Three.js groups
/** Above the feet when standing, above the ground when lying: the back touches it, nothing goes below. */
export const HIPS = 1.75, LYING = 0.32, BACK = -1.5;
/** Seconds to sit up, kneel and stand. */
const RISE = 1.9;
/** From the hips to the top of the head, in units of the map. */
const HEAD_AT = 1.5;
/** The hands of the medic and the chest under them share one clock. */
export const pump = (t: number) => Math.sin(t * 11);
const mix = (a: number, b: number, k: number) => a + (b - a) * k, soft = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

export function lie(c: Body, p: Float32Array, t: number, dt: number) {
  if (c.landed) { c.landed = false; c.lain = 0; }
  const s = c.lain = (c.lain ?? 9) + dt, thud = Math.exp(-4.5 * s), breath = Math.sin(t * 1.9);
  p[12] = BACK;
  p[11] = LYING - HIPS + Math.abs(Math.sin(s * 9)) * thud * 0.5;
  p[0] = -0.12 - thud * 0.9; p[2] = 0.05 - thud * 0.8; p[1] = -0.45; p[3] = -0.2; p[13] = 0.75;
  p[4] = -0.1 - thud * 0.5; p[5] = 0.12 + thud * 0.5; p[6] = -0.55 - thud * 0.3; p[7] = 1; // one knee up
  p[8] = 0.03 + breath * 0.02; p[10] = 0.35 + Math.sin(t * 0.5) * 0.25;
  if (c.treated) { const b = Math.max(0, pump(t)); p[10] = 0; p[8] = b * 0.09; p[4] -= b * 0.06; p[13] = 0.12 + b * 0.05; p[0] = p[2] = 0; p[1] = p[3] = -0.1; }
}

export function wake(c: Body) { c.rise = RISE; c.lain = undefined; c.treated = false; }
/** Sits up, a hand on the head, then one knee, then stands. Stops as soon as they walk. */
export function rising(c: Body, p: Float32Array, dt: number): boolean {
  if (!c.rise) return false;
  c.rise = c.sp > 0.3 ? 0 : Math.max(0, c.rise - dt);
  if (!c.rise) return false;
  const t = RISE - c.rise, knee = soft(0.85, 1.2, t), up = soft(1.35, 1.85, t), sit = [-2.5, -1.9, 0.35, -0.25, -1.45, 0.15, -1.75, 0.75, 0.25, 0, 0.15, LYING - HIPS + 0.02, 0, 0.2], kneel = [-0.7, -0.5, -0.3, -0.5, -1.5, 1.5, 0, 1.5, 0.4, 0, 0, -0.78, 0, 0.15];
  for (let i = 0; i < 14; i++) p[i] = mix(mix(sit[i], kneel[i], knee), i == 13 ? 0.1 : 0, up);
  return true;
}

/** Turns the body around the hips, not the feet, and lays it along the slope. z: the joints as drawn. */
export function settle(c: Body, z: Float32Array, height: (x: number, z: number) => number, bump: (c: { x: number; z: number; y?: number; jh?: number }, r: number) => void) {
  if (c.asleep) { c.bd.position.set(0, z[11], 0); return; } // on his cardboard, the feet at his place
  c.bd.position.set(0, HIPS + z[11] - HIPS * Math.cos(z[12]), -HIPS * Math.sin(z[12]));
  const k = Math.min(1, z[12] / BACK);
  if (k > 0.01) {
    const s = Math.sin(c.ry), q = Math.cos(c.ry), here = height(c.x, c.z);
    // a real slope goes on through the person. A step or a ledge is on one side only: stay flat
    const slope = (x: number, y: number, d: number) => { const a = (height(c.x + x * d, c.z + y * d) - here) / d, b = (here - height(c.x - x * d, c.z - y * d)) / d; return a * b > 0 ? Math.atan(Math.sign(a) * Math.min(Math.abs(a), Math.abs(b), 0.6)) * k : 0; };
    // a wall behind the head: lie a little further forward
    let free = 0;
    for (; free < HEAD_AT; free += 0.25) { const x = c.x - s * free, y = c.z - q * free, p = { x, z: y, y: c.y, jh: 0 }; bump(p, 0.3); if (Math.hypot(p.x - x, p.z - y) > 0.02) break; }
    c.slide = mix(c.slide ?? 0, free < HEAD_AT ? (HEAD_AT - free) / (0.8 * (c.size ?? 1)) : 0, 0.2);
    c.bd.position.z += c.slide * k;
    c.g.rotation.order = 'YXZ';
    c.g.rotation.x = -slope(s, q, 1.4); c.g.rotation.z = slope(q, -s, 0.5);
    c.tilted = true;
  } else if (c.tilted) { c.g.rotation.x = c.g.rotation.z = 0; c.tilted = false; c.slide = 0; }
}
