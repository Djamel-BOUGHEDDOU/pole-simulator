// Court paving, hall stone and contact shading share one map. The tour shows
// the finishes; the band widths and drain positions fit the playable layout.
export default function floorMap(tex, { w, d }, solids, feet) {
  return tex(1024, 1024, g => {
    g.scale(1024 / w, 1024 / d);
    g.translate(w / 2, d / 2);
    g.fillStyle = '#afa99f';
    g.fillRect(-w / 2, -d / 2, w, d);
    for (let z = -d / 2; z < d / 2; z++) {
      for (let x = -w / 2; x < w / 2; x++) {
        const central = x >= -11 && x < 11;
        const court = central && z >= -16 && z < 12;
        const hall = central && z >= 12;
        const courtRow = (z + 16) % 14;
        const greyBand = (x >= -2 && x < 2) || (courtRow >= 2 && courtRow < 4)
          || (courtRow >= 9 && courtRow < 11) || courtRow === 13;
        const n = (x * 7 + z * 3 + 500) % 9;
        let base = [218, 211, 197];
        if (court) base = greyBand ? [153, 148, 138] : [207, 177, 137];
        else if (hall) base = [174, 171, 160];
        else if (z < -24) base = [210, 209, 205];
        g.fillStyle = 'rgb(' + base.map(c => c + n).join(',') + ')';
        g.fillRect(x, z, hall ? 1.975 : .975, .975);
        if (hall) {
          // Fine, mostly horizontal veins on the grey hall slabs.
          for (let i = 0; i < 5; i++) {
            const y = z + .1 + i * .17 + ((n + i * 3) % 5) * .016;
            g.strokeStyle = i % 3 === 1 ? '#6b66564d' : '#f6f0dc99';
            g.lineWidth = .045 + ((n + i) % 4) * .023;
            g.beginPath();
            g.moveTo(x + .03, y);
            g.bezierCurveTo(x + .54, y + .05, x + 1.28, y - .06, x + 1.945, y + (n - 4) * .012);
            g.stroke();
          }
          x++; // Each hall slab spans two grid columns.
        } else if (z < -24) {
          g.fillStyle = '#74675919';
          for (let i = 0; i < 3; i++) g.fillRect(x, z + i * .31 + n * .032, .98, .066);
        }
      }
    }

    // Softer tile joints in the teaching rooms.
    for (const [x, z] of [[-35, -16], [11, -2]]) {
      g.fillStyle = '#e0dbcf85';
      g.fillRect(x, z, 24, 14);
    }
    g.fillStyle = '#858481';
    g.fillRect(10.68, 3, .64, 4);
    g.fillRect(-25, -2.32, 4, .64);
    // A contrasting floor strip leads from the rear landing to both aisles.
    g.fillStyle = '#aaa69e80';
    g.fillRect(-8.85, -26.42, 17.7, .84);
    for (const x of [-8.45, 8.45]) g.fillRect(x - .4, -35.5, .8, 9.08);

    // Marble inlay around the inner doors and the entry gates.
    g.strokeStyle = '#3c3c3d';
    g.lineWidth = .23;
    g.strokeRect(-5, 29, 10, 8);
    g.strokeRect(-10.4, 26.6, 20.8, 12.8);
    g.strokeStyle = '#81796565';
    g.lineWidth = .46;
    for (const z of [-16, -2]) g.strokeRect(-8.9, z + 1.7, 17.8, 10.6);

    // Recessed grates next to the paving bands, with cast-iron crossbars.
    for (const [x, z] of [[-2.6, -10], [2.7, -14.7], [7.8, -6.5], [-2.7, 4.6],
      [2.7, 7.8], [-7.7, 10.6], [7.2, .2]]) {
      g.fillStyle = '#69645c';
      g.fillRect(x - .44, z - .39, .88, .78);
      g.fillStyle = '#242322';
      g.fillRect(x - .365, z - .315, .73, .63);
      g.fillStyle = '#68645c';
      for (let i = -2; i <= 2; i++) g.fillRect(x - .365, z + i * .115 - .021, .73, .042);
      for (const offset of [-.18, 0, .18]) g.fillRect(x + offset - .02, z - .315, .04, .63);
    }

    // Feather tight at the feet, wider underneath the footprint of a
    // raised seat or desk. These stay visible in diffuse light at night.
    function contact(x, z, width, depth, spread, opacity) {
      const left = x - width / 2, top = z - depth / 2;
      const right = x + width / 2, bottom = z + depth / 2;
      g.lineJoin = 'round';
      for (let i = 6; i > 0; i--) {
        const pad = spread * i / 6;
        g.lineWidth = 2 * pad;
        g.strokeStyle = `rgba(44, 35, 30, ${opacity * (7 - i) / 21})`;
        g.strokeRect(left, top, right - left, bottom - top);
      }
      g.fillStyle = `rgba(44, 35, 30, ${opacity * .72})`;
      g.fillRect(left, top, width, depth);
    }

    for (const [x, z, width, depth, height] of solids) {
      if (height > 3) contact(x, z, width, depth, .58, .22);
      else if (width > 1.4 && depth > 1.4 && height > .25)
        contact(x, z, width, depth, .48, .31);
      else contact(x, z, width, depth, .30, .16);
    }
    for (const [x, z, width, depth] of feet) contact(x, z, width, depth, .22, .32);
  }, 1);
}
