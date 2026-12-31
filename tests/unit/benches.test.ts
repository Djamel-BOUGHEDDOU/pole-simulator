import { expect, it } from 'vitest';
import { world as w } from '../../apps/server/src/world.ts';
import { BENCH, BENCHES, BODY, BENCH_SPOTS, BENCH_REACH, CIRCLE, CURVES, GARDENS, STEP, beforeBench, freeSpot, inP, walk } from '../../packages/shared/src/index.ts';

const WOODEN = BENCH_SPOTS.slice(0, BENCHES.length * 3), CURVED = BENCH_SPOTS.slice(WOODEN.length);

it('the benches stand in straight rows on flat, free ground, clear of the circle', () => {
  for (const a of BENCHES) for (const b of BENCHES) if (a != b) expect(a.z == b.z ? Math.abs(a.x - b.x) - BENCH.w : Math.abs(a.z - b.z) - BENCH.d).toBeGreaterThan(2.5); // room to walk between them
  for (const c of WOODEN) {
    expect(Math.abs(w.height(c.x, c.z) - w.height(BENCH_SPOTS[0].x, BENCH_SPOTS[0].z))).toBeLessThan(0.05);
    expect(w.near(c.x, c.z).filter(o => o.x0 < c.x + 0.5 && o.x1 > c.x - 0.5 && o.z0 < c.z + 0.5 && o.z1 > c.z - 0.5).length).toBe(1); // itself
    expect(Math.hypot(c.x - CIRCLE.x, c.z - CIRCLE.z)).toBeGreaterThan(CIRCLE.r + 4.5); // whoever gives up a seat there stands up to 3.4 outside
  }
  // the palm trees are between z -79 and -65: every bench is outside and looks at them
  for (const b of BENCHES) { expect(b.z < -79 || b.z > -65).toBe(true); expect(Math.sign(Math.cos(b.ry))).toBe(Math.sign(-72 - b.z)); }
});
it('eight people sit on each curved bench, on the stone, and look into their garden', () => {
  const each = CURVED.length / (GARDENS.length * CURVES.length);
  expect(each).toBe(8);
  CURVED.forEach((c, i) => {
    const [x, z] = GARDENS[Math.floor(i / each / CURVES.length)], dx = x / 2 - c.x, dz = z / 2 - c.z;
    expect((dx * Math.sin(c.ry) + dz * Math.cos(c.ry)) / Math.hypot(dx, dz)).toBeGreaterThan(0.6);
    expect(w.near(c.x, c.z).some(o => 'p' in o && inP(o.p!, c.x, c.z))).toBe(true); // the stone in solids.json is the one people sit on
    expect(Math.abs(w.height(c.x, c.z) - w.height(WOODEN[0].x, WOODEN[0].z))).toBeLessThan(0.05);
    if (i % each) expect(Math.hypot(c.x - CURVED[i - 1].x, c.z - CURVED[i - 1].z)).toBeGreaterThan(1.3);
  });
});
it('whoever gets up stands free in front of the bench, and can sit again', () => BENCH_SPOTS.forEach((c, i) => {
  const s = beforeBench(c), b = { ...s };
  w.bump(b, BODY);
  expect(Math.hypot(b.x - s.x, b.z - s.z)).toBeLessThan(0.01);
  expect(freeSpot(b, [])).toBe(i);
}));
it('one person for each bench, only from near', () => {
  const b = beforeBench(BENCH_SPOTS[2]);
  expect(freeSpot(b, [2])).not.toBe(2);
  expect(freeSpot(b, BENCH_SPOTS.keys())).toBe(-1);
  expect(freeSpot({ x: BENCH_SPOTS[0].x - BENCH_REACH - 0.1, z: BENCH_SPOTS[0].z }, [])).toBe(-1);
});
it('nobody walks through a bench', () => {
  const c = BENCH_SPOTS[0], b = { x: c.x, z: c.z + 3, ry: 0, sp: 0, jh: 0, vy: 0 };
  for (const s of BENCHES) { const q = { x: s.x + BENCH.w / 2 - 0.3, z: s.z }; w.bump(q, BODY); expect(Math.abs(q.x - s.x) > BENCH.w / 2 || Math.abs(q.z - s.z) > BENCH.d / 2).toBe(true); }
  for (let t = 0; t < 1; t += STEP) { walk(w, b, { a: Math.PI, l: 1, j: false }); expect(Math.max(Math.abs(b.x - c.x), Math.abs(b.z - c.z))).toBeGreaterThan(0.9); }
});
