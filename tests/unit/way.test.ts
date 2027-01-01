import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BODY, lengthOf, openDoors, wayTo, type Inside, type Point } from '../../packages/shared/src/index.ts';
import { STUDY_ROOMS } from '../../packages/content/src/index.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../places/sidi-abdellah/ensia/${f}`, import.meta.url), 'utf8'));
const room: Inside = read('place.json').room, seats: number[][] = read('seats.json').seats;
const inside = (p: Point, r: number) => room.solids.some(([x, z, w, d]) => Math.abs(p.x - x) < w / 2 + r && Math.abs(p.z - z) < d / 2 + r);

it('leads from the door of ENSIA to every seat of the classes, through no wall', () => {
  const entrance = { x: 0, z: 37.5 };
  for (const r of Object.values(STUDY_ROOMS)) {
    const own = seats.filter(([x, z]) => x! > r.x[0] && x! < r.x[1] && z! > r.z[0] && z! < r.z[1]);
    expect(own.length).toBeGreaterThan(5);
    for (const s of own) {
      const to = { x: s[4]!, z: s[5]! }, path = wayTo(openDoors(room), to).from(entrance)!;
      expect(path, `${r.name} ${to.x} ${to.z}`).not.toBeNull();
      expect(path[0]).toEqual(entrance); expect(path.at(-1)).toEqual(to);
      expect(lengthOf(path)).toBeLessThan(90);
      for (let i = 1; i < path.length - 1; i++) for (let k = 0; k <= 1; k += 0.05) {
        const a = path[i - 1]!, b = path[i]!;
        expect(inside({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, BODY * 0.5), `${r.name}: ${JSON.stringify([a, b])}`).toBe(false);
      }
    }
  }
});

it('starts among furniture too, and says when there is no way', () => {
  const small: Inside = { w: 20, d: 20, h: 4, solids: [[0, 0, 4, 4, 1]] };
  expect(wayTo(small, { x: 0, z: 8 }).from({ x: 0, z: 1 })).not.toBeNull();
  expect(wayTo({ ...small, solids: [[0, 0, 20, 1, 4]] }, { x: 0, z: 8 }).from({ x: 0, z: -8 })).toBeNull();
});
