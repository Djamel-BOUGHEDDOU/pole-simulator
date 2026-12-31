import { ACT, createFleet, type Courier } from './courier.ts';
import { createFoot, type Search } from './foot.ts';
import type { Pt } from './geom.ts';
import type { Rand } from './rng.ts';
import { downhill, drive, type Roads } from './roads.ts';
import { go, stroller, type Stroller } from './stroll.ts';
import { BODY, turn } from './walk.ts';
import type { World } from './world.ts';

/** What an ambulance is doing, sent as its act: the lights always flash, the siren stops once the person is up. */
export const SIREN = 1, DOORS = 2;
export const MAX_AMBULANCES = 2;
/** When every ambulance is busy, one nurse on a bicycle goes to each person who still waits. */
export const MAX_NURSES = 8;
/** Everybody within this distance (units) is sent the ambulance: it is heard before it is seen. */
export const HEAR_SIREN = 110;

export interface Victim { x: number; z: number; ry: number }
export interface Medic { id: number; act: number; body: Stroller; path: Pt[] }
export interface Ambulance { id: number; x: number; z: number; ry: number; sp: number; act: number; phase: 'come' | 'out' | 'care' | 'back' | 'leave'; to: Victim | null; path: Pt[]; park: number; from: number; /** From the ambulance to the person. */ way: Pt[]; crew: Medic[]; t: number; close: number }

const TOP = 15, CREW = 2, RUN = 9.5, LANE = 0.75, SIDE = 1.4;
/** They kneel next to the chest and the head: a person who is knocked out lies on the back, the head behind. */
const CHEST = 0.5, HEAD = 1.6;
/** Seconds. */
const CARE = 4.5, HELP_UP = 1.6, LATE_ON_FOOT = 25, LATE_BACK = 14, LATE_ON_ROAD = 45, GIVE_UP = 75;
/** Squares of ground looked at in one step. A whole search in one step once stopped the game for more than a second. */
const LOOK_AT = 1500, LOOK_NEXT_DOOR = 2500;
/** Beyond this distance (units) nobody sees it appear or disappear. */
const HIDDEN = 74, NEXT_DOOR = 14, NEAR_CAR = 4.5;
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export interface Rescue {
  cars: Ambulance[];
  readonly medics: Medic[];
  /** On their bicycles, alone. */
  readonly nurses: Courier[];
  call(v: Victim): void;
  /** Left the game: nobody to help any more. */
  forget(v: Victim): void;
  /** Units to the ambulance, the medics or the nurse that come for this person. -1: waits for help. */
  distance(v: Victim): number;
  /** players: everybody who could see an ambulance. Returns who is back on their feet. */
  step(dt: number, players: { x: number; z: number }[]): Victim[];
}

export function createRescue(w: World, r: Roads, rand: Rand, newId: () => number): Rescue {
  const cars: Ambulance[] = [], queue: { v: Victim; t: number }[] = [], foot = createFoot(w), parks = new Map<number, number>();
  r.at.forEach((p, i) => { const c = foot.cell(p[0], p[1]); if (c >= 0) parks.set(c, i); });
  const point = (i: number) => ({ x: r.at[i][0], z: r.at[i][1] });
  /** On the right-hand side of the road. */
  const lane = (nodes: number[]): Pt[] => nodes.map((n, i) => {
    const a = r.at[nodes[Math.max(0, i - 1)]], b = r.at[nodes[Math.min(nodes.length - 1, i + 1)]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [r.at[n][0] - ((b[1] - a[1]) / L) * LANE, r.at[n][1] + ((b[0] - a[0]) / L) * LANE];
  });

  /** The person an ambulance is being found for. */
  let looking: { v: Victim; search: Search } | null = null;

  function send(v: Victim, found: { goal: number; path: Pt[] } | null, players: { x: number; z: number }[]) {
    // park where the medics have the shortest way on foot. Nowhere: as near as the road goes, and they are helped along
    let park = found?.goal ?? 0;
    if (!found) for (let i = 1; i < r.at.length; i++) if (dist(point(i), v) < dist(point(park), v)) park = i;
    // start where nobody sees it, from outside the campus when that is not too far
    const f = drive(r, park), far = (i: number) => Math.min(...[v, ...players].map(p => dist(p, point(i))));
    let from = -1, best = Infinity;
    for (let i = 0; i < r.at.length; i++) {
      if (!(f[i] < 400)) continue;
      const cost = Math.abs(f[i] - 130) + (r.exits.includes(i) ? 0 : 60) + Math.max(0, HIDDEN - far(i)) * 50 + rand() * 25;
      if (cost < best) { best = cost; from = i; }
    }
    const nodes = downhill(r, f, from), path = lane(nodes), [a, b] = [path[0], path[1] ?? path[0]];
    cars.push({ id: newId(), x: a[0], z: a[1], ry: Math.atan2(b[0] - a[0], b[1] - a[1]), sp: TOP, act: SIREN, phase: 'come', to: v, path: path.slice(1), park, from: nodes.at(-2) ?? park, way: found?.path ?? [[v.x, v.z]], crew: [], t: 0, close: 0 });
  }

  /** Moves along the path. True when it has arrived. */
  function roll(c: Ambulance, dt: number, stop: boolean, players: { x: number; z: number }[]): boolean {
    let left = 0, p: { x: number; z: number } = c;
    for (const q of c.path.slice(0, 12)) { const n = { x: q[0], z: q[1] }; left += dist(p, n); p = n; }
    const ahead = c.path[1] ?? c.path[0], bend = ahead ? Math.abs(Math.atan2(Math.sin(Math.atan2(ahead[0] - c.x, ahead[1] - c.z) - c.ry), Math.cos(Math.atan2(ahead[0] - c.x, ahead[1] - c.z) - c.ry))) : 0;
    let want = TOP / (1 + bend * 1.6);
    if (stop) want = Math.min(want, 1.5 + left * 0.9);
    // slows down for people on the road, but nobody can block it
    if (players.some(q => { const dx = q.x - c.x, dz = q.z - c.z, f = dx * Math.sin(c.ry) + dz * Math.cos(c.ry); return f > 0 && f < 12 && Math.abs(dx * Math.cos(c.ry) - dz * Math.sin(c.ry)) < 2.2; })) want = Math.min(want, 4);
    c.sp += Math.max(-22 * dt, Math.min(9 * dt, want - c.sp));
    let go = c.sp * dt;
    while (c.path.length && go > 0) {
      const [x, z] = c.path[0], d = Math.hypot(x - c.x, z - c.z);
      if (d <= go) { c.x = x; c.z = z; go -= d; c.path.shift(); } else { c.x += ((x - c.x) / d) * go; c.z += ((z - c.z) / d) * go; go = 0; }
    }
    // the nose points a little further along the road, so it does not turn by jerks
    let aim = c.path[0];
    for (const q of c.path) { aim = q; if (Math.hypot(q[0] - c.x, q[1] - c.z) > 4) break; }
    if (aim && Math.hypot(aim[0] - c.x, aim[1] - c.z) > 0.5) turn(c, Math.atan2(aim[0] - c.x, aim[1] - c.z), dt * 7);
    return !c.path.length;
  }

  const back = (c: Ambulance, i: number) => ({ x: c.x - Math.sin(c.ry) * 5 + Math.cos(c.ry) * (i ? -0.8 : 0.8), z: c.z - Math.cos(c.ry) * 5 - Math.sin(c.ry) * (i ? -0.8 : 0.8) });
  const lying = (v: Victim, i: number) => { const b = i ? HEAD : CHEST; return { x: v.x - Math.sin(v.ry) * b, z: v.z - Math.cos(v.ry) * b }; };
  const beside = (v: Victim, i: number) => { const s = i ? -SIDE : SIDE, p = lying(v, i); return { x: p.x + Math.cos(v.ry) * s, z: p.z - Math.sin(v.ry) * s }; };
  /** Along the path, then to the exact place. */
  function walkTo(m: Medic, to: { x: number; z: number }, dt: number) {
    const b = m.body, near = (p: Pt, d: number) => Math.hypot(p[0] - b.x, p[1] - b.z) < d;
    while (m.path.length && near(m.path[0], 1.1)) m.path.shift();
    if (m.path.length > 2 && near(m.path[2], 2.9)) m.path.shift();
    const p = m.path.length > 1 ? m.path[0] : [to.x, to.z], d = dist(b, to);
    if (d > 0.4) go(w, b, p[0], p[1], m.path.length > 1 ? RUN : Math.min(RUN, 2 + d * 2.5, d / dt), dt, rand);
  }
  /** Round the side of the ambulance, not through it. */
  function along(c: Ambulance, way: Pt[], i: number): Pt[] {
    const out = way.findIndex(p => Math.hypot(p[0] - c.x, p[1] - c.z) > NEAR_CAR), rest = out < 0 ? way.slice(-1) : way.slice(out), [x, z] = rest[0];
    const s = Math.sin(c.ry), k = Math.cos(c.ry), ahead = (x - c.x) * s + (z - c.z) * k, right = (x - c.x) * k - (z - c.z) * s >= 0 ? 1 : -1, o = right * (2.4 + i * 0.7);
    const side = (f: number): Pt => [c.x + s * f + k * o, c.z + k * f - s * o];
    return ahead > -3 ? [side(-4.5), ...(ahead > 0 ? [side(0)] : []), ...(ahead > 3 ? [side(4.5)] : []), ...rest] : rest;
  }

  function away(c: Ambulance) {
    c.phase = 'leave'; c.act = 0; c.t = 0; c.crew = []; c.to = null;
    // straight on rather than turning round on the spot, unless the road ends here
    let path: number[] = [], best = Infinity;
    for (const closed of [c.from, -1]) {
      const f = drive(r, c.park, closed);
      for (const e of r.exits) if (f[e] < best) { best = f[e]; path = downhill(r, f, e).reverse(); }
      if (path.length) break;
    }
    c.path = lane(path);
  }

  function care(c: Ambulance, v: Victim, path: (i: number) => Pt[]) { c.to = v; c.phase = 'out'; c.act = SIREN | DOORS; c.t = 0; c.sp = 0; c.close = 0; c.crew.forEach((m, i) => { m.path = path(i); m.act = ACT.none; }); }
  function goBack(c: Ambulance) { c.phase = 'back'; c.t = 0; c.act = DOORS; c.crew.forEach((m, i) => { const way = along(c, c.way, i).reverse(), k = way.reduce((b, p, j) => (Math.hypot(p[0] - m.body.x, p[1] - m.body.z) < Math.hypot(way[b][0] - m.body.x, way[b][1] - m.body.z) ? j : b), 0); m.path = [...way.slice(k), [back(c, i).x, back(c, i).z]]; }); }
  // a nurse kneels next to the chest, on the side that is free
  const clear = (v: Victim, i: number) => { const p = beside(v, i), b = { x: p.x, z: p.z }; w.bump(b, BODY); return Math.hypot(b.x - p.x, b.z - p.z); };
  const chest = (v: Victim) => { const p = lying(v, 0), s = clear(v, 0) < 0.1 ? 1 : -1; return { x: p.x + Math.cos(v.ry) * SIDE * s, z: p.z - Math.sin(v.ry) * SIDE * s }; };
  const bikes = createFleet(w, rand, newId, 0, { at: chest, reach: 0.9, face: v => lying(v, 0), act: ACT.press, after: ACT.kneel, done: CARE, time: CARE + HELP_UP, package: false, again: 45 });
  const busy = () => bikes.riders.filter(n => n.phase != 'leave').length;
  const take = (i: number) => queue.splice(i, 1)[0].v;

  return {
    cars,
    get medics() { return cars.flatMap(c => c.crew); },
    nurses: bikes.riders,
    call(v) { if (!bikes.riders.some(n => n.to == v && n.phase != 'leave' && n.act != ACT.kneel) && looking?.v != v && !queue.some(q => q.v == v) && !cars.some(c => c.to == v)) queue.push({ v, t: 0 }); },
    forget(v) {
      if (looking?.v == v) looking = null;
      const i = queue.findIndex(q => q.v == v);
      if (i >= 0) queue.splice(i, 1);
      for (const c of cars) if (c.to == v) c.to = null;
    },
    distance(v) {
      const c = cars.find(c => c.to == v);
      if (c) return Math.min(dist(c, v), ...c.crew.map(m => dist(m.body, v)));
      const n = bikes.riders.find(n => n.to == v);
      return n ? dist(n.body, v) : -1;
    },
    step(dt, players) {
      const up: Victim[] = [];
      for (const q of queue) q.t += dt;
      if (!looking && queue.length && cars.length < MAX_AMBULANCES) { const v = take(0); looking = { v, search: foot.begin(v, parks) }; }
      if (looking) {
        const found = looking.search(LOOK_AT);
        if (found !== undefined) { send(looking.v, found, players); looking = null; }
      }
      // one in each step: finding the way takes a moment
      if (queue.length && cars.length >= MAX_AMBULANCES && busy() < MAX_NURSES) bikes.order(take(0));
      for (const n of bikes.step(dt, [], players as Victim[])) up.push(n.to);
      while (queue.length && queue[0].t > GIVE_UP) up.push(take(0)); // too many people at once: gets up alone
      for (const c of [...cars]) {
        c.t += dt;
        for (const m of c.crew) m.body.sp = 0;
        const v = c.to;
        if (c.phase == 'leave') {
          if (roll(c, dt, false, players) || (c.t > 2 && !players.some(p => dist(p, c) < HIDDEN)) || c.t > LATE_ON_ROAD) cars.splice(cars.indexOf(c), 1);
        } else if (c.phase == 'come') {
          const there = roll(c, dt, true, players);
          if (!v) { away(c); continue; }
          if (!there && c.t < LATE_ON_ROAD) continue;
          if (!there) { const p = point(c.park); c.x = p.x; c.z = p.z; }
          c.path = [];
          for (let i = 0; i < CREW; i++) { const p = back(c, i), b = stroller(p.x, p.z, 0, rand); w.bump(b, BODY); b.ry = c.ry + Math.PI; c.crew.push({ id: newId(), body: b, act: ACT.none, path: [] }); }
          care(c, v, i => along(c, c.way, i));
        } else if (c.phase == 'out') {
          if (!v) { goBack(c); continue; }
          if (c.t > LATE_ON_FOOT) c.crew.forEach((m, i) => { const p = beside(v, i); m.body.x = p.x; m.body.z = p.z; });
          c.crew.forEach((m, i) => walkTo(m, beside(v, i), dt));
          if (c.crew.every(m => dist(m.body, v) < 3)) c.close += dt;
          if (c.close > 1.2 || c.crew.every((m, i) => dist(m.body, beside(v, i)) < 0.9 || dist(m.body, v) < 1.4)) { c.phase = 'care'; c.t = 0; c.crew[0].act = ACT.press; c.crew[1].act = ACT.kneel; }
        } else if (c.phase == 'care') {
          if (v) c.crew.forEach((m, i) => { const p = lying(v, i); turn(m.body, Math.atan2(p.x - m.body.x, p.z - m.body.z), dt * 9); });
          if (v && c.t < CARE) continue;
          // the person sits up and stands: the medics stay next to them for a moment
          if (v) { up.push(v); c.to = null; c.act = DOORS; c.t = CARE; c.crew[0].act = ACT.kneel; continue; }
          if (c.t < CARE + HELP_UP && c.act == DOORS) continue;
          for (const m of c.crew) m.act = ACT.none;
          // somebody else is lying right here: no need to go back to the ambulance first
          const near = looking ? -1 : queue.findIndex(q => dist(q.v, c.crew[0].body) < NEXT_DOOR);
          if (near >= 0) {
            const next = take(near), here = foot.cell(c.crew[0].body.x, c.crew[0].body.z), found = foot.begin(next, new Map([[here, 0]]))(LOOK_NEXT_DOOR);
            c.way = [...c.way, ...(found?.path ?? [[next.x, next.z] as Pt])]; // back the way they came
            care(c, next, () => found?.path.slice() ?? []);
          } else goBack(c);
        } else {
          c.crew = c.crew.filter((m, i) => { const p = back(c, i); walkTo(m, p, dt); return dist(m.body, p) > 1.3 && c.t < LATE_BACK; });
          if (!c.crew.length) away(c);
        }
      }
      return up;
    },
  };
}
