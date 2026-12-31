import { ACT } from './courier.ts';
import { createFoot, type Foot, type Search } from './foot.ts';
import type { Pt } from './geom.ts';
import type { Rand } from './rng.ts';
import { go, type Stroller } from './stroll.ts';
import { BODY, turn } from './walk.ts';
import type { Body, World } from './world.ts';

/** The police bat of the guards. Same units as MOVES, but nobody can ask for it: only the guards have one. far: whoever is further away when it lands is missed. */
export const BAT = { act: ACT.bat, time: 0.6, hit: 0.28, every: 1.2, reach: 2.4, far: 3, damage: 1, push: 9 } as const;
/** In HitNews, instead of the number of a kick. */
export const BY_BAT = -1;

/** A guard at a gate. n: the residence behind him. x, z, face: his post. body is moved from here only while he is busy. */
export interface Guard { body: Stroller; n: number; x: number; z: number; face: number; act: number; /** Runs after somebody, or walks back. */ busy: boolean; t: number; cool: number; late: number; way: Pt[]; to: Body | null }
/** Somebody who must not be where he is. n: the residence he is in. */
export interface Intruder { body: Body; n: number }

/** A little faster than a running student: whoever goes in does not get far. */
const CHASE = 14, BACK = 6, CLOSE = 1.3;
/** The way is looked for again when the intruder has moved this far (units) from where it leads. */
const STALE = 4;
const SQUARES = 1200, STRAIGHT = 16, HOME = 0.6;
/** Seconds without a swing after which a guard is put back at his post, whatever holds him. */
const LATE = 40;
const dist = (a: Body, b: Body) => Math.hypot(a.x - b.x, a.z - b.z);

export const guard = (body: Stroller, n: number, face: number): Guard => ({ body, n, x: body.x, z: body.z, face, act: ACT.none, busy: false, t: -1, cool: 0, late: 0, way: [], to: null });

export function createGuards(w: World, rand: Rand, guards: Guard[]) {
  // the maps of squares are made when somebody first needs them. The second one is for gaps where only a thin person fits
  const feet: Foot[] = [], WIDTHS = [BODY * 0.8, 0.2];
  let looking: { g: Guard; to: Body; width: number; search: Search } | null = null;

  function look(g: Guard, to: Body, width: number) {
    const foot = feet[width] ??= createFoot(w, WIDTHS[width]), here = new Map<number, number>();
    for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) here.set(foot.cell(g.body.x + i, g.body.z + k), 0); // he may stand against a wall himself
    looking = { g, to, width, search: foot.begin(to, here) };
  }

  /** Nothing between these two places, for something of this radius: a body that runs, or a bat. */
  function clear(a: Body, b: Body, r: number) {
    const d = dist(a, b), n = Math.ceil(d / 0.8);
    if (d > STRAIGHT) return false;
    let x = a.x, z = a.z;
    for (let i = 1; i < n; i++) {
      const p = { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }, { x: px, z: pz } = p;
      w.bump(p, r);
      if (Math.hypot(p.x - px, p.z - pz) > 0.05 || w.blocked(x, z, px, pz)) return false;
      x = px; z = pz;
    }
    return !w.blocked(x, z, b.x, b.z);
  }

  function run(g: Guard, to: Body, sp: number, dt: number) {
    const b = g.body, straight = clear(b, to, BODY * 0.8);
    if (straight) { g.way = []; g.to = null; }
    else if (!looking && (!g.to || dist(g.to, to) > STALE || (g.way.length == 1 && Math.hypot(g.way[0][0] - b.x, g.way[0][1] - b.z) < 1.1))) look(g, { x: to.x, z: to.z }, 0);
    while (g.way.length > 1 && Math.hypot(g.way[0][0] - b.x, g.way[0][1] - b.z) < 1.1) g.way.shift();
    if (!straight && g.to && !g.way.length) { b.sp = 0; turn(b, Math.atan2(to.x - b.x, to.z - b.z), dt * 9); return; } // no way there: waits until they come out
    const [x, z] = g.way[0] ?? [to.x, to.z], x0 = b.x, z0 = b.z;
    go(w, b, x, z, Math.min(sp, Math.hypot(x - b.x, z - b.z) / dt), dt, rand);
    if (w.blocked(x0, z0, b.x, b.z)) { b.x = x0; b.z = z0; }
  }

  /** Runs to the intruder and swings. True at the moment the bat lands. */
  function chase(g: Guard, to: Body, dt: number): boolean {
    const b = g.body, face = Math.atan2(to.x - b.x, to.z - b.z);
    if (g.t >= 0) {
      const before = g.t, now = before + dt;
      g.t = now < BAT.time ? now : -1;
      if (before < BAT.hit && dist(b, to) > CLOSE) run(g, to, CHASE, dt); else { b.sp = 0; turn(b, face, dt * 14); }
      return before < BAT.hit && now >= BAT.hit && dist(b, to) < BAT.far;
    }
    if (dist(b, to) > (g.cool > 0 ? CLOSE : BAT.reach) || !clear(b, to, 0.05)) run(g, to, CHASE, dt);
    else { b.sp = 0; turn(b, face, dt * 14); if (g.cool <= 0) { g.t = 0; g.cool = BAT.every; } }
    return false;
  }

  return {
    guards,
    /** intruders: only those who may be hit now. Returns whom the bats have reached in this step. */
    step(dt: number, intruders: readonly Intruder[]): { guard: Guard; to: Body }[] {
      const out: { guard: Guard; to: Body }[] = [];
      if (dt <= 0) return out; // a frame without time: nothing to divide by
      if (looking) {
        const found = looking.search(SQUARES);
        if (found === null && !looking.width) look(looking.g, looking.to, 1);
        else if (found !== undefined) { looking.g.way = found?.path ?? []; looking.g.to = looking.to; looking = null; }
      }
      for (const g of guards) {
        let who: Body | null = null;
        for (const i of intruders) if (i.n == g.n && (!who || dist(i.body, g.body) < dist(who, g.body))) who = i.body;
        g.cool = Math.max(0, g.cool - dt);
        g.late = g.busy && g.t < 0 ? g.late + dt : 0;
        if (g.late > LATE) { g.body.x = g.x; g.body.z = g.z; g.way = []; g.to = null; g.late = 0; }
        if (who) {
          g.busy = true;
          if (chase(g, who, dt)) out.push({ guard: g, to: who });
        } else if (g.busy) {
          g.t = -1;
          if (dist(g.body, g) > HOME) run(g, g, BACK, dt);
          else { g.busy = false; g.body.sp = 0; g.way = []; g.to = null; }
        }
        g.act = g.t >= 0 ? ACT.bat : ACT.none;
      }
      return out;
    },
  };
}
