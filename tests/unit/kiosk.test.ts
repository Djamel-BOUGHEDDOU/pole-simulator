import { expect, it } from 'vitest';
import { doors, world as w } from '../../apps/server/src/world.ts';
import { ACT, BODY, EATING, EAT_EVERY, EAT_TIME, atKiosk, kioskAt, kioskOpen } from '../../packages/shared/src/index.ts';
import { SNACKS } from '../../packages/content/src/index.ts';

const k = kioskAt(doors), at = (front: number, side: number) => ({ x: k.x + Math.sin(k.ry) * front + Math.cos(k.ry) * side, z: k.z + Math.cos(k.ry) * front - Math.sin(k.ry) * side });

it('the kiosk stands where the map has its walls', () => {
  expect(w.near(k.x, k.z).some(o => o.low && Math.hypot(o.x! - k.x, o.z! - k.z) < 0.01)).toBe(true);
});
it('people buy at the counter, not from behind and not from far', () => {
  for (const side of [-1.5, 0, 1.5]) {
    const b = at(2.8, side), c = { ...b };
    w.bump(c, BODY);
    expect(Math.hypot(b.x - c.x, b.z - c.z)).toBeLessThan(0.05); // there is room to stand
    expect(atKiosk(k, b)).toBe(true);
  }
  expect(atKiosk(k, at(-2.6, 0), 0.6)).toBe(false);
  expect(atKiosk(k, at(7, 0), 0.6)).toBe(false);
});
it('the kiosk is open by day and closed at night', () => {
  for (const h of [7, 8, 12, 20.99]) expect(kioskOpen(h * 60)).toBe(true);
  for (const h of [0, 3, 6.99, 21, 23.9]) expect(kioskOpen(h * 60)).toBe(false);
});
it('every snack can be seen in the hands, and is finished before the next one', () => {
  const acts = SNACKS.map(s => EATING[s.id]);
  expect(new Set(acts).size).toBe(SNACKS.length);
  for (const a of acts) expect(Object.values(ACT)).toContain(a);
  for (const s of SNACKS) { expect(s.price).toBeGreaterThan(0); expect(s.health).toBeGreaterThan(0); expect(s.hearts).toBeGreaterThan(0); }
  expect(EAT_EVERY).toBeGreaterThanOrEqual(EAT_TIME);
});
