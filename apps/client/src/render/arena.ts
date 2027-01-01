import { ARENA_WORDS, BOUT_WORDS } from '@pole/content';
import { ARENA, MASTS, STANDS, ratio, rowShape, type ArenaBoard } from '@pole/shared';

/* The arena in the clearing in the north: ring, three wooden stands, masts with lamps and flags, and a gate towards the road.
 * Invented for the game: nothing like it stands on the real campus. */

/** any: Three.js r128 has no types. glow: materials that the evening switches on. */
interface Tools { T: any; scene: any; part: any; merge: any; cyl: any; box: any; tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): any; height(x: number, z: number): number; glow: any[]; still: boolean }
const INK = '#14213a', RED = '#d8322a', GOLD = '#ffc53a', WOOD = ['#b5713a', '#a5642f', '#c17f47'], FLAGS = [RED, '#ffffff', '#19a866', GOLD, '#1f6fd0'];
const TALL = 7.6;

function floor(g: CanvasRenderingContext2D) {
  const C = 512, ring = (r: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke(); };
  g.fillStyle = '#c9683f'; g.beginPath(); g.arc(C, C, 512, 0, 7); g.fill();
  for (let i = 0, s = 7; i < 2600; i++) { s = s * 16807 % 2147483647; const a = s % 6283 / 1000, r = Math.sqrt((s >> 5) % 1000 / 1000) * 500; g.fillStyle = i % 2 ? '#ffffff12' : '#3a140a14'; g.fillRect(C + Math.cos(a) * r, C + Math.sin(a) * r, 3 + i % 5, 3 + i % 4); }
  ring(492, 36, INK); ring(464, 10, GOLD); ring(330, 8, '#ffffffb0'); ring(150, 10, '#ffffffd0');
  // the eight-pointed star of our tiles
  g.strokeStyle = '#ffffffd0'; g.lineWidth = 9; g.lineJoin = 'round';
  for (const t of [0, Math.PI / 4]) { g.beginPath(); for (let i = 0; i < 4; i++) g.lineTo(C + Math.cos(t + i * Math.PI / 2) * 250, C + Math.sin(t + i * Math.PI / 2) * 250); g.closePath(); g.stroke(); }
  g.fillStyle = '#fff'; g.font = '900 92px "Noto Kufi Arabic",Tahoma,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ARENA_WORDS.gateAr, C, C - 6, 250);
}
function sign(g: CanvasRenderingContext2D) {
  g.fillStyle = INK; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = RED; g.fillRect(0, 0, 1024, 22); g.fillRect(0, 234, 1024, 22);
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '400 150px "Lilita One",Impact,sans-serif'; g.fillText(ARENA_WORDS.gate, 330, 134, 560);
  g.fillStyle = '#fff'; g.font = '900 118px "Noto Kufi Arabic",Tahoma,Arial'; g.fillText(ARENA_WORDS.gateAr, 800, 124, 380);
}

function best(g: CanvasRenderingContext2D, top: ArenaBoard['top']) {
  g.fillStyle = INK; g.fillRect(0, 0, 512, 512); g.fillStyle = RED; g.fillRect(0, 0, 512, 78);
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '400 46px "Lilita One",Impact,sans-serif'; g.fillText(BOUT_WORDS.best, 256, 42, 480);
  g.font = '900 24px Nunito,Arial'; g.fillStyle = '#ffffffb0'; g.textAlign = 'right'; g.fillText(BOUT_WORDS.head[0], 400, 102); g.fillText(BOUT_WORDS.head[1], 494, 102);
  if (!top.length) { g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '900 34px Nunito,Arial'; g.fillText(BOUT_WORDS.nobody, 256, 290, 470); }
  top.slice(0, 7).forEach(([name, ...s], i) => {
    const y = 148 + i * 54;
    g.fillStyle = i % 2 ? '#1b2b4b' : '#22355a'; g.fillRect(10, y - 25, 492, 50);
    g.fillStyle = i ? '#fff' : GOLD; g.font = '900 33px Nunito,Arial'; g.textAlign = 'left'; g.fillText(`${i + 1}  ${name}`, 24, y, 290); g.textAlign = 'right'; g.fillText(String(s[0]), 396, y); g.fillText(ratio(s), 492, y);
  });
}

export function createArena({ T, scene, part, merge, cyl, box, tex, height, glow, still }: Tools) {
  const all = new T.Group(), y = ARENA.y, solid = new T.MeshLambertMaterial({ vertexColors: true }), L: any[] = [];
  const map = tex(1024, 1024, floor), ground = new T.MeshLambertMaterial({ map, emissive: '#d8d8d8', emissiveMap: map, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const disc = new T.Mesh(new T.CircleGeometry(ARENA.r, 56).rotateX(-Math.PI / 2), ground);
  disc.position.set(ARENA.x, y + 0.07, ARENA.z); disc.receiveShadow = true;
  L.push(part(new T.TorusGeometry(ARENA.r + 0.15, 0.16, 6, 56).rotateX(Math.PI / 2), RED, ARENA.x, y + 0.08, ARENA.z));

  // stands: every row a block, with a lighter plank to sit on
  STANDS.at.forEach((at, k) => { for (let i = 0; i < STANDS.rows; i++) {
    const shape = new T.Shape(rowShape(at, i, 12).map(([x, z]) => new T.Vector2(x, -z))), top = (i + 1) * STANDS.step;
    L.push(part(new T.ExtrudeGeometry(shape, { depth: top + 0.5, bevelEnabled: false }).rotateX(-Math.PI / 2), WOOD[(i + k) % 3], 0, y - 0.5, 0));
  } });
  // masts
  const lamp = new T.MeshLambertMaterial({ color: '#fff6d8', emissive: '#fff0c0', emissiveIntensity: 0 }), lamps: any[] = [], head = box(1.5, 0.7, 0.3);
  for (const [x, z] of MASTS) {
    const a = Math.atan2(ARENA.x - x, ARENA.z - z);
    L.push(part(cyl(0.13, 0.19, TALL, 8), '#dfe2e6', x, y + TALL / 2, z), part(cyl(0.3, 0.36, 0.7, 8), RED, x, y + 0.3, z), part(head, INK, x, y + TALL - 0.2, z, 1, 1, 1, 0, 0, a));
    lamps.push(part(box(1.3, 0.5, 0.1), '#ffffff', x + Math.sin(a) * 0.2, y + TALL - 0.2, z + Math.cos(a) * 0.2, 1, 1, 1, 0, 0, a));
  }
  // gate
  const G = ARENA.gate, gy = height(G.x, G.z);
  for (const e of [-1, 1]) L.push(part(box(0.55, 6.6, 0.55), INK, G.x + e * G.half, gy + 3.2, G.z), part(box(0.9, 0.9, 0.9), RED, G.x + e * G.half, gy + 0.3, G.z), part(new T.ConeGeometry(0.42, 0.8, 4), GOLD, G.x + e * G.half, gy + 6.9, G.z));
  const words = tex(1024, 256, sign), board = new T.MeshLambertMaterial({ map: words, emissive: '#ffffff', emissiveMap: words, emissiveIntensity: 0 });
  for (const back of [0, Math.PI]) { const m = new T.Mesh(new T.PlaneGeometry(G.half * 2 - 0.3, 1.65), board); m.position.set(G.x, gy + 5.5, G.z + (back ? -0.08 : 0.08)); m.rotation.y = back; all.add(m); }

  // the best of the week, on both sides of a board
  const B = ARENA.board, by = height(B.x, B.z), list = tex(512, 512, g => best(g, [])), sheet = new T.MeshLambertMaterial({ map: list, emissive: '#ffffff', emissiveMap: list, emissiveIntensity: 0 });
  for (const e of [-1, 1]) L.push(part(box(0.22, 4.6, 0.22), RED, B.x + e * B.half, by + 2.2, B.z));
  L.push(part(box(B.half * 2, 3.5, 0.16), INK, B.x, by + 2.75, B.z));
  for (const e of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), sheet); m.position.set(B.x, by + 2.75, B.z + e * 0.1); m.rotation.y = e < 0 ? Math.PI : 0; all.add(m); }

  // little flags on ropes from mast to mast
  const P: number[] = [], N: number[] = [], C: number[] = [], colour = new T.Color(), ropes: number[] = [];
  MASTS.forEach(([x, z], k) => {
    const [X, Z] = MASTS[(k + 1) % MASTS.length], n = 15, at = (i: number) => { const t = i / n; return [x + (X - x) * t, y + TALL - 0.7 - Math.sin(t * Math.PI) * 1.3, z + (Z - z) * t]; };
    for (let i = 0; i < n; i++) {
      const a = at(i), b = at(i + 1), c = at(i + 0.5);
      ropes.push(...a, ...b);
      const p = [a[0] * 0.9 + b[0] * 0.1, a[1], a[2] * 0.9 + b[2] * 0.1, a[0] * 0.1 + b[0] * 0.9, b[1], a[2] * 0.1 + b[2] * 0.9, c[0], c[1] - 0.75, c[2]];
      P.push(...p); colour.set(FLAGS[(i + k) % FLAGS.length]);
      for (let j = 0; j < 3; j++) { N.push(0, 1, 0); C.push(colour.r, colour.g, colour.b); }
    }
  });
  const buffer = (o: Record<string, number[]>) => { const g = new T.BufferGeometry(); for (const k in o) g.setAttribute(k, new T.Float32BufferAttribute(o[k], 3)); return g; };
  const flags = new T.Mesh(buffer({ position: P, normal: N, color: C }), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })), rest = Float32Array.from(P);
  const body = new T.Mesh(merge(L), solid);
  body.castShadow = body.receiveShadow = true;
  all.add(disc, body, new T.Mesh(merge(lamps), lamp), flags, new T.LineSegments(buffer({ position: ropes }), new T.LineBasicMaterial({ color: INK })));
  scene.add(all);
  glow.push(lamp, ground, board, sheet);
  let time = 0;
  return {
    /** Writes the best of the week on the board. */
    board(top: ArenaBoard['top']) { const c = list.image as HTMLCanvasElement, g = c.getContext('2d')!; g.save(); g.setTransform(c.width / 512, 0, 0, c.height / 512, 0, 0); best(g, top); g.restore(); list.needsUpdate = true; },
    /** Once per picture: the flags move in the wind, only when somebody is near enough to see it. */
    step(dt: number, me: { x: number; z: number }) {
      if (still || Math.hypot(me.x - ARENA.x, me.z - ARENA.z) > 60) return;
      time = (time + dt) % 628;
      const a = flags.geometry.attributes.position;
      for (let i = 2; i < a.count; i += 3) { const s = Math.sin(time * 3 + i * 0.7) * 0.28; a.setX(i, rest[i * 3] + s); a.setZ(i, rest[i * 3 + 2] + s * 0.6); }
      a.needsUpdate = true;
    },
  };
}
