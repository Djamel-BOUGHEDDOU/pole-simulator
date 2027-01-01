import { type Inside } from './rooms.ts';
import { BODY } from './walk.ts';

/** The way through a room, around its walls and desks. Everything from the middle of the room. Only a help on the screen: nobody is moved by it. */
export interface Point { x: number; z: number }
const CELL = 0.5, FAR = 0xffff, STRAIGHT = 5, SLANT = 7;
/** How far to look for a free place when the start or the end is among furniture. */
const LOOK = 6;

/** Everything about one room and one place to reach. Made once per place: walking there only reads it. */
export function wayTo(room: Inside, to: Point) {
  const nx = Math.ceil(room.w / CELL), nz = Math.ceil(room.d / CELL), shut = new Uint8Array(nx * nz), cost = new Uint16Array(nx * nz).fill(FAR);
  const mid = (i: number): Point => ({ x: (i % nx + 0.5) * CELL - room.w / 2, z: (Math.floor(i / nx) + 0.5) * CELL - room.d / 2 });
  const col = (x: number) => Math.floor((x + room.w / 2) / CELL), row = (z: number) => Math.floor((z + room.d / 2) / CELL);
  /** Cells whose middle lies between these lines. */
  const fill = (x0: number, x1: number, z0: number, z1: number) => {
    const a = Math.max(0, Math.ceil((x0 + room.w / 2) / CELL - 0.5)), b = Math.min(nx - 1, Math.floor((x1 + room.w / 2) / CELL - 0.5));
    for (let z = Math.max(0, Math.ceil((z0 + room.d / 2) / CELL - 0.5)); z <= Math.min(nz - 1, Math.floor((z1 + room.d / 2) / CELL - 0.5)); z++) for (let x = a; x <= b; x++) shut[z * nx + x] = 1;
  };
  for (const [x, z, w, d] of room.solids) fill(x - w / 2 - BODY, x + w / 2 + BODY, z - d / 2 - BODY, z + d / 2 + BODY);
  const W = room.w / 2, D = room.d / 2;
  fill(-W, BODY - W, -D, D); fill(W - BODY, W, -D, D); fill(-W, W, -D, BODY - D); fill(-W, W, D - BODY, D);
  const open = (x: number, z: number) => x >= 0 && z >= 0 && x < nx && z < nz && !shut[z * nx + x];
  /** The nearest cell that is free, and from where the place can be reached when `reached`. */
  const near = (p: Point, reached: boolean) => {
    const x = col(p.x), z = row(p.z), n = LOOK / CELL;
    let best = -1, far = Infinity;
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const d = a * a + b * b;
      if (d < far && open(x + a, z + b) && (!reached || cost[(z + b) * nx + x + a]! < FAR)) { far = d; best = (z + b) * nx + x + a; }
    }
    return best;
  };
  const around = (i: number, visit: (j: number, c: number) => void) => {
    const x = i % nx, z = (i - x) / nx;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      // never across the corner of a wall
      if ((a || b) && open(x + a, z + b) && open(x + a, z) && open(x, z + b)) visit((z + b) * nx + x + a, a && b ? SLANT : STRAIGHT);
    }
  };
  const goal = near(to, false);
  if (goal >= 0) {
    cost[goal] = 0;
    const rings: number[][] = [[goal]];
    for (let c = 0; c < rings.length; c++) for (const i of rings[c] ?? []) if (cost[i] == c) around(i, (j, more) => { const n = c + more; if (n < cost[j]!) { cost[j] = n; (rings[n] ??= []).push(j); } });
  }
  const clear = (a: Point, b: Point) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL / 2));
    for (let i = 1; i < n; i++) if (!open(col(a.x + (b.x - a.x) * i / n), row(a.z + (b.z - a.z) * i / n))) return false;
    return true;
  };
  return {
    /** Corners from here to the place, both included. null: no way. */
    from(at: Point): Point[] | null {
      let i = near(at, true);
      if (i < 0) return null;
      const cells = [mid(i)];
      while (i != goal) { let next = i; around(i, j => { if (cost[j]! < cost[next]!) next = j; }); if (next == i) return null; i = next; cells.push(mid(i)); }
      const path: Point[] = [{ x: at.x, z: at.z }];
      let k = 0, last = cells[0]!;
      if (Math.hypot(last.x - at.x, last.z - at.z) > CELL * 1.5) path.push(last);
      while (k < cells.length - 1) {
        const a = path[path.length - 1]!;
        let n = k + 1;
        for (let j = cells.length - 1; j > n; j--) if (clear(a, cells[j]!)) { n = j; break; }
        k = n; last = cells[n]!; path.push(last);
      }
      path.push({ x: to.x, z: to.z });
      return path;
    },
  };
}
export const lengthOf = (p: readonly Point[]) => p.reduce((s, a, i) => i ? s + Math.hypot(a.x - p[i - 1]!.x, a.z - p[i - 1]!.z) : 0, 0);
