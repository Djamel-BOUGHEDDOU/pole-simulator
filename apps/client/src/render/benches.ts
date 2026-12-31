import { BENCH } from '@pole/shared';

/** The drawing tools of the game. any: Three.js r128 has no types. */
interface Tools { part: any; merge: any; box: any; cyl: any }

const WOOD = ['#8a4530', '#9c5233', '#a85c36'], METAL = '#6f7376', THICK = 0.1, WIDE = 0.17;
/** The metal frame from the side, [forward, up]: top of the back, down, along the ground, back up to the seat, and forward under it. */
const FRAME = [[-0.6, 1.5], [-0.47, 0.06], [0.46, 0.06], [-0.2, 0.48], [0.42, 0.48]] as const;
const LEAN = -0.09;

/** One bench of wooden slats on two bent metal frames. The front is +z, the seat is as high as the knees of a sitting person. */
export function parkBench({ part, merge, box, cyl }: Tools) {
  const L = [];
  for (const x of [-1, 1].map(e => e * (BENCH.w / 2 - 0.35))) {
    for (let i = 1; i < FRAME.length; i++) {
      const [z0, y0] = FRAME[i - 1], [z1, y1] = FRAME[i];
      L.push(part(box(WIDE, THICK, Math.hypot(z1 - z0, y1 - y0)), METAL, x, (y0 + y1) / 2, (z0 + z1) / 2, 1, 1, 1, -Math.atan2(y1 - y0, z1 - z0)));
      if (i < FRAME.length - 1) L.push(part(cyl(THICK / 2, THICK / 2, WIDE, 10), METAL, x, y1, z1, 1, 1, 1, 0, Math.PI / 2)); // a round corner
    }
  }
  for (let i = 0; i < 3; i++) L.push(part(box(BENCH.w, 0.07, 0.22), WOOD[i], 0, 0.55, -0.16 + i * 0.245));
  // the back: wood, metal, wood
  [WOOD[2], METAL, WOOD[0]].forEach((c, i) => L.push(part(box(i == 1 ? BENCH.w - 0.5 : BENCH.w, 0.23, 0.07), c, 0, 0.9 + i * 0.25, -0.46 - i * 0.0225, 1, 1, 1, LEAN)));
  return merge(L);
}
