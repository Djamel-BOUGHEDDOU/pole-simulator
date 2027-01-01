/* The body of a parked car: a cage of 120 corners, and the smooth skin that subdivide.ts lays inside it. Glass is part of the skin, not panes
   laid on it, so it follows every curve. The front is at +z, the wheels, lamps and bumpers are added by whoever uses it. */
import { type Cage, type Piece, pieces, smooth, subdivide } from './subdivide.ts';

type Vec3 = [number, number, number];
/** What a face of the body is made of. */
export const PAINT = 0, GLASS = 1;

/** The body is cut across at these places, from the back to the front: where along the car, the height of its underside, of its shoulder
 *  (the line under the windows) and of its top, half its width at the top and at the shoulder. */
const CUTS = [
  [-2.16, 0.5, 0.84, 1.06, 0.66, 0.82], // the back
  [-2.04, 0.42, 0.9, 1.12, 0.7, 0.86],
  [-1.35, 0.42, 0.98, 1.16, 0.72, 0.88], // the foot of the rear window
  [-0.85, 0.42, 1.0, 1.66, 0.58, 0.88], // the roof
  [-0.22, 0.42, 1.0, 1.69, 0.6, 0.88], // the post between the doors
  [-0.08, 0.42, 1.0, 1.69, 0.6, 0.88],
  [0.55, 0.42, 1.0, 1.66, 0.58, 0.88],
  [1.15, 0.42, 0.98, 1.16, 0.72, 0.88], // the foot of the windscreen
  [2.0, 0.42, 0.88, 1.0, 0.7, 0.86],
  [2.16, 0.5, 0.8, 0.96, 0.66, 0.82], // the nose
];
/** How wide the strip along each edge of the top is: over the cabin it is the posts and the rails of the roof. */
const RAIL = 0.09;
/** Corners around each cut: from under the left side, over the top, to under the right side. These are the ones that lines run through. */
const AROUND = 12, SILL = [1, 10], SHOULDER = [3, 8], RAILS = [4, 5, 6, 7];
/** The pieces around a cut that can hold glass: the two sides above the shoulder, and the top between the rails. */
const SIDES = [3, 7], TOP = 5;
/** The cuts at the feet of the two screens. Of the pieces between cuts, those with a screen on top, and those with a window on each side. */
const REAR_FOOT = 2, FRONT_FOOT = 7, SCREENS = [2, 6], WINDOWS = [2, 3, 5, 6];

export function carCage(): Cage {
  const points: Vec3[] = [], faces: number[][] = [], of: number[] = [], sharp: [number, number][] = [];
  for (const [z, low, shoulder, top, narrow, wide] of CUTS) {
    const left: [number, number][] = [[wide * 0.5, low], [wide * 0.97, low + 0.04], [wide, (low + shoulder) / 2], [wide * 0.99, shoulder], [narrow + RAIL * 0.55, top - RAIL * 0.55], [narrow - RAIL * 0.35, top]];
    for (const [x, y] of left) points.push([-x, y, z]);
    for (const [x, y] of [...left].reverse()) points.push([x, y, z]);
  }
  const last = CUTS.length - 1, at = (cut: number, i: number) => cut * AROUND + (i % AROUND);
  faces.push(Array.from({ length: AROUND }, (_, i) => at(0, i))); of.push(PAINT);
  for (let cut = 0; cut < last; cut++) for (let i = 0; i < AROUND; i++) {
    faces.push([at(cut, i + 1), at(cut, i), at(cut + 1, i), at(cut + 1, i + 1)]);
    of.push((i == TOP && SCREENS.includes(cut)) || (SIDES.includes(i) && WINDOWS.includes(cut)) ? GLASS : PAINT);
  }
  faces.push(Array.from({ length: AROUND }, (_, i) => at(last, AROUND - 1 - i))); of.push(PAINT);
  // the lines of a car: the sills and the shoulders from end to end, the rails of the roof over the cabin, and the feet of the two screens
  const along = (i: number, from: number, to: number) => { for (let cut = from; cut < to; cut++) sharp.push([at(cut, i), at(cut + 1, i)]); };
  for (const i of [...SILL, ...SHOULDER]) along(i, 0, last);
  for (const i of RAILS) along(i, REAR_FOOT, FRONT_FOOT);
  for (const cut of [REAR_FOOT, FRONT_FOOT]) for (let i = SHOULDER[0]; i < SHOULDER[1]; i++) sharp.push([at(cut, i), at(cut, i + 1)]);
  return { points, faces, of, sharp };
}

/** The skin after this many passes, as pieces to draw: the paint, then the glass. The lines of the car hold their place in the first pass,
 *  and from the second on they are left to round off, as pressed steel does. Light runs smoothly over all of it: a panel that is flat from
 *  edge to edge would light up all at once when the sun is mirrored in it. */
export function carBody(passes: number): Piece[] {
  const { sharp: _lines, ...soft } = subdivide(carCage());
  return pieces(smooth(soft, passes - 1));
}
