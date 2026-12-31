/** The public address of the source code. The licence asks for a link in the game. A changed version that is online must point to its own source. */
export const SOURCE: string = 'https://github.com/Djamel-BOUGHEDDOU/pole-simulator';

/** Who lives where. 5 is for girls but nobody is sent there yet; 6 is for foreign students, anyone may enter. */
export const RESIDENCES: Record<number, { g?: 'm' | 'f'; schools: string[] }> = {
  1: { g: 'm', schools: ['cyber', 'auto', 'nano'] },
  2: { g: 'f', schools: ['nano', 'auto', 'cyber'] },
  3: { g: 'm', schools: ['math', 'ai'] },
  4: { g: 'f', schools: ['math', 'ai'] },
  5: { g: 'f', schools: [] },
  6: { schools: [] },
};
export * from './sonex.ts';
export * from './wolf.ts';
export * from './avatar.ts';
export * from './ambulance.ts';
export * from './fight.ts';
export * from './places.ts';
export * from './kiosk.ts';
