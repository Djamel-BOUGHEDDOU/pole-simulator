import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { campusGround, squareOf, worldData } from '../../packages/map/src/index.ts';
import { STEP, createWorld, edge, onFoot, sampleHeight, travel, type Pt } from '../../packages/shared/src/index.ts';

const read = (n: string) => JSON.parse(readFileSync(new URL(`../../packages/map/data/${n}.json`, import.meta.url), 'utf8'));
const campus = read('campus'), s = squareOf(campus), g = campusGround(campus), w = createWorld(worldData(campus, read('town').h, read('solids')));
const MID = [-14, -72.5], out = ([x, z]: Pt, d: number): Pt => { const l = Math.hypot(x - MID[0], z - MID[1]); return [x + (x - MID[0]) / l * d, z + (z - MID[1]) / l * d]; };
const stairs = campus.es.map((i: number) => campus.s[i]) as number[][];
const byStairs = ([x, z]: Pt) => stairs.some(([a, b, , c, d, , wide]) => edge([[a, b], [c, d]], x, z).d < wide / 2 + 9);
const go = (x: number, z: number, X: number, Z: number, seconds: number) => { const b = onFoot({ x, z, ry: 0, sp: 0, jh: 0, vy: 0 }); for (let i = 0; i < seconds / STEP; i++) { if (Math.hypot(X - b.x, Z - b.z) < 0.8) break; travel(w, b, { a: Math.atan2(X - b.x, Z - b.z), l: 0.6, j: false }); } return b; };

describe('the square', () => {
  it('leaves the pavement of the ring road free', () => {
    const ring = (campus.r as { t: number; p: Pt[] }[]).filter(q => q.t == 0 && q.p.length > 40).map(q => q.p);
    for (const [x, z] of s.edge) for (const p of ring) for (let i = 1; i < p.length; i++) expect(edge([p[i - 1], p[i]], x, z).d).toBeGreaterThan(4);
  });
  it('is flat up to its edge, and the ground outside stays under it', () => {
    for (const p of s.edge) {
      if (byStairs(p)) continue;
      expect(w.height(...out(p, -0.2))).toBeCloseTo(s.top);
      expect(w.height(...out(p, 0.3)), `${p}`).toBeLessThan(s.top - 1);
    }
  });
  it('lets no earth come out of its wall', () => {
    for (const p of s.edge) if (!byStairs(p)) expect(sampleHeight(g, ...out(p, 0.1)) - sampleHeight(g, ...out(p, 3)), `${p}`).toBeLessThan(0.6);
  });
  it('is closed: nobody gets in or out through the wall', () => {
    s.edge.forEach((p, k) => {
      if (k % 4 || byStairs(p)) return;
      const a = go(...out(p, 2), ...out(p, -4), 2), b = go(...out(p, -2), ...out(p, 4), 2);
      expect(s.holds(a.x, a.z), `in at ${p}`).toBe(false);
      expect(s.holds(b.x, b.z), `out at ${p}`).toBe(true);
    });
  });
  it('can be reached by all of its stairs, up and down, with the feet on the steps', () => {
    for (const [x0, z0, y0, x1, z1, y1] of stairs) {
      const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, low: Pt = [x0 - ux * 2, z0 - uz * 2], high: Pt = [x1 + ux * 1.5, z1 + uz * 1.5];
      const up = go(...low, ...high, 6), down = go(...high, ...low, 6);
      expect(Math.hypot(up.x - high[0], up.z - high[1]), `up ${x0} ${z0}`).toBeLessThan(1);
      expect(Math.hypot(down.x - low[0], down.z - low[1]), `down ${x0} ${z0}`).toBeLessThan(1);
      expect(w.height((x0 + x1) / 2, (z0 + z1) / 2) - (y0 + y1) / 2, `steps ${x0} ${z0}`).toBeLessThan(0.5);
    }
  });
});
