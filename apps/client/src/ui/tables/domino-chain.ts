import { halves, type Tile } from '@pole/shared';

/** One tile as it lies: its middle and its size in pixels, a: the left or upper half, b: the other one. */
export interface Lying { x: number; y: number; w: number; h: number; a: number; b: number; wide: boolean }
export interface Laid { /** Half a tile, in pixels. */ u: number; tiles: Lying[] }

/** From one edge of the first tile outwards: along the row, down one tile at the border, and back. Units of half a tile, near: the half that was reached first. */
function arm(list: readonly [near: number, far: number][], from: number, border: number, back: boolean) {
  const out: Lying[] = [];
  let dir = 1, x = from, y = 0, high = 0, corner = false;
  for (const [near, far] of list) {
    const double = near == far, long = double ? 1 : 2;
    let l: Lying;
    if (corner || dir * x + long <= border) {
      if (corner) { y = high + (double ? 1 : 0.5); corner = false; }
      l = { x: x + (dir * long) / 2, y, w: long, h: double ? 2 : 1, a: dir > 0 ? near : far, b: dir > 0 ? far : near, wide: !double };
      x += dir * long;
      high = y + (double ? 1 : 0.5);
    } else {
      l = { x: x - dir / 2, y: high + 1, w: 1, h: 2, a: near, b: far, wide: false };
      high += 2; dir = -dir; corner = true;
    }
    out.push(back ? { ...l, x: -l.x, y: -l.y, a: l.b, b: l.a } : l);
  }
  return out;
}

/** The chain winds through the rectangle, as large as it can. The first tile stays in the middle, one end goes down and the other one up. before: tiles that lie before the first one. */
export function layChain(chain: readonly Tile[], before: number, width: number, height: number, most = 30): Laid {
  if (!chain.length) return { u: most, tiles: [] };
  const [a, b] = halves(chain[before]), double = a == b, edge = double ? 0.5 : 1;
  const start = chain.slice(0, before).reverse().map((t): [number, number] => [halves(t)[1], halves(t)[0]]), end = chain.slice(before + 1).map(halves);
  let best: Laid | null = null;
  for (let border = 14; border >= 3; border -= 0.5) { // long rows first: a short chain is one line
    const all = [...arm(start, edge, border, true).reverse(), { x: 0, y: 0, w: double ? 1 : 2, h: double ? 2 : 1, a, b, wide: !double }, ...arm(end, edge, border, false)];
    const x0 = Math.min(...all.map(t => t.x - t.w / 2)), x1 = Math.max(...all.map(t => t.x + t.w / 2)), y0 = Math.min(...all.map(t => t.y - t.h / 2)), y1 = Math.max(...all.map(t => t.y + t.h / 2));
    const u = Math.min(most, width / (x1 - x0), height / (y1 - y0));
    if (!best || u > best.u + 0.3) best = { u, tiles: all.map(t => ({ ...t, x: (t.x - (x0 + x1) / 2) * u + width / 2, y: (t.y - (y0 + y1) / 2) * u + height / 2, w: t.w * u, h: t.h * u })) };
  }
  return best!;
}
