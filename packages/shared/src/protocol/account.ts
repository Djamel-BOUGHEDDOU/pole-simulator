/** What an account can keep. story: playing alone. sim: the simulation mode, when it exists. */
export const SAVE_SLOTS = ['story', 'sim'] as const;
export type SaveSlot = (typeof SAVE_SLOTS)[number];
/** wins, losses, draws, knock-outs given and taken. */
export type ScoreLine = [wins: number, losses: number, draws: number, kos: number, outs: number];
/** The best of this week in the arena. place: 0 when I did not fight this week. */
export interface ArenaBoard { top: [name: string, ...ScoreLine][]; me: { place: number; week: ScoreLine; ever: ScoreLine } | null }
/** Knock-outs for each time on the floor, with one digit. */
export const ratio = ([, , , kos, outs]: ScoreLine) => (kos / Math.max(1, outs)).toFixed(1);
