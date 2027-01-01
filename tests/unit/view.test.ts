import { describe, expect, it } from 'vitest';
import { NEAR, pickPitch, roomSight, stopsCamera, type Block } from '../../apps/client/src/render/view.ts';
import ensia from '../../places/sidi-abdellah/ensia/place.json';
import { layout } from '../../places/sidi-abdellah/ensia/layout.js';

const room = { w: 20, d: 20, h: 8, solids: [[0, 5, 6, 0.4, 8], [5, 0, 1, 1, 1]] as [number, number, number, number, number][] };

describe('the camera and the walls', () => {
  it('sees as far as asked in the open', () => expect(roomSight(room, [], 0, 2.2, -5, 0, 0, 1, 6)).toBe(6));
  it('stops in front of a wall, not in it', () => expect(roomSight(room, [], 0, 2.2, 0, 0, 0, 1, 9)).toBeCloseTo(4.5));
  it('looks over low furniture', () => expect(roomSight(room, [], 3, 2.2, 0, 1, 0, 0, 5)).toBe(5));
  it('stays inside the room and under its ceiling', () => {
    expect(roomSight(room, [], 8, 2.2, 0, 1, 0, 0, 9)).toBeCloseTo(1.7);
    expect(roomSight(room, [], 0, 2.2, -5, 0, 1, 0, 9)).toBeCloseTo(5.5);
  });
  it('stops at the wall above a door, where people walk under', () => {
    const top: Block = [0, 6, -5, 4, 4, 0.3], up = Math.SQRT1_2;
    expect(roomSight(room, [], 0, 2.2, -2, 0, up, -up, 6)).toBe(6);
    expect(roomSight(room, [top], 0, 2.2, -2, 0, up, -up, 6)).toBeLessThan(4.2);
  });
  it('looks from above when a wall is close behind, and takes the best when nothing is free', () => {
    expect(pickPitch(0.3, 4, () => 9)).toBe(0.3);
    expect(pickPitch(0.3, 4, p => p > 0.8 ? 5 : 1)).toBeGreaterThan(0.8);
    expect(pickPitch(0.3, 4, p => p < 0.5 ? 2 : 1)).toBe(0.3);
  });
  it('has corners of the picture that fit in the distance to a wall', () => expect(NEAR.room * Math.sqrt(1 + Math.tan(Math.PI / 6) ** 2 * (1 + (21 / 9) ** 2))).toBeLessThan(0.3));

  it('never leaves ENSIA or ends inside a wall, wherever one stands and looks', () => {
    const inside = ensia.room as unknown as typeof room, blocks: Block[] = [];
    layout((_c: string, x: number, y: number, z: number, w: number, h: number, d: number) => { const b = [x, y, z, w, h, d] as const; if (stopsCamera(b)) blocks.push(b); });
    let shortest = 9, stood = 0;
    const wrong: string[] = [];
    for (let x = -34; x <= 34; x += 1.7) for (let z = -39; z <= 39; z += 1.7) {
      if (inside.solids.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 0.6 && Math.abs(z - b) < d / 2 + 0.6)) continue;
      stood++;
      for (let yaw = 0; yaw < 6.28; yaw += 0.6) {
        const dir = (p: number) => [Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p)] as const;
        const see = (p: number) => roomSight(inside, blocks, x, 2.2, z, ...dir(p), 8.6), p = pickPitch(0.34, 3.4, see), far = see(p), [a, b, c] = dir(p);
        const at = [x + a * far, 2.2 + b * far, z + c * far];
        shortest = Math.min(shortest, far);
        if (Math.abs(at[0]) >= inside.w / 2 || Math.abs(at[2]) >= inside.d / 2 || at[1] >= inside.h) wrong.push(`out ${x} ${z} ${yaw}`);
        for (const [bx, bz, w, d, h] of inside.solids) if (Math.abs(at[0] - bx) < w / 2 + 0.1 && Math.abs(at[2] - bz) < d / 2 + 0.1 && at[1] < h + 0.1) wrong.push(`in ${x} ${z} ${yaw}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(stood).toBeGreaterThan(300);
    expect(shortest).toBeGreaterThan(0.3);
  }, 20000);
});
