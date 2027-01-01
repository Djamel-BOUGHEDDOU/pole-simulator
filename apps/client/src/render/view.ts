/** Where the camera that follows the player may stand: never in a wall, never behind one. No Three.js here, so the tests can run it. */
interface Shell { w: number; d: number; h: number; solids: readonly (readonly [x: number, z: number, w: number, d: number, h: number])[] }
/** Something drawn that nobody can walk into but the camera could fly through: the wall above a door, a balcony. x, y, z: its middle. */
export type Block = readonly [x: number, y: number, z: number, w: number, h: number, d: number];

/** The lens keeps this far from a wall. Larger than the near corners of the picture, see NEAR. */
const PAD = 0.3;
/** Near plane: in a room, outside next to a wall, outside. */
export const NEAR = { room: 0.12, wall: 0.25, open: 0.6 } as const;
/** Steepest view from above. */
const STEEP = 1.25, TILT = 0.12;

/** How far one sees from x, y, z (from the middle of the room) in this direction, at most `most`. */
export function roomSight(room: Shell, blocks: readonly Block[], x: number, y: number, z: number, dx: number, dy: number, dz: number, most: number): number {
  let far = most;
  const side = (p: number, v: number, low: number, high: number) => { if (v) far = Math.min(far, Math.max(0, ((v > 0 ? high : low) - p) / v)); };
  side(x, dx, PAD - room.w / 2, room.w / 2 - PAD); side(z, dz, PAD - room.d / 2, room.d / 2 - PAD); side(y, dy, PAD, room.h - PAD);
  let a = 0, b = 0;
  const cut = (p: number, v: number, h: number) => {
    if (Math.abs(v) < 1e-9) return Math.abs(p) < h;
    const s = (-h - p) / v, e = (h - p) / v;
    a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e));
    return a < b;
  };
  const box = (bx: number, by: number, bz: number, hx: number, hy: number, hz: number) => {
    if (Math.abs(x - bx) - hx - PAD > far || Math.abs(z - bz) - hz - PAD > far) return; // most boxes, every frame
    a = 0; b = far;
    if (cut(x - bx, dx, hx + PAD) && cut(z - bz, dz, hz + PAD) && cut(y - by, dy, hy + PAD) && a > 0) far = a; // 0: already inside, for example under a low shelf
  };
  for (const [bx, bz, w, d, h] of room.solids) box(bx, h / 2, bz, w / 2, h / 2, d / 2);
  for (const [bx, by, bz, w, h, d] of blocks) box(bx, by, bz, w / 2, h / 2, d / 2);
  return far;
}

/** Looks from further above while a wall is close behind, until `good` is free. When nothing is, the best there is. */
export function pickPitch(pitch: number, good: number, sight: (pitch: number) => number): number {
  let best = pitch, most = -1;
  for (let p = pitch; ; p += TILT) {
    const far = sight(p);
    if (far >= good) return p;
    if (far > most + 0.05) { most = far; best = p; }
    if (p >= STEEP) return best;
  }
}

/** Drawn boxes worth stopping at: as large as a piece of wall, and not below the eyes. */
export const stopsCamera = ([, y, , w, h, d]: Block) => y + h / 2 > 2.2 && [w, h, d].sort((a, b) => b - a)[1] > 0.45 && Math.max(w, h, d) > 1.5;
