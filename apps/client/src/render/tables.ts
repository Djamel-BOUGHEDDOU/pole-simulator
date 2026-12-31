import { STOOLS, TABLE } from '@pole/shared';

/** The drawing tools of the game. any: Three.js r128 has no types. */
interface Tools { part: any; merge: any; cyl: any }
const STONE = '#cfc6b4', EDGE = '#a89d88', TOP = '#1f7d5a', WOOD = '#9c5233';

/** A round stone table with a green top, and stools around it. Seats are as high as the benches: people sit the same way. */
export function stoneTable({ part, merge, cyl }: Tools) {
  const L = [
    part(cyl(0.62, 0.74, 0.1, 18), EDGE, 0, 0.05, 0), part(cyl(0.26, 0.4, 0.85, 14), STONE, 0, 0.5, 0),
    part(cyl(TABLE.r, TABLE.r - 0.08, 0.13, 30), STONE, 0, 0.98, 0), part(cyl(TABLE.r - 0.2, TABLE.r - 0.2, 0.02, 30), TOP, 0, 1.055, 0),
  ];
  for (let i = 0; i < STOOLS; i++) {
    const a = (i / STOOLS) * Math.PI * 2, x = Math.sin(a) * TABLE.ring, z = Math.cos(a) * TABLE.ring;
    L.push(part(cyl(0.2, 0.27, 0.48, 10), STONE, x, 0.24, z), part(cyl(0.38, 0.36, 0.1, 16), WOOD, x, 0.53, z));
  }
  return merge(L);
}
