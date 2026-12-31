import { domino, tableGames, type TableGame, type TableGameId } from '@pole/shared';
import type { Board } from './board.ts';
import { board as dominoBoard } from './domino.ts';

/** The games at the tables and how they look, one line each. The server has the same list: apps/server/src/systems/games.ts */
const ALL: [TableGame<any, any, any>, Board][] = [ // any: each game knows its own state, moves and view
  [domino, dominoBoard],
];
export const GAMES = tableGames(ALL.map(([g]) => g));
export const BOARDS: Partial<Record<TableGameId, Board>> = Object.fromEntries(ALL.map(([g, b]) => [g.id, b]));
