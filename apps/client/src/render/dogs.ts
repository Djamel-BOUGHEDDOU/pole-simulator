import { DOG_LOOKS } from '@pole/content';
import { DOG, SMALL } from '@pole/shared';
import { type Coat, createFur, groom } from './fur.ts';
import { slopeAt } from './lamps.ts';
import { type Quat, slerp, standing, tilt } from './quat.ts';

/** any: Three.js r128 has no types. */
interface Tools { T: any; scene: any; part: any; merge: any; box: any; cyl: any; sph: any; height(x: number, z: number): number; ear(): { x: number; z: number }; audio(): AudioContext | null | undefined; far: number; calm: boolean; on(): boolean; /** Layers of fur on a dog: 0 for none. */ fur: number; /** Where the camera is. */ eye(): { x: number; y: number; z: number } }
export interface DogBody { dog: true; kind: number; x: number; z: number; y: number; ry: number; sp: number; jh: number; act: number; g: any; body: any; head: any; jaw: any; tail: any; legs: any[]; ph: number; barked: number; k: Record<string, number>; lean?: Quat; coat?: { material: any; near(far: number): void }; shells: any[] }

/** How far a bark is heard, units. */
const HEARD = 45;
/** The ground is measured this far on each side of a dog, and its body follows the lean this fast, per second. */
const PAWS = 0.6, LEAN = 9;
/** Past this the coat is not drawn: it would make the dog one pixel wider. Units from the camera. */
const FUR_FAR = 20;

export function createDogBodies(k: Tools) {
  const { T, part, box, cyl, sph } = k, dogs: DogBody[] = [], shapes: Record<number, any> = {}, fur = createFur(T, k.fur);
  let paint: any = null;

  /** Built around the paws, looking to +z. About 1 unit high at the back; add() gives the real size. */
  function build(kind: number) {
    const c = DOG_LOOKS[kind], small = kind == SMALL, m = k.merge, eye = '#16130f';
    const trunk = [
      part(sph(0.3, 16, 12), c.side, 0, 0.98, 0.42, 0.92, 1.12, 1.15), part(sph(0.27, 16, 12), c.side, 0, 0.95, -0.42, 0.95, 1, 1.15), part(cyl(0.27, 0.25, 0.9, 16), c.side, 0, 0.97, 0, 1, 1, 1, Math.PI / 2),
      part(sph(0.26, 14, 10), c.belly, 0, 0.83, 0.5, 0.8, 0.85, 0.95), part(sph(0.24, 14, 10), c.belly, 0, 0.84, 0, 0.8, 0.6, 2.1),
      part(sph(0.27, 14, 10), c.back, 0, 1.1, -0.02, 0.86, 0.72, 2.5),
      part(cyl(0.16, 0.24, 0.5, 14), c.side, 0, 1.25, 0.66, 1, 1, 1, 0.75), part(cyl(0.19, 0.2, 0.08, 14), c.collar, 0, 1.3, 0.71, 1, 1, 1, 0.75),
    ];
    const head = [ // around the neck
      part(sph(0.23, 16, 12), c.side, 0, 0.1, 0.1, 0.95, 0.92, 1), part(sph(0.2, 14, 10), c.back, 0, 0.17, 0.05, 0.9, 0.8, 1),
      part(cyl(0.085, 0.14, small ? 0.24 : 0.36, 12), c.muzzle, 0, 0.05, small ? 0.36 : 0.43, 1, 1, 0.85, Math.PI / 2), part(sph(0.055, 10, 8), eye, 0, 0.09, small ? 0.49 : 0.62),
    ];
    for (const e of [-1, 1]) {
      head.push(part(sph(small ? 0.066 : 0.042, 10, 8), '#f7f4ec', e * 0.105, 0.16, 0.27, 1, 1, 0.6), part(sph(small ? 0.034 : 0.031, 8, 6), eye, e * 0.105, 0.16, small ? 0.315 : 0.3));
      // the shepherd: ears up. The small one: ears that hang and lift a little
      head.push(small ? part(sph(0.1, 10, 8), c.ear, e * 0.24, 0.12, 0.04, 0.5, 1.9, 0.9, 0, e * 0.45) : part(new T.ConeGeometry(0.095, 0.27, 10), c.ear, e * 0.13, 0.37, 0.03, 1, 1, 0.55, -0.08, e * -0.16));
    }
    const jaw = [part(cyl(0.06, 0.1, small ? 0.2 : 0.3, 10), c.belly, 0, 0, small ? 0.12 : 0.17, 1, 1, 0.5, Math.PI / 2), part(box(0.09, 0.02, 0.2), '#d9656b', 0, 0.035, 0.13)];
    const leg = (back: boolean) => [part(cyl(back ? 0.14 : 0.105, 0.065, 0.45, 12), c.side, 0, -0.16, back ? -0.02 : 0), part(cyl(0.062, 0.055, 0.42, 10), c.belly, 0, -0.55, back ? -0.05 : 0), part(sph(0.085, 10, 8), c.belly, 0, -0.77, 0.045, 0.95, 0.6, 1.35)];
    const tail = small ? [part(cyl(0.035, 0.05, 0.34, 8), c.side, 0, 0.13, -0.06, 1, 1, 1, -0.4), part(sph(0.07, 8, 6), c.belly, 0, 0.31, -0.13)] : [part(cyl(0.1, 0.055, 0.4, 10), c.side, 0, -0.12, -0.12, 1, 1, 1, 0.75), part(sph(0.11, 10, 8), c.back, 0, -0.3, -0.29, 0.85, 1.7, 0.85, 0.6)];
    const shape = { trunk: m(trunk), head: m(head), jaw: m(jaw), fore: m(leg(false)), hind: m(leg(true)), tail: m(tail) };
    // the groom: how long the hair of each part above is and how flat it lies, in the order they were made. The small one is the fluffy one
    const hair = (long: number, lay = 0.72): Coat => ({ long: long * (small ? 1.25 : 1), lay }), ear = hair(0.012);
    const coats = {
      trunk: [hair(0.036, 0.65), hair(0.04), hair(0.035), hair(0.03, 0.5), hair(0.03, 0.5), hair(0.045, 0.8), hair(0.01), null], // a ruff on the chest, a saddle on the back, a bare collar
      head: [hair(0.014), hair(0.02), hair(0.007, 0.8), null, null, null, ear, null, null, ear], // short on the face, none on the nose and the eyes
      tail: small ? [hair(0.025), hair(0.04, 0.3)] : [hair(0.05, 0.55), hair(0.07, 0.5)],
    };
    // combed towards the tail and a little down; on a tail, towards its end
    const combs: Record<'trunk' | 'head' | 'tail', [number, number, number]> = { trunk: [0, -0.35, -1], head: [0, -0.3, -1], tail: small ? [0, 0.6, -0.6] : [0, -1, -0.5] }, parts = { trunk, head, tail };
    const groomed = (name: 'trunk' | 'head' | 'tail') => ({ tips: groom(shape[name].attributes.normal.array, parts[name].map(p => p.g.attributes.position.count), coats[name], combs[name]), long: Math.max(...coats[name].map(c => (c ? c.long : 0))) });
    return { ...shape, fur: fur.layers ? { trunk: groomed('trunk'), head: groomed('head'), tail: groomed('tail') } : null };
  }

  /** Made by the page, like every sound of the campus. */
  function bark(d: DogBody, low: boolean, near: number, side: number) {
    const a = k.on() ? k.audio() : null;
    if (!a || a.state != 'running') return;
    const small = d.kind == SMALL, t = a.currentTime, o = a.createOscillator(), n = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), long = low ? 0.6 : small ? 0.13 : 0.19, top = low ? 78 : small ? 620 : 270;
    o.type = 'sawtooth'; n.type = 'square';
    o.frequency.setValueAtTime(top * 0.8, t); o.frequency.linearRampToValueAtTime(top * (1.2 + Math.random() * 0.15), t + long * 0.25); o.frequency.exponentialRampToValueAtTime(top * 0.6, t + long);
    n.frequency.setValueAtTime(low ? 27 : top * 0.51, t);
    f.type = 'bandpass'; f.frequency.value = low ? 300 : small ? 1500 : 800; f.Q.value = 0.7;
    const v = 0.3 * near * near;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(f); n.connect(f); f.connect(g);
    if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, side)); g.connect(p).connect(a.destination); } else g.connect(a.destination);
    o.start(t); n.start(t); o.stop(t + long + 0.05); n.stop(t + long + 0.05);
    o.onended = () => g.disconnect();
  }

  return {
    dogs,
    add(kind: number): DogBody {
      const s = shapes[kind] ??= build(kind), g = new T.Group(), body = new T.Group();
      paint ??= new T.MeshLambertMaterial({ vertexColors: true });
      const mesh = (geo: any, to: any, x: number, y: number, z: number) => { const p = new T.Group(), q = new T.Mesh(geo, paint); q.castShadow = true; p.position.set(x, y, z); p.add(q); to.add(p); return p; };
      const trunk = mesh(s.trunk, body, 0, 0, 0), head = mesh(s.head, body, 0, 1.45, 0.82), jaw = mesh(s.jaw, head, 0, -0.07, 0.2), tail = mesh(s.tail, body, 0, 1.08, -0.72);
      // the coat: one more draw for the trunk, the head and the tail each
      const coat = s.fur ? fur.coat() : undefined, shells = coat ? ([['trunk', trunk], ['head', head], ['tail', tail]] as const).map(([name, at]) => at.add(fur.shell(s[name], s.fur[name].tips, s.fur[name].long, coat.material)).children[at.children.length - 1]) : [];
      const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([e, f]) => mesh(f > 0 ? s.fore : s.hind, body, e * 0.17, 0.84, f * 0.47));
      if (kind == SMALL) for (const l of legs) l.scale.y = 0.86; // short legs, large head
      g.add(body); g.rotation.order = 'YXZ'; g.scale.setScalar(kind == SMALL ? 0.6 : 0.86); g.visible = false;
      if (kind == SMALL) head.scale.setScalar(1.35);
      k.scene.add(g);
      const d: DogBody = { dog: true, kind, x: 0, z: 0, y: 0, ry: 0, sp: 0, jh: 0, act: 0, g, body, head, jaw, tail, legs, ph: 0, barked: 0, k: { pitch: 0, y: 0, hx: 0, jaw: 0, hind: 0, fore: 0 }, coat, shells };
      dogs.push(d);
      return d;
    },
    remove(d: DogBody) { k.scene.remove(d.g); for (const q of d.shells) fur.drop(q); d.coat?.material.dispose(); dogs.splice(dogs.indexOf(d), 1); },
    step(dt: number, yaw: number) {
      const me = k.ear(), now = performance.now() / 1000;
      for (const d of dogs) {
        const dx = d.x - me.x, dz = d.z - me.z, far = Math.hypot(dx, dz);
        if ((d.act == DOG.bark || d.act == DOG.growl || d.act == DOG.bite) && now > d.barked && far < HEARD) { d.barked = now + (d.act == DOG.growl ? 0.7 : 0.26 + Math.random() * 0.3); bark(d, d.act == DOG.growl, 1 - far / HEARD, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / 16); }
        d.g.visible = far < k.far && !!(d.x || d.z);
        if (!d.g.visible) { d.lean = undefined; continue; }
        const small = d.kind == SMALL, s = Math.sin(d.ry), c = Math.cos(d.ry), a = k.height(d.x + s * 0.6, d.z + c * 0.6), b = k.height(d.x - s * 0.6, d.z - c * 0.6), moving = d.sp > 0.3, act = d.act, ease = Math.min(1, dt * 10), t = now;
        const sit = act == DOG.sit, lie = act == DOG.lie, bow = act == DOG.bow, loud = act == DOG.bark || act == DOG.bite;
        // a trot when it walks, a gallop when it runs
        d.ph += dt * d.sp * (small ? 2.6 : 1.75);
        const fast = d.sp > 7, swing = moving ? (fast ? 0.95 : 0.5) : 0;
        const want = { pitch: sit ? -0.62 : bow ? 0.42 : fast ? Math.sin(d.ph) * 0.1 : 0, y: sit ? -0.1 : lie ? -0.62 : bow ? -0.14 : 0, hx: act == DOG.sniff ? 0.95 : sit ? 0.55 : bow ? -0.5 : act == DOG.growl ? 0.25 : loud ? -0.2 : 0, jaw: loud ? 0.25 + 0.3 * Math.abs(Math.sin(t * 13)) : act == DOG.wag || act == DOG.bow || act == DOG.run ? 0.22 : 0.03, hind: sit ? -1.0 : lie ? -1.35 : bow ? -0.42 : 0, fore: sit ? 0.62 : lie ? -1.4 : bow ? -1.25 : 0 };
        for (const i of Object.keys(want) as (keyof typeof want)[]) d.k[i] += (want[i] - d.k[i]) * ease;
        const hop = act == DOG.jump && !k.calm ? Math.abs(Math.sin(t * 7)) * 0.55 : fast ? Math.abs(Math.sin(d.ph)) * 0.12 : moving ? Math.abs(Math.sin(d.ph)) * 0.04 : 0, shiver = act == DOG.shake && !k.calm ? Math.sin(t * 60) * 0.025 : 0;
        d.g.position.set(d.x, (a + b) / 2 + (small ? -0.06 : 0), d.z);
        if (d.coat) { const e = k.eye(), away = Math.hypot(d.x - e.x, d.g.position.y + 1 - e.y, d.z - e.z); d.coat.near(away); for (const q of d.shells) q.visible = away < FUR_FAR; }
        // all four paws on the ground, also across a slope: one turn around one axis, which three angles in a row do not give.
        // Where the ground bends the body follows at an even pace (slerp); where it heads is exact
        const ground = tilt(...slopeAt(k.height, d.x, d.z, PAWS));
        d.lean = d.lean ? slerp(d.lean, ground, Math.min(1, dt * LEAN)) : ground;
        d.g.quaternion.fromArray(standing(d.lean, d.ry));
        d.body.position.set(shiver, d.k.y + hop, act == DOG.bite ? 0.25 : 0);
        d.body.rotation.x = d.k.pitch - (act == DOG.jump ? 0.25 : 0);
        d.head.rotation.set(d.k.hx - d.k.pitch * 0.6, act == DOG.sniff ? Math.sin(t * 2) * 0.3 : 0, act == DOG.wag ? Math.sin(t * 3) * 0.08 : 0);
        d.jaw.rotation.x = d.k.jaw;
        d.legs.forEach((l, i) => { const back = i > 1, phase = fast ? (back ? 2.4 : 0) + (i % 2 ? 0.35 : 0) : i == 0 || i == 3 ? 0 : Math.PI; l.rotation.x = Math.sin(d.ph + phase) * swing + (back ? d.k.hind : d.k.fore); });
        const happy = act == DOG.wag || act == DOG.bow || act == DOG.jump || act == DOG.sit;
        d.tail.rotation.set(happy ? 0.5 * (small ? 0 : 1) : act == DOG.shake ? -1.2 * (small ? 1 : 0.4) : act == DOG.growl || loud ? 0.75 * (small ? 0 : 1) : 0, happy ? Math.sin(t * 15) * 0.6 : 0, happy && small ? Math.sin(t * 17) * 0.5 : 0);
      }
    },
  };
}
