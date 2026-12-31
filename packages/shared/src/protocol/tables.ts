import { TABLE_GAMES, type TableGameId } from '../tables/table.ts';

/** 't' from the phone, about the tables. join: the number of the table. setup: game and seats, only by whoever sat down first. back: I am here again, the computer can stop playing for me. */
export type TableMsg = ['join', number] | ['leave'] | ['setup', TableGameId, number] | ['start'] | ['back'] | ['move', unknown];
export type TablePhase = 'lobby' | 'play' | 'end';
/** What everybody knows about a table: the game, what goes on there, how many players, how many seats. */
export type TableBrief = [game: TableGameId, phase: TablePhase, players: number, seats: number];
export interface TableSeat { name: string; /** The body on this seat. */ id: number; human: boolean; /** The computer plays for them. */ away?: true; /** Wants another match. */ ready?: true }
/** The table where you sit. */
export interface TableHere {
  table: number; game: TableGameId; phase: TablePhase;
  /** Goes up with every match. */ match: number;
  seats: TableSeat[];
  /** Your place among the seats. null: you watch, and play in the next match if there is room. */ seat: number | null;
  /** Your stool. */ stool: number;
  /** Chooses the game. */ host: boolean;
  /** Who else sits here without a seat in this match. */ watching: string[];
  turns: number[];
  /** Seconds left of this turn, or until the next step, and how many there were. */ left: number; len: number;
  /** What the rules let you see. The type belongs to the game. */ view: unknown;
  /** After a match: a place for every seat. */ places: number[] | null;
}
/** 't' to the phone, when something changed. */
export interface TablesNews { all: TableBrief[]; here?: TableHere }

const small = (v: unknown): v is number => typeof v == 'number' && Number.isInteger(v) && v >= 0 && v < 64;

/** The move itself is checked by the game. */
export function parseTable(m: unknown): TableMsg | null {
  if (!Array.isArray(m)) return null;
  if (m.length == 1 && (m[0] == 'leave' || m[0] == 'start' || m[0] == 'back')) return [m[0]];
  if (m.length == 2 && m[0] == 'join' && small(m[1])) return ['join', m[1]];
  if (m.length == 2 && m[0] == 'move') return ['move', m[1]];
  return m.length == 3 && m[0] == 'setup' && TABLE_GAMES.includes(m[1]) && small(m[2]) ? ['setup', m[1], m[2]] : null;
}
