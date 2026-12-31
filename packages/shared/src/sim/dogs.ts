import type { Rand } from './rng.ts';
import { go, stroll, stroller, type Stroller } from './stroll.ts';
import { BODY, turn } from './walk.ts';
import type { Body, World } from './world.ts';

/** The two dogs of the campus: a light shepherd between the residences and the ring road, a small nervous one on the square. They never meet. */
export const DOGS = [
  { name: 'shepherd', x: 2, z: 73, run: 13.4, nerve: 0.38, play: 0.36 },
  { name: 'small', x: 10, z: -40, run: 10.5, nerve: 0.16, play: 0.45 },
] as const;
export const SHEPHERD = 0, SMALL = 1;
/** What a dog is doing. Sent as `act`: only for kind 'dog'. */
export const DOG = { none: 0, wag: 1, bark: 2, growl: 3, run: 4, bite: 5, bow: 6, jump: 7, shake: 8, sit: 9, lie: 10, sniff: 11 } as const;
/** Same units as MOVES. */
export const BITE = { damage: 1, push: 5, reach: 1.7, every: 1.6, most: 2 } as const;
/** In HitNews, instead of the number of a kick. */
export const BY_DOG = -2;

/** x, z units around home, and how far it runs after somebody. */
const YARD = 34, LEASH = 50, SEES = 9, CLOSE = 2.4;
const WALK = 4.5, WARN = 1.8, HUNT = 9;
type Mood = 'free' | 'rest' | 'play' | 'follow' | 'warn' | 'hunt' | 'scared' | 'away';

/** Somebody a dog may notice. bite: false for whoever it must leave alone now. */
export interface Passer { body: Body & { sp: number }; bite: boolean }
export interface Dog { id: number; kind: number; body: Stroller; act: number; mood: Mood; /** Seconds in this mood. */ t: number; /** Until it notices people again. */ calm: number; to: Passer['body'] | null; bites: number; cool: number; long: number; spin: number }

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export function createDogs(w: World, rand: Rand, newId: () => number) {
  const free = (n: number) => !w.residenceAt(w.graph[n][0], w.graph[n][1]);
  const dogs: Dog[] = DOGS.map((d, kind) => {
    let n = w.nearest(d.x, d.z);
    if (!free(n)) n = w.graph.reduce((a, g, i) => (free(i) && Math.hypot(g[0] - d.x, g[1] - d.z) < Math.hypot(w.graph[a][0] - d.x, w.graph[a][1] - d.z) ? i : a), w.graph.findIndex((_, i) => free(i)));
    return { id: newId(), kind, body: stroller(w.graph[n][0], w.graph[n][1], n, rand), act: 0, mood: 'free', t: 0, calm: 4 + rand() * 6, to: null, bites: 0, cool: 0, long: 0, spin: 1 };
  });

  function set(d: Dog, mood: Mood, long = 0) {
    d.mood = mood; d.t = 0; d.long = long;
    if (mood == 'free' || mood == 'rest') { d.to = null; d.body.node = w.nearest(d.body.x, d.body.z); d.body.last = -1; d.body.wait = 0; d.body.tm = 0; }
  }
  /** Not through a wall, and not further than the leash. */
  function run(d: Dog, x: number, z: number, sp: number, dt: number) {
    const b = d.body, x0 = b.x, z0 = b.z;
    go(w, b, x, z, Math.min(sp, Math.hypot(x - b.x, z - b.z) / dt), dt, rand);
    if (w.blocked(x0, z0, b.x, b.z) || (dist(b, DOGS[d.kind]) > LEASH && dist(b, DOGS[d.kind]) > Math.hypot(x0 - DOGS[d.kind].x, z0 - DOGS[d.kind].z))) { b.x = x0; b.z = z0; b.sp = 0; }
  }
  const look = (d: Dog, to: { x: number; z: number }, dt: number) => { d.body.sp = 0; turn(d.body, Math.atan2(to.x - d.body.x, to.z - d.body.z), dt * 10); };

  function meet(d: Dog, p: Passer) { // friend or not? decided once for each visit
    const k = DOGS[d.kind], r = rand();
    d.to = p.body; d.bites = 0;
    if (p.bite && r < k.nerve) set(d, 'warn');
    else if (r < k.nerve + k.play) { d.spin = rand() < 0.5 ? -1 : 1; set(d, 'play', 7 + rand() * 6); }
    else if (d.kind == SMALL && p.body.sp > 8) set(d, 'scared', 3 + rand() * 2);
    else set(d, 'follow', 5 + rand() * 6);
  }

  return {
    dogs,
    /** people: everybody outside. Returns who was bitten in this step. */
    step(dt: number, people: readonly Passer[]): { dog: Dog; to: Passer['body'] }[] {
      const out: { dog: Dog; to: Passer['body'] }[] = [];
      if (dt <= 0) return out;
      for (const d of dogs) {
        const k = DOGS[d.kind], b = d.body, home = { x: k.x, z: k.z }, who = d.to && people.find(p => p.body == d.to), far = who ? dist(b, who.body) : Infinity;
        d.t += dt; d.calm = Math.max(0, d.calm - dt); d.cool = Math.max(0, d.cool - dt);
        d.act = DOG.none;
        if (d.to && (!who || far > 26 || ((d.mood == 'warn' || d.mood == 'hunt') && !who.bite))) { d.calm = 15 + rand() * 20; set(d, 'away', 4); }
        switch (d.mood) {
          case 'free': case 'rest': {
            if (!d.calm) {
              let near: Passer | null = null;
              for (const p of people) if (dist(p.body, b) < SEES && (!near || dist(p.body, b) < dist(near.body, b))) near = p;
              if (near) { meet(d, near); break; }
            }
            if (d.mood == 'rest') { b.sp = 0; d.act = d.t < 2 || d.long < 5 ? DOG.sniff : d.long < 10 ? DOG.sit : DOG.lie; if (d.t > d.long) set(d, 'free', 8 + rand() * 14); break; }
            stroll(w, b, dt, rand, { mayGo: free, tooFar: (x, z) => Math.hypot(x - home.x, z - home.z) > YARD, home });
            if (d.t > (d.long || 10)) set(d, 'rest', 3 + rand() * 14);
            break;
          }
          case 'play': { // a bow, circles around the player, a jump, sits down for a while
            const a = Math.atan2(b.x - who!.body.x, b.z - who!.body.z) + d.spin * 0.9, part = d.t % 5;
            if (far > 7) { run(d, who!.body.x, who!.body.z, k.run * 0.8, dt); d.act = DOG.wag; }
            else if (part < 1.1) { look(d, who!.body, dt); d.act = DOG.bow; }
            else if (part < 3.4) { run(d, who!.body.x + Math.sin(a) * 3.4, who!.body.z + Math.cos(a) * 3.4, k.run * 0.75, dt); d.act = DOG.wag; }
            else { look(d, who!.body, dt); d.act = part < 4.2 ? DOG.jump : DOG.bark; }
            if (d.t > d.long) { d.calm = 12 + rand() * 20; set(d, 'away', 5); }
            break;
          }
          case 'follow':
            if (far > CLOSE + 0.8) run(d, who!.body.x, who!.body.z, Math.max(WALK, Math.min(k.run * 0.8, far * 2)), dt); else look(d, who!.body, dt);
            d.act = b.sp ? DOG.wag : DOG.sit;
            if (d.t > d.long) { d.calm = 10 + rand() * 20; set(d, 'away', 5); }
            break;
          case 'warn': // time to walk away
            look(d, who!.body, dt);
            d.act = d.t < 0.7 ? DOG.growl : DOG.bark;
            if (far > SEES + 4) { d.calm = 12 + rand() * 15; set(d, 'away', 4); } else if (d.t > WARN) set(d, 'hunt');
            break;
          case 'hunt':
            d.act = DOG.run;
            if (far > BITE.reach) run(d, who!.body.x, who!.body.z, k.run, dt);
            else {
              look(d, who!.body, dt);
              if (!d.cool && !w.blocked(b.x, b.z, who!.body.x, who!.body.z)) { d.cool = BITE.every; d.bites++; out.push({ dog: d, to: who!.body }); }
            }
            if (d.cool > BITE.every - 0.45) d.act = DOG.bite;
            if ((d.bites >= BITE.most && d.cool < BITE.every - 0.5) || d.t > HUNT || dist(b, home) > LEASH - 1) { d.calm = 35 + rand() * 40; set(d, 'away', 6); }
            break;
          case 'scared': { // runs off, stops, shakes
            const a = Math.atan2(b.x - who!.body.x, b.z - who!.body.z);
            if (far < 11 && d.t < d.long) { run(d, b.x + Math.sin(a) * 6, b.z + Math.cos(a) * 6, k.run, dt); d.act = DOG.run; }
            else { look(d, who!.body, dt); d.act = DOG.shake; if (d.t > d.long + 3) { d.calm = 8 + rand() * 12; set(d, 'free', 10); } }
            break;
          }
          case 'away': { // goes to do something else
            const n = w.graph[w.nearest(home.x, home.z)];
            d.to = null;
            if (dist(b, home) > 6) run(d, n[0], n[1], WALK * 1.5, dt);
            if (d.t > d.long && !w.residenceAt(b.x, b.z)) set(d, 'rest', 3 + rand() * 8);
            break;
          }
        }
        if (d.mood != 'free' && d.mood != 'rest' && d.t > 40) { b.x = w.graph[w.nearest(home.x, home.z)][0]; b.z = w.graph[w.nearest(home.x, home.z)][1]; set(d, 'free', 10); } // whatever holds it
        w.bump(b, BODY * 0.7);
      }
      return out;
    },
  };
}
