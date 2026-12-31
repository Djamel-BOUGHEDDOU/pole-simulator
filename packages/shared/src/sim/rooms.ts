import { clamp } from './geom.ts';
import type { Body } from './world.ts';

/** The main door of a building. x, z: where you stand in front of it. nx, nz: away from the building. */
export interface Door { key: string; name: string; x: number; z: number; nx: number; nz: number }

/** Behind every door is one room. They lie far south of the map, so far from each other that nobody sees or hears into the next one.
 *  In units: 20 is 40 m on the map, but a room is only as large as it feels next to a person. */
export const INDOOR = { w: 18, d: 24, h: 6.4 } as const;
const FROM = 900, Z = 1000, APART = 200;
/** How near the door, or the way out, you have to be. */
export const DOOR_REACH = 3.4;

export const inRoom = (z: number) => z > FROM;
export const roomAt = (x: number, z: number) => inRoom(z) ? Math.round(x / APART) : -1;
export const roomCentre = (i: number) => ({ x: i * APART, z: Z });

/** What stands in every room, from its centre: x, z, width, depth, height. */
export const FURNITURE = [[0, -5.5, 6, 1.4, 1.25], [-7.6, 1.5, 1.2, 5, 0.6], [7.6, 1.5, 1.2, 5, 0.6], [-5.6, -6.4, 0.9, 0.9, 6.4], [5.6, -6.4, 0.9, 0.9, 6.4], [-5.6, 6.4, 0.9, 0.9, 6.4], [5.6, 6.4, 0.9, 0.9, 6.4]] as const;

export function keepInRoom(c: Body, r: number): void {
  const m = roomCentre(roomAt(c.x, c.z));
  for (const [x, z, w, d] of FURNITURE) {
    const hx = w / 2 + r, hz = d / 2 + r, dx = c.x - m.x - x, dz = c.z - m.z - z;
    if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) continue;
    if (hx - Math.abs(dx) < hz - Math.abs(dz)) c.x = m.x + x + Math.sign(dx || 1) * hx; else c.z = m.z + z + Math.sign(dz || 1) * hz;
  }
  c.x = clamp(c.x, m.x - INDOOR.w / 2 + r, m.x + INDOOR.w / 2 - r);
  c.z = clamp(c.z, m.z - INDOOR.d / 2 + r, m.z + INDOOR.d / 2 - r);
}

/** Where this door leads from here, or null when there is none in reach. */
export function throughDoor(doors: readonly Door[], x: number, z: number): { x: number; z: number; ry: number; room: number } | null {
  const i = roomAt(x, z);
  if (i >= 0) {
    const m = roomCentre(i), d = doors[i];
    return d && Math.hypot(x - m.x, z - m.z - INDOOR.d / 2) < DOOR_REACH ? { x: d.x, z: d.z, ry: Math.atan2(d.nx, d.nz), room: -1 } : null;
  }
  let best = -1, near: number = DOOR_REACH;
  doors.forEach((d, n) => { const q = Math.hypot(d.x - x, d.z - z); if (q < near) { near = q; best = n; } });
  if (best < 0) return null;
  const m = roomCentre(best);
  return { x: m.x, z: m.z + INDOOR.d / 2 - 2.6, ry: Math.PI, room: best };
}

/** Where somebody is on the map: in front of the door when they are inside. */
export const onMap = (doors: readonly Door[], b: Body): Body => { const i = roomAt(b.x, b.z); return i >= 0 ? doors[i] ?? b : b; };
