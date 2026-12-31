import { describe, expect, test } from 'vitest';
import { seeded, type Rand } from '../../packages/shared/src/sim/rng.ts';
import { four, fourDrop, type FourState } from '../../packages/shared/src/tables/four.ts';
import { lastcard, lastcardFace, type LastcardKind, type LastcardState } from '../../packages/shared/src/tables/lastcard.ts';
import { LUDO, ludo, ludoCorner, ludoSafe, ludoSquare, type LudoState } from '../../packages/shared/src/tables/ludo.ts';
import type { TableGame } from '../../packages/shared/src/tables/table.ts';

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** A whole match by the computer, the way the table runs it. Returns how many moves it took. */
function match<S, M, V>(g: TableGame<S, M, V>, seats: number, rand: Rand, each?: (s: S) => void) {
  const s = g.start(seats, rand);
  let moves = 0, seconds = 0;
  while (!g.over(s)) {
    expect(moves).toBeLessThan(3000);
    each?.(s);
    const who = g.turns(s), pause = g.pause?.(s) ?? 0;
    if (!who.length) { expect(pause).toBeGreaterThan(0); g.next!(s, rand); seconds += pause; continue; }
    expect(pause).toBe(0);
    const m = g.bot(s, who[0], rand);
    expect(g.parse(copy(m))).toEqual(m); // what the computer does could also come from a phone
    expect(g.play(s, who[0], m, rand)).toBe(true);
    moves++;
  }
  expect(copy(s)).toEqual(s);
  expect(g.turns(s)).toEqual([]); expect(g.pause?.(s) ?? 0).toBe(0);
  const places = g.over(s)!;
  expect(places).toHaveLength(seats); expect(Math.min(...places)).toBe(1);
  return { s, moves, seconds, places };
}
/** Refused, and nothing changed. */
function refused<S, M, V>(g: TableGame<S, M, V>, s: S, seat: number, m: M) {
  const was = copy(s);
  let threw = 0;
  expect(g.play(s, seat, m, () => { threw++; return 0; }), JSON.stringify(m)).toBe(false);
  expect(s).toEqual(was); expect(threw).toBe(0);
}

describe('whole matches by the computer', () => {
  for (const [g, runs, most] of [[lastcard, 60, 900], [ludo, 25, 1500], [four, 12, 127]] as [TableGame<unknown, unknown, unknown>, number, number][]) {
    for (let seats = g.min; seats <= g.max; seats++) test(`${g.id}, ${seats} people`, () => {
      const r = seeded(seats * 7 + 1), won = Array(seats).fill(0);
      let sum = 0, max = 0, wait = 0;
      for (let k = 0; k < runs; k++) { const m = match(g, seats, r); sum += m.moves; wait += m.seconds; max = Math.max(max, m.moves); m.places.forEach((p, i) => { if (p == 1) won[i]++; }); }
      expect(max).toBeLessThan(most);
      for (const w of won) expect(w).toBeGreaterThan(0); // every seat has a chance
      if (process.env.STATS) console.log(g.id, seats, 'moves', Math.round(sum / runs), 'most', max, 'pauses s', Math.round(wait / runs), 'won', won.join(' '));
    }, 20000);
  }
});

test('garbage from the network is no move', () => {
  for (const g of [lastcard, ludo, four] as TableGame<unknown, unknown, unknown>[])
    for (const m of [null, undefined, 1, 'take', [], [1], {}, { t: 'win' }, { t: 'play' }, { t: 'play', card: -1 }, { t: 'play', card: 208 }, { t: 'play', card: 1.5 }, { t: 'play', card: '3' }, { t: 'play', card: 3, colour: 4 }, { t: 'play', card: 3, colour: null }, { t: 'catch' }, { t: 'catch', who: 10 }, { t: 'catch', who: NaN }, { piece: 4 }, { piece: '1' }, { piece: -1 }, { col: 7 }, { col: -1 }, { col: 1.5 }, { col: '2' }])
      expect(g.parse(m), g.id + JSON.stringify(m)).toBeNull();
  expect(lastcard.parse({ t: 'take', extra: 1 })).toEqual({ t: 'take' });
  expect(ludo.parse({ piece: 2, roll: 6 })).toEqual({ piece: 2 }); // nobody sends a roll
});

describe('last card', () => {
  const card = (kind: LastcardKind, colour = -1, copyNo = 0) => [...Array(208).keys()].filter(c => { const f = lastcardFace(c); return f.kind == kind && f.colour == colour; })[copyNo];
  const r = seeded(3);
  /** Seat 0 plays on a "5" of colour 0. Everybody else holds five harmless cards. */
  function table(seats: number, hand: number[], more: Partial<LastcardState> = {}): LastcardState {
    const s = lastcard.start(seats, seeded(9)), top = card('5', 0);
    const rest = Array.from({ length: seats - 1 }, (_, i) => [card('1', 1, i % 4), card('2', 1, i % 4), card('3', 1, i % 4), card('4', 1, i % 4), card('6', 1, i % 4)]);
    return { ...s, hands: [hand, ...rest], heap: [top], pile: [...Array(60).keys()].map(i => 104 + i).filter(c => !hand.includes(c)), colour: 0, turn: 0, ...more };
  }

  test('the deck: 104 cards, double from six people', () => {
    const n: Record<string, number> = {};
    for (let c = 0; c < 104; c++) { const f = lastcardFace(c); n[f.colour + f.kind] = (n[f.colour + f.kind] ?? 0) + 1; expect(lastcardFace(c + 104)).toEqual(f); }
    expect(Object.keys(n)).toHaveLength(50);
    for (const k in n) expect(n[k], k).toBe(k.startsWith('-1') ? 4 : 2);
    for (let seats = 2; seats <= 10; seats++) {
      const s = lastcard.start(seats, r), all = [...s.hands.flat(), ...s.pile, ...s.heap];
      expect(all).toHaveLength(seats > 5 ? 208 : 104); expect(new Set(all).size).toBe(all.length);
      expect(s.hands.every(h => h.length == 7)).toBe(true); expect(lastcardFace(s.heap[0]).kind).toMatch(/^\d$/);
    }
  });
  test('no card is ever lost or doubled, and no view shows a card of somebody else', () => {
    for (const seats of [2, 5, 10]) match(lastcard, seats, r, s => {
      expect(new Set([...s.hands.flat(), ...s.pile, ...s.heap]).size).toBe(seats > 5 ? 208 : 104);
      for (const seat of [null, ...s.hands.keys()]) {
        const v = lastcard.view(s, seat);
        expect(v.hand).toEqual(seat == null ? [] : s.hands[seat]);
        expect(Object.keys(v).sort()).toEqual(['called', 'can', 'colour', 'counts', 'dir', 'done', 'drew', 'hand', 'last', 'n', 'next', 'open', 'pile', 'top', 'turn']);
        expect(typeof v.pile).toBe('number');
        expect(v.counts).toEqual(s.hands.map(h => h.length));
        for (const c of v.can) expect(s.hands[seat!]).toContain(c);
        if (seat != s.turn) { expect(v.can).toEqual([]); expect(v.drew).toBe(-1); }
        if (v.last.card != null) expect(v.last.card).toBe(v.top); // only a card that lies on the table
      }
    });
  });
  test('the computer decides from its own view: other hands and the pile change nothing', () => {
    match(lastcard, 4, r, s => {
      const seat = s.turn, o = copy(s), hidden = [...o.pile, ...o.hands.flatMap((h, i) => (i == seat ? [] : h))].reverse();
      o.hands = o.hands.map((h, i) => (i == seat ? h : hidden.splice(0, h.length))); o.pile = hidden;
      expect(lastcard.bot(o, seat, seeded(s.n))).toEqual(lastcard.bot(s, seat, seeded(s.n)));
    });
  });
  test('colour or number must match', () => {
    const hand = [card('9', 0), card('5', 2), card('9', 2), card('choose')], s = table(3, hand);
    expect(lastcard.view(s, 0).can).toEqual([hand[0], hand[1], hand[3]]);
    refused(lastcard, s, 0, { t: 'play', card: hand[2] });
    refused(lastcard, s, 0, { t: 'play', card: card('8', 0) }); // not in the hand
    refused(lastcard, s, 0, { t: 'play', card: hand[3] }); // no colour chosen
    refused(lastcard, s, 0, { t: 'play', card: hand[0], colour: 1 }); // a colour for a card that has one
    refused(lastcard, s, 0, { t: 'keep' });
    refused(lastcard, s, 1, { t: 'take' }); refused(lastcard, s, 1, { t: 'play', card: s.hands[1][0] });
    refused(lastcard, s, 7, { t: 'take' });
    expect(lastcard.play(s, 0, { t: 'play', card: hand[1] }, r)).toBe(true);
    expect([s.colour, s.turn]).toEqual([2, 1]);
    refused(lastcard, s, 0, { t: 'play', card: hand[2] }); // too late
  });
  test('skip, turn back, take two, choose, choose and take four', () => {
    const go = (seats: number, kind: LastcardKind, colour = 0) => { const c = card(kind, kind == 'choose' || kind == 'four' ? -1 : 0), s = table(seats, [c, card('9', 3), card('8', 3)]); expect(lastcard.play(s, 0, kind == 'choose' || kind == 'four' ? { t: 'play', card: c, colour } : { t: 'play', card: c }, r)).toBe(true); return { turn: s.turn, dir: s.dir, colour: s.colour, n: s.hands.map(h => h.length).join() }; };
    expect(go(4, 'skip')).toEqual({ turn: 2, dir: 1, colour: 0, n: '2,5,5,5' });
    expect(go(4, 'back')).toEqual({ turn: 3, dir: -1, colour: 0, n: '2,5,5,5' });
    expect(go(2, 'back').turn).toBe(0); expect(go(2, 'skip').turn).toBe(0); // with two people it is my turn again
    expect(go(4, 'two')).toEqual({ turn: 2, dir: 1, colour: 0, n: '2,7,5,5' });
    expect(go(4, 'choose', 3)).toEqual({ turn: 1, dir: 1, colour: 3, n: '2,5,5,5' });
    expect(go(4, 'four', 2)).toEqual({ turn: 2, dir: 1, colour: 2, n: '2,9,5,5' });
  });
  test('take one, and play it or keep it', () => {
    const s = table(3, [card('9', 2), card('8', 2), card('7', 2)], { pile: [card('9', 3), card('4', 0)] });
    expect(lastcard.play(s, 0, { t: 'take' }, r)).toBe(true);
    expect(s.turn).toBe(0); expect(lastcard.view(s, 0).can).toEqual([card('4', 0)]);
    expect(lastcard.view(s, 1).drew).toBe(-1);
    refused(lastcard, s, 0, { t: 'take' });
    const t = copy(s);
    expect(lastcard.play(s, 0, { t: 'keep' }, r)).toBe(true); expect(s.turn).toBe(1); expect(s.hands[0]).toHaveLength(4);
    expect(lastcard.play(t, 0, { t: 'play', card: card('4', 0) }, r)).toBe(true); expect(t.turn).toBe(1); expect(t.hands[0]).toHaveLength(3);
    // a card that does not fit: the turn is over at once
    const u = table(3, [card('9', 2), card('8', 2)], { pile: [card('9', 3)] });
    expect(lastcard.play(u, 0, { t: 'take' }, r)).toBe(true); expect(u.turn).toBe(1);
  });
  test('an empty pile is made of the played cards, and nothing left at all ends the match', () => {
    const s = table(2, [card('9', 2), card('8', 2)], { pile: [], heap: [card('1', 3), card('2', 3), card('5', 0)] });
    expect(lastcard.play(s, 0, { t: 'take' }, r)).toBe(true);
    expect(s.heap).toEqual([card('5', 0)]); expect(s.pile).toHaveLength(1);
    const e = table(2, [card('9', 2), card('8', 2)], { pile: [] });
    expect(lastcard.play(e, 0, { t: 'take' }, r)).toBe(true); expect(lastcard.over(e)).toBeNull();
    expect(lastcard.play(e, 1, { t: 'take' }, r)).toBe(true); expect(lastcard.over(e)).toEqual([1, 2]);
  });
  test('"Last card!" before or after the card, out of turn', () => {
    const hand = [card('9', 0), card('9', 2)], s = table(3, [...hand]);
    refused(lastcard, s, 1, { t: 'call' }); // five cards
    expect(lastcard.play(s, 0, { t: 'call' }, r)).toBe(true); refused(lastcard, s, 0, { t: 'call' });
    expect(s.turn).toBe(0);
    expect(lastcard.play(s, 0, { t: 'play', card: hand[0] }, r)).toBe(true);
    expect(s.open).toBe(-1); refused(lastcard, s, 1, { t: 'catch', who: 0 });
    const t = table(3, [...hand]);
    lastcard.play(t, 0, { t: 'play', card: hand[0] }, r);
    expect(t.open).toBe(0); expect(lastcard.turns(t)).toEqual([1]);
    expect(lastcard.play(t, 0, { t: 'call' }, r)).toBe(true); // not in `turns`
    expect(lastcard.turns(t)).toEqual([1]); refused(lastcard, t, 2, { t: 'catch', who: 0 });
  });
  test('whoever forgets can be caught by anybody, until the next person has moved', () => {
    const hand = [card('9', 0), card('9', 2)], s = table(3, [...hand]);
    lastcard.play(s, 0, { t: 'play', card: hand[0] }, r);
    refused(lastcard, s, 0, { t: 'catch', who: 0 }); refused(lastcard, s, 2, { t: 'catch', who: 1 });
    const late = copy(s);
    expect(lastcard.play(s, 2, { t: 'catch', who: 0 }, r)).toBe(true); // not in `turns`
    expect(s.hands[0]).toHaveLength(3); expect(lastcard.turns(s)).toEqual([1]);
    refused(lastcard, s, 1, { t: 'catch', who: 0 }); refused(lastcard, s, 0, { t: 'call' });
    lastcard.play(late, 1, { t: 'take' }, r);
    refused(lastcard, late, 2, { t: 'catch', who: 0 }); refused(lastcard, late, 0, { t: 'call' });
  });
  test('the last card wins, the others are placed by the cards they hold', () => {
    const s = table(3, [card('two', 0)]);
    s.hands[2].pop();
    expect(lastcard.play(s, 0, { t: 'play', card: card('two', 0) }, r)).toBe(true);
    expect(s.hands[1]).toHaveLength(7); expect(lastcard.over(s)).toEqual([1, 3, 2]); expect(lastcard.turns(s)).toEqual([]);
    refused(lastcard, s, 1, { t: 'take' });
  });
});

describe('ludo', () => {
  const at = (l: number[][], roll: number, more: Partial<LudoState> = {}): LudoState => ({ at: l, turn: 0, roll, sixes: roll == 6 ? 1 : 0, n: 1, last: null, done: false, ...more });
  const yard = () => [-1, -1, -1, -1], die = (n: number): Rand => () => (n - 1) / 6 + 0.01;

  test('a six to come out, and to play again', () => {
    const s = at([yard(), yard()], 5);
    expect(ludo.turns(s)).toEqual([]); expect(ludo.pause!(s)).toBeGreaterThan(0);
    refused(ludo, s, 0, { piece: 0 });
    ludo.next!(s, die(6)); expect([s.turn, s.roll]).toEqual([1, 6]); expect(ludo.turns(s)).toEqual([1]);
    refused(ludo, s, 0, { piece: 0 });
    expect(ludo.play(s, 1, { piece: 2 }, die(3))).toBe(true);
    expect(s.at[1]).toEqual([-1, -1, 0, -1]); expect([s.turn, s.roll]).toEqual([1, 3]);
    refused(ludo, s, 1, { piece: 0 }); // still in the yard, and no six
    expect(ludo.play(s, 1, { piece: 2 }, die(1))).toBe(true); expect(s.turn).toBe(0); expect(s.at[1][2]).toBe(3);
  });
  test('the third six in a row is lost', () => {
    const s = at([[5, -1, -1, -1], yard()], 6);
    ludo.play(s, 0, { piece: 0 }, die(6)); expect(ludo.turns(s)).toEqual([0]);
    ludo.play(s, 0, { piece: 0 }, die(6)); expect(s.sixes).toBe(3); expect(ludo.turns(s)).toEqual([]);
    refused(ludo, s, 0, { piece: 0 });
    ludo.next!(s, die(6)); expect([s.turn, s.sixes]).toEqual([1, 1]);
  });
  test('a hit sends everybody on that square home, but never on a safe square', () => {
    // two people: seat 1 starts 26 squares further
    const s = at([[1, -1, -1, -1], [31, 31, 20, -1]], 4), sq = ludoSquare(0, 5);
    expect(ludoSquare(ludoCorner(1, 2), 31)).toBe(sq); expect(ludoSafe(sq)).toBe(false);
    expect(ludo.play(s, 0, { piece: 0 }, die(1))).toBe(true);
    expect(s.at[1]).toEqual([-1, -1, 20, -1]); expect(s.last!.hit).toEqual([[1, 0], [1, 1]]);
    const t = at([[4, -1, -1, -1], [34, -1, -1, -1]], 4); // square 8
    expect(ludoSquare(2, 34)).toBe(8);
    ludo.play(t, 0, { piece: 0 }, die(1)); expect(t.at).toEqual([[8, -1, -1, -1], [34, -1, -1, -1]]);
    const own = at([[1, 5, -1, -1], yard()], 4); ludo.play(own, 0, { piece: 0 }, die(1)); expect(own.at[0]).toEqual([5, 5, -1, -1]);
  });
  test('nobody is hit in a lane, where the numbers are the same but the squares are not', () => {
    const s = at([[50, -1, -1, -1], [53, -1, -1, -1]], 3); ludo.play(s, 0, { piece: 0 }, die(1)); expect(s.at[1][0]).toBe(53);
  });
  test('home needs the exact number', () => {
    const s = at([[54, 56, 56, 56], yard()], 3);
    expect(ludo.turns(s)).toEqual([]); refused(ludo, s, 0, { piece: 0 }); refused(ludo, s, 0, { piece: 1 });
    s.roll = 2; expect(ludo.play(s, 0, { piece: 0 }, die(1))).toBe(true);
    expect(s.at[0][0]).toBe(LUDO.home); expect(ludo.over(s)).toEqual([1, 2]); expect(ludo.turns(s)).toEqual([]); expect(ludo.pause!(s)).toBe(0);
    refused(ludo, s, 0, { piece: 0 });
  });
  test('the die is fair, and a view is a copy', () => {
    const r = seeded(5), n = Array(7).fill(0); let last = 0;
    for (let k = 0; k < 20; k++) match(ludo, 4, r, s => { if (s.n != last) n[(last = s.n, s.roll)]++; });
    const sum = n.reduce((a, b) => a + b); for (let f = 1; f < 7; f++) expect(n[f] / sum).toBeCloseTo(1 / 6, 1);
    const s = ludo.start(4, r), v = ludo.view(s, null); v.at[0][0] = 9; expect(s.at[0][0]).toBe(-1); expect(ludo.view(s, 2)).toEqual(ludo.view(s, null));
  });
});

describe('four in a row', () => {
  /** Rows from top to bottom, x: seat 0, o: seat 1. */
  const board = (rows: string[], turn = 0, more: Partial<FourState> = {}): FourState => ({ ...four.start(2, () => 0), turn, cells: [...'.'.repeat(42 - rows.join('').length) + rows.join('')].map(c => 'xo'.indexOf(c)), ...more });
  const r = seeded(1);

  test('all four directions', () => {
    for (const [rows, col] of [[['xxx.ooo'], 3], [['x......', 'x......', 'x......'], 0], [['.......', '..xo...', '.xoo...', 'xooo...'], 3], [['.......', '...ox..', '...oox.', '...ooox'], 3]] as [string[], number][]) {
      const s = board(rows);
      expect(four.play(s, 0, { col }, r), rows.join('/')).toBe(true);
      expect(s.line, rows.join('/')).toHaveLength(4); expect(s.wins).toEqual([1, 0]); expect(s.phase).toBe('round');
    }
    const no = board(['xx..x..']); four.play(no, 0, { col: 6 }, r); expect(no.phase).toBe('play');
    const edge = board(['xxx....', 'ooooxxx'.replace('oooo', 'oxoo')]); four.play(edge, 0, { col: 6 }, r); expect(edge.line).toEqual([]); // a line does not go round the edge
  });
  test('a full column, a full board, somebody else, too late', () => {
    const s = board(['x......', 'o......', 'x......', 'o......', 'x......', 'o......']);
    expect(fourDrop(s.cells, 0)).toBe(-1);
    refused(four, s, 0, { col: 0 }); refused(four, s, 1, { col: 1 });
    const f = board(['.oxoxox', 'xoxoxox', 'xoxoxoo', 'oxoxoxx', 'oxoxoxo', 'xoxoxox'], 1);
    expect(four.play(f, 1, { col: 0 }, r)).toBe(true);
    if (!f.line.length) expect(f.wins).toEqual([0, 0]);
    expect(f.phase).toBe('round'); refused(four, f, 0, { col: 1 });
  });
  test('best of three', () => {
    const s = board(['xxx.ooo'], 0, { first: 0 });
    four.play(s, 0, { col: 3 }, r); expect(four.turns(s)).toEqual([]); expect(four.pause!(s)).toBeGreaterThan(0); expect(four.over(s)).toBeNull();
    four.next!(s, r); expect([s.round, s.turn, s.first, s.phase]).toEqual([2, 1, 1, 'play']); expect(s.cells.every(c => c < 0)).toBe(true);
    s.cells = board(['xxx.ooo']).cells; s.turn = 0; four.play(s, 0, { col: 3 }, r); expect(four.over(s)).toEqual([1, 2]);
    const d = board(['.oxoxox', 'xoxoxox', 'oxoxoxo', 'oxoxoxo', 'xoxoxox', 'xoxoxox'], 1, { round: 3 }); four.play(d, 1, { col: 0 }, r); expect(d.phase).toBe('done');
  });
  test('the computer wins when it can and mostly stops the other', () => {
    let win = 0, stop = 0;
    for (let k = 0; k < 100; k++) { if (four.bot(board(['xxx.o.o']), 0, r).col == 3) win++; if (four.bot(board(['ooo.x.x']), 0, r).col == 3) stop++; }
    expect(win).toBeGreaterThan(98); expect(stop).toBeGreaterThan(80); expect(stop).toBeLessThan(100);
  });
});
