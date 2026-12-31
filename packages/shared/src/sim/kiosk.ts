import { ACT } from './courier.ts';
import type { Door } from './rooms.ts';
import type { Body } from './world.ts';

/** The kiosk next to the Library. x, z: its middle. ry: where the counter faces. */
export interface Stall { x: number; z: number; ry: number }
export function kioskAt(doors: readonly Door[]): Stall {
  const d = doors.find(d => d.key == 'lib');
  if (!d) throw new Error('No door "lib" for the kiosk');
  return { x: d.x + d.nx * 16 + d.nz * 16.9, z: d.z + d.nz * 16 - d.nx * 16.9, ry: Math.atan2(d.nx, d.nz) };
}

const REACH = 4.2, BEHIND = -0.6;
/** Near enough to buy, in front of the kiosk or at its side, not behind it. */
export function atKiosk(k: Stall, b: Body, slack = 0): boolean {
  const x = b.x - k.x, z = b.z - k.z;
  return Math.hypot(x, z) < REACH + slack && x * Math.sin(k.ry) + z * Math.cos(k.ry) > BEHIND - slack;
}

/** Open from 7 in the morning until 9 in the evening. Minutes of the day. */
export const OPENS = 7 * 60, CLOSES = 21 * 60;
export const kioskOpen = (minute: number) => minute >= OPENS && minute < CLOSES;

/** Eating takes this long, and nobody buys the next one before EAT_EVERY. Seconds. */
export const EAT_TIME = 6, EAT_EVERY = 8;
/** What eating each snack looks like. */
export const EATING: Record<string, number> = { garantita: ACT.garantita, 'pizza-carre': ACT.pizza };
