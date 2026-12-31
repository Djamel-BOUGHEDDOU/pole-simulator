import type { Rand } from '../sim/rng.ts';

/** Every game that can be played at a table. The order is the order on screen. */
export const TABLE_GAMES = ['domino', 'lastcard', 'ludo', 'ronda', 'four', 'quiz'] as const;
export type TableGameId = (typeof TABLE_GAMES)[number];

/**
 * The rules of one game, and nothing else: no clock, no names, no screen, no network.
 * S: the whole state, only ever on the server (or in the page when somebody plays alone). M: a move. V: what one seat may see.
 * Everything is plain JSON. Chance comes only from `rand`.
 */
export interface TableGame<S = unknown, M = unknown, V = unknown> {
  id: TableGameId;
  /** How many people play. */
  min: number; max: number; usual: number;
  /** Seconds for one turn. Afterwards the computer moves for that seat. */
  seconds: number;
  start(seats: number, rand: Rand): S;
  /** Who may move now. Several at once in games where everybody answers. Empty only when it is over, or while `pause` runs. */
  turns(s: S): number[];
  /** Seconds in which nobody moves (a result to read). Then `next` is called. 0: none. */
  pause?(s: S): number;
  next?(s: S, rand: Rand): void;
  /** From the network: a move with the right shape, or null. Says nothing about whether it is allowed. */
  parse(m: unknown): M | null;
  /** Checks everything, then changes `s`. false: not allowed, and nothing changed. */
  play(s: S, seat: number, move: M, rand: Rand): boolean;
  /** What the computer does for this seat. Always allowed. It decides only from what this seat may see. */
  bot(s: S, seat: number, rand: Rand): M;
  /** What happens when the time of a real player is over, where it is not what the computer would do: no answer in the quiz. Always allowed. */
  late?(s: S, seat: number): M;
  /** seat null: somebody who watches. Never contains a secret of another seat. */
  view(s: S, seat: number | null): V;
  /** null while it goes on. Then a place for every seat, 1 is the winner, equal places for a draw. */
  over(s: S): number[] | null;
}
