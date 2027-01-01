import { arenaSolids, cleared, levelArena, benchSolids, tableSolids, type Grid, type GraphNode, type Pt, type Residence, type Solid } from '@pole/shared';
import { oldEdge, squareOf } from './square.ts';
export { squareOf } from './square.ts';

/** The long loop stands alone on purpose: inside decodeGrid, the fast compiler of Node 24.13 (Maglev) sometimes gave the campus the corner of the grid decoded before it. */
function bytes(base64: string): Uint8Array<ArrayBuffer> {
  const b = atob(base64), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}
/** Height grids are stored as base64 of 16-bit integers. */
export function decodeGrid(g: { d: string; x: number; z: number; c: number; nx: number; nz: number }): Grid {
  return { x: g.x, z: g.z, c: g.c, nx: g.nx, nz: g.nz, v: new Int16Array(bytes(g.d).buffer) };
}

type RawSolid = [number, number, number, number] | { p: [number, number][]; seg?: [number, number, number, number]; hop?: number };

/** Boxes are stored as [x, z, width, depth], the rest as polygons. */
export const decodeSolids = (raw: RawSolid[]): Solid[] =>
  raw.map(s => {
    if (Array.isArray(s)) { const [x, z, w, d] = s; return { low: 1, x, z, w, d, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }; }
    const X = s.p.map(a => a[0]), Z = s.p.map(a => a[1]);
    return { p: s.p, seg: s.seg, hop: s.hop, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) };
  });

export interface Places { spawn: Record<string, [number, number, number]>; people: { kind: 'guard' | 'friend'; name?: string; x: number; z: number; post: number; face: number }[] }

/** The roads a car can use. t: 0 road, 1 footway, 2 highway outside. */
export const roadLines = (campus: any): Pt[][] => campus.r.filter((q: any) => q.t == 0).map((q: any) => q.p); // any: generated JSON

/** Everything the simulation needs, from the JSON files. The town only gives the heights outside the campus. more: obstacles that do not come from the map, like the restaurants. */
/** The heights of the campus, as both sides use them. */
export const campusGround = (campus: any) => squareOf(campus).cut(levelArena(decodeGrid(campus.h))); // any: generated JSON
/** The trees that stand in the game. */
export const campusTrees = (campus: any): Pt[] => campus.t.filter(([x, z]: Pt) => !cleared(x, z)); // any: generated JSON

export const worldData = (campus: any, townHeights: any, solids: any, more: Solid[] = []) => // any: generated JSON, too large to type usefully
  ({ ground: campusGround(campus), around: decodeGrid(townHeights), graph: campus.g as GraphNode[], residences: campus.dm as Residence[], solids: [...decodeSolids(solids).filter(s => !(s.low && cleared(s.x!, s.z!)) && !oldEdge(s)), ...squareOf(campus).solids, ...arenaSolids(), ...benchSolids(), ...more, ...tableSolids()] });
