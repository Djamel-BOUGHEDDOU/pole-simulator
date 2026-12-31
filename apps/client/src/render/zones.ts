/* Detail that only exists around the player. Every building has a plain shape that is always there; what is only worth seeing from near is
   downloaded and built when somebody comes close, and given back when they leave. The server knows nothing about it. */

/** Units: 120 m and 160 m. The gap keeps somebody who walks along the edge from loading the same thing again and again. */
export const LOAD_WITHIN = 60, RELEASE_BEYOND = 80;
const LOOK_EVERY = 0.4, TRY_AGAIN = 30;

export interface Zone { name: string; x: number; z: number; load(): Promise<(tools: any) => void> } // any: Three.js r128 has no types
interface Held extends Zone { group: any; busy: boolean; near: boolean; wait: number }

/** Gives back everything the graphics chip holds for this object. What is shared with others comes back by itself when it is drawn again. */
export function release(object: any) {
  object.parent?.remove(object);
  object.traverse((o: any) => {
    o.geometry?.dispose();
    for (const m of [o.material ?? []].flat()) {
      for (const v of Object.values<any>(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
}

export function createZones(k: { T: any; scene: any; height(x: number, z: number): number; tools: any }, list: readonly Zone[]) {
  const zones: Held[] = [];
  let due = 0;
  const add = (z: Zone) => { zones.push({ ...z, group: null, busy: false, near: false, wait: 0 }); };
  list.forEach(add);

  async function open(z: Held) {
    z.busy = true;
    try {
      const draw = await z.load();
      if (!z.near) return; // gone again before it arrived
      const group = new k.T.Group();
      group.position.set(z.x, k.height(z.x, z.z), z.z);
      draw({ ...k.tools, group });
      k.scene.add(z.group = group);
    } catch (e) {
      z.wait = TRY_AGAIN;
      console.error('The detail of', z.name, e);
    } finally { z.busy = false; }
  }

  return {
    add,
    /** Once per picture. at: the player, or the door of the building they are in. */
    step(dt: number, at: { x: number; z: number }) {
      if ((due -= dt) > 0) return;
      due = LOOK_EVERY;
      let next: Held | null = null, best = Infinity;
      for (const z of zones) {
        const d = Math.hypot(z.x - at.x, z.z - at.z);
        z.near = d < (z.near ? RELEASE_BEYOND : LOAD_WITHIN);
        z.wait = Math.max(0, z.wait - LOOK_EVERY);
        if (!z.near && z.group) { release(z.group); z.group = null; }
        if (z.near && !z.group && !z.busy && !z.wait && d < best) { best = d; next = z; }
      }
      if (next && !zones.some(z => z.busy)) void open(next); // one at a time, the nearest first: no long pause
    },
    /** Names of what is there now. */
    get here() { return zones.filter(z => z.group).map(z => z.name); },
  };
}
