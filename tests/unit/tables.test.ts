import { describe, expect, it, test } from 'vitest';
import { WOLF_BOTS } from '../../packages/content/src/index.ts';
import { world as w, doors, places } from '../../apps/server/src/world.ts';
import { BENCH_SPOTS, BODY, CIRCLE, DOMINO_GOAL, STEP, STOOLS, TABLE, TABLES, bikeStands, createTables, domino, edge, halves, inP, kioskAt, offered, parseTable, pipsOf, seeded, stoolAt, stoolOf, tableGames, tableNear, walk, type DominoView, type Rand, type TableGameId } from '../../packages/shared/src/index.ts';

const GAMES = tableGames([domino]), OFFERED = offered(GAMES);
const all = (n: number) => Array.from({ length: n }, (_, i) => i);
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

describe('the tables on the campus', () => {
  const solid = (x: number, z: number, not: number) => Math.min(...[-8, 0, 8].flatMap(i => [-8, 0, 8].flatMap(j => w.near(x + i, z + j))).filter(o => !(inP(o.p ?? [[0, 0], [0, 0], [0, 0]], TABLES[not].x, TABLES[not].z)))
    .map(o => (o.low ? Math.hypot(Math.max(0, Math.abs(x - o.x!) - o.w! / 2), Math.max(0, Math.abs(z - o.z!) - o.d! / 2)) : inP(o.p!, x, z) ? 0 : edge(o.p!, x, z).d)), 99);
  const toPath = (x: number, z: number) => Math.min(...w.graph.flatMap(([ax, az, to]) => to.map(j => {
    const [bx, bz] = w.graph[j], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(ax + dx * t - x, az + dz * t - z);
  })));
  TABLES.forEach(({ x, z }, k) => it(`table ${k} stands on flat, free ground, away from everything else`, () => {
    for (let i = 0; i < 16; i++) { const a = (i / 8) * Math.PI, h = w.height(x + Math.sin(a) * TABLE.out, z + Math.cos(a) * TABLE.out); expect(Math.abs(h - w.height(x, z))).toBeLessThan(0.06); }
    expect(solid(x, z, k)).toBeGreaterThan(TABLE.out + BODY); // room to walk round it
    expect(toPath(x, z)).toBeGreaterThan(TABLE.around + 1.6); // the students stay within one unit of their paths
    for (const b of BENCH_SPOTS) expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThan(TABLE.out + 1.5);
    expect(Math.hypot(CIRCLE.x - x, CIRCLE.z - z)).toBeGreaterThan(CIRCLE.join + TABLE.join - 0.1); // never two buttons at once
    for (const [sx, sz] of [...Object.values(places.spawn), ...places.people.map(p => [p.x, p.z]), ...bikeStands(doors).map(p => [p.x, p.z]), [kioskAt(doors).x, kioskAt(doors).z]]) expect(Math.hypot(sx - x, sz - z)).toBeGreaterThan(10);
    TABLES.forEach((o, j) => { if (j != k) expect(Math.hypot(o.x - x, o.z - z)).toBeGreaterThan(2 * TABLE.around + 2.5); });
  }));
  it('nobody walks through one, and whoever gets up stands free and near', () => {
    for (const k of TABLES.keys()) for (const i of all(STOOLS)) {
      const s = stoolAt(k, i, TABLE.out), b = { ...s, sp: 0, jh: 0, vy: 0 };
      w.bump(b, BODY);
      expect(Math.hypot(b.x - s.x, b.z - s.z)).toBeLessThan(0.01);
      expect(tableNear(b)).toBe(k);
      for (let t = 0; t < 1.5; t += STEP) { walk(w, b, { a: s.ry, l: 1, j: t > 0.3 && t < 0.4 }); expect(Math.hypot(b.x - TABLES[k].x, b.z - TABLES[k].z)).toBeGreaterThan(TABLE.around); }
    }
  });
  it('every number of people finds different stools', () => { for (let n = 2; n <= STOOLS; n++) expect(new Set(all(n).map(i => stoolOf(i, n))).size).toBe(n); });
});

/** A whole match with only computer players. */
function match(id: TableGameId, n: number, r: Rand, each?: (s: any) => void) { // any: the state belongs to the game
  const g = GAMES[id]!, s = g.start(n, r);
  let moves = 0;
  while (!g.over(s) && moves++ < 5000) {
    each?.(s);
    if (g.pause?.(s)) { expect(g.turns(s)).toEqual([]); g.next!(s, r); continue; }
    const seat = g.turns(s)[0];
    expect(g.play(s, seat, g.bot(s, seat, r), r)).toBe(true);
  }
  return { s, places: g.over(s), moves };
}
test.each(OFFERED)('%s: every number of players plays to the end, and the state is plain JSON', id => {
  const g = GAMES[id]!, r = seeded(5);
  expect(g.id).toBe(id);
  expect(g.min <= g.usual && g.usual <= g.max && g.max <= STOOLS).toBe(true);
  for (let n = g.min; n <= g.max; n++) for (let k = 0; k < 25; k++) {
    const { s, places } = match(id, n, r);
    expect(places).toHaveLength(n); expect(Math.min(...places!)).toBe(1); expect(copy(s)).toEqual(s);
  }
}, 60000);
test.each(OFFERED)('%s: rubbish from the network is no move', id => {
  for (const m of [null, undefined, 0, 'x', [], {}, [[]], ['play'], ['play', 1e9, 0], ['play', -1, 0], [null, null], { play: 1 }, ['draw', 1], NaN, 'x'.repeat(9999)]) expect(() => GAMES[id]!.parse(m)).not.toThrow();
});

describe('domino', () => {
  it('deals the double six and begins with the highest double', () => {
    const r = seeded(1);
    for (const n of [2, 3, 4]) for (let k = 0; k < 50; k++) {
      const s = copy(domino.start(n, r)) as any, tiles = [...s.hands.flat(), ...s.pile];
      expect(new Set(tiles).size).toBe(28); expect(s.hands.every((h: number[]) => h.length == 7)).toBe(true);
      const doubles = s.hands.flat().filter((t: number) => t % 11 == 0), v = domino.view(s, s.turn) as DominoView;
      expect(v.can).toHaveLength(1);
      if (doubles.length) expect(v.can[0].tile).toBe(Math.max(...doubles));
      const other = s.hands[s.turn].find((t: number) => t != v.can[0].tile)!;
      expect(domino.play(s, s.turn, ['play', other, 1], r)).toBe(false);
    }
  });
  it('the chain always fits, no tile is lost, and points are the tiles of the others', () => {
    const r = seeded(2); let out = 0, blocked = 0;
    for (const n of [2, 3, 4]) for (let k = 0; k < 15; k++) {
      let before = Array(n).fill(0);
      match('domino', n, r, s => {
        expect(s.chain.length + s.pile.length + s.hands.flat().length).toBe(28);
        for (let i = 1; i < s.chain.length; i++) expect(halves(s.chain[i - 1])[1]).toBe(halves(s.chain[i])[0]);
        if (s.result) {
          const q = s.result, sum = q.hands.map(pipsOf);
          q.kind == 'out' ? out++ : blocked++;
          if (q.winner >= 0) { expect(sum[q.winner]).toBe(Math.min(...sum)); expect(s.scores[q.winner] - before[q.winner]).toBe(q.points); expect(q.points).toBe(sum.reduce((a: number, b: number) => a + b) - sum[q.winner]); } else expect(s.scores).toEqual(before);
          before = [...s.scores];
        }
      });
    }
    expect(out).toBeGreaterThan(40); expect(blocked).toBeGreaterThan(8);
  });
  it('every wrong or late move is refused and changes nothing', () => {
    const r = seeded(3); let refused = 0, allowed = 0;
    for (const n of [2, 3, 4]) for (let k = 0; k < 5; k++) match('domino', n, r, s => {
      const was = copy(s), v = domino.view(s, s.turn) as DominoView;
      for (let seat = -1; seat <= n; seat++) for (const m of [['draw'], ['pass'], ...all(67).flatMap(t => [['play', t, 0], ['play', t, 1]])]) {
        const move = domino.parse(m);
        if (!move) continue;
        const c = move[0] == 'play' && v.can.find(c => c.tile == move[1]);
        if (seat == s.turn && !s.result && (move[0] == 'play' ? c && c.sides & (move[2] ? 2 : 1) : v.must == move[0])) continue; // allowed
        if (domino.play(s, seat, move, r)) allowed++; refused++;
      }
      expect(s).toEqual(was);
    });
    expect(allowed).toBe(0); expect(refused).toBeGreaterThan(10000);
  });
  it('no view shows the tiles of somebody else or of the boneyard', () => {
    const r = seeded(4);
    for (const n of [2, 3, 4]) for (let k = 0; k < 10; k++) match('domino', n, r, s => {
      for (const seat of [null, ...all(n)]) {
        const v = domino.view(s, seat) as DominoView, { hand, counts, can, result, chain, last, ...rest } = v;
        expect(Object.keys(rest).sort()).toEqual(['before', 'goal', 'must', 'pile', 'round', 'scores', 'turn']);
        expect(hand).toEqual(seat == null ? null : s.hands[seat]); expect(v.pile).toBe(s.pile.length); expect(counts).toEqual(s.hands.map((h: number[]) => h.length));
        if (seat != s.turn) { expect(can).toEqual([]); expect(v.must).toBeNull(); }
        if (!s.result) expect(result).toBeNull();
        // the same view, whatever the others hold
        const o = copy(s); o.pile.reverse(); const others = all(n).filter(i => i != seat); if (others.length > 1 && !s.result) { const h = o.hands[others[0]]; if (h.length == o.hands[others[1]].length) { o.hands[others[0]] = o.hands[others[1]]; o.hands[others[1]] = h; expect(domino.view(o, seat)).toEqual(v); } }
      }
    });
  });
  it('the computer decides from what it may see', () => {
    match('domino', 4, seeded(6), s => { if (s.result) return; const o = copy(s), i = (s.turn + 1) % 4, j = (s.turn + 2) % 4; [o.hands[i], o.hands[j]] = [o.hands[j], o.hands[i]]; expect(domino.bot(o, s.turn, seeded(9))).toEqual(domino.bot(s, s.turn, seeded(9))); });
  });
  it('ends at the goal, equal points share a place', () => {
    const s = copy(domino.start(3, seeded(1))) as any;
    s.result = { kind: 'out', winner: 0, points: 1, hands: [] }; s.scores = [DOMINO_GOAL, 12, 12];
    expect(domino.over(s)).toEqual([1, 2, 2]);
    s.scores = [DOMINO_GOAL - 1, 12, 12]; expect(domino.over(s)).toBeNull();
  });
});

describe('the host', () => {
  const R = seeded(7); let ids = 100;
  const make = (broke?: (e: unknown) => void) => {
    const t = createTables(R, () => ++ids, { games: GAMES, players: WOLF_BOTS, broke }), run = (s: number) => { for (let i = 0; i < s / STEP; i++) t.step(); };
    const come = (key: string, id: number, k = 0) => { const g = { id, name: key.toUpperCase(), body: { ...stoolAt(k, id % STOOLS, TABLE.out), sp: 0 } }; t.message(key, g, ['join', k]); return g; };
    const say = (key: string, m: unknown) => { const p = parseTable(m); if (p) t.message(key, { id: 0, name: '', body: { x: 0, z: 0, ry: 0, sp: 0 } }, p); };
    const at = (key: string) => t.news(key, true)!.here!;
    /** Plays what the rules allow, for this player. */
    const move = (key: string) => { const v = at(key).view as DominoView; say(key, ['move', v.must ? [v.must] : ['play', v.can[0].tile, v.can[0].sides & 2 ? 1 : 0]]); };
    const mine = (key: string, max = 200) => { for (let s = 0; s < max; s += STEP) { const h = at(key); if (h.phase == 'play' && h.turns.includes(h.seat!)) return true; if (h.phase == 'end') return false; t.step(); } return false; };
    return { t, run, come, say, at, move, mine };
  };
  it('only from near, one table at a time, and the computer fills the free seats', () => {
    const { t, come, at } = make(), far = { id: 1, name: 'A', body: { x: 100, z: 100, ry: 0, sp: 0 } };
    t.message('a', far, ['join', 0]); expect(t.has('a')).toBe(false); t.message('a', far, ['join', 9]); expect(t.has('a')).toBe(false);
    expect(t.people).toEqual([]);
    const g = come('a', 1); expect(t.has('a')).toBe(true); expect(t.people).toHaveLength(3);
    expect(Math.hypot(g.body.x - TABLES[0].x, g.body.z - TABLES[0].z)).toBeCloseTo(TABLE.ring);
    t.message('a', g, ['join', 1]); expect(at('a').table).toBe(0);
    expect(at('a').seats.map(s => s.human)).toEqual([true, false, false, false]);
    t.leave('a'); expect(t.people).toEqual([]); expect(Math.hypot(g.body.x - TABLES[0].x, g.body.z - TABLES[0].z)).toBeCloseTo(TABLE.out);
  });
  it('the first one chooses, the lobby starts by itself, others may wait and watch', () => {
    const { come, say, at, run } = make();
    come('a', 1); come('b', 2);
    say('b', ['setup', 'domino', 2]); expect(at('a').seats).toHaveLength(4);
    say('a', ['setup', 'domino', 2]); expect(at('a').seats.map(s => s.name)).toEqual(['A', 'B']);
    say('a', ['setup', 'domino', 5]); say('a', ['setup', 'domino', 1]); expect(at('b').seats).toHaveLength(2);
    come('c', 3); expect(at('a').seats).toHaveLength(3); say('a', ['setup', 'domino', 2]); expect(at('a').seats).toHaveLength(3); // nobody is put out
    run(46); expect(at('a').phase).toBe('play');
    come('d', 4); const d = at('d'); expect(d.seat).toBeNull(); expect((d.view as DominoView).hand).toBeNull(); expect(at('a').watching).toEqual(['D']);
    say('d', ['move', ['draw']]); say('d', ['setup', 'domino', 2]); expect(at('d').seats).toHaveLength(3);
  });
  it('a whole match, then the next one with the one who watched', () => {
    const { come, say, at, move, mine, run } = make();
    come('a', 1); say('a', ['start']); come('b', 2);
    while (mine('a')) move('a');
    const h = at('a'); expect(h.phase).toBe('end'); expect(h.places).toHaveLength(4); expect(h.match).toBe(1);
    say('a', ['start']); expect(at('a').phase).toBe('end'); expect(at('b').seats[0].ready).toBe(true);
    say('b', ['start']); expect(at('a')).toMatchObject({ phase: 'play', match: 2 }); expect(at('b').seat).toBe(1); run(1);
  });
  it('whoever says nothing loses the turn, falls asleep, and can come back', () => {
    const { t, come, say, at, mine, run } = make();
    come('a', 1); say('a', ['setup', 'domino', 2]); say('a', ['start']);
    for (let i = 0; i < 2; i++) {
      expect(mine('a')).toBe(true); expect(at('a').left).toBeGreaterThan(domino.seconds - 1); expect(at('a').seats[0].away).toBeUndefined();
      const was = at('a').view; run(domino.seconds - 1); expect(at('a').view).toEqual(was); run(1.2); expect(at('a').view).not.toEqual(was);
    }
    for (let k = 0; k < 9 && !at('a').seats[0].away; k++) run(domino.seconds); // drawing does not end the turn
    expect(at('a').seats[0].away).toBe(true);
    if (at('a').phase == 'play') { say('a', ['back']); expect(at('a').seats[0].away).toBeUndefined(); }
    run(2000); expect(t.has('a')).toBe(false); // nobody behind this phone: it does not play for ever
  });
  it('who loses the line or leaves finds the same seat again, and the computer plays meanwhile', () => {
    const { t, come, say, at, run } = make();
    come('a', 1); come('b', 2); say('a', ['start']);
    t.lost('b', true); expect(at('a').seats[1].away).toBe(true); t.lost('b', false); expect(at('a').seats[1].away).toBeUndefined();
    t.forget('b'); expect(at('a').seats[1]).toMatchObject({ name: 'Student 2', human: false }); expect(t.people).toHaveLength(3); run(5);
    come('c', 3); expect(at('c').seat).toBeNull(); // not the seat of somebody else
    come('b2', 2); expect(at('b2')).toMatchObject({ seat: 1, match: 1 }); expect((at('b2').view as DominoView).hand).not.toBeNull(); expect(t.people).toHaveLength(2);
  });
  it('a match without people waits, then ends; somebody new does not have to', () => {
    const { t, come, say, at, run } = make();
    come('a', 1); say('a', ['start']); t.leave('a'); run(30); come('a', 1); expect(at('a')).toMatchObject({ phase: 'play', match: 1, seat: 0 });
    t.leave('a'); come('b', 2); expect(at('b')).toMatchObject({ phase: 'lobby', seat: 0 });
    say('b', ['start']); t.leave('b'); run(61); come('b', 2); expect(at('b').phase).toBe('lobby');
  });
  it('what is sent never holds the hand of somebody else, and nothing is sent twice', () => {
    const { t, come, say, at, run } = make();
    come('a', 1); come('b', 2); say('a', ['start']); let checks = 0;
    for (let i = 0; i < 300 && at('a').phase == 'play'; i++) {
      run(1);
      const a = t.news('a', true)!, b = at('b').view as DominoView;
      if (b.result || at('b').phase != 'play') continue;
const v = a.here!.view as DominoView, known = [...v.hand!, ...v.chain, ...v.can.map(c => c.tile)].map(t => halves(t).sort().join(''));
      for (const tile of b.hand!) expect(known).not.toContain(halves(tile).join(''));
      expect(v.result).toBeNull(); expect(JSON.stringify(a.here)).not.toContain('"hands"');
      expect(t.news('a')).toBeNull(); checks++;
    }
    expect(checks).toBeGreaterThan(50);
    expect(t.news('far')).toEqual({ all: expect.any(Array) }); expect(t.news('far')).toBeNull(); run(5); 
  });
  it('a mistake in the rules of one game only resets that table', () => {
    const errors: unknown[] = [], { t, come, say, at, run } = make(e => errors.push(e)), real = GAMES.domino!;
    come('a', 1); come('b', 2, 1); say('b', ['start']);
    GAMES.domino = { ...real, bot: () => { throw new Error('oops'); }, turns: () => [1] }; say('a', ['start']); run(5); GAMES.domino = real;
    expect(errors.length).toBeGreaterThan(0); expect(at('a').phase).toBe('lobby'); expect(t.has('b')).toBe(true);
  });
  it('late: a real player who is too slow does what the rules say, the computer players go on as before', () => {
    const { come, say, at, mine, run } = make(), real = GAMES.domino!, late: number[] = [];
    GAMES.domino = { ...real, late: (s, seat) => { late.push(seat); return real.bot(s, seat, () => 0.5); } };
    come('a', 1); say('a', ['start']); expect(mine('a')).toBe(true); expect(late).toEqual([]); run(domino.seconds + 0.2); GAMES.domino = real;
    expect(late.length).toBeGreaterThan(0); expect(new Set(late)).toEqual(new Set([at('a').seat]));
  });
  it('messages of the wrong shape are thrown away', () => {
    for (const m of [null, 1, 'join', {}, [], ['join'], ['join', -1], ['join', 1.5], ['join', '0'], ['setup', 'chess', 2], ['setup', 'domino', 1e9], ['start', 1], ['move'], ['toString']]) expect(parseTable(m)).toBeNull();
    expect(parseTable(['setup', 'domino', 3])).toEqual(['setup', 'domino', 3]);
  });
});
