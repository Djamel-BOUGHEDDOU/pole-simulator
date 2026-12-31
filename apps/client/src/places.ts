import DOORS from '@pole/map/doors.json';
import { furnish, type Door, type Place } from '@pole/shared';
import type { Zone } from './render/zones.ts';

/* Every folder in /places is one building. They are found here by themselves: adding one never changes a shared file. How to: places/README.md */
const all = <M>(files: Record<string, M>) => new Map(Object.entries(files).map(([f, m]) => [f.split('/').slice(-3, -1).join('/'), m]));
const places = all(import.meta.glob<Place>('../../../places/*/*/place.json', { eager: true, import: 'default' }));
const fronts = all(import.meta.glob<any>('../../../places/*/*/door.{js,ts}', { eager: true, import: 'default' })); // any: they draw with Three.js r128, which has no types
const outsides = all(import.meta.glob<any>('../../../places/*/*/outside.{js,ts}', { eager: true, import: 'default' }));
const insides = all(import.meta.glob<any>('../../../places/*/*/inside.{js,ts}', { import: 'default' })); // loaded when somebody walks in

const nears = all(import.meta.glob<any>('../../../places/*/*/near.{js,ts}', { import: 'default' })); // loaded when somebody comes close

const byDoor = (m: Map<string, any>) => Object.fromEntries([...places].flatMap(([f, p]) => m.has(f) ? p.doors.map(k => [k, m.get(f)]) : []));
/** The doors, each with the room behind it. */
export const HOUSES: Door[] = furnish(DOORS, places.values());
export const DOOR_OF: Record<string, any> = byDoor(fronts);
/** door key -> loads the function that draws the inside. None: the hall that waits for the community. */
export const INSIDES: Record<string, () => Promise<any>> = byDoor(insides);
export const OUTSIDES: any[] = [...outsides.values()];
/** What is only there for somebody close: at the main door, or where place.json says. */
export const NEARS: Zone[] = [...nears].map(([f, load]) => {
  const p = places.get(f)!, d = HOUSES.find(d => d.key == p.doors[0]), [x, z] = p.at ?? [d!.x, d!.z];
  return { name: p.name, x, z, load };
});
