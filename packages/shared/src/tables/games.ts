import * as all from './all.ts';
import { TABLE_GAMES, type TableGame, type TableGameId } from './table.ts';

const known: Partial<Record<TableGameId, TableGame<any, any, any>>> = all; // any: each game knows its own state, moves and view
/** Only games that exist are offered. */
export const OFFERED: readonly TableGameId[] = TABLE_GAMES.filter(g => known[g]);
export const GAMES: typeof known = Object.fromEntries(OFFERED.map(g => [g, known[g]]));
