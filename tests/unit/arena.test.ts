import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { campusGround, campusTrees, decodeGrid, worldData } from '../../packages/map/src/index.ts';
import { ARENA, BODY, STANDS, STEP, arenaSolids, createWorld, inArena, onFoot, ropes, sampleHeight, travel } from '../../packages/shared/src/index.ts';

const read = (n: string) => JSON.parse(readFileSync(new URL(`../../packages/map/data/${n}.json`, import.meta.url), 'utf8'));
const campus = read('campus'), w = createWorld(worldData(campus, read('town').h, read('solids')));
const round = (r: number, n = 48) => Array.from({ length: n }, (_, i) => ({ x: ARENA.x + Math.cos(i / n * Math.PI * 2) * r, z: ARENA.z + Math.sin(i / n * Math.PI * 2) * r }));

describe('the arena', () => {
  it('has a flat floor with nothing in the way', () => {
    for (const r of [0, 3, 6, 8.5]) for (const p of round(r)) { expect(w.height(p.x, p.z)).toBeCloseTo(ARENA.y, 2); const q = { ...p }; w.bump(q, BODY); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.01); }
  });
  it('does not move the road or anything else', () => {
    const before = decodeGrid(campus.h), after = campusGround(campus);
    for (const r of campus.r) for (const [x, z] of r.p) if (r.t == 0 && x > before.x && z > before.z && x < before.x + before.nx * 2 - 4 && z < before.z + before.nz * 2 - 4) expect(sampleHeight(after, x, z), `${x} ${z}`).toBeCloseTo(sampleHeight(before, x, z), 2);
    let changed = 0;
    for (let i = 0; i < before.v.length; i++) if (before.v[i] != after.v[i] && before.z + Math.floor(i / before.nx) * before.c < -130) changed++; // further south is the square, which has its own test
    expect(changed).toBeLessThan(260);
    expect(campus.t.length - campusTrees(campus).length).toBeLessThan(8);
  });
  it('is entered through the gate, from the road', () => {
    const b = onFoot({ x: ARENA.gate.x, z: -171.5, ry: 0, sp: 0, jh: 0, vy: 0 });
    for (let i = 0; i < 1.5 / STEP; i++) travel(w, b, { a: 0, l: 1, j: false });
    expect(inArena(b), `${b.x} ${b.z}`).toBe(true);
  });
  it('holds whoever is pushed over the edge', () => { const p = { x: ARENA.x + 14, z: ARENA.z + 3 }; ropes(p); expect(inArena(p)).toBe(true); const q = { x: ARENA.x + 2, z: ARENA.z }; ropes(q); expect(q.x).toBe(ARENA.x + 2); });
  it('has stands that one climbs with jumps, outside the ring', () => {
    for (const a of STANDS.at) {
      const at = (r: number) => ({ x: ARENA.x + Math.cos(a) * r, z: ARENA.z + Math.sin(a) * r }), b = onFoot({ ...at(8), ry: 0, sp: 0, jh: 0, vy: 0 });
      let top = 0;
      for (let i = 0; i < 7 / STEP; i++) { travel(w, b, { a: Math.atan2(Math.cos(a), Math.sin(a)), l: 0.15, j: i % 20 == 0 }); if (!b.vy) top = Math.max(top, b.jh); }
      expect(top, `stand ${a}: ${b.x} ${b.z}`).toBeGreaterThan(1.8);
      expect(inArena(b)).toBe(false);
    }
    expect(arenaSolids(), 'the board of the week is one of them').toHaveLength(16);
  });
});
