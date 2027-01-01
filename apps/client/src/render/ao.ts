/* Ambient occlusion by casting rays: how much of the sky a place on the ground sees. A wall close by hides a part of it, and the ground at its
   foot gets less light from the sky: the soft dark band that makes a building stand on the ground instead of floating over it.
   Worked out once, when the world is made, into the picture of the ground. It costs nothing while playing, on any phone.
   Pure sums: no Three.js and no page here. */

type Height = (x: number, z: number) => number;
/** The outline of a building, its courtyards, how high it is, and the height of its foot: the ground under it when that is not given. */
export interface Block { p: readonly (readonly number[])[]; q?: readonly (readonly (readonly number[])[])[]; h: number; y?: number }
export interface Casting { reach?: number; strength?: number; rays?: number; steps?: number; squared?: boolean }

/** Higher than this over the ground, a cell is under a roof and its ground is not seen. */
const ROOF = 0.5;
/** Nothing that stands this little over a place hides any sky worth drawing. */
const FLAT = 0.25;
/** Ground that rises more than this for each unit of way is a bank or a wall: it hides sky as a building does. A hillside does not. */
const STEEP = 0.5;

/** Rays all around, as far as `reach`, with more steps near their start than far from it. Along each, the thing that stands highest above
 *  the horizon hides the sky below its edge. The sky lights a floor most from above and hardly from the horizon (by the sine of the height),
 *  so what is left over an edge at the angle a is the square of its cosine. */
function caster(reach: number, rays: number, steps: number): (top: Height, x: number, z: number, y: number) => number {
  // where each step of each ray is, from the point, and how far: worked out once for all the points
  const ox = new Float64Array(rays * steps), oz = new Float64Array(rays * steps), far = new Float64Array(steps);
  for (let k = 0; k < steps; k++) far[k] = reach * ((k + 1) / steps) ** 1.5;
  for (let i = 0; i < rays; i++) for (let k = 0; k < steps; k++) { const a = (i + 0.5) * 2 * Math.PI / rays; ox[i * steps + k] = Math.sin(a) * far[k]; oz[i * steps + k] = Math.cos(a) * far[k]; }
  return (top, x, z, y) => {
    let seen = 0;
    for (let i = 0; i < rays; i++) {
      let steepest = 0;
      for (let k = 0, n = i * steps; k < steps; k++, n++) { const rise = top(x + ox[n], z + oz[n]) - y; if (rise > steepest * far[k]) steepest = rise / far[k]; }
      seen += 1 / (1 + steepest * steepest);
    }
    return seen / rays;
  };
}

/** The part of the sky that a point sees, 0 to 1. top: the height of what stands at a place, ground or roof. y: the height of the point. */
export function skySeen(top: Height, x: number, z: number, y: number, reach: number, rays = 12, steps = 8): number {
  return caster(reach, rays, steps)(top, x, z, y);
}

/** The height of what stands in each cell of a rectangle of the world, row by row from z0: the roof of a building, or the ground.
 *  The middle of a cell decides. Courtyards are open. */
export function skyline(blocks: readonly Block[], ground: Height, x0: number, z0: number, cell: number, nx: number, nz: number): Float32Array {
  const top = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) top[j * nx + i] = ground(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell);
  for (const b of blocks) {
    const rings = [b.p, ...(b.q ?? [])], zs = b.p.map(a => a[1]), from = Math.max(0, Math.floor((Math.min(...zs) - z0) / cell)), to = Math.min(nz - 1, Math.ceil((Math.max(...zs) - z0) / cell));
    for (let j = from; j <= to; j++) {
      // where this row crosses the outlines: inside is between the first and the second crossing, the third and the fourth, ...
      const z = z0 + (j + 0.5) * cell, cross: number[] = [];
      for (const ring of rings) ring.forEach((a, k) => { const c = ring[(k + 1) % ring.length]; if ((a[1] > z) != (c[1] > z)) cross.push(a[0] + (z - a[1]) / (c[1] - a[1]) * (c[0] - a[0])); });
      cross.sort((a, c) => a - c);
      for (let k = 0; k + 1 < cross.length; k += 2) {
        const first = Math.max(0, Math.ceil((cross[k] - x0) / cell - 0.5)), last = Math.min(nx - 1, Math.floor((cross[k + 1] - x0) / cell - 0.5));
        for (let i = first; i <= last; i++) top[j * nx + i] = Math.max(top[j * nx + i], (b.y ?? top[j * nx + i]) + b.h);
      }
    }
  }
  return top;
}

/** A picture to multiply the ground with: for each cell of a rectangle, row by row, 255 in the open and less where the sky is hidden.
 *  strength: how much of the light of a place comes from the sky, so a place without any sky keeps 1 - strength of its light.
 *  squared: the shader squares the picture of the ground (render/daylight.ts), so its root is stored. */
export function bakeSky(top: Height, ground: Height, x0: number, z0: number, cell: number, nx: number, nz: number, { reach = 12, strength = 0.5, rays = 12, steps = 8, squared = false }: Casting = {}): Uint8ClampedArray {
  const shade = new Uint8ClampedArray(nx * nz).fill(255), tops = new Float32Array(nx * nz), grounds = new Float32Array(nx * nz), cast = caster(reach, rays, steps);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell; tops[k] = top(x, z); grounds[k] = ground(x, z); }
  const roofed = (k: number) => tops[k] - grounds[k] > ROOF;
  // Most of the ground is open hillside, where no ray finds anything. The highest roof or bank in each block as wide as the rays are long:
  // what can hide the sky of a place is in its block or in one next to it, and where there is nothing, no ray is cast.
  const block = Math.max(1, Math.ceil(reach / cell)), bx = Math.ceil(nx / block), bz = Math.ceil(nz / block), high = new Float32Array(bx * bz).fill(-Infinity);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, b = Math.floor(j / block) * bx + Math.floor(i / block);
    const bank = (i + 1 < nx && Math.abs(grounds[k + 1] - grounds[k]) > STEEP * cell) || (j + 1 < nz && Math.abs(grounds[k + nx] - grounds[k]) > STEEP * cell);
    if (roofed(k) || bank) high[b] = Math.max(high[b], tops[k], bank ? Math.max(grounds[k + 1] ?? -Infinity, grounds[k + nx] ?? -Infinity) : -Infinity);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (roofed(k)) continue;
    let near = -Infinity;
    for (let v = Math.max(0, Math.floor(j / block) - 1); v <= Math.min(bz - 1, Math.floor(j / block) + 1); v++) for (let u = Math.max(0, Math.floor(i / block) - 1); u <= Math.min(bx - 1, Math.floor(i / block) + 1); u++) near = Math.max(near, high[v * bx + u]);
    if (near - grounds[k] < FLAT) continue;
    const light = 1 - strength * (1 - cast(top, x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell, grounds[k]));
    shade[k] = Math.round(255 * (squared ? Math.sqrt(light) : light));
  }
  // Under a roof the ground is not seen. The cells along the walls take the shade of the open ground beside them: when the picture is
  // stretched, the band at the foot of a wall then keeps its shade right up to the wall.
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!roofed(j * nx + i)) continue;
    let sum = 0, n = 0;
    for (let v = Math.max(0, j - 1); v <= Math.min(nz - 1, j + 1); v++) for (let u = Math.max(0, i - 1); u <= Math.min(nx - 1, i + 1); u++) if (!roofed(v * nx + u)) { sum += shade[v * nx + u]; n++; }
    if (n) shade[j * nx + i] = Math.round(sum / n);
  }
  return shade;
}

/** The shade of the ground around buildings, as the red, green, blue and alpha of a picture of nx by nz cells, to multiply the picture of
 *  the ground with. The walls are placed twice as finely as the shade is. */
export function groundShade(blocks: readonly Block[], ground: Height, x0: number, z0: number, width: number, length: number, cell: number, casting: Casting = {}): { nx: number; nz: number; rgba: Uint8ClampedArray } {
  const nx = Math.ceil(width / cell), nz = Math.ceil(length / cell), fine = cell / 2, fx = nx * 2, fz = nz * 2, line = skyline(blocks, ground, x0, z0, fine, fx, fz);
  const top: Height = (x, z) => { const i = Math.floor((x - x0) / fine), j = Math.floor((z - z0) / fine); return line[(j < 0 ? 0 : j >= fz ? fz - 1 : j) * fx + (i < 0 ? 0 : i >= fx ? fx - 1 : i)]; };
  const shade = bakeSky(top, ground, x0, z0, cell, nx, nz, { squared: true, ...casting }), rgba = new Uint8ClampedArray(nx * nz * 4).fill(255);
  shade.forEach((v, k) => rgba.fill(v, k * 4, k * 4 + 3));
  return { nx, nz, rgba };
}
