import { beforeBench, insideOf, lengthOf, openDoors, roomAt, roomCentre, shutNear, wayTo, type Door, type Point } from '@pole/shared';
import { STUDY_ROOMS } from '@pole/content';

/** Where a student has to go next: to a free seat in the right room, or out of a building that is not the right one. */
interface Setup {
  doors: readonly Door[]; seats: readonly { x: number; z: number; ry: number }[]; me: { x: number; z: number; sit?: unknown };
  /** Numbers of the seats where somebody sits. */
  taken(): number[];
  /** The name of the room of the next class, '' without one. */
  next(): string;
  /** Somebody follows the line to the school. */
  going(): boolean;
}
const EVERY = 0.2;
export function createGuide({ doors, seats, me, taken, next, going }: Setup) {
  let path: Point[] | null = null, wait = 0, made = '', way: ReturnType<typeof wayTo> | null = null, seat = -1, mark = 0, shut = false;
  const places = Object.values(STUDY_ROOMS).map(r => { const i = doors.findIndex(d => d.key == r.door), c = roomCentre(i); return { ...r, i, c, seats: seats.flatMap((s, n) => roomAt(s.x, s.z) == i && s.x - c.x > r.x[0] && s.x - c.x < r.x[1] && s.z - c.z > r.z[0] && s.z - c.z < r.z[1] ? [n] : []) }; });
  const aim = (i: number, to: Point, name: string) => { if (made != name) { made = name; way = wayTo(openDoors(insideOf(doors[i])), to); } };
  function find(): void {
    const i = roomAt(me.x, me.z), name = next(), place = places.find(p => p.name == name);
    path = null; shut = false;
    if (i < 0 || !place || me.sit) { seat = -1; return; }
    const c = roomCentre(i);
    if (place.i == i) {
      const no = new Set(taken());
      if (!place.seats.includes(seat) || no.has(seat)) seat = place.seats.find(s => !no.has(s)) ?? -1;
      const s = seats[seat];
      if (!s) return;
      const b = beforeBench(s);
      mark = 3.4; aim(i, { x: b.x - c.x, z: b.z - c.z }, 'seat' + seat);
    } else if (going()) { mark = 0; aim(i, { x: 0, z: insideOf(doors[i]).d / 2 - 1.2 }, 'out' + i); } else return;
    path = way!.from({ x: me.x - c.x, z: me.z - c.z })?.map(p => ({ x: p.x + c.x, z: p.z + c.z })) ?? null;
    shut = !!path && lengthOf(path) > 2 && shutNear(insideOf(doors[i]), { x: me.x - c.x, z: me.z - c.z }, 4.5);
  }
  return {
    frame(dt: number) { if ((wait -= dt) <= 0) { wait = EVERY; find(); } if (path) path[0] = { x: me.x, z: me.z }; },
    /** In the world. null: nothing to show. */
    get path() { return path; },
    get mark() { return mark; },
    /** A closed door is in front of you, on the way. */
    get shut() { return shut; },
    /** Metres to the seat, for the card. A room is drawn larger than the map: 1 unit is about 1 metre inside. */
    get left() { return path && mark ? Math.round(lengthOf(path)) : null; },
  };
}
