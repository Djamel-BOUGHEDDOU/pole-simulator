import { SOURCE } from './index.ts';

/** What the banner inside says while nobody has built the place yet. Data on purpose: whoever builds a place removes it from here. */
export interface Unbuilt { ar: string; title: string; text: string[]; foot: string }
const WHO = { school: 'the students who study here', residence: 'the students who live here', place: 'the students who come here' };
export function invitation(name: string, kind: keyof typeof WHO): Unbuilt {
  return {
    ar: 'هذا المكان ينتظر من يبنيه',
    title: 'WAITING FOR THE COMMUNITY',
    text: [`The inside of ${name} does not exist yet.`, `It will be built by ${WHO[kind]}.`, 'Bring photos, measurements, a drawing or code.'],
    foot: SOURCE ? SOURCE.replace(/^https:\/\//, '') : 'This is your campus. Build it with us.',
  };
}
export const kindOf = (key: string): keyof typeof WHO => ['ai', 'math', 'cyber', 'nano', 'auto'].includes(key) ? 'school' : key == 'dorm' || /^d\d/.test(key) ? 'residence' : 'place';
