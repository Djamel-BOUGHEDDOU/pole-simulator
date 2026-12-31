import { EATERY, SHOP, TABLE_SET, groundOf, inP, restaurantSolids, tablesOf, type Restaurant, type Style } from '@pole/shared';
import { dishOf } from './dishes.ts';

/* How every restaurant looks. What differs between two of them, the name, the colour, the menu and the place, is in restaurant.json. */

/** The drawing tools of the game, KIT in game.js. any: Three.js r128 has no types. */
type Kit = any;
type Pen = CanvasRenderingContext2D;
const WALL = '#f8f1e6', DARK = '#3d3140', WOOD = '#b98a5a', LEG = '#7d7f86', STONE = '#d9cfc0', CLOTH = '#6a4630', SAND = '#dcc08a';

/** A darker or lighter colour of the house. */
function shade(c: string, k: number) {
  const n = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).map(v => Math.round(Math.max(0, Math.min(255, k < 1 ? v * k : v + (255 - v) * (k - 1)))));
  return '#' + n.map(v => v.toString(16).padStart(2, '0')).join('');
}
const write = (g: Pen, s: string, x: number, y: number, size: number, colour: string, most: number, align: CanvasTextAlign = 'center') => { g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = colour; g.font = `900 ${size}px Nunito,"Noto Sans Arabic",Tahoma,Arial`; g.fillText(s, x, y, most); };

/** Name, dishes and prices, on a dark board. */
function board(r: Restaurant) {
  const row = 74, w = 640, h = 120 + r.menu.length * row;
  return { w, h, draw(g: Pen) {
    g.fillStyle = DARK; g.fillRect(0, 0, w, h); g.strokeStyle = r.color; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    write(g, r.name, w / 2, 62, 58, shade(r.color, 1.35), w - 60);
    r.menu.forEach((d, i) => { const y = 142 + i * row; write(g, d.name, 40, y, 44, '#fff7ea', w - 250, 'left'); write(g, `${d.price} DA`, w - 40, y, 44, '#ffd98a', 170, 'right'); });
  } };
}

/** What the front of a building is drawn with. */
interface Front { r: Restaurant; k: Kit; g: any; front: number; deep: string; add(geometry: any, parent: any): any; flat(g: any, w: number, h: number, px: number, py: number, draw: (g: Pen) => void, x: number, y: number, z: number): any }
/** Bands of red, cream and brown with diamonds, like a carpet of the south. */
function woven(r: Restaurant, w: number, h: number) {
  return (p: Pen) => {
    const C = [r.color, '#ead9b5', '#4a2c20', '#d9973a'], rows = Math.round(h / 32);
    for (let j = 0; j < rows; j++) {
      p.fillStyle = C[[0, 2, 0, 3][j % 4]]; p.fillRect(0, j * 32, w, 32); p.fillStyle = C[1]; p.fillRect(0, j * 32, w, 3);
      if (j % 2 == 0) for (let x = 0; x < w; x += 32) { p.fillStyle = C[j % 4 ? 3 : 1]; p.beginPath(); p.moveTo(x + 16, j * 32 + 7); p.lineTo(x + 27, j * 32 + 18); p.lineTo(x + 16, j * 32 + 29); p.lineTo(x + 5, j * 32 + 18); p.fill(); p.fillStyle = C[2]; p.fillRect(x + 13, j * 32 + 15, 6, 6); }
    }
  };
}

/** The building of each style. Gives back where its sign hangs. */
const FRONTS: Record<Style, (f: Front) => { y: number; z: number }> = {
  shop: ({ r, k: { part, merge, bx: box }, g, front, deep, add, flat }) => {
    const L = [
      part(box(SHOP.w + 0.3, 3, SHOP.d + 0.3), STONE, 0, -1.45, 0), part(box(SHOP.w, SHOP.h, SHOP.d), WALL, 0, SHOP.h / 2, 0),
      part(box(SHOP.w + 0.1, 0.8, SHOP.d + 0.1), r.color, 0, 0.45, 0), part(box(SHOP.w + 0.5, 0.3, SHOP.d + 0.5), deep, 0, SHOP.h + 0.1, 0),
      part(box(2.3, 3.1, 0.16), deep, 0, 1.55, front + 0.02), part(box(2.8, 0.14, 1.1), STONE, 0, -0.02, front + 0.5),
      part(box(6.2, 1.5, 0.22), r.color, 0, SHOP.h + 0.95, front - 0.3), part(box(6.5, 0.12, 0.3), deep, 0, SHOP.h + 1.75, front - 0.3),
    ];
    for (const x of [-3, 3]) L.push(part(box(2.7, 1.9, 0.14), deep, x, 1.95, front + 0.02));
    const strips = 12, wide = (SHOP.w + 0.3) / strips; // the striped awning
    for (let i = 0; i < strips; i++) {
      const x = -SHOP.w / 2 - 0.15 + (i + 0.5) * wide, colour = i % 2 ? '#fffaf4' : r.color;
      L.push(part(box(wide, 0.07, 1.6), colour, x, 3.28, front + 0.72, 1, 1, 1, 0.36), part(box(wide, 0.28, 0.05), colour, x, 2.88, front + 1.46));
    }
    add(merge(L), g);
    const glass = (p: Pen, w: number, h: number) => { const q = p.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#fff2d8'); q.addColorStop(1, '#ffe0c0'); p.fillStyle = q; p.fillRect(0, 0, w, h); };
    const shine = (p: Pen, w: number, h: number) => { p.fillStyle = '#ffffff40'; p.beginPath(); p.moveTo(w * 0.1, h); p.lineTo(w * 0.45, 0); p.lineTo(w * 0.62, 0); p.lineTo(w * 0.27, h); p.fill(); };
    // the windows: shelves with something in the colour of the house
    for (const e of [-1, 1]) flat(g, 2.4, 1.6, 256, 170, p => {
      glass(p, 256, 170);
      for (let y = 0; y < 2; y++) { p.fillStyle = WOOD; p.fillRect(0, 74 + y * 76, 256, 8); for (let i = 0; i < 5; i++) { const x = 28 + i * 50; p.fillStyle = (i + y) % 2 ? r.color : '#d9a05a'; p.beginPath(); p.arc(x, 74 + y * 76, 19, Math.PI, 0); p.fill(); p.fillStyle = '#c4213a'; p.beginPath(); p.arc(x, 53 + y * 76, 5, 0, 7); p.fill(); } }
      shine(p, 256, 170);
    }, e * 3, 1.95, front + 0.1);
    flat(g, 1.9, 2.7, 160, 228, p => { glass(p, 160, 228); p.fillStyle = deep; p.fillRect(76, 0, 8, 228); for (const x of [62, 90]) p.fillRect(x, 100, 8, 40); shine(p, 160, 228); }, 0, 1.45, front + 0.12);
    return { y: SHOP.h + 0.95, z: front - 0.18 };
  },
  /** White walls, two large windows, a plain awning, the name on the wall. */
  simple: ({ r, k: { part, merge, bx: box }, g, front, deep, add, flat }) => {
    const L = [
      part(box(SHOP.w + 0.3, 3, SHOP.d + 0.3), STONE, 0, -1.45, 0), part(box(SHOP.w, SHOP.h + 0.7, SHOP.d), '#f4f2ec', 0, SHOP.h / 2 + 0.35, 0), part(box(SHOP.w + 0.06, 0.7, SHOP.d + 0.06), '#a9aaa6', 0, 0.4, 0),
      part(box(SHOP.w + 0.3, 0.18, SHOP.d + 0.3), '#8f908c', 0, SHOP.h + 0.75, 0), part(box(2.1, 2.9, 0.14), '#5d6472', 0, 1.45, front + 0.02), part(box(2.8, 0.14, 1.1), STONE, 0, -0.02, front + 0.5),
      part(box(6.2, 1.5, 0.12), deep, 0, SHOP.h - 0.25, front + 0.04), part(box(SHOP.w + 0.1, 0.07, 1.5), r.color, 0, 3.16, front + 0.7, 1, 1, 1, 0.22), part(box(SHOP.w + 0.1, 0.2, 0.05), deep, 0, 2.92, front + 1.42),
      part(box(1.1, 0.8, 1.1), '#b9bbbd', 2.8, SHOP.h + 1.2, -1.2), // the air conditioner on the roof
    ];
    for (const x of [-2.9, 2.9]) L.push(part(box(2.9, 1.7, 0.12), '#5d6472', x, 1.75, front + 0.02));
    add(merge(L), g);
    const pane = (p: Pen, w: number, h: number) => { const q = p.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#46525c'); q.addColorStop(1, '#8795a0'); p.fillStyle = q; p.fillRect(0, 0, w, h); p.fillStyle = '#ffffff30'; p.beginPath(); p.moveTo(w * 0.15, h); p.lineTo(w * 0.5, 0); p.lineTo(w * 0.7, 0); p.lineTo(w * 0.35, h); p.fill(); };
    // the names of two dishes on the glass
    for (const e of [-1, 1]) flat(g, 2.6, 1.4, 256, 138, p => { pane(p, 256, 138); const d = r.menu[e < 0 ? 0 : 1] ?? r.menu[0]; write(p, d.name, 128, 74, 46, '#ffffff', 230); }, e * 2.9, 1.75, front + 0.1);
    flat(g, 1.8, 2.6, 160, 230, p => { pane(p, 160, 230); p.fillStyle = '#5d6472'; p.fillRect(76, 0, 8, 230); }, 0, 1.35, front + 0.1);
    return { y: SHOP.h - 0.25, z: front + 0.12 };
  },
  /** A wide tent: striped cloth over poles, woven walls, ropes. */
  tent: ({ r, k: { T, part, merge, bx: box, cyl }, g, front, deep, add, flat }) => {
    const roof = (x: number, z: number) => { const top = 4.95 - 0.055 * x * x + 0.22 * Math.cos(x * 1.5), t = Math.abs(z) / (z < 0 ? 4.3 : 4.8); return top + ((z < 0 ? 2 : 3.3) - top) * t ** 0.8; };
    const X = 24, Z = 14, cloth: any[] = [];
    for (let i = 0; i < X; i++) { // one strip of cloth for each colour
      const P: number[] = [], at = (a: number, b: number) => { const x = -6 + (a / X) * 12, z = -4.3 + (b / Z) * 9.1; return [x, roof(x, z), z]; };
      for (let j = 0; j < Z; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) P.push(...at(i + a, j + b));
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.computeVertexNormals();
      cloth.push(part(q, [CLOTH, CLOTH, CLOTH, r.color, SAND, r.color][i % 6]));
    }
    const over = add(merge(cloth), g); over.material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const L = [part(box(SHOP.w + 0.2, 3, SHOP.d + 0.2), SAND, 0, -1.47, 0), part(box(8.8, 3.15, 4), CLOTH, 0, 1.58, 1), part(box(8.8, 2.2, 2), CLOTH, 0, 1.1, -2), part(box(6.2, 1.5, 0.12), '#4a2c20', 0, 4.1, 4.86)];
    const rope = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => { const A = new T.Vector3(x0, y0, z0), B = new T.Vector3(x1, y1, z1), q = cyl(0.03, 0.03, A.distanceTo(B), 5), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize())); q.applyMatrix4(new T.Matrix4().makeRotationFromEuler(e)); L.push(part(q, '#d8c79c', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); };
    for (const e of [-1, 1]) {
      L.push(part(cyl(0.09, 0.11, 4.9, 8), WOOD, e * 2.9, 2.45, 4.75), part(cyl(0.08, 0.1, 3.2, 8), WOOD, e * 5.7, 1.5, 4.6));
      for (const z of [-3.6, 0, 3.6]) rope(e * 6, roof(6, z), z, e * 7, 0, z * 1.12);
      L.push(part(cyl(0.16, 0.2, 0.3, 8), '#ffcf6b', e * 1.7, 2.75, 3.5), part(cyl(0.05, 0.18, 0.12, 8), '#4a2c20', e * 1.7, 2.96, 3.5)); // lanterns
    }
    add(merge(L), g);
    for (const e of [-1, 1]) flat(g, 2.9, 3, 256, 256, woven(r, 256, 256), e * 2.95, 1.55, front + 0.03);
    flat(g, 3, 3, 256, 256, p => { // the way in: warm light between two curtains
      const q = p.createRadialGradient(128, 110, 10, 128, 130, 170); q.addColorStop(0, '#ffb65a'); q.addColorStop(1, '#3a1d12'); p.fillStyle = q; p.fillRect(0, 0, 256, 256);
      for (const e of [0, 1]) { p.fillStyle = deep; p.beginPath(); p.moveTo(e * 256, 0); p.lineTo(128, 0); p.quadraticCurveTo(e ? 200 : 56, 110, e ? 216 : 40, 256); p.lineTo(e * 256, 256); p.fill(); }
    }, 0, 1.55, front + 0.04);
    return { y: 4.1, z: 4.94 };
  },
};

/** The shop, the terrace and its tables, once when the game starts. */
export function drawRestaurant(k: Kit, r: Restaurant) {
  const { T, part, merge, bx: box, cyl, tex, sc, H } = k, deep = shade(r.color, 0.72), pale = shade(r.color, 1.55), front = SHOP.d / 2;
  const solid = new T.MeshLambertMaterial({ vertexColors: true });
  const add = (geometry: any, parent: any) => { const m = new T.Mesh(geometry, solid); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const flat = (g: any, w: number, h: number, px: number, py: number, draw: (g: Pen) => void, x: number, y: number, z: number) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex(px, py, draw, 1) })); m.position.set(x, y, z); g.add(m); return m; };
  const c = Math.cos(r.ry), s = Math.sin(r.ry), ground = (x: number, z: number) => H(r.at[0] + c * x + s * z, r.at[1] - s * x + c * z);

  // the shop stands level: its floor is as high as the highest ground under it, the base goes down to the lowest
  const g = new T.Group(), floor = Math.max(...[-1, 0, 1].flatMap(x => [-1, 0, 1].map(z => ground(x * SHOP.w / 2, z * front))));
  g.position.set(r.at[0], floor, r.at[1]); g.rotation.y = r.ry; sc.add(g);
  const sign = FRONTS[r.style]({ r, k, g, front, deep, add, flat });
  const name = flat(g, 5.9, 1.3, 768, 170, p => { p.fillStyle = r.color; p.fillRect(0, 0, 768, 170); p.lineWidth = 14; p.lineJoin = 'round'; p.strokeStyle = shade(r.color, 0.5); p.font = '900 104px Nunito,Arial'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.strokeText(r.name, 384, 68, 700); write(p, r.name, 384, 68, 104, '#ffffff', 700); write(p, r.kind, 384, 142, 38, shade(r.color, 0.4), 700); }, 0, sign.y, sign.z);
  // readable in the shade and at night
  name.material.emissive.set('#ffffff'); name.material.emissiveMap = name.material.map; name.material.emissiveIntensity = 0.45;

  // the terrace: tiles that follow the ground
  const area = groundOf(r), P: number[] = [], U: number[] = [], [A, B, , E] = area, long = Math.hypot(E[0] - A[0], E[1] - A[1]), across = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const nx = Math.ceil(across / 0.75), nz = Math.ceil(long / 0.75);
  const at = (i: number, j: number) => { const u = i / nx, v = j / nz, x = A[0] + (B[0] - A[0]) * u + (E[0] - A[0]) * v, z = A[1] + (B[1] - A[1]) * u + (E[1] - A[1]) * v; return { p: [x, H(x, z) + 0.08, z], t: [u * across / 3, v * long / 3] }; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { const q = at(i + a, j + b); P.push(...q.p); U.push(...q.t); }
  const tiles = r.style == 'tent' ? tex(256, 256, (p: Pen) => { p.fillStyle = SAND; p.fillRect(0, 0, 256, 256); for (let n = 0; n < 500; n++) { p.fillStyle = n % 2 ? '#c9a96e' : '#ead3a2'; p.fillRect((n * 73) % 256, (n * 151 + (n >> 3) * 17) % 256, 3, 2); } }, 1) : tex(128, 128, (p: Pen) => { for (let i = 0; i < 4; i++) { p.fillStyle = i == 0 || i == 3 ? '#e9dfd0' : r.style == 'simple' ? '#d3d1ca' : pale; p.fillRect((i % 2) * 64, (i >> 1) * 64, 64, 64); } p.strokeStyle = '#c9bcaa'; p.lineWidth = 3; for (const v of [0, 64]) { p.strokeRect(v, 0, 64, 64); p.strokeRect(v, 64, 64, 64); } }, 1);
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping;
  k.build(new T.MeshLambertMaterial({ map: tiles, side: T.DoubleSide }), P, U);

  // what people and the camera do not go through. The tables are low, so the camera may pass above them
  restaurantSolids([r]).forEach((o, i) => k.addSolid({ ...o, ...(i ? { thin: 1, h: 1, y: floor } : { h: SHOP.h + 1, y: floor }) }));

  // round tables and chairs
  const S = [part(cyl(0.5, 0.56, 0.08, 18), LEG, 0, 0.04, 0), part(cyl(0.08, 0.08, 1, 10), LEG, 0, 0.5, 0), part(cyl(TABLE_SET.r, TABLE_SET.r - 0.04, 0.08, 28), r.style == 'tent' ? WOOD : '#fffaf4', 0, 1, 0), part(cyl(TABLE_SET.r + 0.02, TABLE_SET.r + 0.02, 0.04, 28), r.color, 0, 0.97, 0)];
  const seat = r.style == 'simple' ? '#f3f3ef' : r.color;
  for (let i = 0; i < TABLE_SET.chairs; i++) {
    const a = ((i + 0.5) / TABLE_SET.chairs) * Math.PI * 2, q = (g: any, colour: string, side: number, y: number, out: number, tilt = 0) => S.push(part(g, colour, Math.sin(a) * out + Math.cos(a) * side, y, Math.cos(a) * out - Math.sin(a) * side, 1, 1, 1, tilt, 0, a));
    if (r.style == 'tent') { q(cyl(0.4, 0.36, 0.42, 14), r.color, 0, 0.25, TABLE_SET.ring); q(cyl(0.41, 0.41, 0.1, 14), SAND, 0, 0.5, TABLE_SET.ring); continue; } // leather poufs
    q(box(0.72, 0.09, 0.66), seat, 0, 0.54, TABLE_SET.ring);
    q(box(0.72, 0.5, 0.07), seat, 0, 1.12, TABLE_SET.ring + 0.38);
    for (const e of [-1, 1]) { q(box(0.06, 0.52, 0.06), LEG, e * 0.3, 0.26, TABLE_SET.ring - 0.27); q(box(0.06, 1.3, 0.06), LEG, e * 0.3, 0.65, TABLE_SET.ring + 0.33); }
  }
  const set = merge(S);
  for (const t of tablesOf(r)) { const m = add(set, sc); m.position.set(t.x, H(t.x, t.z) + 0.04, t.z); m.rotation.y = r.ry; }
}

/** Over each table, on its own: it steps aside when it would hide the player. */
export const parasolOf = ({ part, merge, cyl }: Kit, { color, style }: Restaurant) => merge([part(cyl(0.05, 0.05, 3.6, 8), '#fffaf4', 0, 2.8, 0), part(cyl(0.05, 1.95, 0.75, 8), style == 'tent' ? CLOTH : color, 0, 4.5, 0), part(cyl(1.96, 1.96, 0.16, 8), style == 'tent' ? color : '#fffaf4', 0, 4.08, 0)]);

/** Is this point under a restaurant? No grass grows there. */
export const underRestaurant = (list: readonly Restaurant[]) => { const A = list.map(groundOf); return (x: number, z: number) => A.some(p => inP(p, x, z)); };

/** The room behind the door: the counter with the food in it, the menu on the wall. Drawn like every inside.js, see places/README.md */
export const drawInside = (r: Restaurant) => ({ T, group, part, merge, box, cyl, tex, flat }: Kit) => {
  const [[, cz, cw, cd, ch], ...sofas] = EATERY.solids, deep = shade(r.color, 0.72), top = ch + 0.06, step = cw / r.menu.length;
  const L = [part(box(cw, ch, cd), WALL, 0, ch / 2, cz), part(box(cw + 0.06, 0.45, cd + 0.06), r.color, 0, 0.3, cz), part(box(cw + 0.2, 0.12, cd + 0.2), WOOD, 0, ch, cz)];
  for (const [x, z, w, d, h] of sofas) L.push(part(box(w, h, d), r.color, x, h / 2, z), part(box(0.3, 1.2, d), deep, x + Math.sign(x) * (w / 2 - 0.15), 0.9, z));
  if (r.style == 'tent') { // poles and lanterns
    for (const x of [-5.9, 5.9]) for (const z of [-6.3, 6.3]) L.push(part(cyl(0.12, 0.14, EATERY.h, 8), CLOTH, x, EATERY.h / 2, z));
    for (const x of [-4, 4]) L.push(part(cyl(0.02, 0.02, 0.8, 5), CLOTH, x, EATERY.h - 0.4, 0.5), part(cyl(0.2, 0.26, 0.4, 8), '#ffcf6b', x, EATERY.h - 1, 0.5), part(cyl(0.05, 0.24, 0.14, 8), CLOTH, x, EATERY.h - 0.74, 0.5));
  }
  for (const y of [1.5, 2.3]) for (const x of [-5.1, 5.1]) L.push(part(box(2, 0.08, 0.6), WOOD, x, y, -EATERY.d / 2 + 0.35)); // shelves with jars
  for (let i = 0; i < 12; i++) L.push(part(cyl(0.15, 0.15, 0.36, 10), i % 2 ? '#fff6e6' : r.color, (i < 6 ? -1 : 1) * 5.1 + (i % 3 - 1) * 0.55, i % 6 < 3 ? 1.72 : 2.52, -EATERY.d / 2 + 0.35));
  const own = new T.Mesh(merge(L), new T.MeshLambertMaterial({ vertexColors: true }));
  own.castShadow = own.receiveShadow = true;
  group.add(own);
  if (r.style == 'tent') {
    const { w: W, d: D, h: H } = EATERY, cloth = (size: number) => { const t = tex(256, 256, woven(r, 256, 256), 1); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(size / 4.8, 1); return t; };
    const top = tex(256, 64, (g: Pen) => { for (let i = 0; i < 8; i++) { g.fillStyle = [CLOTH, SAND, CLOTH, r.color][i % 4]; g.fillRect(i * 32, 0, 32, 64); } }, 1);
    group.add(flat(W, H, cloth(W), 0, H / 2, -D / 2 + 0.03), flat(D, H, cloth(D), -W / 2 + 0.03, H / 2, 0, Math.PI / 2), flat(D, H, cloth(D), W / 2 - 0.03, H / 2, 0, -Math.PI / 2), flat(W, D, top, 0, H - 0.03, 0, 0, Math.PI / 2), flat(W, D, tex(8, 8, (g: Pen) => { g.fillStyle = SAND; g.fillRect(0, 0, 8, 8); }, 1), 0, 0.02, 0, 0, -Math.PI / 2), flat(6.4, 6, tex(256, 256, woven(r, 256, 256), 1), 0, 0.04, 2.2, 0, -Math.PI / 2));
  }
  // three of each dish, with a name and a price in front
  const food: any[] = [];
  r.menu.forEach((d, i) => {
    const x = (i + 0.5) * step - cw / 2, each = Math.min(0.85, step / 3.3), geometry = dishOf({ part, merge, box, cyl }, d.look, r.color);
    for (let n = 0; n < 3; n++) { const m = new T.Mesh(geometry, own.material); m.position.set(x + (n - 1) * each, top, cz + 0.05); m.scale.setScalar(each / 0.75); food.push(m); }
    const tag = tex(384, 128, (g: Pen) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 384, 128); g.strokeStyle = r.color; g.lineWidth = 10; g.strokeRect(5, 5, 374, 118); write(g, d.name, 192, 42, 46, DARK, 350); write(g, `${d.price} DA`, 192, 92, 44, shade(r.color, 0.5), 350); }, 1);
    group.add(flat(Math.min(2, step * 0.8), Math.min(2, step * 0.8) / 3, tag, x, 0.88, cz + cd / 2 + 0.05));
  });
  group.add(...food);
  if (r.style != 'tent') {
    const glass = new T.Mesh(box(cw, 0.75, 0.04), new T.MeshBasicMaterial({ color: '#dff3ff', transparent: true, opacity: 0.18, depthWrite: false }));
    glass.position.set(0, top + 0.37, cz + cd / 2);
    group.add(glass);
  }
  const b = board(r), wide = 5.2, tall = Math.min(2.6, (wide * b.h) / b.w);
  group.add(flat((tall * b.w) / b.h, tall, tex(b.w, b.h, b.draw, 1), 0, EATERY.h - 0.2 - tall / 2, -EATERY.d / 2 + 0.08));
};
