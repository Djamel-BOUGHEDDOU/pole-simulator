import { RESIDENCES } from '@pole/content';
import type { Places } from '@pole/map';
import { SCHOOLS, STEP, guard, stroll, stroller, turn, type Guard, type Look, type Rand, type Stroller, type World } from '@pole/shared';

/** Enough that the campus is not empty, few enough that whoever you meet may be a player. */
const STUDENTS = 14;
export interface Npc { look: Look; body: Stroller; home: { x: number; z: number }; face?: number; walks: boolean; /** Guards a residence. */ keeps?: Guard; mayGo(n: number): boolean; tooFar(x: number, z: number): boolean }

const always = () => true;

/** The people the computer moves: the same for every player. */
export function createCrowd(w: World, places: Places, rand: Rand, newId: () => number): Npc[] {
  const G = w.graph, core = G.map((_, i) => i).filter(i => Math.hypot((G[i][0] - 10) / 190, (G[i][1] - 20) / 170) < 1);
  // paths inside a residence are only for the people who live there
  const only = G.map(g => { const r = w.residenceAt(g[0], g[1]); return r && RESIDENCES[r.n]?.g; });
  const seed = () => (rand() * 2 ** 31) | 0, crowd: Npc[] = [];
  for (const p of places.people) {
    const walks = p.kind == 'guard' && !p.post, home = { x: p.x, z: p.z }, body = stroller(p.x, p.z, w.nearest(p.x, p.z), rand);
    if (!walks) body.ry = p.face;
    // a guard at a gate looks away from the residence, so it is behind him
    const n = p.kind == 'guard' && p.post ? w.residenceAt(p.x - Math.sin(p.face) * 6, p.z - Math.cos(p.face) * 6)?.n : undefined;
    crowd.push({ look: { id: newId(), kind: p.kind, seed: seed(), name: p.name }, body, home, face: p.post ? p.face : undefined, walks, ...(n && { keeps: guard(body, n, p.face) }), mayGo: always, tooFar: (x, z) => Math.hypot(x - p.x, z - p.z) > 40 });
  }
  for (let i = 0; i < STUDENTS; i++) {
    const g = rand() < 0.45 ? 'f' : 'm', mayGo = (n: number) => !only[n] || only[n] == g, from = core.filter(mayGo);
    const n = from[(rand() * from.length) | 0], x = G[n][0] + rand() * 2, z = G[n][1] + rand() * 2;
    const body = stroller(x, z, n, rand);
    w.bump(body, 0.6);
    crowd.push({ look: { id: newId(), kind: 'student', seed: seed(), g, sch: SCHOOLS[i % 5] }, body, home: { x: 10, z: 0 }, walks: true, mayGo, tooFar: (x, z) => Math.hypot((x - 10) / 190, (z - 20) / 170) > 1 });
  }
  return crowd;
}

/** people: where the players are, so that someone standing still looks at whoever comes close. */
export function stepCrowd(w: World, crowd: Npc[], rand: Rand, people: { x: number; z: number }[]): void {
  for (const c of crowd) {
    if (c.keeps?.busy) continue; // moved by createGuards
    if (c.walks) { stroll(w, c.body, STEP, rand, c); continue; }
    let best = c.look.kind == 'friend' ? 9 : 5, who;
    for (const p of people) { const d = Math.hypot(p.x - c.body.x, p.z - c.body.z); if (d < best) { best = d; who = p; } }
    if (who) turn(c.body, Math.atan2(who.x - c.body.x, who.z - c.body.z), STEP * 5);
    else if (c.look.kind == 'guard') turn(c.body, c.face!, STEP * 4);
  }
}
