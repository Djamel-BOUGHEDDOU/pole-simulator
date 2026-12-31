import type { Spot } from '../sim/benches.ts';
import type { Body, Solid } from '../sim/world.ts';
import type { Pt } from '../sim/geom.ts';

/** Round stone tables on both sides of the Loup-Garou circle, on flat free ground. Units. The number of a table is its place in this list. */
export const TABLES: readonly Body[] = [{ x: -42.5, z: -49.5 }, { x: -41, z: -58.5 }, { x: 0, z: -58.5 }, { x: 0.5, z: -49.5 }];
/** r: the top. ring: where people sit. around: nobody walks nearer. out: where you stand after getting up. join: how near to sit down. */
export const TABLE = { r: 1.4, ring: 2.15, around: 2.55, out: 3.4, join: 5.5 };
export const STOOLS = 10;

export function stoolAt(table: number, i: number, r = TABLE.ring): Spot {
  const a = (i / STOOLS) * Math.PI * 2, t = TABLES[table];
  return { x: t.x + Math.sin(a) * r, z: t.z + Math.cos(a) * r, ry: a + Math.PI };
}
/** Few people sit apart, many side by side. */
export const stoolOf = (seat: number, seats: number) => Math.round((seat * STOOLS) / seats) % STOOLS;

/** The table in reach, -1 for none. */
export const tableNear = (b: Body, reach = TABLE.join) => TABLES.findIndex(t => Math.hypot(t.x - b.x, t.z - b.z) < reach);

/** Nobody fits between two stools, so table and stools are one obstacle. */
export const tableSolids = (): Solid[] => TABLES.map(t => {
  const p = Array.from({ length: 16 }, (_, i): Pt => [t.x + Math.sin((i / 8) * Math.PI) * TABLE.around, t.z + Math.cos((i / 8) * Math.PI) * TABLE.around]);
  return { p, x0: t.x - TABLE.around, x1: t.x + TABLE.around, z0: t.z - TABLE.around, z1: t.z + TABLE.around };
});
