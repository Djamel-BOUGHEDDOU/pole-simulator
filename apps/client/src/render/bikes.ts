import { ACT, BIKE_REACH, RACE_BIKE, type BikeState } from '@pole/shared';

/** any: Three.js r128 has no types. */
interface Thing { x: number; z: number; g: any }
interface Person { x: number; z: number; y: number; ry: number; sp: number; jh: number; act?: number; g: any }
interface Me extends Person { ride: 0 | 'bike' | 'board'; cycle?: Thing; v: number; sr: number }
interface Tools { things: Thing[]; /** The bike of a race, made when it is needed. */ lent(): Thing; me: Me; height(x: number, z: number): number }

/** SEEN: a standing bike further away than this is not drawn. */
const LEAN = 0.16, WHEEL = 0.62, SEEN = 110;

/** The campus bikes while playing online: the server says where each one is and who is on it. Your own is drawn by the game, like alone. */
export function createBikes({ things, lent, me, height }: Tools) {
  let race: Thing | null = null;
  let list: BikeState[] = [];
  const riders: (Person | null)[] = things.map(() => null);
  return {
    set(l: BikeState[]) { list = l; },
    /** Is there a free one in reach? */
    near: () => list.some(([x, z, , by]) => !by && Math.hypot(x / 100 - me.x, z / 100 - me.z) < BIKE_REACH),
    /** You got on this one, or off: -1. */
    ride(i: number) {
      me.ride = i < 0 ? 0 : 'bike';
      me.v = me.sr = 0;
      if (i >= RACE_BIKE) race ??= lent();
      if (race) race.g.visible = i >= RACE_BIKE; // taken back at the end
      if (i >= 0) me.cycle = i >= RACE_BIKE ? race! : things[i];
    },
    /** Once per frame, after everybody has moved. */
    step(dt: number, actor: (id: number) => Person | undefined) {
      list.forEach(([x, z, ry, by], i) => {
        const u = things[i];
        if (!u) return;
        const c = by ? actor(by) : undefined, on = c && c != me && c.act == ACT.ride ? c : null, was = riders[i];
        if (was && was != on) was.g.rotation.x = was.g.rotation.z = 0;
        riders[i] = on;
        if (me.ride && me.cycle == u) { u.g.visible = true; return; }
        u.g.rotation.order = 'YXZ';
        if (on) {
          const sx = Math.sin(on.ry), sz = Math.cos(on.ry), tilt = -Math.atan((height(on.x + sx, on.z + sz) - height(on.x - sx, on.z - sz)) / 2);
          u.g.visible = on.g.visible;
          u.g.position.set(on.x, on.y + on.jh, on.z);
          u.g.rotation.set(tilt, on.ry, 0);
          on.g.rotation.order = 'YXZ';
          on.g.rotation.x = tilt;
          for (const w of u.g.children) if (w.userData.w) w.rotation.x += on.sp * dt / WHEEL;
          return;
        }
        u.x = x / 100; u.z = z / 100;
        u.g.visible = by ? !!c : Math.hypot(u.x - me.x, u.z - me.z) < SEEN; // its rider is out of sight, and so is the bike
        u.g.position.set(u.x, height(u.x, u.z), u.z);
        u.g.rotation.set(0, ry / 1000, LEAN);
      });
    },
  };
}
