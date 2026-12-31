import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { roadLines, worldData, type Places } from '@pole/map';
import { BENCH_SPOTS, LIMITS, chairsOf, createRoads, createWorld, furnish, openRestaurants, restaurantSolids, withRestaurants, type Place, type RestaurantFile, type Spot } from '@pole/shared';

const read = (n: string) => JSON.parse(readFileSync(new URL(import.meta.resolve(`@pole/map/${n}.json`)), 'utf8'));
export const places: Places = read('places');
/** Every folder in /places is one building, see places/README.md */
const PLACES = new URL('../../../places/', import.meta.url);
const folders = readdirSync(PLACES, { withFileTypes: true }).filter(c => c.isDirectory()).flatMap(c => readdirSync(new URL(c.name, PLACES)).map(p => ({ name: p, at: new URL(`${c.name}/${p}/`, PLACES) })));
const all = <F>(file: string) => folders.flatMap(({ name, at }) => { const f = new URL(file, at); return existsSync(f) ? [[name, JSON.parse(readFileSync(f, 'utf8')) as F] as const] : []; });
export const restaurants = openRestaurants(all<RestaurantFile>('restaurant.json'));
export const doors = withRestaurants(furnish(read('doors'), all<Place>('place.json').map(([, p]) => p)), restaurants);
/** Every place to sit: the benches, then the chairs of the restaurants. */
export const seats: readonly Spot[] = [...BENCH_SPOTS, ...chairsOf(restaurants)];
const campus = read('campus');
export const world = createWorld(worldData(campus, read('town').h, read('solids'), restaurantSolids(restaurants)), doors);
export const roads = createRoads(world, roadLines(campus), LIMITS);
