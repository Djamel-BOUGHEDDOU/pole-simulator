// ENSIA courtyard tour panoramas and School Floor Plan frames. Gallery
// depths and bay spacing are adapted to the playable layout.
export default function ({ block, solid, foliage, railing }) {
  const cream = '#eee8d8';
  const plinth = '#8e918d';
  const recess = '#908677';
  const soffit = '#d6ceba';
  const iron = '#303942';
  const wood = '#b58453';
  const lightLeaf = '#6b8249';

  // Place trim just inside the perimeter walls supplied by the layout.
  function face(alongX, edge, inward) {
    const draw = (color, along, y, offset, width, height, depth, build = block) => {
      const across = edge + inward * offset;
      if (alongX) build(color, along, y, across, width, height, depth);
      else build(color, across, y, along, depth, height, width);
    };
    draw.rail = (along, y, width) => {
      const across = edge + inward * 1.37;
      if (alongX) railing(along, y, across, width, inward === 1 ? 0 : Math.PI);
      else railing(across, y, along, width, inward * Math.PI / 2);
    };
    return draw;
  }

  const pierWidth = .58;
  function gallery(draw, piers, bridge = false) {
    const start = piers[0], end = piers[piers.length - 1];
    const center = (start + end) / 2;
    for (const deck of [4.38, 6.28]) {
      draw(cream, center, deck, .76, end - start, .42, 1.2);
      if (!bridge) draw(recess, center, deck + .94, .2, end - start, 1.44, .06);
      for (let bay = 1; bay < piers.length; bay++) {
        const width = piers[bay] - piers[bay - 1] - pierWidth;
        const middle = (piers[bay] + piers[bay - 1]) / 2;
        draw.rail(middle, deck + .61, width);
        if (!bridge && width > 4)
          glazing(draw, middle, deck + .97, 2.17, .92, 2, .31);
      }
    }
    for (const along of piers) {
      draw(cream, along, 4.48, .84, pierWidth, 7.04, 1.36);
      draw(plinth, along, .48, .84, pierWidth, .96, 1.36, solid);
    }
  }

  function wallBase(draw, from, to) {
    draw(plinth, (from + to) / 2, .48, .18, to - from, .96, .04);
  }

  function litSoffit(draw, width, fixtures) {
    draw(soffit, 0, 4.14, .76, width, .24, 1.2);
    for (const along of fixtures) {
      draw(iron, along, 4.01, .75, .2, .07, .82);
      draw('#e5ddc8', along, 3.97, .75, .13, .025, .73);
    }
  }

  function glazing(draw, center, y, width, height, panes, offset) {
    draw(iron, center, y, offset, width, height, .1);
    const pane = (width - .14) / panes;
    for (let i = 0; i < panes; i++) {
      const along = center + (i + .5 - panes / 2) * pane;
      const glass = i % 2 === 0 ? '#667578' : '#536064';
      draw(glass, along, y, offset + .057, pane - .05, height - .14, .02);
    }
  }

  function bench(x, z, alongZ, facing) {
    function part(draw, color, along, y, across, length, height, depth) {
      if (alongZ) draw(color, x + across * facing, y, z + along, depth, height, length);
      else draw(color, x + along, y, z + across * facing, length, height, depth);
    }
    part(solid, wood, 0, .55, 0, 2.12, .13, .78);
    for (const y of [.75, .89, 1.03]) part(block, wood, 0, y, -.4, 2.12, .095, .085);
    for (const along of [-.86, .86]) {
      part(block, iron, along, .27, 0, .09, .54, .72);
      part(block, iron, along, .77, -.44, .085, .65, .095);
      part(block, iron, along, .72, -.05, .09, .07, .58);
    }
  }

  function planter(x, z, palm, tall = false) {
    solid(cream, x, .24, z, 2.04, .48, 2.12);
    block('#594b38', x, .485, z, 1.76, .03, 1.84);
    const y = palm ? 1.22 : tall ? 1.64 : 1.16;
    block('#715538', x, (.48 + y) / 2, z, .15, y - .48, .15);
    foliage(x, y, z, palm ? 'palm' : 'shrub');
  }

  function bin(x, z) {
    block(iron, x, .24, z, .075, .48, .075);
    solid('#245142', x, .66, z, .39, .46, .35);
    block('#163e35', x, .9, z, .41, .04, .37);
  }

  for (const side of [-1, 1]) {
    const wall = face(false, side * 11, -side);
    gallery(wall, [-1.55, 2.4, 7.6, 11.55]);
    gallery(wall, [-15.55, -9, -2.45]);
    for (const z of [5, 10]) {
      wall(cream, z, 5.47, 1.18, .55, .2, .24);
      wall(lightLeaf, z, 5.63, 1.17, .56, .18, .23);
    }
    wallBase(wall, -15.55, -2.45);
    wallBase(wall, -1.55, 2.4);
    wallBase(wall, 7.6, 11.55);

    // First Court. The gaps between the two planter pairs align with the
    // west passage, and the benches look inward onto the lengthwise walk.
    planter(side * 6.32, .35, true);
    planter(side * 6.32, 9.55, false, true);
    bench(side * 4.3, .35, true, -side);
    bench(side * 4.3, 9.55, true, -side);

    // Second Court. Lower shrubs frame the transverse benches and windows.
    planter(side * 6.45, -5.65, true);
    planter(side * 4.45, -12.05, false);
    bench(side * 2.16, -12.08, false, 1);
  }

  const firstSouth = face(true, 12, -1);
  const firstNorth = face(true, -2, 1);
  const secondSouth = face(true, -2, -1);
  const secondNorth = face(true, -16, 1);
  gallery(firstSouth, [-3.45, 3.45]);
  gallery(secondNorth, [-3.45, 3.45]);
  for (const end of [firstNorth, secondSouth]) {
    gallery(end, [-9.65, -3.45, 3.45, 9.65], true);
  }
  litSoffit(firstNorth, 19.3, [-6.55, -1.5, 1.5, 6.55]);
  litSoffit(secondSouth, 19.3, [-1.5, 1.5]);

  // Sill and wall lamp above the second court benches.
  secondNorth(cream, 0, 1.29, .26, 9.25, .1, .2);
  secondNorth(iron, -2.45, 3.65, .25, .12, .22, .15);
  secondNorth(cream, -2.45, 3.43, .34, .24, .2, .27);
  bin(-6.2, 11.53);
  bin(6.2, -1.53);
  bin(-6.2, -2.47);
  bin(4.1, -15.53);
}
