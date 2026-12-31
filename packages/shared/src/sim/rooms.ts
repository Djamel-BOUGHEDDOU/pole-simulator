import { clamp } from './geom.ts';
import type { Body } from './world.ts';

/** The main door of a building. x, z: where you stand in front of it. nx, nz: away from the building. */
export interface Door { key: string; name: string; x: number; z: number; nx: number; nz: number; room?: Inside }
/** solids: what nobody walks through, from the centre of the room: x, z, width, depth, height. The door is in the middle of the south wall. */
export interface Inside { w: number; d: number; h: number; solids: readonly (readonly [x: number, z: number, w: number, d: number, h: number])[] }
/** places/<campus>/<building>/place.json. room: only once somebody built the inside. at: the middle of the building, x and z, for a near.js where there is no door. */
export interface Place { name: string; doors: string[]; builders: string[]; room?: Inside; at?: [number, number] }

/** Behind every door is one room. They lie far south of the map, so far from each other that nobody sees or hears into the next one.
 *  In units: 20 is 40 m on the map, but a room is only as large as it feels next to a person. */
const FROM = 900, Z = 1000, APART = 200;
/** How near the door, or the way out, you have to be. */
export const DOOR_REACH = 3.4;

export const inRoom = (z: number) => z > FROM;
export const roomAt = (x: number, z: number) => inRoom(z) ? Math.round(x / APART) : -1;
export const roomCentre = (i: number) => ({ x: i * APART, z: Z });

/** The hall that waits for the community: a desk, two benches, four columns. */
export const EMPTY: Inside = { w: 18, d: 24, h: 6.4, solids: [[0, -5.5, 6, 1.4, 1.25], [-7.6, 1.5, 1.2, 5, 0.6], [7.6, 1.5, 1.2, 5, 0.6], [-5.6, -6.4, 0.9, 0.9, 6.4], [5.6, -6.4, 0.9, 0.9, 6.4], [-5.6, 6.4, 0.9, 0.9, 6.4], [5.6, 6.4, 0.9, 0.9, 6.4]] };
/** Larger, and two rooms would see each other. */
const MOST = 80;

export const insideOf = (d?: Door): Inside => d?.room ?? EMPTY;

/** Puts the rooms of the places behind their doors. A mistake in a place.json is said at once, not in the middle of a game. */
export function furnish(doors: Door[], places: Iterable<Place>): Door[] {
  const rooms = new Map<string, Inside>();
  for (const p of places) for (const k of p.doors) {
    if (!doors.some(d => d.key == k)) throw new Error(`${p.name}: there is no door "${k}" on the map`);
    const r = p.room;
    if (!r) continue;
    if (![r.w, r.d, r.h].every(v => v >= 4 && v <= MOST) || !r.solids?.every(s => s.length == 5 && s.every(Number.isFinite))) throw new Error(`${p.name}: a room is 4 to ${MOST} wide, deep and high, and every solid is [x, z, width, depth, height]`);
    if (r.solids.some(([x, z, w, d]) => Math.abs(x) - w / 2 < 1.5 && z + d / 2 > r.d / 2 - 4)) throw new Error(`${p.name}: something stands in front of the door`);
    rooms.set(k, r);
  }
  return doors.map(d => rooms.has(d.key) ? { ...d, room: rooms.get(d.key) } : d);
}

export function keepInRoom(c: Body, r: number, doors: readonly Door[]): void {
  const i = roomAt(c.x, c.z), m = roomCentre(i), room = insideOf(doors[i]);
  for (const [x, z, w, d] of room.solids) {
    const hx = w / 2 + r, hz = d / 2 + r, dx = c.x - m.x - x, dz = c.z - m.z - z;
    if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) continue;
    if (hx - Math.abs(dx) < hz - Math.abs(dz)) c.x = m.x + x + Math.sign(dx || 1) * hx; else c.z = m.z + z + Math.sign(dz || 1) * hz;
  }
  c.x = clamp(c.x, m.x - room.w / 2 + r, m.x + room.w / 2 - r);
  c.z = clamp(c.z, m.z - room.d / 2 + r, m.z + room.d / 2 - r);
}

/** Where this door leads from here, or null when there is none in reach. */
export function throughDoor(doors: readonly Door[], x: number, z: number): { x: number; z: number; ry: number; room: number } | null {
  const i = roomAt(x, z);
  if (i >= 0) {
    const m = roomCentre(i), d = doors[i];
    return d && Math.hypot(x - m.x, z - m.z - insideOf(d).d / 2) < DOOR_REACH ? { x: d.x, z: d.z, ry: Math.atan2(d.nx, d.nz), room: -1 } : null;
  }
  let best = -1, near: number = DOOR_REACH;
  doors.forEach((d, n) => { const q = Math.hypot(d.x - x, d.z - z); if (q < near) { near = q; best = n; } });
  if (best < 0) return null;
  const m = roomCentre(best);
  return { x: m.x, z: m.z + insideOf(doors[best]).d / 2 - 2.6, ry: Math.PI, room: best };
}

/** Where somebody is on the map: in front of the door when they are inside. */
export const onMap = (doors: readonly Door[], b: Body): Body => { const i = roomAt(b.x, b.z); return i >= 0 ? doors[i] ?? b : b; };
