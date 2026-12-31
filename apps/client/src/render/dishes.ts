import type { DishLook } from '@pole/shared';

/** The drawing tools of the game. any: Three.js r128 has no types. */
interface Tools { part: any; merge: any; box: any; cyl: any }
const PLATE = '#fbfaf6', PASTRY = '#d9a05a', CREAM = '#fff3d6', ICING = '#fffdf8', COCOA = '#5a3220', CHERRY = '#c4213a', JUICE = '#ff9d2e';

/** Every kind of food a restaurant can sell, on its plate. Drawn here, not from a photo. A new one: a name in DISH_LOOKS, a line in DISHES, and a function here. */
const MODELS: Record<DishLook, (k: Tools, colour: string) => any[]> = {
  /** Three sheets of pastry, cream between them, icing with brown lines. */
  slice: ({ part, box }) => {
    const L = [];
    for (let i = 0; i < 3; i++) L.push(part(box(0.52, 0.045, 0.26), PASTRY, 0, 0.07 + i * 0.1, 0));
    for (let i = 0; i < 2; i++) L.push(part(box(0.5, 0.06, 0.245), CREAM, 0, 0.12 + i * 0.1, 0));
    L.push(part(box(0.52, 0.025, 0.26), ICING, 0, 0.305, 0));
    for (let i = 0; i < 4; i++) L.push(part(box(0.02, 0.008, 0.26), COCOA, -0.18 + i * 0.12, 0.321, 0, 1, 1, 1, 0, 0, 0.35));
    return L;
  },
  /** A small round cake in the colour of the house, with cherries. */
  cake: ({ part, cyl }, colour) => {
    const L = [part(cyl(0.29, 0.29, 0.13, 22), PASTRY, 0, 0.1, 0), part(cyl(0.295, 0.295, 0.05, 22), CREAM, 0, 0.19, 0), part(cyl(0.29, 0.29, 0.11, 22), PASTRY, 0, 0.27, 0), part(cyl(0.3, 0.3, 0.07, 22), colour, 0, 0.36, 0)];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, x = Math.sin(a) * 0.21, z = Math.cos(a) * 0.21; L.push(part(cyl(0.03, 0.06, 0.05, 8), ICING, x, 0.42, z), part(cyl(0.028, 0.034, 0.05, 8), CHERRY, x, 0.465, z)); }
    return L;
  },
  /** A tall glass of juice with a straw. */
  drink: ({ part, cyl }, colour) => [part(cyl(0.12, 0.09, 0.4, 14), JUICE, 0, 0.24, 0), part(cyl(0.128, 0.122, 0.05, 14), '#eaf4f7', 0, 0.46, 0), part(cyl(0.015, 0.015, 0.36, 6), colour, 0.04, 0.56, 0, 1, 1, 1, 0, -0.22)],
  /** A small glass of green tea with foam, and the pot it was poured from. */
  tea: ({ part, cyl, box }) => [
    part(cyl(0.075, 0.06, 0.17, 12), '#b9822a', 0.17, 0.12, 0.08), part(cyl(0.077, 0.075, 0.04, 12), '#f3e7c4', 0.17, 0.22, 0.08), part(cyl(0.08, 0.08, 0.012, 12), '#e8c65a', 0.17, 0.16, 0.08),
    part(cyl(0.1, 0.14, 0.2, 14), '#c9ced3', -0.1, 0.14, -0.03), part(cyl(0.03, 0.1, 0.1, 14), '#dfe4e8', -0.1, 0.29, -0.03), part(cyl(0.025, 0.025, 0.05, 8), '#8d949c', -0.1, 0.36, -0.03),
    part(cyl(0.015, 0.028, 0.2, 8), '#c9ced3', 0.04, 0.23, -0.03, 1, 1, 1, 0, -0.7), part(box(0.03, 0.17, 0.03), '#8d949c', -0.25, 0.17, -0.03),
  ],
  /** A clay bowl full of them. */
  peanuts: ({ part, cyl }) => {
    const L = [part(cyl(0.25, 0.15, 0.13, 18), '#a4552f', 0, 0.1, 0)];
    for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * 0.21; L.push(part(cyl(0.028, 0.034, 0.085, 6), i % 3 ? '#d8a765' : '#b9803f', Math.sin(a) * q, 0.2 - q * 0.22, Math.cos(a) * q, 1, 1, 1, 1.2, a, a)); }
    return L;
  },
  /** A fresh bunch in a glass of water. */
  mint: ({ part, cyl, box }) => {
    const L = [part(cyl(0.11, 0.09, 0.2, 14), '#d5ecec', 0, 0.14, 0)];
    for (let i = 0; i < 7; i++) { const a = i * 2.4, q = 0.03 + (i % 3) * 0.045; L.push(part(cyl(0.01, 0.01, 0.34, 5), '#4c8a3a', Math.sin(a) * q * 0.6, 0.32, Math.cos(a) * q * 0.6)); for (let n = 0; n < 4; n++) L.push(part(box(0.12, 0.015, 0.075), (i + n) % 2 ? '#3f9a45' : '#5fb457', Math.sin(a + n) * q * 1.5, 0.32 + n * 0.065, Math.cos(a + n) * q * 1.5, 1, 1, 1, 0.4, 0.3, a + n * 1.6)); }
    return L;
  },
  /** Little diamonds with an almond, in two rings. */
  sweets: ({ part, cyl }) => Array.from({ length: 10 }, (_, i) => { const top = i > 6, a = (i / (top ? 3 : 7)) * Math.PI * 2, q = top ? 0.09 : 0.21, y = top ? 0.17 : 0.075, x = Math.sin(a) * q, z = Math.cos(a) * q; return [part(cyl(0.085, 0.085, 0.08, 4), ['#d9963f', '#f0cf8e', '#c5e0a0'][i % 3], x, y, z, 1, 1, 0.7, 0, 0, a), part(cyl(0.022, 0.026, 0.03, 6), '#fff1d6', x, y + 0.05, z)]; }).flat(),
  /** White beans in red sauce, in a deep bowl. */
  beans: ({ part, cyl }) => {
    const L = [part(cyl(0.3, 0.19, 0.18, 20), '#f3efe6', 0, 0.12, 0), part(cyl(0.27, 0.27, 0.02, 20), '#c2471d', 0, 0.205, 0)];
    for (let i = 0; i < 20; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 20) * 0.23; L.push(part(cyl(0.022, 0.022, 0.06, 6), '#f1d9ae', Math.sin(a) * q, 0.225, Math.cos(a) * q, 1, 1, 1, 1.571, 0, a)); }
    L.push(part(cyl(0.04, 0.04, 0.012, 6), '#4d9a3c', 0.03, 0.24, 0.02));
    return L;
  },
  /** Three skewers of grilled meat, with bread. */
  skewer: ({ part, cyl, box }) => {
    const L = [part(box(0.5, 0.09, 0.15), '#dba55c', 0, 0.09, -0.17), part(box(0.44, 0.03, 0.11), '#edc588', 0, 0.145, -0.17)];
    for (let i = 0; i < 3; i++) { const z = -0.02 + i * 0.11; L.push(part(cyl(0.008, 0.008, 0.64, 5), '#c9ced3', 0, 0.1, z, 1, 1, 1, 0, 1.571)); for (let n = 0; n < 5; n++) L.push(part(box(0.075, 0.08, 0.08), n == 2 ? '#e0b23c' : n % 2 ? '#6b3419' : '#83431f', -0.2 + n * 0.095, 0.1, z)); }
    return L;
  },
  /** A dome of rice with a little sauce on top. */
  rice: ({ part, cyl }) => {
    const L = [part(cyl(0.2, 0.27, 0.09, 20), '#faf6ea', 0, 0.08, 0), part(cyl(0.1, 0.2, 0.07, 20), '#fffdf5', 0, 0.16, 0), part(cyl(0.07, 0.12, 0.025, 14), '#cf5a24', 0, 0.2, 0)];
    for (let i = 0; i < 8; i++) L.push(part(cyl(0.02, 0.02, 0.02, 6), i % 2 ? '#5aa646' : '#e88a2a', Math.sin(i * 2.4) * 0.17, 0.155, Math.cos(i * 2.4) * 0.17));
    return L;
  },
};
export const dishOf = (k: Tools, look: DishLook, colour: string) => k.merge([k.part(k.cyl(0.36, 0.26, 0.04, 20), PLATE, 0, 0.02, 0), ...MODELS[look](k, colour)]);
/** What the waiter carries: a tray under a silver dome, so that it fits every dish. */
export const trayOf = ({ part, merge, cyl }: Tools) => merge([part(cyl(0.48, 0.46, 0.04, 22), '#8d949c'), part(cyl(0.3, 0.4, 0.14, 18), '#dfe5ea', 0, 0.09, 0), part(cyl(0.14, 0.3, 0.12, 18), '#eef2f5', 0, 0.22, 0), part(cyl(0.045, 0.045, 0.08, 8), '#8d949c', 0, 0.32, 0)]);
