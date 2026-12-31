import { describe, expect, it } from 'vitest';
import doors from '../../packages/map/data/doors.json';
import { BODY, EMPTY as INDOOR, furnish, onMap, roomAt, roomCentre, throughDoor, walk } from '../../packages/shared/src/index.ts';
import { world } from '../../apps/server/src/world.ts';

describe('rooms behind the doors', () => {
  it('every building has one, in and out again at the same door', () => {
    expect(doors.length).toBe(25);
    doors.forEach((d, i) => {
      const to = throughDoor(doors, d.x, d.z)!;
      expect(doors[to.room].name).toBe(d.name);
      expect(roomAt(to.x, to.z)).toBe(to.room);
      const back = throughDoor(doors, to.x, to.z)!;
      expect(back).toMatchObject({ x: doors[to.room].x, z: doors[to.room].z, room: -1 });
      expect(onMap(doors, roomCentre(i))).toBe(d);
    });
  });
  it('no door from anywhere else, and none in the middle of a room', () => {
    expect(throughDoor(doors, 0, -60)).toBeNull();
    const m = roomCentre(3);
    expect(throughDoor(doors, m.x, m.z)).toBeNull();
    expect(throughDoor(doors, roomCentre(90).x, m.z + INDOOR.d / 2)).toBeNull();
  });
  it('a place with its own room: its size and furniture count, mistakes are said', () => {
    const room = { w: 10, d: 30, h: 5, solids: [[0, 0, 4, 1, 1]] as [number, number, number, number, number][] }, own = furnish(doors, [{ name: 'Test', doors: ['cyber'], builders: [], room }]);
    const i = own.findIndex(d => d.key == 'cyber'), to = throughDoor(own, own[i].x, own[i].z)!;
    expect(to.z).toBeCloseTo(roomCentre(i).z + 15 - 2.6);
    expect(() => furnish(doors, [{ name: 'Test', doors: ['moon'], builders: [] }])).toThrow(/no door/);
    expect(() => furnish(doors, [{ name: 'Test', doors: ['cyber'], builders: [], room: { ...room, w: 500 } }])).toThrow(/wide/);
    expect(() => furnish(doors, [{ name: 'Test', doors: ['cyber'], builders: [], room: { ...room, solids: [[0, 13, 2, 1, 1]] } }])).toThrow(/front of the door/);
  });
  it('nobody walks out through a wall or into the desk', () => {
    const m = roomCentre(5), c = { x: m.x, z: m.z + 6, ry: 0, sp: 0, jh: 0, vy: 0 };
    for (let n = 0; n < 4000; n++) {
      walk(world, c, { a: Math.sin(n / 37) * 9, l: 1, j: n % 50 == 0 });
      expect(Math.abs(c.x - m.x)).toBeLessThanOrEqual(INDOOR.w / 2 - BODY + 1e-9);
      expect(Math.abs(c.z - m.z)).toBeLessThanOrEqual(INDOOR.d / 2 - BODY + 1e-9);
      expect(Math.abs(c.x - m.x) < 3 && Math.abs(c.z - m.z + 5.5) < 0.7).toBe(false);
    }
  });
});
