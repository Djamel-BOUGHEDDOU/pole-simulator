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
};
export const dishOf = (k: Tools, look: DishLook, colour: string) => k.merge([k.part(k.cyl(0.36, 0.26, 0.04, 20), PLATE, 0, 0.02, 0), ...MODELS[look](k, colour)]);
/** What the waiter carries: a tray under a silver dome, so that it fits every dish. */
export const trayOf = ({ part, merge, cyl }: Tools) => merge([part(cyl(0.48, 0.46, 0.04, 22), '#8d949c'), part(cyl(0.3, 0.4, 0.14, 18), '#dfe5ea', 0, 0.09, 0), part(cyl(0.14, 0.3, 0.12, 18), '#eef2f5', 0, 0.22, 0), part(cyl(0.045, 0.045, 0.08, 8), '#8d949c', 0, 0.32, 0)]);
