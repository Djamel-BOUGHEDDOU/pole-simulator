import { expect, test, vi } from 'vitest';
import { LOAD_WITHIN, RELEASE_BEYOND, createZones, type Zone } from '../../apps/client/src/render/zones.ts';

/** Just enough of Three.js to count what is held. */
function stage() {
  const held = new Set<object>(), thing = () => { const o = { dispose: () => { held.delete(o); } }; held.add(o); return o; };
  class Group { children: any[] = []; parent: any = null; position = { set() {} }; add(o: any) { this.children.push(o); o.parent = this; } remove(o: any) { this.children = this.children.filter(c => c != o); o.parent = null; } traverse(f: (o: any) => void) { f(this); for (const c of this.children) c.traverse ? c.traverse(f) : f(c); } }
  const scene = new Group(), draw = ({ group }: any) => group.add({ geometry: thing(), material: { ...thing(), map: { isTexture: true, ...thing() } } });
  // a material and its picture are copies here, so hand their dispose on
  return { held, scene, draw, T: { Group } };
}
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const make = (zones: Zone[], s = stage()) => ({ s, z: createZones({ T: s.T, scene: s.scene, height: () => 0, tools: {} }, zones) });

test('comes when you are near, goes when you are far, and not in between', async () => {
  const s = stage(), { z } = make([{ name: 'a', x: 0, z: 0, load: async () => s.draw }], s), at = async (x: number) => { z.step(1, { x, z: 0 }); await settle(); return z.here.length; };
  expect(await at(LOAD_WITHIN + 5)).toBe(0);
  expect(await at(LOAD_WITHIN - 5)).toBe(1);
  expect(await at(RELEASE_BEYOND - 5)).toBe(1);
  expect(await at(RELEASE_BEYOND + 5)).toBe(0);
  expect(await at(RELEASE_BEYOND - 5)).toBe(0);
});
test('twenty visits leave nothing behind', async () => {
  const s = stage(), { z } = make([{ name: 'a', x: 0, z: 0, load: async () => s.draw }], s);
  for (let i = 0; i < 20; i++) { z.step(1, { x: 0, z: 0 }); await settle(); expect(z.here).toEqual(['a']); z.step(1, { x: 500, z: 0 }); expect(s.scene.children.length).toBe(0); }
  expect(s.held.size).toBe(0);
});
test('the nearest first, one at a time', async () => {
  const order: string[] = [], zone = (name: string, x: number): Zone => ({ name, x, z: 0, load: async () => { order.push(name); return () => {}; } });
  const { z } = make([zone('far', 50), zone('near', 10), zone('middle', 30)]);
  z.step(1, { x: 0, z: 0 });
  expect(order).toEqual(['near']);
  for (let i = 0; i < 4; i++) { await settle(); z.step(1, { x: 0, z: 0 }); }
  expect(order).toEqual(['near', 'middle', 'far']);
});
test('left before it arrived: it is not built', async () => {
  let arrive!: (d: () => void) => void;
  const draw = vi.fn(), { z } = make([{ name: 'a', x: 0, z: 0, load: () => new Promise(r => { arrive = r; }) }]);
  z.step(1, { x: 0, z: 0 }); z.step(1, { x: 500, z: 0 }); arrive(draw); await settle();
  expect(draw).not.toHaveBeenCalled();
});
test('a broken detail does not stop the game, and is tried again later', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {}), load = vi.fn(async () => { throw new Error('no network'); }), { z } = make([{ name: 'a', x: 0, z: 0, load }]);
  for (let i = 0; i < 20; i++) { z.step(1, { x: 0, z: 0 }); await settle(); }
  expect(load).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 80; i++) { z.step(1, { x: 0, z: 0 }); await settle(); }
  expect(load).toHaveBeenCalledTimes(2);
  quiet.mockRestore();
});
