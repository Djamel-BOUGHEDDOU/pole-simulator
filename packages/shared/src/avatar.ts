import type { Rand } from './sim/rng.ts';

/** What can be chosen about a character, and how many choices each part has. Names and colours are in packages/content. */
export const AVATAR_PARTS = [
  ['height', 5], ['skin', 6], ['eyes', 3],
  ['hair', 5], ['hairc', 6], ['scarf', 12],
  ['hat', 5], ['hatc', 12],
  ['style', 4], ['top', 13],
  ['leg', 12], ['shoe', 12],
  ['bag', 13],
] as const;
export type AvatarPart = (typeof AVATAR_PARTS)[number][0];
export type Avatar = Record<AvatarPart, number>;
/** The same, as it travels: one small whole number per part, in the order above. */
export type AvatarCode = number[];

export const packAvatar = (a: Avatar): AvatarCode => AVATAR_PARTS.map(([p]) => a[p]);

/** null if anything is missing, extra or out of range. Used on what phones send and on saved games. */
export function parseAvatar(m: unknown): Avatar | null {
  if (!Array.isArray(m) || m.length != AVATAR_PARTS.length) return null;
  const a = {} as Avatar;
  for (const [i, [part, count]] of AVATAR_PARTS.entries()) {
    const v = m[i];
    if (typeof v != 'number' || !Number.isInteger(v) || v < 0 || v >= count) return null;
    a[part] = v;
  }
  return a;
}

/** A new student: ordinary clothes in the school colour, with their own skin and hair. */
export function newAvatar(rand: Rand, g: 'm' | 'f'): Avatar {
  const n = (k: number) => Math.floor(rand() * k);
  return { height: 2, skin: n(6), eyes: 0, hair: g == 'f' ? 3 : n(3), hairc: n(4), scarf: 3, hat: 0, hatc: 0, style: 0, top: 0, leg: 3, shoe: 1, bag: 4 };
}

/** The dice button: anything can come up. */
export const rollAvatar = (rand: Rand): Avatar => parseAvatar(AVATAR_PARTS.map(([, k]) => Math.floor(rand() * k)))!;
