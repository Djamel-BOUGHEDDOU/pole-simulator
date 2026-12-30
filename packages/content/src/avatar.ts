/** Everything a player can choose about their character. The number of choices must match AVATAR_PARTS in packages/shared (a unit test checks it). */
export const CLOTH: [name: string, colour: string][] = [
  ['Black', '#1b1c21'], ['White', '#eeeeea'], ['Grey', '#7d8490'], ['Navy', '#26324d'],
  ['Blue', '#2f7de1'], ['Turquoise', '#14a88f'], ['Green', '#2f8f4e'], ['Yellow', '#f2b01e'],
  ['Orange', '#e8622a'], ['Red', '#c92f3c'], ['Purple', '#7a4fd6'], ['Brown', '#6d4a34'],
];
export const SKIN: [string, string][] = [['Very light', '#efc6a3'], ['Light', '#e2b088'], ['Medium', '#c48d62'], ['Tan', '#a87048'], ['Brown', '#7d4f33'], ['Dark', '#543524']];
export const HAIR: [string, string][] = [['Black', '#17110e'], ['Dark brown', '#31211a'], ['Brown', '#5b3a24'], ['Light brown', '#8a5f38'], ['Blond', '#c9a05a'], ['Red', '#8f3d1f']];
/** Size of the body, from very short to very tall. 1 is the size of the other students. */
export const HEIGHTS = [0.86, 0.93, 1, 1.07, 1.14];

export interface AvatarRow {
  part: string;
  label: string;
  names?: string[];
  colours?: [string, string][];
  /** A first choice that is not a colour. */
  first?: string;
  only?: 'hair' | 'scarf' | 'hat' | 'girl';
}
export const AVATAR_TABS: { tab: string; rows: AvatarRow[] }[] = [
  { tab: 'Body', rows: [
    { part: 'height', label: 'Height', names: ['Very short', 'Short', 'Medium', 'Tall', 'Very tall'] },
    { part: 'skin', label: 'Skin', colours: SKIN },
    { part: 'eyes', label: 'Glasses', names: ['None', 'Glasses', 'Sunglasses'] },
  ] },
  { tab: 'Hair', rows: [
    { part: 'hj', label: 'Head', names: ['Hair', 'Headscarf'], only: 'girl' },
    { part: 'hair', label: 'Style', names: ['Short', 'Curly', 'Quiff', 'Long', 'Shaved'], only: 'hair' },
    { part: 'hairc', label: 'Colour', colours: HAIR, only: 'hair' },
    { part: 'scarf', label: 'Colour', colours: CLOTH, only: 'scarf' },
  ] },
  { tab: 'Hat', rows: [
    { part: 'hat', label: 'Hat', names: ['None', 'Cap', 'Cap backwards', 'Beanie', 'Bucket hat'] },
    { part: 'hatc', label: 'Colour', colours: CLOTH, only: 'hat' },
  ] },
  { tab: 'Top', rows: [
    { part: 'style', label: 'Style', names: ['Hoodie', 'Jacket', 'T-shirt', 'Long top'] },
    { part: 'top', label: 'Colour', colours: CLOTH, first: 'School' },
  ] },
  { tab: 'Legs', rows: [
    { part: 'leg', label: 'Trousers', colours: CLOTH },
    { part: 'shoe', label: 'Shoes', colours: CLOTH },
  ] },
  { tab: 'Bag', rows: [{ part: 'bag', label: 'Backpack', colours: CLOTH, first: 'None' }] },
];

/** For the dice next to the username. */
export const NICK_WORDS = [
  ['Swift', 'Lucky', 'Sleepy', 'Turbo', 'Pixel', 'Cosmic', 'Silent', 'Sunny', 'Crazy', 'Ninja'],
  ['Fennec', 'Falcon', 'Camel', 'Cactus', 'Dune', 'Robot', 'Comet', 'Tiger', 'Coffee', 'Tajine'],
];
