import { entrance } from './entrance.js';
import labs from './labs.js';
import courts from './courts.js';
import amphi from './amphi.js';
import computers from './computers.js';
import classroom from './classroom.js';

// Topology follows the tour. Distances and the lab loop are compressed for play.
// All coordinates are in the school's local frame. North here means away from entry.
export function layout(block, sign = () => {}, foliage = () => {}, railing = () => {}) {
  const solids = entrance.map(([x, z, w, d, h]) => [x, z + 33, w, d, h]);
  function solid(colour, x, y, z, w, h, d) {
    solids.push([x, z, w, d, h]);
    block(colour, x, y, z, w, h, d);
  }
  const cream = '#f5efde', ochre = '#dbb775', slate = '#344858';
  // Split a partition at its doorway. Signs face both approaches.
  function wall(axis, at, start, end, opening, span, front, back, colour = cream) {
    const across = axis === 'x';
    function section(draw, from, to, y, h, paint) {
      const mid = (from + to) / 2, length = to - from;
      if (across) draw(paint, mid, y, at, length, h, .32);
      else draw(paint, at, y, mid, .32, h, length);
    }
    if (opening == null) return section(solid, start, end, 4, 8, colour);
    const left = opening - span / 2, right = opening + span / 2;
    section(solid, start, left, 4, 8, colour);
    section(solid, right, end, 4, 8, colour);
    section(block, left, right, 6, 4, colour);
    for (const edge of [left, right]) section(block, edge - .07, edge + .07, 2, 4, slate);
    section(block, left, right, 4, .1, slate);
    for (const side of [1, -1]) {
      const label = side === 1 ? front : back;
      if (across) sign(label, opening, 4.7, at + side * .18, side === 1 ? 0 : Math.PI);
      else {
        const facingCourt = opening === 5 && side * at < 0;
        sign(label, at + side * (facingCourt ? 1.4 : .18), facingCourt ? 4.25 : 4.7, opening, side * Math.PI / 2);
      }
    }
  }
  wall('z', -11, 26, 40, 33, 4, 'Library hall', 'Entrance', ochre);
  wall('z', 11, 26, 40, 33, 4, 'Entrance', 'Administration', ochre);
  wall('x', 26, -11, 11, 0, 8, 'Second hall', 'Entrance');
  wall('x', 26, 11, 35);
  wall('x', 26, -35, -11, -23, 4, 'English labs', 'Library hall');
  wall('x', 12, -35, -11, -23, 4, 'Practical labs', 'English labs');
  wall('z', -11, 12, 26, 19, 4, 'English labs', 'Second hall');
  wall('z', -11, -2, 12, 5, 4, 'Practical labs', 'First court');
  // Walkthrough at 12:00 and 13:38. The two teaching rooms are connected
  // on this playable level rather than simulating the upper-floor routes.
  wall('x', -2, -35, -11, -23, 4, 'Computer lab', 'Practical labs');
  wall('x', -16, -35, -22);
  wall('z', 11, -16, -2);
  wall('z', 11, -2, 12, 5, 4, 'First court', 'TD classroom');
  wall('z', 11, 12, 26);
  wall('x', -2, 11, 35);
  wall('x', 12, 11, 35);
  wall('z', -11, -16, -2);
  // Three-bay passages from the Open Day walkthrough, 01:38-02:06.
  for (const [z, ahead, behind] of [[12, 'First court', 'Second hall'], [-2, 'Second court', 'First court']]) {
    if (z === 12) block(cream, 0, 6, z, 22, 4, .32);
    else block(cream, 0, 4.25, z, 22, .5, .32);
    for (const side of [-1, 1]) {
      solid(cream, side * 10.25, 2, z, 1.5, 4, .32);
      solid(cream, side * 3.45, 2, z, .9, 4, 3);
      block('#979797', side * 3.45, .58, z, .94, 1.16, 3.04);
    }
    sign(ahead, 0, 4.25, z + 1.4, 0);
    sign(behind, 0, 4.25, z - 1.4, Math.PI);
  }
  // The gallery looks back through the court window. Two side passages
  // stand in for the change in level shown at 02:10-02:40.
  block(cream, 0, 6, -16, 44, 4, .32);
  solid(cream, 0, .66, -16, 9.6, 1.32, .32);
  block(cream, 0, 3.54, -16, 9.6, .92, .32);
  for (const x of [-4.6, -3, -1.5, 0, 1.5, 3, 4.6])
    block(slate, x, 2.2, -16, .1, 1.76, .18);
  for (const y of [1.34, 3.05]) block(slate, 0, y, -16, 9.4, .09, .22);
  for (const side of [-1, 1]) {
    solid(cream, side * 15.6, 2, -16, 12.8, 4, .32);
    solid(cream, side * 4.7, 2, -16, .38, 4, .34);
    sign('Amphitheatres', side * 7.05, 4.5, -15.8, 0);
    sign('Second court', side * 7.05, 4.5, -16.2, Math.PI);
  }
  wall('x', -24, -22, 22, 0, 4, 'Amphitheatre', 'Hallway');
  for (const s of [-1, 1]) wall('z', s * 22, -40, -16);

  // The vending recess just beyond the entry glazing at 11:10.
  block(ochre, -10.79, 2.4, 28.25, .12, 4.8, 4.02);
  block(cream, -10.54, 4.6, 28.25, .62, .24, 4.02);
  for (const dz of [-1.19, 0, 1.19]) {
    const z = 28.25 + dz, wide = dz === 0;
    const width = wide ? 1.38 : .88;
    solid(wide ? '#a22024' : '#73706e', -10.12, 1.26, z, 1, 2.52, width);
    block('#212932', -9.6, 1.6, z, .05, 1.45, width - .14);
    block('#202329', -9.59, .42, z, .05, .27, width * .68);
    if (wide) {
      for (let row = 0; row < 4; row++) {
        const y = 1.03 + row * .33;
        block('#a4a8a6', -9.55, y, z, .04, .045, 1.12);
        for (let i = 0; i < 5; i++) {
          const paint = ['#f0c362', '#bfc8c9', '#b45343', '#558f73'][(i + row) % 4];
          block(paint, -9.56, y + .13, z + (i - 2) * .21, .045, .19, .14);
        }
      }
    } else {
      block('#bcc6c2', -9.55, 1.73, z, .04, .35, .44);
      block('#454447', -9.56, 1.04, z, .05, .4, .52);
    }
  }

  // Administration panorama: pale green soffits, grey doors, open upper gallery.
  for (const s of [-1, 1]) {
    const z = 33 + s * 6.75;
    block('#a7c7be', 23, 4.2, 33 + s * 5, 23.6, .18, 3.6);
    block(cream, 23, 4.8, 33 + s * 3.25, 23.6, 1.2, .26);
    block(slate, 23, 6.4, 33 + s * 3.25, 23.6, .09, .09);
    for (let x = 12; x <= 34; x += .5) block(slate, x, 5.9, 33 + s * 3.25, .045, 1, .045);
    for (const x of [15, 21, 27, 33]) {
      solid(cream, x, 4, 33 + s * 3.25, .66, 8, .66);
      block('#8d8985', x + 1, 1.58, z, 1.7, 3.16, .14);
      block('#d1d2cf', x + 1.6, 1.35, z - s * .1, .22, .07, .1);
      block('#fffefa', x, 4.05, 33 + s * 5, 1.5, .12, .32);
    }
  }

  // Second hall: gold-edged bays, inset planting and paired benches.
  for (const s of [-1, 1]) {
    block(ochre, s * 8, 4.3, 19, 1, .56, 10);
    for (const z of [14, 24]) {
      solid(ochre, s * 8, 4, z, 1, 8, 1);
      block('#a4a19a', s * 8, .75, z, 1.04, 1.5, 1.04);

      solid(cream, s * 5.6, .4, z, 2.6, .8, 1.8);
      block('#675038', s * 5.6, .81, z, 2.25, .05, 1.5);
      block('#795637', s * 5.6, 2, z, .22, 2.4, .22);
      foliage(s * 5.6, 3, z, 'tree');
      const seat = z === 14 ? 15.6 : 22.4;
      solid('#b17d51', s * 5.6, .6, seat, 3, .14, .82);
      block('#986642', s * 5.6, 1, seat + (z - seat) * .22, 3, .68, .12);
      for (const dx of [-1, 1]) block(slate, s * 5.6 + dx, .3, seat, .14, .6, .7);
    }
  }
  const kit = { block, solid, foliage, railing };
  labs(kit);
  courts(kit);
  amphi(kit);
  computers(kit);
  classroom(kit);
  return solids;
}
