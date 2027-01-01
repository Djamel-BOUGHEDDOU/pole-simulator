// Run node sync-room.mjs after editing the layout. The server reads only place.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { layout } from './layout.js';

const file = new URL('./place.json', import.meta.url);
const place = JSON.parse(readFileSync(file, 'utf8'));
const solids = layout(() => {}).map(row => row.map(n => +n.toFixed(4)));
const room = { w: 70, d: 80, h: 8, solids };
if (process.argv.includes('--check')) {
  if (JSON.stringify(place.room) !== JSON.stringify(room)) throw new Error('Run node sync-room.mjs to update ENSIA collisions');
} else {
  place.room = room;
  const json = JSON.stringify(place, null, 2).replace(/\[\s+(-?[\d.]+(?:,\s+-?[\d.]+){4})\s+\]/g,
    (_, row) => '[' + row.replace(/,\s+/g, ', ') + ']');
  writeFileSync(file, json + '\n');
}

// Check that a player can reach each landing from the entrance. The half-unit
// grid uses the simulation's 0.6 body radius and tests both sides of the glass.
if (process.argv.includes('--check')) {
  const reachable = new Set();
  const queue = [[0, 37.5]];
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i], key = x + ',' + z;
    if (reachable.has(key) || Math.abs(x) > room.w / 2 - .6 || Math.abs(z) > room.d / 2 - .6) continue;
    if (solids.some(([cx, cz, w, d]) => Math.abs(cx - x) < w / 2 + .6 && Math.abs(cz - z) < d / 2 + .6)) continue;
    reachable.add(key);
    queue.push([x + .5, z], [x - .5, z], [x, z + .5], [x, z - .5]);
  }
  for (const point of [[-2.5, 30.5], [2.5, 30.5], [-23, 33], [-23, 19], [-23, 5], [-23, -9], [23, 5],
    [23, 33], [0, 19], [0, 5], [0, -9], [-7, -16], [7, -16], [0, -20], [0, -27.5],
    [-8.5, -32], [8.5, -32], [0, -36.5]]) {
    if (!reachable.has(point.join(','))) throw new Error('Unreachable ENSIA waypoint ' + point);
  }
}
