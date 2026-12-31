import { TABLE_GAMES, type TableGame, type TableGameId } from './table.ts';

/** The games that exist. The server and the page each make their own list, because some games need data, like the questions of the quiz. */
export type Games = Partial<Record<TableGameId, TableGame<any, any, any>>>; // any: each game knows its own state, moves and view
export const tableGames = (list: readonly TableGame<any, any, any>[]): Games => Object.fromEntries(list.map(g => [g.id, g]));
export const offered = (games: Games): TableGameId[] => TABLE_GAMES.filter(g => games[g]);
