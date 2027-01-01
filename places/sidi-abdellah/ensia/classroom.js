// Representative ENSIA tutorial room. Walkthrough 13:17–13:22 and 13:45–13:48
// show the furniture, windows and lights. The shot at 17:22 shows the teaching wall.
// The west entry, east-facing desks and full-length aisle fit the game layout.
export default function ({ block, solid }) {
  const metal = '#2f3033';
  const chairWood = '#bd874b';
  const windowFrame = '#2c3038';

  function chair(x, z) {
    solid(chairWood, x, .57, z, .73, .09, .76);
    for (const dz of [-.29, .29]) {
      block(metal, x + .26, .27, z + dz, .065, .54, .065);
      block(metal, x - .29, .53, z + dz, .065, 1.06, .065);
    }
    block(chairWood, x - .32, 1.01, z, .09, .24, .76);
  }

  function desk(x, z) {
    solid('#a77953', x, 1.07, z, 1.26, .12, 3.56);
    for (const dz of [-1.61, 1.61]) {
      for (const dx of [-.52, .52]) {
        block(metal, x + dx, .51, z + dz, .09, 1.02, .09);
      }
    }
    block(metal, x + .52, .77, z, .07, .38, 3.14);
    block(metal, x + .52, .27, z, .08, .08, 3.22);
    for (const dz of [-.83, .83]) chair(x - 1.34, z + dz);
  }

  // Two banks leave z = 3.5 to 6.5 clear from the entry to the east wall.
  for (const x of [16, 20.4, 24.8, 29.2]) {
    for (const z of [.85, 9.15]) desk(x, z);
  }

  // Pale pane inserts sit against the north wall. Dark gaps form the mullions.
  function window(x, curtainSide) {
    block(windowFrame, x, 3.95, -1.79, 3.4, 3.3, .10);
    block('#e4edf1', x, 5.18, -1.72, 3.14, .58, .06);
    for (const dx of [-.82, .82]) {
      block('#c3d8e3', x + dx, 3.59, -1.72, 1.50, 2.33, .06);
    }
    block('#d4cec0', x, 2.25, -1.68, 3.58, .10, .32);
    block(metal, x, 5.68, -1.54, 3.80, .07, .07);
    block('#575866', x + curtainSide * 1.35, 3.94, -1.52, .19, 3.43, .12);
    block('#656574', x + curtainSide * 1.51, 3.94, -1.47, .19, 3.43, .15);
    block('#50515d', x + curtainSide * 1.67, 3.94, -1.53, .19, 3.43, .11);
  }

  window(18.3, -1);
  window(27.7, 1);

  // Ceiling-mounted strip lights above the desks.
  for (const x of [17.4, 27.8]) {
    for (const z of [.85, 9.15]) {
      block('#9a9992', x, 7.89, z, 2.45, .18, .56);
      block('#f5f2e7', x, 7.78, z, 2.29, .08, .42);
    }
  }

  // Whiteboard, tray and a lowered projection screen on the east wall.
  const boardZ = 5;
  const screenZ = boardZ - 1.09;
  block('#8c9092', 34.78, 3.86, boardZ, .11, 2.34, 4.64);
  block('#e7e9e5', 34.70, 3.86, boardZ, .06, 2.20, 4.50);
  block('#a3a7a8', 34.65, 2.70, boardZ, .22, .07, 4.64);
  block(metal, 34.53, 4.28, screenZ, .10, 2.20, 2.34);
  block('#def0f1', 34.46, 4.30, screenZ, .05, 2.07, 2.20);
  block('#b7b8b5', 34.53, 5.42, screenZ, .20, .14, 2.46);

  block('#b4b0a7', 34.77, .26, 2.19, .11, .21, .63);
  block('#e1dbcc', 34.69, .26, 2.19, .06, .15, .51);

  // Blue wastebasket just inside the west entry.
  solid('#245497', 12, .25, 7.65, .47, .50, .47);
  block('#3c70af', 12, .50, 7.65, .54, .09, .54);
  block('#203b60', 12, .55, 7.65, .43, .02, .43);
}
