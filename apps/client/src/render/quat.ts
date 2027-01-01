/* Rotations as quaternions: four numbers that turn a thing around any axis.

   Three angles in a row (Euler) are fine for a turn around the vertical. On a slope they are not: the second angle is measured
   around an axis the first one has already moved, so "lean with the ground" comes out twisted, and the way from one such pose to
   another is not the short one. A quaternion is one turn around one axis: two of them multiply into one, and slerp goes from one
   to the other by the shortest way at an even speed.

   Plain numbers, no Three.js: [x, y, z, w], the order Three.js reads with quaternion.fromArray. */

export type Quat = [number, number, number, number];
export type Vec3 = [number, number, number];

const UP: Vec3 = [0, 1, 0];
const unit = (v: Vec3): Vec3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const whole = (q: Quat): Quat => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };

/** A turn of this angle around this axis. */
export function turn(axis: Vec3, angle: number): Quat {
  const a = unit(axis), s = Math.sin(angle / 2);
  return [a[0] * s, a[1] * s, a[2] * s, Math.cos(angle / 2)];
}

/** One turn that does b, then a. */
export function times(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** The vector, turned. */
export function spin(q: Quat, v: Vec3): Vec3 {
  const u: Vec3 = [q[0], q[1], q[2]], t = cross(u, v), e: Vec3 = [2 * t[0], 2 * t[1], 2 * t[2]], f = cross(u, e);
  return [v[0] + q[3] * e[0] + f[0], v[1] + q[3] * e[1] + f[1], v[2] + q[3] * e[2] + f[2]];
}

/** The shortest turn that brings one direction onto the other. */
export function between(from: Vec3, to: Vec3): Quat {
  const a = unit(from), b = unit(to), d = dot(a, b);
  if (d < -0.999999) return turn(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 0, 1]), Math.PI); // straight back: any axis across will do
  const c = cross(a, b);
  return whole([c[0], c[1], c[2], 1 + d]);
}

/** From a (k = 0) to b (k = 1) the short way, at an even speed. */
export function slerp(a: Quat, b: Quat, k: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const to: Quat = d < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b; // b and -b are the same turn: take the near one
  d = Math.abs(d);
  if (d > 0.9995) return whole([a[0] + (to[0] - a[0]) * k, a[1] + (to[1] - a[1]) * k, a[2] + (to[2] - a[2]) * k, a[3] + (to[3] - a[3]) * k]);
  const angle = Math.acos(d), s = Math.sin(angle), p = Math.sin((1 - k) * angle) / s, r = Math.sin(k * angle) / s;
  return [a[0] * p + to[0] * r, a[1] * p + to[1] * r, a[2] * p + to[2] * r, a[3] * p + to[3] * r];
}

/** The lean of sloping ground: the shortest turn from upright to straight on the ground, forwards and sideways at once.
 *  east and south: what the ground rises for one unit that way (slopeAt of lamps.ts). */
export const tilt = (east: number, south: number): Quat => between(UP, [-east, 1, -south]);

/** A thing that heads this way (its turn around the vertical) and leans like this. */
export const standing = (lean: Quat, heading: number): Quat => times(lean, turn(UP, heading));

/** Puts a thing on sloping ground: turned to where it heads, then tipped so that it stands straight on the ground. */
export const onGround = (east: number, south: number, heading: number): Quat => standing(tilt(east, south), heading);
