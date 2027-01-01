// ENSIA Panoee tour, Library Hall, English Labs and Practical Labs scenes.
// The panoramas show the hall and lab landings. Fixture positions and sizes
// are adapted to the game rooms, with the main aisles centered on x = -23.
export default function ({ block, solid }) {
  const metal = '#343738';
  const warmGrey = '#c5bfb2';
  const cream = '#d9d1bd';
  const darkPot = '#282d2c';
  const leaf = '#49683a';
  const lightLeaf = '#698749';
  const fireRed = '#ac292a';

  function planter(x, z, pot, scale) {
    solid(pot, x, .29 * scale, z, .65 * scale, .58 * scale, .65 * scale);
    block(pot, x, .58 * scale, z, .78 * scale, .13 * scale, .78 * scale);
    block('#464035', x, .65 * scale, z, .59 * scale, .04 * scale, .59 * scale);
    block('#6b6a42', x, .98 * scale, z, .08 * scale, .72 * scale, .08 * scale);
    for (const side of [-1, 1]) {
      block(leaf, x + side * .29 * scale, 1.03 * scale, z, .57 * scale, .10 * scale, .11 * scale);
      block(lightLeaf, x + side * .22 * scale, 1.22 * scale, z, .45 * scale, .10 * scale, .12 * scale);
      block(leaf, x, 1.13 * scale, z + side * .25 * scale, .13 * scale, .10 * scale, .49 * scale);
      block(lightLeaf, x, 1.37 * scale, z + side * .15 * scale, .12 * scale, .09 * scale, .31 * scale);
    }
    block(leaf, x, 1.37 * scale, z, .11 * scale, .36 * scale, .12 * scale);
  }

  function stripLight(x, z, width, depth) {
    block(warmGrey, x, 7.91, z, width, .16, depth);
    block('#f2eee0', x, 7.80, z, width - .08, .07, depth - .08);
  }

  function rail(x1, z1, x2, z2) {
    const x = (x1 + x2) / 2;
    const z = (z1 + z2) / 2;
    const lengthX = Math.abs(x2 - x1);
    const lengthZ = Math.abs(z2 - z1);
    const intervals = Math.ceil((lengthX + lengthZ) / .30);
    solid(cream, x, .10, z, lengthX + .26, .20, lengthZ + .26);
    for (const y of [.32, 1.03, 1.28]) {
      block(metal, x, y, z, lengthX + .08, .07, lengthZ + .08);
    }
    for (let i = 0; i <= intervals; i++) {
      const t = i / intervals;
      const post = i === 0 || i === intervals;
      const width = post ? .09 : .04;
      block(metal, x1 + (x2 - x1) * t, .73, z1 + (z2 - z1) * t, width, 1.06, width);
    }
  }

  // Library Hall. The cream planter sits beside the east approach and the
  // smaller dark pots stay by the edges of the circulation space.
  planter(-17, 36.5, cream, 1.22);
  planter(-33.2, 28.2, darkPot, .83);
  planter(-33.1, 37.9, darkPot, 1.05);
  planter(-13.2, 28.5, darkPot, .95);
  planter(-28.7, 38, darkPot, .70);

  block(fireRed, -17.2, 2.07, 26.18, .84, 1.13, .18);
  block('#d8c8b7', -17.45, 2.06, 26.28, .07, .17, .04);
  for (const x of [-16, -13.9]) {
    block(fireRed, x, 1.37, 39.78, .25, .64, .26);
    block(metal, x, 1.73, 39.77, .15, .12, .16);
    block('#e0d6c6', x, 1.45, 39.64, .15, .14, .03);
  }
  for (const z of [29.5, 37]) stripLight(-28, z, 2.05, .44);
  stripLight(-15.6, 30, 2.05, .44);
  stripLight(-15.6, 38.3, 2.05, .44);

  // English Labs landing. Low courtyard planting, a green bin, a threshold
  // drain and a small clock are visible from the circulation area.
  solid(cream, -34.09, .19, 16.05, 1.32, .38, 3.1);
  block('#4c4537', -34.09, .40, 16.05, 1.12, .06, 2.90);
  for (const z of [15.0, 15.7, 16.4, 17.1]) {
    block(leaf, -34.06, .62, z, .79, .39, .73);
    block(lightLeaf, -34.17, .83, z + .10, .58, .23, .56);
  }
  solid('#245543', -32.48, .34, 14.72, .53, .68, .53);
  block('#326952', -32.48, .71, 14.72, .58, .10, .58);
  block('#24392f', -32.48, .77, 14.72, .28, .03, .10);

  block('#85877f', -13.0, .025, 22.4, .80, .05, 1.12);
  for (const z of [22.0, 22.16, 22.32, 22.48, 22.64, 22.8]) {
    block(metal, -13.0, .055, z, .65, .02, .06);
  }
  block('#8b8d85', -11.13, 2.52, 23.15, .12, .48, .46);
  block('#eeebdf', -11.21, 2.52, 23.15, .05, .35, .35);
  block(metal, -11.24, 2.57, 23.15, .02, .12, .03);
  block(metal, -11.24, 2.52, 23.19, .02, .03, .12);
  stripLight(-29.8, 13.7, .40, 1.85);
  stripLight(-14.2, 24.35, .40, 1.85);

  // Practical Labs landing. The black rail is a shortened representation of
  // the photographed stair and arcade guards, fitted along the west side.
  rail(-32.6, 1.05, -32.6, 8.25);
  rail(-32.6, 1.05, -29.85, 1.05);
  block(fireRed, -11.14, 1.48, 9.48, .17, .31, .24);
  block('#d7aaa1', -11.24, 1.48, 9.48, .04, .12, .13);
  for (const x of [-28.45, -17.9]) {
    stripLight(x, 3, .38, 1.9);
    stripLight(x, 8.9, .38, 1.9);
  }

  // The stairs are a landmark only. A single footprint keeps players off
  // the flight until the simulation can support a second walkable level.
  for (const z of [5, 19]) {
    solid(cream, -30.8, .08, z, 2.9, .16, 6.4);
    for (let i = 0; i < 16; i++) {
      const height = .24 * (i + 1), at = z + 3 - i * .4;
      block('#e3d5bb', -30.8, height / 2, at, 2.9, height, .4);
      block(metal, -29.44, height + .5, at, .05, 1, .06);
      block(metal, -29.44, height + 1, at, .09, .1, .41);
    }
    block(metal, -30.8, 5.35, z - 3.3, 3.2, 3.1, .12);
    for (const dx of [-.74, .74]) for (const dy of [-.73, .73])
      block('#a0d5ea', -30.8 + dx, 5.35 + dy, z - 3.22, 1.39, 1.38, .06);
    for (const dx of [-.68, .68]) {
      block('#b9b2a3', -17 + dx, 1.71, z - 6.78, 1.33, 3.42, .14);
      block('#33414b', -17 + dx, 2.36, z - 6.7, .52, .8, .05);
    }
    for (const x of [-26, -19, -14]) {
      solid(cream, x, 4, z + 3.6, .76, 8, .76);
      block('#989799', x, .72, z + 3.6, .78, 1.44, .78);
    }
    block('#cfad75', -20, 4.32, z + 3.6, 12.7, .65, .76);
  }
  for (const x of [-28, -18]) for (const z of [29.6, 36.4])
    solid('#efe8d8', x, 4, z, .8, 8, .8);
  for (const z of [30, 36]) {
    block(metal, -34.87, 2.55, z, .14, 2.28, 3.9);
    for (const dz of [-1.25, 0, 1.25])
      block('#b9d5df', -34.77, 2.55, z + dz, .06, 2.03, 1.12);
  }
}
