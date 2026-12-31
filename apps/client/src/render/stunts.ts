import { ACT, BAT, MOVES } from '@pole/shared';
import { BACK, HIPS, LYING } from './down.ts';

/** Acrobatics, drawn on top of the ordinary animation. The body turns around the hips, not the feet. */
interface Body { move?: { act: number; t: number; time: number; hit: number } | null; fly?: { t: number; time: number; high: number; turns: number; twist: number; out?: boolean } | null; win?: number; bd: any; act?: number; landed?: boolean } // any: a Three.js group
const TAU = Math.PI * 2;
const ease = (k: number) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k)), arc = (k: number) => Math.max(0, Math.sin(Math.PI * Math.min(1, k)));

export function startKick(c: Body, act: number) { const m = [...MOVES, BAT].find(m => m.act == act); if (m) c.move = { act, t: 0, time: m.time, hit: m.hit }; }
/** Whoever is hit: a spin for a quick kick, backflips for the flying one, and high in the air for the last one. */
export function startFlight(c: Body, move: number, out: boolean) {
  const act = MOVES[move]?.act, big = MOVES[move]?.damage == 2;
  c.move = null;
  c.fly = out ? { t: 0, time: 1.15, high: 4.2, turns: 2, twist: 1, out: true } : big ? { t: 0, time: 0.9, high: 2.4, turns: 2, twist: 0 } : act == ACT.upper ? { t: 0, time: 0.8, high: 2.8, turns: 1, twist: 0 } // straight up
    : act == ACT.mill ? { t: 0, time: 0.8, high: 0.5, turns: 0, twist: 3 } // like a spinning top
    : act == ACT.drop ? { t: 0, time: 0.75, high: 1.3, turns: 1, twist: 0 }
    : { t: 0, time: 0.55, high: 0.7, turns: 0, twist: act == ACT.flurry ? 2 : 1 };
}

/** p: the joints, see pose(). Returns true while something is happening, so that the limbs follow faster. */
export function stunt(c: Body, p: Float32Array, dt: number): boolean {
  if (c.win) c.win = Math.max(0, c.win - dt);
  const f = c.fly, m = c.move;
  if (f) {
    f.t += dt;
    if (f.t >= f.time) { c.fly = null; c.landed = f.out; return false; }
    // arms and legs in all directions
    const w = f.t * 26;
    p.fill(0);
    p[0] = -1.6 + Math.sin(w); p[2] = -1.6 + Math.sin(w + 2); p[1] = p[3] = -0.4; p[13] = 1.1;
    p[4] = -0.5 + Math.sin(w + 1) * 0.7; p[6] = -0.5 + Math.sin(w + 4) * 0.7; p[5] = p[7] = 0.7; p[10] = Math.sin(w) * 0.5;
    if (f.out) { p[12] = BACK; p[11] = LYING - HIPS; } // lands on the back, see whirl()
    return true;
  }
  if (m) {
    m.t += dt;
    if (m.t >= m.time) { c.move = null; return false; }
    const near = 1 - Math.min(1, Math.abs(m.t - m.hit) / 0.16); // 1 when the foot arrives
    p.fill(0);
    if (m.act == ACT.spin) { p[6] = -0.5 - near * 1.2; p[7] = 1.2 * (1 - near); p[4] = 0.15; p[5] = 0.25; p[8] = -0.45 * near; p[13] = 0.9; p[0] = p[2] = -0.5; p[1] = p[3] = -0.7; }
    else if (m.act == ACT.flip) { const tuck = 1 - near; p[4] = -1.7 * tuck; p[5] = 2 * tuck; p[6] = -1.7 * tuck - near * 1.5; p[7] = 2 * tuck; p[0] = p[2] = -1.2; p[1] = p[3] = -1.1 * tuck; p[8] = 0.5 * tuck; p[13] = 0.3 + near * 0.8; }
    else if (m.act == ACT.wheel) { p[0] = p[2] = -3; p[1] = p[3] = -0.05; p[13] = 0.35; p[4] = -0.95; p[6] = 0.95; p[5] = p[7] = 0.1; }
    else if (m.act == ACT.drop) { p[4] = p[6] = -0.9 - near * 0.7; p[5] = p[7] = 1.7 * (1 - near); p[0] = p[2] = -2.2; p[1] = p[3] = -0.3; p[13] = 0.5; } // both feet
    else if (m.act == ACT.upper) { const up = ease((m.t - 0.1) / 0.2); p[2] = 0.7 - up * 3.7; p[3] = -1.5 + up * 1.4; p[0] = -0.9; p[1] = -2; p[8] = 0.5 - up * 0.75; p[9] = -0.5 + up; p[6] = -1.4 * up; p[7] = 1.9 * up; p[5] = 0.3; p[13] = 0.12; }
    else if (m.act == ACT.mill) { p[2] = m.t < m.hit ? -(m.t / m.hit) * TAU * 3 : -1.6 - TAU * 3; p[3] = -0.05; p[0] = -0.7; p[1] = -1.9; p[4] = -0.5; p[5] = 0.6; p[6] = 0.45; p[7] = 0.3; p[8] = 0.2 + near * 0.3; p[9] = near * 0.8; p[13] = 0.15; } // winds the arm up like a mill
    else if (m.act == ACT.flurry) { const l = Math.sin(m.t * 34) > 0 ? 1 : 0, r = 1 - l; p[0] = -1.2 - l * 0.7; p[1] = -2.4 + l * 2.9; p[2] = -1.2 - r * 0.7; p[3] = -2.4 + r * 2.9; p[9] = (r - l) * 0.95; p[8] = 0.3; p[4] = -0.55; p[5] = 0.6; p[6] = 0.4; p[7] = 0.35; p[11] = l * 0.1; p[13] = 0; } // left, right, left, right
    else if (m.act == ACT.rocket) { p[2] = -3.05; p[3] = 0; p[0] = 0.35; p[1] = -0.2; p[4] = 0.15; p[6] = 0.15; p[5] = p[7] = 0.15; p[10] = -0.4; p[13] = 0.02; } // one fist in front, straight as a rocket
    else if (m.act == ACT.bat) { const up = ease(m.t / 0.16), down = ease((m.t - 0.16) / (m.hit - 0.16)); p[2] = -2.9 * up + 1.9 * down; p[3] = -1.3 * up + 1.2 * down; p[0] = -0.6; p[1] = -1.2; p[8] = -0.2 * up + 0.6 * down; p[9] = -0.5 * up + 1 * down; p[4] = -0.55 * down; p[5] = 0.5; p[6] = 0.4; p[7] = 0.25; p[13] = 0.15; } // over the shoulder and down
    else { p[6] = -1.65; p[7] = 1.4 * (1 - near); p[4] = -1.1; p[5] = 1.9; p[8] = -0.25; p[0] = -0.6; p[2] = 0.7; p[1] = p[3] = -0.3; p[13] = 1.25; }
    return true;
  }
  if (c.win && c.act != ACT.down) { const b = Math.sin(c.win * 13); p[0] = p[2] = -2.8 + b * 0.25; p[1] = p[3] = -0.35; p[13] = 0.45; p[9] = b * 0.45; p[11] = Math.abs(b) * 0.28; p[4] = -0.2 - b * 0.3; p[6] = -0.2 + b * 0.3; p[5] = p[7] = 0.5; }
  return false;
}

/** After the joints are placed: turns and lifts the whole body. */
export function whirl(c: Body) {
  const f = c.fly, m = c.move, b = c.bd;
  let x = 0, y = 0, z = 0, up = 0, roll = 0;
  if (f) { const k = f.t / f.time; up = arc(k) * f.high; x = -f.turns * TAU * ease(k); if (f.out) { x += BACK * ease(k); up += (LYING - HIPS) * ease(k); } y = f.twist * TAU * ease(k); }
  else if (m) {
    const k = m.t / m.time, a = ease(m.t / m.hit), end = 1 - ease((m.t - m.hit) / (m.time - m.hit));
    up = arc(k);
    if (m.act == ACT.spin) { y = -TAU * a; up *= 1; z = 0; x = -0.25 * a * end; }
    else if (m.act == ACT.flip) { x = TAU * a; up *= 2; }
    else if (m.act == ACT.wheel) { y = Math.PI / 2 * arc(k * 1.02); z = -TAU * ease(k); up *= 0.7; }
    else if (m.act == ACT.drop) { x = -1.35 * a * end; up *= 1.3; }
    else if (m.act == ACT.upper) { y = -TAU * ease((m.t - 0.12) / 0.45); up *= 2.4; }
    else if (m.act == ACT.mill) up *= 0.25;
    else if (m.act == ACT.flurry || m.act == ACT.bat) up = 0;
    else if (m.act == ACT.rocket) { x = 1.45 * ease(m.t / 0.2) * end; z = 0; y = 0; up = Math.min(1, m.t / 0.2) * end * 0.7; roll = -3 * TAU * a; }
    else { y = -2 * TAU * a; x = -0.95 * a * end; up *= 2.6; }
  } else { if (b.userData.whirled) { b.rotation.y = b.rotation.z = b.position.x = b.position.z = 0; b.userData.whirled = false; } return; }
  b.userData.whirled = true;
  b.rotation.order = 'YXZ';
  b.rotation.set(x, y, z);
  if (roll) b.rotateY(roll); // around its own length, like a drill
  // keep the hips where they are: position = hips - rotated hips
  const v = b.position.set(0, HIPS, 0).applyEuler(b.rotation);
  b.position.set(-v.x, HIPS - v.y + up, -v.z);
}
