import { KIOSK, SNACKS } from '@pole/content';
import { ACT, OPENS } from '@pole/shared';

/** The drawing tools of the game. any: Three.js r128 has no types. */
interface Tools { T: any; part: any; merge: any; box: any; cyl: any; tex: any }
type Pen = CanvasRenderingContext2D;

const CREAM = '#f2ead8', ORANGE = '#d9531e', WOOD = '#b5713a', TIN = '#3a2a1c', PAPER = '#f7f3e8';
/** Fixed numbers between 0 and 1, so that the food looks the same on every phone. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Chickpea flan from the oven: golden, with large burnt spots. Drawn here, not a photo. */
function garantita(g: Pen, w: number, h: number) {
  const r = dice(7), spot = (x: number, y: number, s: number, c: string) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, q = s * (0.65 + r() * 0.6); g.lineTo(x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q); } g.fill(); };
  g.fillStyle = '#eeb63f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) spot(r() * w, r() * h, 4 + r() * 12, r() < 0.5 ? '#f6cd62' : '#e0962c');
  for (let i = 0; i < 11; i++) { const x = r() * w, y = r() * h, s = 9 + r() * 17; spot(x, y, s * 1.35, '#a8601f'); spot(x, y, s, '#5a2a14'); spot(x + 2, y, s * 0.6, '#2c140d'); }
  for (let i = 0; i < 40; i++) spot(r() * w, r() * h, 1.5 + r() * 2.5, '#7a3f18');
}
/** Square pizza: tomato to the edge, a little cheese, olives, cut in squares. */
function pizza(g: Pen, w: number, h: number) {
  const r = dice(23), dot = (n: number, s: number, c: string) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(r() * w, r() * h, s * (0.6 + r()), s * (0.5 + r() * 0.7), r() * 3, 0, 7); g.fill(); } };
  g.fillStyle = '#c8401f'; g.fillRect(0, 0, w, h);
  dot(50, 9, '#dc5a2a'); dot(26, 9, '#f3cf7a'); dot(14, 6, '#f8e3a6'); dot(12, 4, '#1f1a14');
  g.strokeStyle = '#d99a4e'; g.lineWidth = 12; g.strokeRect(0, 0, w, h);
  g.strokeStyle = '#8f2c14'; g.lineWidth = 3; g.beginPath();
  for (let i = 1; i < 4; i++) { g.moveTo(w * i / 4, 0); g.lineTo(w * i / 4, h); }
  g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
}

export function createKiosk({ T, part, merge, box, cyl, tex }: Tools) {
  const solid = new T.MeshLambertMaterial({ vertexColors: true });
  const ball = (r: number) => new T.SphereGeometry(r, 16, 12);
  const flat = (w: number, h: number, px: number, py: number, draw: (g: Pen, w: number, h: number) => void) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex(px, py, draw, 1) }));
  const food: Record<number, any> = {};
  let day: any, night: any;
  const bed = { side: -2.95, front: -1.15 };
  return {
    /** Where he sleeps: on cardboard along the side wall, his head near the front corner. Seen from the stall, his feet. */
    bed,
    /** By day the food is out. At night the shutter is down, and his bed and his note are at the corner. */
    open(is: boolean) { day.visible = is; night.visible = !is; },
    /** Closed eyes, for a head with this skin. */
    eyelids(skin: string) {
      const L = [];
      for (const e of [-1, 1]) L.push(part(ball(0.06), skin, e * 0.1, 0.4, 0.235, 1, 0.75, 0.6), part(box(0.085, 0.012, 0.02), '#2a1a12', e * 0.1, 0.382, 0.268));
      return new T.Mesh(merge(L), solid);
    },
    /** The stall: open at the front and high enough to see the seller's face under the sign, a counter with two trays, the prices below. The front is +z. */
    build(g: any) {
      const L = [
        part(box(4, 3.5, 0.12), CREAM, 0, 1.75, -1.24), part(box(4, 1.05, 0.12), CREAM, 0, 0.53, 1.24), part(box(4, 0.14, 0.12), CREAM, 0, 3.43, 1.24),
        part(box(4.6, 0.25, 3.3), ORANGE, 0, 3.62, 0.15), part(box(4.1, 0.1, 1.1), WOOD, 0, 1.1, 1.4), part(box(3.6, 0.07, 0.4), WOOD, 0, 1.75, -1),
      ];
      for (const x of [-1.94, 1.94]) L.push(part(box(0.12, 3.5, 2.6), CREAM, x, 1.75, 0));
      ['#2f7d4a', '#c9302c', '#e8b02a', '#2f7d4a', '#e07a1f', '#c9302c'].forEach((c, i) => L.push(part(cyl(0.09, 0.1, 0.36, 8), c, -1.4 + i * 0.22 + (i > 2 ? 1.6 : 0), 1.97, -1), part(cyl(0.035, 0.05, 0.13, 6), '#f2f2ee', -1.4 + i * 0.22 + (i > 2 ? 1.6 : 0), 2.2, -1)));
      day = new T.Group(); night = new T.Group(); night.visible = false;
      const trays = [-0.95, 0.95].map(x => part(box(1.6, 0.1, 0.92), TIN, x, 1.2, 1.4));
      // the spatula on the garantita
      trays.push(part(box(0.2, 0.02, 0.24), '#6d7378', -1.3, 1.28, 1.42), part(box(0.07, 0.05, 0.34), '#7a4a26', -1.3, 1.3, 1.16));
      const stall = new T.Mesh(merge(L), solid);
      stall.castShadow = stall.receiveShadow = true;
      g.add(stall, day, night);
      day.add(new T.Mesh(merge(trays), solid));
      for (const [x, draw] of [[-0.95, garantita], [0.95, pizza]] as const) { const m = flat(1.5, 0.82, 256, 140, draw); m.rotation.x = -Math.PI / 2; m.position.set(x, 1.256, 1.4); day.add(m); }
      const sign = flat(3, 0.62, 512, 106, (p, w, h) => { p.fillStyle = '#14213a'; p.fillRect(0, 0, w, h); p.strokeStyle = '#ffd23c'; p.lineWidth = 6; p.strokeRect(5, 5, w - 10, h - 10); p.fillStyle = '#ffd23c'; p.font = '900 64px Nunito,Arial'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText(KIOSK.seller, w / 2, h / 2 + 4, w - 40); });
      sign.position.set(0, 3.85, 1.82);
      const menu = flat(3.4, 0.8, 512, 120, (p, w, h) => { p.fillStyle = '#26332c'; p.fillRect(0, 0, w, h); p.fillStyle = '#fdf6e0'; p.font = '900 40px Nunito,Arial'; p.textBaseline = 'middle'; SNACKS.forEach((s, i) => { p.textAlign = 'left'; p.fillText(s.name, 24, 34 + i * 54); p.textAlign = 'right'; p.fillText(`${s.price} DA`, w - 24, 34 + i * 54); }); });
      menu.position.set(0, 0.52, 1.31);
      g.add(sign, menu);
      // the night: a shutter, cardboard on the ground, a blanket over his legs, and the note
      const N = [part(box(3.8, 2.3, 0.06), '#8d949b', 0, 2.25, 1.24), part(box(1.35, 0.05, 3.1), '#a97c4c', bed.side, 0.05, 0.1), part(box(0.7, 0.16, 0.45), '#d8d2c2', bed.side, 0.14, 1.2)];
      for (let i = 0; i < 11; i++) N.push(part(box(3.8, 0.05, 0.05), '#6f767d', 0, 1.2 + i * 0.21, 1.28));
      N.push(part(ball(1), '#5c6b52', bed.side, 0.1, -0.45, 0.58, 0.42, 1.05), part(box(0.07, 1.5, 0.07), WOOD, bed.side - 1.15, 0.75, 1.3));
      const dark = new T.Mesh(merge(N), solid);
      dark.castShadow = dark.receiveShadow = true;
      const shut = flat(1.9, 0.75, 384, 152, (p, w, h) => { p.fillStyle = PAPER; p.fillRect(0, 0, w, h); p.fillStyle = '#b3202c'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.font = '900 70px Nunito,Arial'; p.fillText(KIOSK.shut, w / 2, 52, w - 30); p.fillStyle = '#14213a'; p.font = '900 44px Nunito,Arial'; p.fillText(`${String(OPENS / 60).padStart(2, '0')}:00`, w / 2, 116); });
      shut.position.set(0, 2.35, 1.32);
      const note = flat(1.7, 0.95, 384, 214, (p, w, h) => { p.fillStyle = '#c69a63'; p.fillRect(0, 0, w, h); p.strokeStyle = '#94703f'; p.lineWidth = 8; p.strokeRect(4, 4, w - 8, h - 8); p.fillStyle = '#1b1510'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.font = '900 66px Nunito,Arial'; KIOSK.note.forEach((t, i) => p.fillText(t, w / 2, 68 + i * 80, w - 36)); });
      note.material = new T.MeshBasicMaterial({ map: note.material.map, color: 0xd8d8d8 }); // readable in the dark
      note.position.set(bed.side - 1.15, 1.3, 1.35);
      night.add(dark, shut, note);
    },
    /** The snack in somebody's hands, on a piece of paper. Null when this is not about eating. */
    snack(act?: number) {
      if (act != ACT.garantita && act != ACT.pizza) return null;
      const g = food[act] ??= merge(act == ACT.garantita
        ? [part(box(0.62, 0.03, 0.5), PAPER), part(box(0.5, 0.13, 0.36), '#eeb63f', 0, 0.08, 0), part(box(0.5, 0.02, 0.36), '#c98a2c', 0, 0.15, 0), part(box(0.2, 0.025, 0.16), '#4a2212', -0.08, 0.155, 0.04), part(box(0.1, 0.025, 0.1), '#5a2a14', 0.15, 0.155, -0.08)]
        : [part(box(0.62, 0.03, 0.5), PAPER), part(box(0.5, 0.08, 0.4), '#d99a4e', 0, 0.05, 0), part(box(0.44, 0.03, 0.34), '#c8401f', 0, 0.1, 0), part(box(0.14, 0.02, 0.1), '#f3cf7a', -0.1, 0.12, 0.06), part(box(0.12, 0.02, 0.12), '#f3cf7a', 0.1, 0.12, -0.06), part(box(0.05, 0.03, 0.05), '#1f1a14', 0.02, 0.125, 0.02)]);
      return g;
    },
    material: solid,
  };
}
