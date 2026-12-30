import type { Look, WolfMsg, WolfState } from '../protocol/index.ts';
import type { Rand } from './rng.ts';
import { STEP, turn } from './walk.ts';
import { CIRCLE, POSTURE, WOLF_SEATS, createWolf, seatAt } from './wolf.ts';

interface Body { x: number; z: number; ry: number; sp: number }

export interface Sitter { look: Look; body: Body; act: number }
export interface Guest { id: number; name: string; body: Body }

/** The Loup-Garou circle: seats, the people the computer moves, and who may know what. */
export function createCircle(rand: Rand, newId: () => number, cast: { players: readonly { name: string; g: 'm' | 'f' }[]; animator: string }) {
  const game = createWolf(rand, cast.players.map(b => b.name)), guests = new Map<string, Guest>(), sent = new Map<string, string>();
  const look = (kind: Look['kind'], name: string, g?: 'm' | 'f'): Look => ({ id: newId(), kind, seed: (rand() * 2 ** 31) | 0, name, g });
  const bots: Sitter[] = cast.players.map((b, i) => ({ look: look('student', b.name, b.g), body: { ...seatAt(i), sp: 0 }, act: POSTURE.sit }));
  const animator: Sitter = { look: look('friend', cast.animator), body: { x: CIRCLE.x, z: CIRCLE.z, ry: 0, sp: 0 }, act: 0 };
  let clock = 0;

  const leave = (key: string) => {
    const g = guests.get(key), i = game.seatOf(key);
    if (!g) return;
    game.leave(key);
    guests.delete(key);
    const out = seatAt(i, CIRCLE.r + 3.4);
    g.body.x = out.x; g.body.z = out.z;
  };
  return {
    people: [...bots, animator],
    /** Players in the circle do not walk. */
    has: (key: string) => guests.has(key),
    leave,
    message(key: string, guest: Guest, m: WolfMsg) {
      if (m[0] == 'join') {
        if (guests.has(key) || Math.hypot(guest.body.x - CIRCLE.x, guest.body.z - CIRCLE.z) > CIRCLE.join) return;
        const i = game.join(key, guest.name);
        if (i < 0) return;
        guests.set(key, guest);
        Object.assign(guest.body, seatAt(i), { sp: 0, jh: 0, vy: 0 });
      } else if (m[0] == 'leave') leave(key);
      else if (m[0] == 'start') game.start(key);
      else game.pick(key, m[1]);
    },
    step() {
      clock += STEP;
      game.step(STEP);
      for (let i = 0; i < WOLF_SEATS; i++) { // whoever gives up a seat watches from between two seats, out of the way of the player's camera
        const b = bots[i], up = game.isHuman(i), to = up ? seatAt(i + 0.62, CIRCLE.r + 2.4) : seatAt(i), d = Math.hypot(to.x - b.body.x, to.z - b.body.z);
        b.body.sp = 0;
        if (d > 0.1) { const a = Math.atan2(to.x - b.body.x, to.z - b.body.z), s = Math.min(d, 2.4 * STEP); b.body.x += Math.sin(a) * s; b.body.z += Math.cos(a) * s; b.body.sp = 2.4; }
        turn(b.body, to.ry, STEP * 6);
        b.act = up || d > 0.1 ? 0 : POSTURE.sit;
      }
      turn(animator.body, clock * 0.35, STEP * 4); // always turning slowly: never a hint about who is called
    },
    /** What to send to this player, or null when nothing changed. again: the phone lost what it knew. */
    news(key: string, again = false): WolfState | null {
      const view = game.view(key), s = JSON.stringify(view);
      if (!again && sent.get(key) == s) return null;
      sent.set(key, s);
      const ids = bots.map(b => b.look.id);
      for (const [k, g] of guests) ids[game.seatOf(k)] = g.id;
      return { view, left: Math.round(game.left * 10) / 10, ids, animator: animator.look.id };
    },
    forget(key: string) { leave(key); sent.delete(key); },
  };
}
