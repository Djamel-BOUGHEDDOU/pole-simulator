import type { Door } from '@pole/shared';

/* Which doors can be entered: a light in front of each, an arrow that hops above it, and a sign for the nearest one. */

/** any: Three.js r128 has no types. still: for people who asked their phone for less movement. */
interface Tools { T: any; scene: any; doors: readonly Door[]; height(x: number, z: number): number; still: boolean; /** Somebody has built the inside. */ built(key: string): boolean }

const OPEN = 0x2ee58a, SHUT = 0xff4a3d, WIDE = 1.35, TALL = 3.2, HOVER = 4.3;
/** Units from the door where the sign appears, and where it is fully there. */
const READ = 26, CLEAR = 16, SIGN = { w: 640, h: 250 };

export function createDoorMarks({ T, scene, doors, height, still, built }: Tools) {
  const all = new T.Group(), n = doors.length, at = new T.Object3D(), tint = new T.Color();
  const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const glow = canvas(4, 64), p = glow.getContext('2d')!, fade = p.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, 'rgba(255,255,255,0)'); fade.addColorStop(0.6, 'rgba(255,255,255,.28)'); fade.addColorStop(1, 'rgba(255,255,255,.85)');
  p.fillStyle = fade; p.fillRect(0, 0, 4, 64);
  const light = { transparent: true, depthWrite: false, side: T.DoubleSide };
  const many = (g: any, m: any) => { const i = new T.InstancedMesh(g, m, n); i.frustumCulled = false; all.add(i); return i; };
  const beams = many(new T.CylinderGeometry(WIDE, WIDE, TALL, 24, 1, true).translate(0, TALL / 2, 0), new T.MeshBasicMaterial({ ...light, map: new T.CanvasTexture(glow) }));
  const rings = many(new T.RingGeometry(WIDE * 0.72, WIDE, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ ...light, opacity: 0.75 }));
  const arrows = many(new T.ConeGeometry(0.62, 1.05, 4).rotateX(Math.PI), new T.MeshBasicMaterial());
  const board = canvas(SIGN.w, SIGN.h), g = board.getContext('2d')!, picture = new T.CanvasTexture(board);
  picture.minFilter = T.LinearFilter;
  const sign = new T.Sprite(new T.SpriteMaterial({ map: picture, transparent: true, depthWrite: false, fog: false }));
  all.add(sign); all.visible = false; scene.add(all);
  let time = 0, written = '';

  function write(d: Door, open: boolean) {
    const key = d.key + open;
    if (key == written) return;
    written = key;
    g.clearRect(0, 0, SIGN.w, SIGN.h);
    g.fillStyle = '#14213aee'; g.beginPath(); g.moveTo(30, 6); g.arcTo(SIGN.w - 6, 6, SIGN.w - 6, SIGN.h, 28); g.arcTo(SIGN.w - 6, SIGN.h - 6, 0, SIGN.h - 6, 28); g.arcTo(6, SIGN.h - 6, 6, 0, 28); g.arcTo(6, 6, SIGN.w, 6, 28); g.fill();
    g.strokeStyle = open ? '#2ee58a' : '#ff4a3d'; g.lineWidth = 8; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const line = (s: string, y: number, size: number, c: string) => { g.fillStyle = c; g.font = `900 ${size}px Nunito,Arial`; g.fillText(s, SIGN.w / 2, y, SIGN.w - 50); };
    line(d.name, 66, 74, '#ffffff');
    line(open ? 'You can go in' : 'You do not live here', 138, 54, open ? '#7df5b8' : '#ff9a90');
    if (open) line(built(d.key) ? 'Built by students' : 'Empty inside. Will you build it?', 200, 44, '#ffc62e');
    picture.needsUpdate = true;
  }

  return {
    /** Once per picture. me: the player. show: false in menus and inside a building. open: may this player go in? */
    step(dt: number, me: { x: number; z: number }, show: boolean, open: (key: string) => boolean) {
      all.visible = show;
      if (!show) return;
      if (!still) time = (time + dt) % 3600;
      let best: Door | null = null, near = READ;
      for (const d of doors) { const q = Math.hypot(d.x - me.x, d.z - me.z); if (q < near) { near = q; best = d; } }
      doors.forEach((d, i) => {
        const y = height(d.x, d.z), go = open(d.key), wave = Math.sin(time * 3.2 + i);
        tint.setHex(go ? OPEN : SHUT);
        for (const m of [beams, rings, arrows]) m.setColorAt(i, tint);
        at.rotation.set(0, 0, 0);
        at.position.set(d.x, y + 0.06, d.z); at.scale.set(1, 1 + wave * 0.12, 1); at.updateMatrix(); beams.setMatrixAt(i, at.matrix);
        const s = 1.08 + wave * 0.14; at.position.y = y + 0.1; at.scale.set(s, 1, s); at.updateMatrix(); rings.setMatrixAt(i, at.matrix);
        // nobody is invited where they may not go, and the sign takes the place of the arrow
        at.position.y = y + HOVER + Math.abs(Math.sin(time * 2.6 + i)) * 0.7; at.rotation.y = time * 1.8; at.scale.setScalar(go && d != best ? 1 : 0); at.updateMatrix(); arrows.setMatrixAt(i, at.matrix);
      });
      for (const m of [beams, rings, arrows]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
      const d = best as Door | null;
      sign.visible = !!d;
      if (!d) return;
      write(d, open(d.key));
      sign.material.opacity = Math.min(1, (READ - near) / (READ - CLEAR));
      // about the same size on the screen from far and near, and low enough to stay in the picture at the door
      const w = 5.4 * Math.min(1.5, Math.max(0.7, near / 11)), tall = w * SIGN.h / SIGN.w;
      sign.scale.set(w, tall, 1);
      sign.position.set(d.x, height(d.x, d.z) + TALL + 0.2 + tall / 2, d.z);
    },
    /** For the tests. */
    get sign() { return all.visible && sign.visible ? written : ''; },
    get visible() { return all.visible; },
  };
}
