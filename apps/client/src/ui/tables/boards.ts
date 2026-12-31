import { QUIZ_QUESTIONS } from '@pole/content';
import { createQuiz, domino, four, lastcard, ludo, ronda, tableGames, type TableGame, type TableGameId } from '@pole/shared';
import type { Board } from './board.ts';
import { board as dominoBoard } from './domino.ts';
import { board as fourBoard } from './four.ts';
import { board as lastcardBoard } from './lastcard.ts';
import { board as ludoBoard } from './ludo.ts';
import { board as quizBoard } from './quiz.ts';
import { board as rondaBoard } from './ronda.ts';

/** The games at the tables and how they look, one line each. The server has the same list: apps/server/src/systems/games.ts */
const ALL: [TableGame<any, any, any>, Board][] = [ // any: each game knows its own state, moves and view
  [domino, dominoBoard],
  [lastcard, lastcardBoard],
  [ludo, ludoBoard],
  [ronda, rondaBoard],
  [four, fourBoard],
  [createQuiz(QUIZ_QUESTIONS), quizBoard],
];
export const GAMES = tableGames(ALL.map(([g]) => g));
export const BOARDS: Partial<Record<TableGameId, Board>> = Object.fromEntries(ALL.map(([g, b]) => [g.id, b]));
