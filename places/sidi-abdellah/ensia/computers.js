// ENSIA walkthrough, frames 713–716 and 720–722. The furnishings represent
// the practical labs, with their spacing adapted to the game's central aisle.
export default function ({ block, solid }) {
  const wood = '#d3b78f';
  const metal = '#404145';
  const upholstery = '#292c32';
  const electronics = '#21242a';
  const windowFrame = '#444957';
  const curtain = '#646e93';

  function chair(x, z) {
    solid(upholstery, x, .68, z, 1.02, .15, 1.04);
    block(upholstery, x, 1.16, z + .43, .98, .88, .14);
    block(metal, x, .35, z, .15, .58, .15);
    block(metal, x, .105, z, .98, .12, .12);
    block(metal, x, .105, z, .12, .12, 1.0);
  }

  function computer(x, z) {
    block(electronics, x, 1.73, z, 1.28, .76, .14);
    block('#3b4651', x, 1.74, z + .077, 1.14, .61, .018);
    block(metal, x, 1.23, z, .29, .27, .19);
    block(electronics, x, 1.12, z + .56, .77, .05, .26);
  }

  function deskRow(x, z, equipped) {
    solid(wood, x, 1.03, z, 7.3, .13, 1.65);
    for (const dx of [-3.37, 3.37]) {
      for (const dz of [-.65, .65]) {
        block(metal, x + dx, .49, z + dz, .11, .98, .11);
      }
    }
    for (const dx of [-2.35, 0, 2.35]) {
      chair(x + dx, z + (z === -5.1 ? .86 : 1.36) + Math.abs(dx) * .065);
      if (equipped) computer(x + dx, z - .36);
    }
  }

  for (const x of [-29.3, -16.7]) {
    deskRow(x, -14, true);
    deskRow(x, -9.55, true);
    deskRow(x, -5.1, false);
  }

  // Dark-framed window bays with blue-grey curtains and daylight at the edges.
  // The panels sit just inside the north wall.
  function windowBay(x, width, panes, curtainSides) {
    const paneWidth = (width - .16) / panes;
    const curtainWidth = width * .36;
    const folds = panes === 1 ? 2 : 4;
    const foldWidth = curtainWidth / folds;
    block(windowFrame, x, 3.08, -15.76, width, 2.45, .14);
    for (let i = 0; i < panes; i++) {
      const paneX = x - width / 2 + .08 + (i + .5) * paneWidth;
      block('#f0f7ff', paneX, 3.08, -15.67, paneWidth - .065, 2.29, .06);
    }
    block(metal, x, 4.38, -15.56, width + .2, .06, .09);
    for (const side of curtainSides) {
      const curtainX = x + side * width * .26;
      block(curtain, curtainX, 3.09, -15.54, curtainWidth, 2.47, .13);
      for (let i = 0; i < folds; i++) {
        const foldX = curtainX - curtainWidth / 2 + (i + .5) * foldWidth;
        const raised = i % 2 === 0;
        block(raised ? '#818db0' : '#555f82', foldX, 3.09, raised ? -15.43 : -15.47,
          foldWidth * .94, 2.46, .10);
      }
    }
  }

  windowBay(-33.15, 1.55, 1, [-1]);
  windowBay(-26.7, 4.15, 3, [-1, 1]);
  windowBay(-19.3, 4.15, 3, [-1, 1]);

  // The whiteboard and its shallow marker tray on the teaching wall.
  block('#9b9d9b', -34.76, 2.56, -8.2, .12, 1.93, 5.05);
  block('#e6e7e4', -34.68, 2.56, -8.2, .05, 1.79, 4.91);
  block(metal, -34.6, 1.59, -8.2, .22, .07, 4.96);

  for (const x of [-30.5, -26.3, -19.7, -15.5]) {
    for (const z of [-12.7, -5.9]) {
      block('#b8b8b3', x, 7.91, z, 1.42, .16, 1.32);
      block('#f4f2e8', x, 7.8, z, 1.32, .07, 1.22);
    }
  }
  for (const x of [-27.6, -18.4]) {
    block('#b8b8b3', x, 7.96, -9.15, .95, .07, .84);
    block('#878985', x, 7.91, -9.15, .64, .04, .55);
  }
}
