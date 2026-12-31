/** Somebody to walk around. */
export interface Standing { x: number; z: number; jh?: number }

/** From middle to middle, when two people touch. */
const APART = 1.15;
/** Higher than this above somebody, in a jump, nobody is touched. */
const OVER = 1.2;
/** The part of the way straight at somebody that is lost, and the part that turns into a step to the side. Below 1 on purpose: whoever keeps walking
 *  gets through in the end, so nobody can lock others in by standing in a doorway. */
const LOST = 0.75, ASIDE = 0.6;
/** What is left of the way ahead, however many stand there: a whole group cannot close a gate either. */
const LEAST = 0.2;

/** c walked from x0, z0 to where it is now. Bends that step around the people in the way. Only whoever walks is moved, never whoever stands, so nobody
 *  can push others around, and the phone knows the result of its own steps. */
export function giveWay(c: Standing, x0: number, z0: number, others: Iterable<Standing>): void {
  let mx = c.x - x0, mz = c.z - z0;
  const most = Math.hypot(mx, mz), wx = mx / most, wz = mz / most;
  if (!most) return;
  for (const o of others) {
    if (o == c) continue;
    const dx = x0 - o.x, dz = z0 - o.z;
    if (dx > 2 || dx < -2 || dz > 2 || dz < -2 || Math.abs((c.jh ?? 0) - (o.jh ?? 0)) > OVER) continue;
    const d = Math.hypot(dx, dz);
    if (d > APART + most || d < 1e-3) continue; // exactly on the same spot: every way is out
    const nx = dx / d, nz = dz / d, towards = -(mx * nx + mz * nz);
    if (towards <= 0) continue; // walking away
    const press = Math.max(0, towards - Math.max(0, d - APART)); // the last bit until they touch is free
    const side = mx * -nz + mz * nx < 0 ? -1 : 1; // the side it already leans to
    mx += nx * press * LOST - nz * side * press * ASIDE;
    mz += nz * press * LOST + nx * side * press * ASIDE;
  }
  const short = most * LEAST - (mx * wx + mz * wz);
  if (short > 0) { mx += wx * short; mz += wz * short; }
  const now = Math.hypot(mx, mz), k = now > most ? most / now : 1; // never faster than without them
  c.x = x0 + mx * k;
  c.z = z0 + mz * k;
}
