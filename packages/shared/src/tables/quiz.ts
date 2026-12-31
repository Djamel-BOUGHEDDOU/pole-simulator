import type { Rand } from '../sim/rng.ts';
import type { TableGame } from './table.ts';

/**
 * Quiz: ten questions, everybody answers at once. The questions are data and come from outside: `createQuiz(QUIZ_QUESTIONS)`.
 * There is no clock here, so "fast" is the order in which the right answers arrive at the server: 100 points, and a bonus for the first ones.
 * A wrong answer before yours costs you nothing. The bonus is only told with the result, so it gives nothing away.
 */
export interface QuizQuestion { topic: string; q: string; a: readonly string[]; /** Index in a. */ right: number }
export const QUIZ_LENGTH = 10, QUIZ_RIGHT = 100, QUIZ_BONUS = [50, 35, 25, 15, 10, 5];

/** n: which question it is for, so that an answer that comes late never counts for the next one. a: 0 to 3, or -1 for no answer. */
export interface QuizMove { n: number; a: number }
export interface QuizState {
  questions: QuizQuestion[]; n: number; phase: 'ask' | 'show' | 'end';
  /** -2: not yet. -1: no answer. */
  picks: number[]; order: number[]; gains: number[]; points: number[]; rights: number[];
}
export interface QuizView {
  /** From 0. */
  n: number; total: number; phase: 'ask' | 'show' | 'end';
  topic: string; q: string; a: string[];
  /** Who has answered. Not what. */
  answered: boolean[]; /** My answer, -2: not yet. */ mine: number;
  points: number[]; rights: number[];
  /** Only when the question is over. */
  result?: { right: number; picks: number[]; gains: number[] };
}

/** As many different topics as possible, in a new order every time. */
function draw(all: readonly QuizQuestion[], rand: Rand): QuizQuestion[] {
  const mix = <T>(x: readonly T[]) => { const o = [...x]; for (let i = o.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); [o[i], o[k]] = [o[k], o[i]]; } return o; };
  const by = new Map<string, QuizQuestion[]>();
  for (const q of mix(all)) by.set(q.topic, [...(by.get(q.topic) ?? []), q]);
  const out: QuizQuestion[] = [], piles = mix([...by.values()]);
  for (let i = 0; out.length < Math.min(QUIZ_LENGTH, all.length); i++) { const q = piles[i % piles.length].pop(); if (q) out.push(q); }
  return mix(out).map(q => ({ topic: q.topic, q: q.q, a: [...q.a], right: q.right }));
}

export function createQuiz(all: readonly QuizQuestion[]): TableGame<QuizState, QuizMove, QuizView> {
  if (!all.length) throw new Error('The quiz needs questions');
  const game: TableGame<QuizState, QuizMove, QuizView> = {
    id: 'quiz', min: 2, max: 10, usual: 5, seconds: 20,
    start: (seats, rand) => ({ questions: draw(all, rand), n: 0, phase: 'ask', picks: Array(seats).fill(-2), order: [], gains: Array(seats).fill(0), points: Array(seats).fill(0), rights: Array(seats).fill(0) }),
    turns: s => (s.phase == 'ask' ? s.picks.flatMap((p, i) => (p == -2 ? [i] : [])) : []),
    pause: s => (s.phase == 'show' ? 5 : 0),
    next(s) {
      if (s.phase != 'show') return;
      if (s.n + 1 == s.questions.length) { s.phase = 'end'; return; }
      s.n++; s.phase = 'ask'; s.order = []; s.picks.fill(-2); s.gains.fill(0);
    },
    parse(m) {
      if (!m || typeof m != 'object') return null;
      const { n, a } = m as { n?: unknown; a?: unknown };
      return typeof n == 'number' && Number.isInteger(n) && n >= 0 && n < QUIZ_LENGTH && typeof a == 'number' && Number.isInteger(a) && a >= -1 && a < 4 ? { n, a } : null;
    },
    play(s, seat, { n, a }) {
      if (s.phase != 'ask' || n != s.n || s.picks[seat] !== -2) return false;
      s.picks[seat] = a; s.order.push(seat);
      if (s.order.length < s.picks.length) return true;
      s.order.filter(i => s.picks[i] == s.questions[s.n].right).forEach((i, k) => { s.gains[i] = QUIZ_RIGHT + (QUIZ_BONUS[k] ?? 0); s.points[i] += s.gains[i]; s.rights[i]++; });
      s.phase = 'show';
      return true;
    },
    /** A computer player knows nothing: a die says whether it is right. Some seats are better students than others. */
    bot(s, seat, rand) {
      const { right, a } = s.questions[s.n], knows = rand() < 0.4 + ((seat * 3) % 5) * 0.09;
      return { n: s.n, a: knows ? right : (right + 1 + Math.floor(rand() * (a.length - 1))) % a.length };
    },
    /** A person who is too slow has not answered. */
    late: s => ({ n: s.n, a: -1 }),
    view(s, seat) {
      const q = s.questions[s.n];
      return {
        n: s.n, total: s.questions.length, phase: s.phase, topic: q.topic, q: q.q, a: [...q.a],
        answered: s.picks.map(p => p != -2), mine: seat === null ? -2 : s.picks[seat], points: [...s.points], rights: [...s.rights],
        ...(s.phase == 'ask' ? {} : { result: { right: q.right, picks: [...s.picks], gains: [...s.gains] } }),
      };
    },
    over: s => (s.phase == 'end' ? s.points.map(p => 1 + s.points.filter(x => x > p).length) : null),
  };
  return game;
}
