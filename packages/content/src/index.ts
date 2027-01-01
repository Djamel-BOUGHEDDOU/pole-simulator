/** The public address of the source code. The licence asks for a link in the game. A changed version that is online must point to its own source. */
export const SOURCE: string = 'https://github.com/Djamel-BOUGHEDDOU/pole-simulator';

/** Who lives where. Boys in 1 and 3, girls in the others, as the owner said. Nobody is sent to 5 and 6 yet. */
export const RESIDENCES: Record<number, { g?: 'm' | 'f'; schools: string[] }> = {
  1: { g: 'm', schools: ['cyber', 'auto', 'nano'] },
  2: { g: 'f', schools: ['nano', 'auto', 'cyber'] },
  3: { g: 'm', schools: ['math', 'ai'] },
  4: { g: 'f', schools: ['math', 'ai'] },
  5: { g: 'f', schools: [] },
  6: { g: 'f', schools: [] },
};
export const mayEnter = (n: number, g: 'm' | 'f' | undefined) => !RESIDENCES[n]?.g || RESIDENCES[n].g == g;
export * from './sonex.ts';
export * from './wolf.ts';
export * from './avatar.ts';
export * from './ambulance.ts';
export * from './fight.ts';
export * from './places.ts';
export * from './kiosk.ts';
export * from './restaurant.ts';
export * from './guards.ts';
export * from './dogs.ts';
export * from './courses.ts';
export * from './quiz.ts';
export * from './chat.ts';
export * from './insults.ts';
export * from './respect.ts';
export * from './arena.ts';
export * from './settings.ts';
export * from './app.ts';
export * from './study.ts';
