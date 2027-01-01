// Main Entrance Hall, ENSIA Panoee tour. Prototype dimensions, not surveyed.
// Facing inward: library on the left, administration on the right, classes ahead.
// Local coordinates relative to the entrance. One tile assumes 80 cm.
export const entrance = [
  [0, -2.5, 3, 0.16, 4.5],
  [-4.75, -2.5, 2.5, 0.16, 4.5],
  [4.75, -2.5, 2.5, 0.16, 4.5],
  [-8.5, -2.5, 5, 0.4, 8],
  [8.5, -2.5, 5, 0.4, 8],
  [8.8, 3.4, 1.6, 5.2, 1.45],
  [-3.5, 5.8, 0.45, 1.8, 1.15],
  [3.5, 5.8, 0.45, 1.8, 1.15],
  [-7, -1.65, 0.8, 0.8, 0.65],
  [7, -1.65, 0.8, 0.8, 0.65],
  [-10.2, 4.5, 0.8, 0.8, 0.65],
  [10.2, 6.1, 0.8, 0.8, 0.65]
];
export default ({ T, group, tex, flat, part, box, merge, text }) => {
  const w = 22, d = 14, h = 8, solids = entrance;
  const frame = '#343e4b', steel = '#9ca8b0', plaster = '#f8f5eb';
  const parts = [], panes = [];
  const block = (colour, x, y, z, width, height, depth) =>
    parts.push(part(box(width, height, depth), colour, x, y, z));

  // Single-sided surfaces let the follow camera see in from outside the room.
  const daylight = tex(1024, 512, g => {
    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#86b4da');
    sky.addColorStop(.68, '#f7fcff');
    sky.addColorStop(.69, '#e6dcc6');
    sky.addColorStop(1, '#fff6e6');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = frame;
    for (let x = 0; x <= 1024; x += 64) g.fillRect(x - 3, 0, 6, 512);
    for (const y of [0, 128, 244, 498]) g.fillRect(0, y, 1024, 9);
  }, 1);
  group.add(flat(w, h, daylight, 0, h / 2, d / 2 - .02, Math.PI));

  // The two walk-through bays flank the fixed centre of the door assembly.
  const [, z, , depth, lintel] = solids[0];
  const doorHead = 3.45, doorEdge = 4.4, sidelightEdge = 5, partitionEdge = 6;
  const glass = (left, right, bottom, top, colour) =>
    panes.push(part(new T.PlaneGeometry(Math.abs(right - left), top - bottom), colour,
      (left + right) / 2, (bottom + top) / 2, z));
  const stile = .075;
  const mullion = (x, bottom, top) => block(frame, x, (bottom + top) / 2, z, stile, top - bottom, depth);
  const rail = (left, right, y) => block(frame, (left + right) / 2, y, z, Math.abs(right - left), .085, depth);

  for (let i = 0; i < 4; i++) {
    const left = -1.5 + .75 * i;
    glass(left, left + .75, .08, doorHead, i % 2 ? '#b8cfd7' : '#a4c2cd');
  }
  for (const x of [-1.5 + stile / 2, -.75, 0, .75, 1.5 - stile / 2]) mullion(x, .08, doorHead);
  rail(-1.5, 1.5, .08);
  for (const [x, pz, width, depth, height] of solids.slice(3, 5))
    block(plaster, x, height / 2, pz, width, height, depth);

  for (const s of [-1, 1]) {
    const sideRail = (inner, outer, y) => rail(s * inner, s * outer, y);
    glass(s * 3.5, s * doorEdge, .08, doorHead, '#bdd2d7');
    glass(s * sidelightEdge, s * partitionEdge, .08, doorHead, '#bdd2d7');
    glass(s * sidelightEdge, s * partitionEdge, doorHead, lintel, '#a6c7d8');
    block('#eee6d6', s * (doorEdge + sidelightEdge) / 2, lintel / 2, z,
      sidelightEdge - doorEdge, lintel, .24);
    for (const x of [3.5 + stile / 2, doorEdge]) mullion(s * x, .08, doorHead);
    for (const x of [sidelightEdge, partitionEdge]) mullion(s * x, .08, lintel);
    for (const y of [.08, 1.25]) sideRail(3.5, doorEdge, y);
    for (const y of [.08, doorHead, lintel]) sideRail(sidelightEdge, partitionEdge, y);
    block(steel, s * 3.64, 1.68, z + .085, .045, .33, .075);
  }
  for (const y of [doorHead, lintel]) rail(-doorEdge, doorEdge, y);
  const transomEdges = [-doorEdge, -3.5, -1.5, -.75, 0, .75, 1.5, 3.5, doorEdge];
  for (let i = 0; i < transomEdges.length - 1; i++) {
    const left = transomEdges[i], right = transomEdges[i + 1];
    glass(left, right, doorHead, lintel, i % 2 ? '#a6c7d8' : '#c8dce2');
    mullion(left, doorHead, lintel);
  }
  mullion(doorEdge, doorHead, lintel);

  // The solid fascia below the upper glazing backs the wayfinding sign.
  const upperSill = 6.05, upperHead = 7.8;
  for (const [bottom, top] of [[lintel, upperSill], [upperHead, h]])
    block(plaster, 0, (bottom + top) / 2, z, 12, top - bottom, .4);
  for (const y of [upperSill, upperHead]) rail(-partitionEdge, partitionEdge, y);
  for (let x = -partitionEdge; x < partitionEdge; x += 1.5) {
    glass(x, x + 1.5, upperSill, upperHead, x % 3 ? '#abc7d7' : '#bcd4df');
    mullion(x, upperSill, upperHead);
  }
  mullion(partitionEdge, upperSill, upperHead);
  const crescent = new T.Shape();
  crescent.absarc(0, 0, .074, Math.PI / 4, 7 * Math.PI / 4, false);
  crescent.absarc(.026, 0, .058, -1.1, 1.1, true);
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5, r = i % 2 ? .014 : .035;
    const x = .032 + r * Math.cos(angle), y = r * Math.sin(angle);
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  const emblem = new T.ShapeGeometry([crescent, star], 6);
  for (const s of [-1, 1]) {
    block('#20232a', s * 7.5, 3.25, z + .26, 2.2, 1.28, .12);
    block('#343a43', s * 7.5, 3.25, z + .33, 2.08, 1.16, .02);
    for (const x of [1, 3, 5]) {
      block('#ffffff', s * x, 3.94, z + .11, .39, .26, .02);
      block('#087650', s * x - .1, 3.94, z + .13, .19, .26, .02);
      parts.push(part(emblem, '#d42139', s * x, 3.94, z + .15));
    }
  }

  // A graphic for the freestanding display, drawn locally.
  const display = tex(512, 512, g => {
    g.fillStyle = '#295478';
    g.fillRect(0, 0, 512, 512);
    g.textAlign = 'center';
    text(g, 'ENSIA', 256, 160, 105, '#ffffff', 450);
    for (let i = 0; i < 18; i++) {
      const y = 245 + (i * 53) % 170;
      g.fillStyle = i % 2 ? '#77bfd1' : '#5589af';
      g.fillRect(i * 29, y, 24, 512 - y);
    }
  }, 1);
  group.add(flat(3, 3, display, -10.76, 1.55, 4.5, Math.PI / 2));

  const [cx, cz, cw, cd, ch] = solids[5];
  block('#bc9f79', cx, ch / 2, cz, cw, ch, cd);
  block('#e1d3bb', cx, ch, cz, cw + .1, .09, cd + .1);
  for (let i = 0; i < 30; i++)
    block('#957b60', cx - cw / 2, ch / 2, cz + cd * ((i + .5) / 30 - .5), .04, ch - .18, .025);
  for (const [x, pz, width, depth, height] of solids.slice(6, 8)) {
    block(steel, x, height - .13, pz, width, .26, depth);
    for (const dz of [-.76, .76]) block(steel, x, .5, pz + dz, width, 1, .17);
    block(frame, x, height, pz + .59, .24, .03, .32);
    const side = Math.sign(x), hubX = x + side * .02, hubY = height - .36;
    const hub = new T.CylinderGeometry(.105, .105, .08, 8).rotateZ(Math.PI / 2);
    parts.push(part(hub, '#46515b', hubX, hubY, pz));
    const armLength = .5, armTilt = Math.PI / 9;
    const armX = hubX + side * armLength * Math.sin(armTilt) / 2;
    const armRadius = armLength * Math.cos(armTilt) / 2;
    for (const angle of [Math.PI, Math.PI / 3, -Math.PI / 3]) {
      const arm = new T.CylinderGeometry(.027, .027, armLength, 6).rotateZ(-side * armTilt).rotateX(angle);
      parts.push(part(arm, steel, armX, hubY + armRadius * Math.cos(angle), pz + armRadius * Math.sin(angle)));
    }
  }
  for (const [x, pz, width, , height] of solids.slice(8)) {
    parts.push(part(new T.CylinderGeometry(width / 2, .24, height, 12), plaster, x, height / 2, pz));
    block('#526438', x, 1.18, pz, .06, 1.2, .06);
    for (let i = 0; i < 16; i++) {
      const angle = i * 2.4;
      parts.push(part(new T.OctahedronGeometry(1), i % 2 ? '#35734a' : '#629253',
        x + .25 * Math.sin(angle), .95 + i * .068, pz + .25 * Math.cos(angle),
        .15, .52, .09, .85, 0, angle));
    }
  }
  group.add(new T.Mesh(merge(parts), new T.MeshLambertMaterial({ vertexColors: true })),
    new T.Mesh(merge(panes), new T.MeshBasicMaterial({
      vertexColors: true, side: T.DoubleSide, transparent: true, opacity: .24, depthWrite: false
    })));
};
