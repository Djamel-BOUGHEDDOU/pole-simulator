import { expect, test } from 'vitest';
import { GAMES } from '../../apps/server/src/systems/games.ts';
import { restaurants } from '../../apps/server/src/world.ts';
import { COURSES } from '../../packages/content/src/index.ts';
import { TABLES, TABLE_GAMES, along, groundOf, inP, measure, offered, seeded } from '../../packages/shared/src/index.ts';

test('every game of the list is there, and computers play it to the end', () => {
  expect(offered(GAMES)).toEqual([...TABLE_GAMES]);
  for (const id of TABLE_GAMES) {
    const g = GAMES[id]!, r = seeded(9);
    for (const n of new Set([g.min, g.usual, g.max])) {
      const s = g.start(n, r);
      let i = 0;
      for (; !g.over(s) && i < 20000; i++) {
        const seat = g.turns(s)[0];
        if (seat == null) { g.next!(s, r); continue; }
        expect(g.play(s, seat, g.parse(JSON.parse(JSON.stringify(g.bot(s, seat, r))))!, r), `${id} ${n}`).toBe(true);
      }
      expect(g.over(s), `${id} with ${n}`).toHaveLength(n);
    }
  }
}, 30000);

test('no restaurant stands on a table or on a race', () => {
  for (const r of restaurants) {
    const ground = groundOf(r);
    for (const t of TABLES) expect(inP(ground, t.x, t.z), `table in ${r.key}`).toBe(false);
    for (const c of COURSES) { const t = measure(c); for (let s = 0; s < t.length; s += 1) { const p = along(t, s); expect(inP(ground, p.x, p.z), `${c.id} through ${r.key}`).toBe(false); } }
  }
});
