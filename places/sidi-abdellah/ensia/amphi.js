// ENSIA Amphitheatre and Amphitheatre Hallway panoramas. The dimensions
// and the change in level are compressed to fit the playable interior.
export default function amphi({ block, solid }) {
  const cream = '#ebe5d6';
  const plinth = '#939da2';
  const iron = '#272b2c';
  const wood = '#c38952';
  const laminate = '#dcb27a';
  const terrazzo = '#a8afb0';
  const tread = '#bfc7c8';
  const nosing = '#838d90';

  // Court-facing railing and columns. The inner side bays lead back to the court.
  const piers = [4.2, 10, 15.8, 21.6];
  block('#e2ddd0', 0, .013, -20.15, 43.64, .016, 7.38);
  for (const side of [-1, 1]) {
    for (const x of piers) {
      solid(cream, side * x, 4, -17, .78, 8, .88);
      block(plinth, side * x, .58, -17, .8, 1.16, .9);
    }
    for (let bay = 2; bay < piers.length; bay++) {
      const start = piers[bay - 1], span = piers[bay] - start;
      const x = side * (start + span / 2);
      solid(cream, x, .09, -17, span, .18, .24);
      block(iron, x, .32, -17, span, .06, .09);
      block(iron, x, 1.38, -17, span, .105, .14);
      for (let picket = 1; picket <= 7; picket++) {
        block(iron, side * (start + picket * span / 8), .85, -17, .047, 1.06, .065);
      }
    }
    block(cream, side * 12.9, 7.46, -17, 18.18, .74, .88);
    block(plinth, side * 12, .54, -23.79, 19.66, 1.08, .055);
    for (const x of [9, 17]) {
      block('#a6a397', side * x, 1.75, -23.75, 2.14, 3.5, .13);
      block('#bcb8ac', side * x, 1.71, -23.65, 1.91, 3.38, .1);
      block(iron, side * (x + .61), 1.45, -23.57, .19, .065, .075);
    }
    block('#aa3229', side * 5.2, 1.1, -23.56, .31, .73, .33);
    block('#4a413d', side * 5.2, 1.53, -23.56, .21, .13, .22);
  }

  // The visible steps run along the edges of the banks. Each full bank
  // footprint is solid, including its stair strips, so the flat player
  // can walk down the middle of either aisle at x = +/-8.45.
  const front = -35.5, run = 1.2, rows = 6, rise = .36, first = .28;
  const bankDepth = rows * run;
  const banks = [
    { x: 0, width: 14.5, strips: [-1, 1], seats: 8, desk: 12.05 },
    { x: -15.55, width: 11.8, strips: [1], seats: 7, desk: 10.2 },
    { x: 15.55, width: 11.8, strips: [-1], seats: 7, desk: 10.2 },
  ];
  const stripWidth = .82, base = .08;
  for (const { x, width, strips, seats, desk } of banks) {
    const deckX = x - strips.reduce((sum, side) => sum + side, 0) * stripWidth / 2;
    const deckWidth = width - strips.length * stripWidth;
    solid(nosing, x, base / 2, front + bankDepth / 2, width, base, bankDepth);
    for (let row = 0; row < rows; row++) {
      const z = front + row * run;
      const y = first + row * rise;
      block(terrazzo, deckX, (y + base) / 2, z + run / 2, deckWidth, y - base, run);
      for (const side of strips) {
        const stairX = x + side * (width - stripWidth) / 2;
        const half = y - rise / 2;
        block(terrazzo, stairX, (half + base) / 2, z + run / 4, stripWidth, half - base, run / 2);
        block(tread, stairX, (y + base) / 2, z + 3 * run / 4, stripWidth, y - base, run / 2);
        block(nosing, stairX, y - .023, z + run / 2 + .036, stripWidth, .045, .072);
      }

      // Continuous writing surface and black modesty panel on steel legs.
      block(laminate, deckX, y + 1.02, z + .36, desk, .105, .68);
      block(iron, deckX, y + .67, z + .17, desk - .28, .52, .072);
      for (const side of [-1, 1]) {
        block(iron, deckX + side * (desk / 2 - .5), y + .47, z + .22, .095, .94, .39);
      }
      const pitch = (desk - .46) / seats;
      for (let seat = 0; seat < seats; seat++) {
        const sx = deckX + (seat - (seats - 1) / 2) * pitch;
        block(iron, sx, y + .43, z + .96, .12, .86, .2);
        block('#a36b3d', sx, y + .54, z + .81, .99, .13, .49);
        block(wood, sx, y + .83, z + 1.051, 1.01, .47, .15);
        block(wood, sx, y + 1.09, z + 1.061, .86, .09, .13);
      }
    }
  }

  // Shallow apron with the broad bowed edge visible in the front panorama.
  solid('#b6b9b6', 0, .17, -39.22, 21.8, .34, 1.48);
  solid('#b6b9b6', 0, .17, -38.24, 18.8, .34, .48);
  solid('#b6b9b6', 0, .17, -37.88, 14.2, .34, .24);
  solid('#b6b9b6', 0, .17, -37.68, 8.5, .34, .16);
  for (const side of [-1, 1]) {
    solid(tread, side * 10.2, .085, -38.16, 1.4, .17, .65);
    block(terrazzo, side * 10.2, .21, -38.33, 1.4, .08, .31);
  }
  for (const [x, w] of [[-6, 3.92], [0, 8], [6, 3.92]]) {
    block('#858987', x, 3.18, -39.8, w, 2.84, .12);
    block('#e2e4e1', x, 3.2, -39.72, w - .12, 2.69, .064);
  }
  block('#959a96', 0, 1.74, -39.68, 15.94, .055, .14);
  block('#c0c2b9', 0, 5.02, -39.71, 10.7, .13, .16);
  block('#35393a', -9.62, 3.86, -39.62, .72, .55, .38);

  // The lowered projection screen overlaps the right-hand whiteboard.
  block(iron, 6, 3.62, -39.56, 3.88, 3.5, .09);
  block('#c5e5f5', 6, 3.62, -39.49, 3.63, 3.23, .06);

  const trackZ = -38.55;
  for (const [x, offsets] of [[-4.6, [.78]], [4.6, [-.92, .79]]]) {
    block(iron, x, 7.95, trackZ, 3.9, .10, .11);
    for (const dx of offsets) {
      block(iron, x + dx, 7.83, trackZ, .09, .14, .09);
      block(iron, x + dx, 7.65, trackZ, .23, .24, .26);
    }
  }

  // Lecturer's table and chair sit on the apron.
  block(laminate, 7.1, 1.42, -39.13, 2.8, .105, .87);
  block(iron, 7.1, 1.05, -38.78, 2.6, .48, .065);
  for (const dx of [-1.07, 1.07]) block(iron, 7.1 + dx, .87, -39.13, .09, 1.06, .7);
  block(iron, 6.88, .69, -39.62, .61, .7, .47);
  block(iron, 6.88, 1.19, -39.84, .59, .62, .12);

  for (const side of [-1, 1]) {
    // Recessed exit doors and the dark window transoms from the panorama.
    const doorX = side * 13.55;
    block('#aaa99f', doorX, 1.62, -39.82, 2.94, 3.24, .16);
    for (const dx of [-.68, .68]) {
      block('#c1beb3', doorX + dx, 1.58, -39.71, 1.32, 3.16, .08);
      block('#e1ddd1', doorX + dx, 2.11, -39.65, .42, .68, .075);
    }
    block('#497263', doorX, 3.39, -39.79, .43, .105, .07);
    block(plinth, side * 21.79, .35, -32, .065, .7, 15.6);
    for (const [z, y] of [[-37.2, 2.47], [-34.1, 3.04], [-31, 3.51], [-27.9, 3.96]]) {
      block('#33373a', side * 21.76, y, z, .14, 2.81, 1.8);
      block('#c4bcb0', side * 21.68, y - .19, z, .035, 2.12, 1.5);
      block('#d5dfe0', side * 21.68, y + 1.06, z, .035, .39, 1.5);
      block('#9a9a93', side * 21.64, y - 1.42, z, .19, .075, 1.88);
    }
    block('#d9dcd8', side * 16.04, 7.78, -32.04, 11.4, .4, 15.7);
    for (const z of [-27.1, -32.2, -37.3]) {
      block('#fffdf2', side * 16, 7.56, z, 1.13, .065, 1.14);
      block('#fffdf2', side * 4.5, 7.95, z, 1.35, .065, 1.22);
    }
  }
}
