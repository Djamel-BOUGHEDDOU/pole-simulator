import { GUARDS, RESIDENCES, mayEnter } from '@pole/content';
import type { Residence } from '@pole/shared';

/** What the guards of the residences say to you, alone and online. The bat comes from the simulation, see sim/guards.ts. */
interface Person { x: number; z: number; kind: string; inside?: number }
interface Hooks<P extends Person> {
  residences: readonly Residence[];
  at(x: number, z: number): Residence | undefined;
  /** Who you are. */
  g(): 'm' | 'f';
  people(): P[];
  say(who: P, text: string): void;
  toast(text: string): void;
  beep(): void;
}
/** Units from the gate where they warn you, and where they forget that they did. */
const WARN = 7, FORGET = 14, HEARD = 40;

export function createGates<P extends Person>(h: Hooks<P>) {
  let warned = 0, inside: Residence | null = null;
  const lives = (n: number) => RESIDENCES[n].g!;
  const speak = (d: Residence, me: Person, text: string) => {
    const c = h.people().filter(p => p.kind == 'guard' && !p.inside && Math.hypot(p.x - d.g[0], p.z - d.g[1]) < HEARD).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
    if (c) h.say(c, text);
  };
  return {
    /** The residence of the others you are in, or null. */
    step(me: Person): Residence | null {
      const d = h.at(me.x, me.z), bad = d && !mayEnter(d.n, h.g()) ? d : null;
      if (bad && bad != inside) { h.toast(`Mahelma ${bad.n} ${GUARDS.toast[lives(bad.n)]}`); h.beep(); speak(bad, me, GUARDS.shout[lives(bad.n)]); warned = bad.n; }
      inside = bad;
      if (!bad) for (const r of h.residences) {
        const far = Math.hypot(me.x - r.g[0], me.z - r.g[1]);
        if (warned == r.n && far > FORGET) warned = 0;
        if (!warned && far < WARN && !mayEnter(r.n, h.g())) { warned = r.n; speak(r, me, GUARDS.warn[lives(r.n)]); }
      }
      return bad;
    },
    /** Why the door in front of you stays closed, or an empty text. */
    closed: () => inside ? `${GUARDS.door[lives(inside.n)]}!` : '',
  };
}
