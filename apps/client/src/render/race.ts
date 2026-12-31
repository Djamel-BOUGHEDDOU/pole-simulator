import { RACE_WORDS } from '@pole/content';
import { MARK_REACH, along, type Heading, type Track } from '@pole/shared';

/* The start arch on the ring road, and what leads somebody through a race: a column of light at the next checkpoint, arrows on the road, the finish. */

/** any: Three.js r128 has no types. still: for people who asked their phone for less movement. */
interface Tools { T: any; scene: any; height(x: number, z: number): number; still: boolean; tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): any }

const HALF = 5.4, TALL = 6.4, BANNER = 1.9, UP = 60, ARROWS = 14, EVERY = 5;
const NEXT = 0xff9a1f, AFTER = 0x39b8ff, LAST = 0x2ee58a;

export function createRaceScene({ T, scene, height, still, tex }: Tools) {
  const ink = new T.MeshLambertMaterial({ color: '#14213a' }), red = new T.MeshLambertMaterial({ color: '#e4452b' });
  const chess = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number) => { for (let j = 0; j * n < h; j++) for (let i = 0; i * n < w; i++) { g.fillStyle = (i + j) % 2 ? '#14213a' : '#ffffff'; g.fillRect(x + i * n, y + j * n, n, n); } };
  const banner = (text: string) => tex(1024, 180, g => {
    g.fillStyle = '#e4452b'; g.fillRect(0, 0, 1024, 180);
    chess(g, 0, 0, 1024, 30, 15); chess(g, 0, 150, 1024, 30, 15);
    g.fillStyle = '#fff'; g.font = '400 100px "Lilita One",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 94, 960);
  });
  const floor = tex(512, 64, g => chess(g, 0, 0, 512, 64, 16));

  function arch(text: string) {
    const g = new T.Group(), line = new T.BufferGeometry(), n = 10;
    for (const e of [-1, 1]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, TALL + BANNER, 12), ink), foot = new T.Mesh(new T.CylinderGeometry(0.55, 0.65, 0.5, 14), red);
      post.position.set(e * HALF, (TALL + BANNER) / 2, 0); foot.position.set(e * HALF, 0.2, 0);
      post.castShadow = true;
      g.add(post, foot);
    }
    const map = banner(text);
    for (const back of [0, Math.PI]) { const m = new T.Mesh(new T.PlaneGeometry(HALF * 2, BANNER), new T.MeshBasicMaterial({ map })); m.position.set(0, TALL + BANNER / 2, back ? -0.06 : 0.06); m.rotation.y = back; g.add(m); }
    // the painted line follows the ground
    line.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3));
    line.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: n + 1 }, (_, i) => [i / n, 0, i / n, 1]).flat(), 2));
    line.setIndex(Array.from({ length: n }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3]).flat());
    const paint = new T.Mesh(line, new T.MeshBasicMaterial({ map: floor, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 }));
    paint.frustumCulled = false;
    scene.add(g, paint);
    return {
      put(p: Heading) {
        const c = Math.cos(p.ry), s = Math.sin(p.ry), P = line.attributes.position;
        g.position.set(p.x, height(p.x, p.z), p.z); g.rotation.y = p.ry;
        for (let i = 0; i <= n; i++) for (const e of [0, 1]) { const a = (i / n - 0.5) * 6.4, b = (e - 0.5) * 0.9, x = p.x + c * a + s * b, z = p.z - s * a + c * b; P.setXYZ(2 * i + e, x, height(x, z) + 0.27, z); }
        P.needsUpdate = true;
      },
      set visible(v: boolean) { g.visible = paint.visible = v; },
    };
  }

  const fade = tex(4, 128, g => { const f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(0.7, 'rgba(255,255,255,.45)'); f.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = f; g.fillRect(0, 0, 4, 128); });
  const light = () => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  function column() {
    const g = new T.Group(), beam = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, UP, 20, 1, true).translate(0, UP / 2, 0), Object.assign(light(), { map: fade })), ring = new T.Mesh(new T.RingGeometry(MARK_REACH * 0.6, MARK_REACH * 0.68, 40).rotateX(-Math.PI / 2), light());
    g.add(beam, ring); g.visible = false; scene.add(g);
    return { g, beam, ring };
  }
  const start = arch(RACE_WORDS.arch), finish = arch(RACE_WORDS.finish), one = column(), two = column();
  finish.visible = false;

  const V = (x: number, z: number) => [x, 0, z], tip = new T.BufferGeometry(); // a chevron that points along +z
  tip.setAttribute('position', new T.Float32BufferAttribute([V(-1.1, -0.7), V(0, 0.5), V(0, 1.2), V(-1.1, 0), V(1.1, -0.7), V(1.1, 0)].flat(), 3));
  tip.setIndex([0, 2, 1, 0, 3, 2, 4, 1, 2, 4, 2, 5]);
  const arrows = new T.InstancedMesh(tip, new T.MeshBasicMaterial({ color: '#ffd23c', transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30 }), ARROWS), at = new T.Object3D();
  arrows.frustumCulled = false; arrows.visible = false; scene.add(arrows);
  let time = 0;

  return {
    /** The arch stands there for everybody, all the time. */
    line(p: Heading) { start.put(p); },
    /** Somewhere else than the start: only for those who race there. null: none. */
    finish(p: Heading | null) { if (p) finish.put(p); finish.visible = !!p; },
    /** Once per picture. next, after: the checkpoints to show, s: how far along the way the player is, null: no race. */
    step(dt: number, me: { x: number; z: number }, race: { track: Track; s: number; end: number; next: Heading; after: Heading | null; last: boolean } | null) {
      one.g.visible = arrows.visible = !!race; two.g.visible = !!race?.after;
      if (!race) return;
      if (!still) time = (time + dt) % 3600;
      const show = (c: typeof one, p: Heading, colour: number, strong: number) => {
        const d = Math.hypot(p.x - me.x, p.z - me.z);
        c.g.position.set(p.x, height(p.x, p.z) + 0.3, p.z);
        for (const m of [c.beam, c.ring]) m.material.color.setHex(colour);
        c.beam.material.opacity = strong * Math.min(1, Math.max(0.12, (d - 6) / 26)); // from inside it would cover the picture
        c.ring.material.opacity = strong * 0.8;
        c.ring.scale.setScalar(1 + Math.sin(time * 4) * 0.06);
      };
      show(one, race.next, race.last ? LAST : NEXT, 0.95);
      if (race.after) show(two, race.after, AFTER, 0.4);
      const from = Math.ceil((race.s + 3) / EVERY) * EVERY;
      let n = 0;
      for (let i = 0; i < ARROWS; i++) {
        const s = from + i * EVERY;
        if (s > race.end - 1) break;
        const p = along(race.track, s), k = 1 + 0.18 * Math.sin(time * 6 - i * 0.9);
        at.position.set(p.x, height(p.x, p.z) + 0.34, p.z); at.rotation.set(-Math.atan((height(p.x + Math.sin(p.ry), p.z + Math.cos(p.ry)) - height(p.x, p.z))), p.ry, 0, 'YXZ'); at.scale.set(k, 1, k); at.updateMatrix();
        arrows.setMatrixAt(n++, at.matrix);
      }
      arrows.count = n; arrows.instanceMatrix.needsUpdate = true;
    },
  };
}
