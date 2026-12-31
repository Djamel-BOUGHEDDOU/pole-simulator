import { COURSES } from '@pole/content';
import { RACE_BIKE, STEP, createRaces, createRecords, onFoot, type Look, type RaceMsg, type RaceState, type Rider, type World } from '@pole/shared';

const KEPT = 'polelife-races';
interface Me { x: number; z: number; ry: number; sp: number; jh: number; vy?: number; v?: number; sr?: number }
export interface AloneHooks { world: World; me: Me; free(): boolean; prepare(): void; /** On the race bike, or off: -1. */ ride(bike: number): void }
/** A runner of the computer, between two steps. */
export interface Drawn { look: Look; x: number; z: number; ry: number; sp: number; act: number; v: number }

function records() {
  let saved: any = []; // any: from the browser's storage
  try { saved = JSON.parse(localStorage.getItem(KEPT) ?? '[]'); } catch { /* unreadable: start again */ }
  if (!Array.isArray(saved)) saved = [];
  return createRecords(5, saved, (s, b) => {
    saved = [...saved.filter((o: any) => o.course != s.course || o.laps != s.laps || o.bike != s.bike), { ...s, ...b }]; // any: from the browser's storage
    try { localStorage.setItem(KEPT, JSON.stringify(saved)); } catch { /* not kept */ }
  });
}

/** Races while playing alone: the server's code, in the page. The player is moved by the game, everybody else from here. */
export function createAlone(h: AloneHooks) {
  let ids = 5000, acc = 0, riding = false;
  const body: Rider = onFoot({ x: 0, z: 0, ry: 0, sp: 0, jh: 0, vy: 0 }), who = { id: 0, name: 'You', body }, me = h.me, was = new Map<number, { x: number; z: number; ry: number }>();
  const races = createRaces(h.world, COURSES, Math.random, () => ++ids, { records: records(), free: h.free, prepare: h.prepare });
  const take = () => { body.x = me.x; body.z = me.z; body.ry = me.ry; body.v = me.v ?? 0; };
  return {
    message(m: RaceMsg) { take(); races.message('me', who, m); },
    quit() { races.leave('me', 'gave'); if (riding) h.ride(-1); riding = false; },
    /** Seconds until the start, or since. null: the state says it. */
    get clock() { return races.time('me'); },
    step(dt: number) {
      acc = Math.min(0.25, acc + dt);
      while (acc >= STEP) {
        acc -= STEP;
        take();
        was.clear();
        for (const p of races.people) was.set(p.look.id, { x: p.body.x, z: p.body.z, ry: p.body.ry });
        races.step();
        if (body.bike >= RACE_BIKE != riding) h.ride((riding = !riding) ? body.bike : -1);
        if (races.held('me')) { me.x = body.x; me.z = body.z; me.ry = body.ry; me.v = me.sr = me.sp = me.jh = me.vy = 0; }
      }
    },
    get people(): Drawn[] {
      const k = acc / STEP;
      return races.people.map(({ look, body: b, act }) => {
        const p = was.get(look.id) ?? b, jump = Math.hypot(p.x - b.x, p.z - b.z) > 3 ? 1 : k;
        let turn = (b.ry - p.ry) % 6.2832;
        if (turn > Math.PI) turn -= 6.2832; else if (turn < -Math.PI) turn += 6.2832;
        return { look, x: p.x + (b.x - p.x) * jump, z: p.z + (b.z - p.z) * jump, ry: p.ry + turn * jump, sp: b.sp, act, v: b.v };
      });
    },
    news: (again?: boolean): RaceState | null => races.news('me', again),
  };
}
