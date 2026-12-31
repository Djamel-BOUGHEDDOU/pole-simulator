import { QUIZ_QUESTIONS } from '@pole/content';
import { createQuiz, domino, four, lastcard, ludo, ronda, tableGames } from '@pole/shared';

/** The games at the tables, one line each. The page has the same list, with their boards: apps/client/src/ui/tables/boards.ts */
export const GAMES = tableGames([domino, lastcard, ludo, ronda, four, createQuiz(QUIZ_QUESTIONS)]);
