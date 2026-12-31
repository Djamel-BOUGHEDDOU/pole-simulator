import { describe, expect, it } from 'vitest';
import { QUIZ_QUESTIONS, QUIZ_TOPICS } from '../../packages/content/src/quiz.ts';
import { seeded } from '../../packages/shared/src/sim/rng.ts';
import { QUIZ_LENGTH, createQuiz } from '../../packages/shared/src/tables/quiz.ts';
import { RONDA_TARGET, ronda, rondaNumber, rondaRank, rondaTakes, type RondaState } from '../../packages/shared/src/tables/ronda.ts';
import type { TableGame } from '../../packages/shared/src/tables/table.ts';

const quiz = createQuiz(QUIZ_QUESTIONS), copy = <T>(x: T): T => structuredClone(x);

/** One whole match of computer players. `look` sees every state. */
function match<S, M, V>(g: TableGame<S, M, V>, seats: number, seed: number, look: (s: S) => void = () => {}) {
  const r = seeded(seed), s = g.start(seats, r);
  let moves = 0;
  while (!g.over(s)) {
    look(s);
    expect(moves, 'the match never ends').toBeLessThan(5000);
    const t = g.turns(s);
    if (!t.length) { expect(g.pause!(s)).toBeGreaterThan(0); g.next!(s, r); continue; }
    const seat = t[Math.floor(r() * t.length)], before = JSON.stringify(s), m = g.bot(s, seat, r);
    expect(JSON.stringify(s), 'thinking changes nothing').toBe(before);
    expect(g.parse(JSON.parse(JSON.stringify(m)))).toEqual(m);
    expect(g.play(s, seat, m, r)).toBe(true);
    moves++;
  }
  look(s);
  expect(g.turns(s)).toEqual([]);
  expect(JSON.parse(JSON.stringify(s)), 'plain JSON').toEqual(s);
  return s;
}
const refused = <S, M, V>(g: TableGame<S, M, V>, s: S, seat: number, m: M) => { const before = copy(s); expect(g.play(s, seat, m, seeded(1))).toBe(false); expect(s).toEqual(before); };

describe('ronda', () => {
  const COINS = 0, CUPS = 10, SWORDS = 20, CLUBS = 30;
  /** A table made by hand. Numbers as on the cards: c(12) is the king. */
  const c = (n: number, suit = COINS) => suit + (n < 8 ? n - 1 : n - 3);
  const set = (o: Partial<RondaState>, seats = 2): RondaState => ({ ...ronda.start(seats, seeded(1)), dealer: seats - 1, turn: 0, phase: 'play', calls: [], paid: null, hot: null, last: null, cards: Array(seats == 4 ? 2 : seats).fill(0), scores: Array(seats == 4 ? 2 : seats).fill(0), taker: -1, ...o });
  const play = (s: RondaState, ...cards: number[]) => cards.forEach(card => expect(ronda.play(s, s.turn, { card }, seeded(1))).toBe(true));

  it('whole matches end, for every number of players, and every card is somewhere', () => {
    for (const seats of [2, 3, 4]) {
      const winners = new Set<number>();
      for (let seed = 0; seed < 60; seed++) {
        const s = match(ronda, seats, seed, x => {
          expect(x.deck.length + x.table.length + x.hands.flat().length + x.cards.reduce((a, b) => a + b, 0)).toBe(40);
          expect(new Set(x.table.map(rondaRank)).size).toBe(x.table.length);
          expect(Math.min(...x.cards)).toBeGreaterThanOrEqual(0);
        }), places = ronda.over(s)!;
        expect(places).toHaveLength(seats);
        expect(Math.max(...s.scores)).toBeGreaterThanOrEqual(RONDA_TARGET);
        expect(Math.min(...places)).toBe(1);
        if (seats == 4) { expect(places[0]).toBe(places[2]); expect(places[1]).toBe(places[3]); expect(Math.max(...places)).toBeLessThanOrEqual(2); }
        places.forEach((p, i) => { if (p == 1) winners.add(i); });
      }
      expect(winners.size, 'everybody can win').toBe(seats);
    }
  });
  it('starts with three cards each and four different cards that are not a row', () => {
    for (let seed = 0; seed < 400; seed++) {
      const s = ronda.start(2 + (seed % 3), seeded(seed)), r = s.table.map(rondaRank).sort((a, b) => a - b);
      expect(s.hands.every(h => h.length == 3)).toBe(true);
      expect(new Set(r).size).toBe(4);
      expect(r[3] - r[0]).not.toBe(3);
      expect(new Set([...s.deck, ...s.table, ...s.hands.flat()]).size).toBe(40);
    }
  });
  it('nobody sees the cards of others, not even in a hint', () => {
    const r = seeded(9);
    for (let seed = 0; seed < 12; seed++) for (const seats of [2, 3, 4]) match(ronda, seats, seed, s => {
      for (const seat of [null, ...s.hands.keys()]) {
        // Other cards in the hands and in the pack, the same view.
        const o = copy(s), hidden = [...o.deck, ...o.hands.filter((_, i) => i != seat).flat()].sort(() => r() - 0.5);
        o.deck = hidden.splice(0, o.deck.length);
        o.hands = o.hands.map((h, i) => (i == seat ? h : hidden.splice(0, h.length)));
        if (s.phase == 'play') o.calls = o.calls.map(k => ({ ...k, rank: 9 - k.rank }));
        expect(ronda.view(o, seat)).toEqual(ronda.view(s, seat));
        if (seat !== null && s.phase == 'play' && s.turn == seat) expect(ronda.bot(o, seat, seeded(seed))).toEqual(ronda.bot(s, seat, seeded(seed)));
      }
      expect(ronda.view(s, null).hand).toBeNull();
      expect(Object.keys(ronda.view(s, 0))).not.toContain('hands');
    });
  });
  it('a view is a copy', () => {
    const s = ronda.start(2, seeded(3)), before = copy(s), v = ronda.view(s, 0);
    v.table.pop(); v.hand!.pop(); v.scores[0] = 99; v.cards[0] = 9;
    expect(s).toEqual(before);
  });
  it('refuses what is wrong, late or nonsense', () => {
    for (const m of [null, 5, 'x', {}, [], { card: '3' }, { card: 1.5 }, { card: -1 }, { card: 40 }, { card: NaN }, { card: null }]) expect(ronda.parse(m)).toBeNull();
    expect(ronda.parse({ card: 7, seat: 1 })).toEqual({ card: 7 });
    const s = set({ hands: [[c(1), c(2), c(3)], [c(4), c(5), c(6)]], table: [c(7)] });
    refused(ronda, s, 1, { card: c(4) }); // not my turn
    refused(ronda, s, 0, { card: c(4) }); // not my card
    play(s, c(1));
    refused(ronda, s, 0, { card: c(1) }); // twice
    for (const phase of ['deal', 'count', 'end'] as const) refused(ronda, { ...copy(s), phase }, 1, { card: c(4) });
  });
  it('takes the same number and all that follow, over the gap from 7 to 10', () => {
    expect([0, 6, 7, 9].map(rondaNumber)).toEqual([1, 7, 10, 12]);
    const table = [c(12), c(6), c(10), c(7), c(2)];
    expect(rondaTakes(table, c(6, CUPS))).toEqual([c(6), c(7), c(10)]);
    expect(rondaTakes(table, c(5))).toEqual([]);
    const s = set({ table, hands: [[c(6, CUPS), c(1), c(3)], [c(4), c(5), c(1, CUPS)]] });
    play(s, c(6, CUPS));
    expect(s.table).toEqual([c(12), c(2)]);
    expect([s.cards, s.scores, s.taker, s.last!.n]).toEqual([[4, 0], [0, 0], 0, 0]);
  });
  it('wahed, khamsa, achra: the cards change hands every time', () => {
    const s = set({ table: [c(6), c(12)], hands: [[c(5), c(5, CUPS), c(1)], [c(5, SWORDS), c(5, CLUBS), c(2)]] });
    play(s, c(5)); expect(s.scores).toEqual([0, 0]);
    play(s, c(5, SWORDS)); expect([s.scores, s.cards]).toEqual([[0, 1], [0, 3]]);
    play(s, c(5, CUPS)); expect([s.scores, s.cards]).toEqual([[5, 1], [4, 0]]);
    play(s, c(5, CLUBS)); expect([s.scores, s.cards]).toEqual([[5, 11], [0, 5]]);
    expect(s.last).toMatchObject({ n: 4, points: 10, missa: false });
  });
  it('no wahed after another card, in a row, or after somebody who took', () => {
    const s = set({ table: [c(12)], hands: [[c(4), c(7), c(1)], [c(3), c(4, CUPS), c(2)]] });
    play(s, c(4), c(3), c(7), c(4, CUPS)); expect(s.scores).toEqual([0, 0]);
    const t = set({ table: [c(3), c(12)], hands: [[c(4), c(7), c(1)], [c(3, CUPS), c(6), c(2)]] });
    play(t, c(4), c(3, CUPS)); expect([t.scores, t.cards]).toEqual([[0, 0], [0, 3]]);
    const u = set({ table: [c(4), c(12)], hands: [[c(4, CUPS), c(7), c(1)], [c(4, SWORDS), c(6), c(2)]] });
    play(u, c(4, CUPS), c(4, SWORDS)); expect([u.scores, u.table]).toEqual([[0, 0], [c(12), c(4, SWORDS)]]);
  });
  it('no wahed across two deals', () => {
    const s = set({ table: [c(12)], hands: [[], [c(5)]], turn: 1, deck: [c(1), c(2), c(3), c(5, CUPS), c(6), c(7)] });
    play(s, c(5)); expect([s.phase, s.hot]).toEqual(['deal', null]);
    ronda.next!(s, seeded(1)); expect(s.turn).toBe(0);
    play(s, c(5, CUPS)); expect(s.scores).toEqual([0, 0]);
  });
  it('missa for an empty table, together with wahed, but not with the last card of the pack', () => {
    const s = set({ table: [], hands: [[c(5), c(1), c(2)], [c(5, CUPS), c(3), c(4)]] });
    play(s, c(5), c(5, CUPS)); expect(s.scores).toEqual([0, 2]); expect(s.last!.missa).toBe(true);
    const t = set({ table: [c(5), c(6)], deck: [], hands: [[c(5, CUPS)], [c(9 + 3)]] });
    play(t, c(5, CUPS)); expect(t.scores).toEqual([1, 0]);
    const u = set({ table: [c(5)], deck: [], hands: [[], [c(5, CUPS)]], turn: 1 });
    play(u, c(5, CUPS)); expect(u.last).toMatchObject({ missa: false, points: 0 }); expect(u.phase).toBe('count');
  });
  it('the last cards go to whoever took last, and cards above 20 are points', () => {
    const s = set({ table: [c(1), c(2)], deck: [], hands: [[], [c(9 + 3)]], turn: 1, cards: [21, 16], taker: 0 });
    play(s, c(12));
    expect(s.count).toEqual({ cards: [24, 16], add: [4, 0], rest: 3, to: 0 });
    expect([s.phase, s.scores, s.table]).toEqual(['count', [4, 0], []]);
    ronda.next!(s, seeded(1)); expect([s.phase, s.dealer, s.round, s.cards]).toEqual(['play', 0, 2, [0, 0]]);
    const three = set({ table: [], deck: [], hands: [[], [], [c(12)]], turn: 2, cards: [15, 14, 10], taker: 0 }, 3);
    play(three, c(12)); expect(three.count!.add).toEqual([3, 1, 0]);
  });
  it('announcements: alone paid at once, tringla before ronda, higher first, equal ones share', () => {
    const deal = (hands: number[][], seats = hands.length) => {
      const s = set({ phase: 'deal', deck: [], hands: hands.map(() => []) }, seats);
      s.deck = hands.map((_, i) => hands[seats - 1 - i]).flat(); // dealt from the end
      ronda.next!(s, seeded(1));
      expect(s.hands).toEqual(hands);
      return s;
    };
    /** Everything is played but one king, which takes nothing. */
    const end = (s: RondaState) => { s.table = []; s.hands = s.hands.map((_, i) => (i == s.seats - 1 ? [c(12, CLUBS)] : [])); s.turn = s.seats - 1; play(s, c(12, CLUBS)); return s.paid; };
    const none = [c(1), c(2), c(3)], two = (n: number) => [c(n), c(n, CUPS), c(12)], three = (n: number) => [c(n), c(n, CUPS), c(n, SWORDS)];
    expect(deal([none, two(5)]).scores).toEqual([0, 1]);
    expect(deal([three(4), none]).scores).toEqual([5, 0]);
    const s = deal([two(5), [c(6), c(6, CUPS), c(1)]]);
    expect([s.scores, s.paid]).toEqual([[0, 0], null]);
    expect(ronda.view(s, 1).calls).toEqual([{ seat: 0, kind: 'ronda' }, { seat: 1, kind: 'ronda' }]);
    expect(end(s)).toEqual([0, 2]);
    expect(ronda.view(s, 0).calls[1]).toEqual({ seat: 1, kind: 'ronda', rank: 5 });
    expect(end(deal([three(2), [c(11), c(11, CUPS), c(1)]]))).toEqual([6, 0]);
    expect(end(deal([[c(5), c(5, CUPS), c(1)], [c(5, SWORDS), c(5, CLUBS), c(2)]]))).toEqual([1, 1]);
    expect(end(deal([[c(5), c(5, CUPS), c(1)], [c(5, SWORDS), c(5, CLUBS), c(2)], [c(3), c(3, CUPS), c(4)]]))).toEqual([1, 1, 0]);
    // Partners add up, and are paid at once when the others have nothing.
    expect(deal([[c(5), c(5, CUPS), c(1)], none, three(7), [c(1, CUPS), c(2, CUPS), c(3, CUPS)]]).scores).toEqual([6, 0]);
  });
  it('21 points win at once', () => {
    const s = set({ table: [c(5)], scores: [20, 3], hands: [[c(5, CUPS), c(1), c(2)], [c(3), c(4), c(6)]] });
    play(s, c(5, CUPS));
    expect([s.phase, s.scores, ronda.over(s), ronda.turns(s)]).toEqual(['end', [21, 3], [1, 2], []]);
  });
  it('the computer mostly sees a good card, and sometimes does not', () => {
    const s = set({ table: [c(5), c(6), c(7), c(1)], hands: [[c(5, CUPS), c(12), c(3)], [c(2), c(4), c(11)]] }), r = seeded(5);
    let good = 0;
    for (let i = 0; i < 500; i++) if (ronda.bot(s, 0, r).card == c(5, CUPS)) good++;
    expect(good).toBeGreaterThan(420); expect(good).toBeLessThan(500);
  });
});

describe('quiz', () => {
  it('the questions are good: four different answers, one right, nothing twice, all places used', () => {
    expect(QUIZ_QUESTIONS.length).toBeGreaterThanOrEqual(150);
    const place = [0, 0, 0, 0], topics: Record<string, number> = {}, plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const { topic, q, a, right } of QUIZ_QUESTIONS) {
      expect(a, q).toHaveLength(4);
      expect(new Set(a.map(x => x.trim().toLowerCase())).size, q).toBe(4);
      expect(a.every(x => x.length > 0 && x.length <= 36), q).toBe(true);
      expect([0, 1, 2, 3], q).toContain(right);
      expect(q.length, q).toBeLessThanOrEqual(80);
      expect(q.endsWith('?'), q).toBe(true);
      expect(QUIZ_TOPICS, q).toHaveProperty(topic);
      place[right]++; topics[topic] = (topics[topic] ?? 0) + 1;
    }
    expect(new Set(QUIZ_QUESTIONS.map(x => plain(x.q))).size).toBe(QUIZ_QUESTIONS.length);
    for (const n of place) expect(n / QUIZ_QUESTIONS.length).toBeGreaterThan(0.2);
    for (const t of Object.keys(QUIZ_TOPICS)) expect(topics[t], t).toBeGreaterThanOrEqual(QUIZ_LENGTH);
  });
  it('whole matches end, for every number of players', () => {
    for (let seats = 2; seats <= 10; seats++) for (let seed = 0; seed < 15; seed++) {
      const s = match(quiz, seats, seed), places = quiz.over(s)!;
      expect(s.n).toBe(QUIZ_LENGTH - 1);
      expect(new Set(s.questions.map(q => q.q)).size).toBe(QUIZ_LENGTH);
      expect(new Set(s.questions.map(q => q.topic)).size).toBe(5);
      expect(places).toHaveLength(seats);
      places.forEach((p, i) => expect(s.points[i] == Math.max(...s.points)).toBe(p == 1));
    }
  });
  it('the right answer and the answers of others stay on the server until everybody has answered', () => {
    for (const seats of [2, 5, 10]) match(quiz, seats, seats, s => {
      for (const seat of [null, ...s.picks.keys()]) {
        const v = quiz.view(s, seat);
        if (s.phase != 'ask') { expect(v.result!.right).toBe(s.questions[s.n].right); continue; }
        const o = copy(s);
        o.questions.forEach((q, i) => { q.right = (q.right + 1) % 4; if (i > s.n) q.q = 'later'; });
        o.picks = o.picks.map((p, i) => (i == seat || p == -2 ? p : (p + 1) % 4));
        o.order.reverse();
        expect(quiz.view(o, seat)).toEqual(v);
        expect(v).not.toHaveProperty('result');
      }
    });
  });
  it('refuses a second answer, a late one and nonsense', () => {
    for (const m of [null, 3, 'a', {}, { a: 1 }, { n: 0 }, { n: 0, a: 4 }, { n: 0, a: -2 }, { n: 0, a: 1.5 }, { n: 10, a: 0 }, { n: -1, a: 0 }, { n: '0', a: 0 }]) expect(quiz.parse(m)).toBeNull();
    expect(quiz.parse({ n: 2, a: 3, right: 3 })).toEqual({ n: 2, a: 3 });
    const r = seeded(2), s = quiz.start(2, r);
    refused(quiz, s, 0, { n: 1, a: 0 });
    refused(quiz, s, 2, { n: 0, a: 0 });
    refused(quiz, s, -1, { n: 0, a: 0 });
    expect(quiz.play(s, 0, { n: 0, a: 1 }, r)).toBe(true);
    expect(quiz.turns(s)).toEqual([1]);
    refused(quiz, s, 0, { n: 0, a: 2 });
    quiz.play(s, 1, { n: 0, a: 1 }, r);
    expect([s.phase, quiz.turns(s), quiz.pause!(s) > 0]).toEqual(['show', [], true]);
    refused(quiz, s, 1, { n: 0, a: 2 });
    quiz.next!(s, r);
    refused(quiz, s, 1, { n: 0, a: 2 }); // for the question before
    expect(quiz.play(s, 1, { n: 1, a: 2 }, r)).toBe(true);
  });
  it('the first right answers are worth more, wrong ones and no answer nothing', () => {
    const r = seeded(3), s = quiz.start(5, r), right = s.questions[0].right, wrong = (right + 1) % 4;
    for (const [seat, a] of [[3, wrong], [1, right], [4, -1], [0, right], [2, right]]) quiz.play(s, seat, { n: 0, a }, r);
    expect(s.gains).toEqual([135, 150, 125, 0, 0]);
    expect(s.points).toEqual(s.gains);
    expect(s.rights).toEqual([1, 1, 1, 0, 0]);
  });
  it('the computer is sometimes right and sometimes wrong, and seats differ', () => {
    const s = quiz.start(5, seeded(1)), r = seeded(8), rate = [0, 1, 2, 3, 4].map(seat => { let n = 0; for (let i = 0; i < 1000; i++) if (quiz.bot(s, seat, r).a == s.questions[0].right) n++; return n / 1000; });
    expect(Math.min(...rate)).toBeGreaterThan(0.3); expect(Math.max(...rate)).toBeLessThan(0.85);
    expect(Math.max(...rate) - Math.min(...rate)).toBeGreaterThan(0.2);
  });
  it('needs questions, and leaves them alone', () => {
    expect(() => createQuiz([])).toThrow();
    const s = quiz.start(2, seeded(1));
    expect(createQuiz(QUIZ_QUESTIONS.slice(0, 3)).start(2, seeded(1)).questions).toHaveLength(3);
  });
});
