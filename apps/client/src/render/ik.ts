/* Feet that find the ground (inverse kinematics).

   The walk is drawn as if the ground were flat: on a slope or on stairs one foot hangs in the air and the other sinks. Here the
   question is asked the other way round: the foot has to be THERE, which angles of the hip and the knee put it there? For a leg of
   two bones with a hinge there is one answer, and it is two lines of triangle maths.

   Each near body: the ground is looked up under both feet.
   - Standing, both feet go to their ground: the hips come down to what the lower foot needs, the knee of the higher one bends.
   - Walking, the walk stays as it was drawn. A straight leg has to bend a third of a right angle to get 3 % shorter, so following
     every bump made people creep. Only a foot that would go deep into ground rising in front of it is lifted out of it.
   On flat ground nothing changes. Angles as in pose() of game.js: the hip turns forward when negative, the knee only bends
   backward (positive). */

/** The leg of the people of game.js, in their own units: where the hips are, the two bones, and half the distance between the feet. */
export const HIPS = 1.56, THIGH = 0.76, SHIN = 0.8225, APART = 0.165;
/** Ground up to SURE above or below the ground under the body is a slope or a step: the foot goes there. From there to LEDGE it
 *  is followed less and less, and further not at all: nobody puts a foot down a wall. In the units of the body. */
const SURE = 0.4, LEDGE = 0.6;
/** Per second: how fast a foot follows its ground, the hips theirs, and how fast the whole thing comes and goes. */
const FOLLOW = 14, HIPS_FOLLOW = 6, FADE = 9;
/** Walking, a sole may be this deep in rising ground before the leg is lifted: less than the sole of a shoe, nobody sees it. */
export const SINK = 0.06;
/** Slower than STILL a body stands, faster than WALKS it walks; between the two, a mix of both. Units a second. */
const STILL = 0.3, WALKS = 1.5;

/** How far a foot follows ground that is this far above (or below) the ground under the body. */
export function step(ground: number): number {
  const far = Math.abs(ground);
  if (far <= SURE) return ground;
  if (far >= LEDGE) return 0;
  const k = (far - SURE) / (LEDGE - SURE);
  return ground * (1 - k * k * (3 - 2 * k));
}

/** Where the sole is for these angles: forward of the hip, and below it. */
export function footAt(hip: number, knee: number, thigh = THIGH, shin = SHIN): [number, number] {
  return [-(thigh * Math.sin(hip) + shin * Math.sin(hip + knee)), thigh * Math.cos(hip) + shin * Math.cos(hip + knee)];
}

/** The angles of the hip and the knee that put the sole there. Too far: the leg is stretched towards it. Too near: folded as far as it goes. */
export function reach(forward: number, down: number, thigh = THIGH, shin = SHIN): [number, number] {
  const far = Math.min(thigh + shin - 1e-4, Math.max(Math.abs(thigh - shin) + 1e-4, Math.hypot(forward, down)));
  // the triangle hip, knee, sole: its three sides are known
  const inner = Math.acos(Math.min(1, Math.max(-1, (thigh * thigh + shin * shin - far * far) / (2 * thigh * shin))));
  const lead = Math.acos(Math.min(1, Math.max(-1, (thigh * thigh + far * far - shin * shin) / (2 * thigh * far))));
  return [Math.atan2(-forward, down) - lead, Math.PI - inner];
}

/** What plant() needs of a body. any: Three.js objects. */
export interface Walker { x: number; z: number; ry: number; sp: number; jh: number; g: any; bd: any; J: any[]; feet?: Float32Array }

/** Puts both feet of c on the ground under them. Call it after the joints are set. z: the joints as drawn, see pose() in game.js.
 *  free: the feet are not meant to be on the ground (sitting, kneeling, riding, a stunt) or the body is too far to see it.
 *  The caller says so: a pose cannot be told from its numbers, the guard of a fighter goes up and down around any threshold. */
export function plant(c: Walker, z: Float32Array, height: (x: number, z: number) => number, dt: number, free: boolean) {
  // the ground under the left foot, under the right one, how far the hips come down, and how much of all this is applied
  const f = c.feet ?? (c.feet = new Float32Array(4));
  // not in the air, and upright: someone who falls is free before the pose says so
  const on = !free && !c.jh && Math.abs(z[12]) < 0.05;
  f[3] += ((on ? 1 : 0) - f[3]) * Math.min(1, dt * FADE);
  if (f[3] < 0.01) { f[0] = f[1] = f[2] = f[3] = 0; return; }
  const size = c.g.scale.x, sin = Math.sin(c.ry), cos = Math.cos(c.ry), k = Math.min(1, dt * FOLLOW), at: number[] = [];
  // measured from the ground under the body, not from where the body is drawn: it follows its ground a little late, and so do its feet
  const here = height(c.x, c.z), still = Math.min(1, Math.max(0, (WALKS - c.sp) / (WALKS - STILL)));
  for (let i = 0; i < 2; i++) {
    const [forward, down] = footAt(z[4 + i * 2], z[5 + i * 2]), side = (i ? 1 : -1) * APART;
    const ground = step((height(c.x + (side * cos + forward * sin) * size, c.z + (forward * cos - side * sin) * size) - here) / size);
    // how far above flat ground the walk drew this foot: that much ground may rise under it before it has to be lifted
    const drawn = Math.max(0, HIPS + z[11] - down);
    f[i] += (ground * still + Math.max(0, ground - drawn - SINK) * (1 - still) - f[i]) * k;
    at.push(forward, down);
  }
  f[2] += (Math.min(f[0], f[1]) - f[2]) * Math.min(1, dt * HIPS_FOLLOW);
  for (let i = 0; i < 2; i++) {
    // the hips came down by f[2] and this foot went up by f[i]: that much less room for the leg. Too much room: the leg is straight
    const [hip, knee] = reach(at[i * 2], at[i * 2 + 1] + f[2] - f[i]), a = z[4 + i * 2], b = z[5 + i * 2];
    c.J[4 + i * 2].rotation.x = a + (hip - a) * f[3];
    c.J[5 + i * 2].rotation.x = b + (knee - b) * f[3];
  }
  c.bd.position.y += f[2] * f[3];
}
