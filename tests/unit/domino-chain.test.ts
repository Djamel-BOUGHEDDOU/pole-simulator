import { expect, it } from 'vitest';
import { layChain } from '../../apps/client/src/ui/tables/domino-chain.ts';
import { GAMES, halves, seeded } from '../../packages/shared/src/index.ts';

it('every chain fits its rectangle, no tile covers another, and halves that touch are the same', () => {
  const r = seeded(12), g = GAMES.domino!; let longest = 0, smallest = 99;
  for (let k = 0; k < 60; k++) for (const [w, h] of [[340, 300], [340, 170], [500, 420]]) {
    const s = g.start(2 + (k % 3), r);
    while (!s.result) {
      g.play(s, s.turn, g.bot(s, s.turn, r), r);
      const { u, tiles } = layChain(s.chain, s.before, w, h);
      longest = Math.max(longest, tiles.length); if (h == 300) smallest = Math.min(smallest, u);
      const bad = tiles.filter((t, i) => {
        if (t.x - t.w / 2 < -0.01 || t.x + t.w / 2 > w + 0.01 || t.y - t.h / 2 < -0.01 || t.y + t.h / 2 > h + 0.01) return true;
        const [a, b] = halves(s.chain[i]);
        if (![`${a}${b}`, `${b}${a}`].includes(`${t.a}${t.b}`)) return true;
        const n = tiles[i + 1];
        if (n) { // the middles of the two halves that touch are one half apart, or a double stands across
          const ends = (q: typeof t) => (q.w > q.h ? [[q.x - u / 2, q.y, q.a], [q.x + u / 2, q.y, q.b]] : [[q.x, q.y - u / 2, q.a], [q.x, q.y + u / 2, q.b]]);
          if (!ends(t).some(([x, y, p]) => ends(n).some(([X, Y, P]) => p == P && Math.hypot(x - X, y - Y) < u * 1.2))) return true;
        }
        return tiles.some((o, j) => j > i && Math.abs(o.x - t.x) < (o.w + t.w) / 2 - 0.1 && Math.abs(o.y - t.y) < (o.h + t.h) / 2 - 0.1);
      });
      expect(bad).toEqual([]);
    }
  }
  expect(longest).toBeGreaterThan(22);
  expect(smallest).toBeGreaterThan(13); // half a tile in pixels on a phone: the dots can still be counted
});
