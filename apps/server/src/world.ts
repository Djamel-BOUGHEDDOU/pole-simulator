import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { roadLines, worldData, type Places } from '@pole/map';
import { LIMITS, createRoads, createWorld, furnish, type Place } from '@pole/shared';

const read = (n: string) => JSON.parse(readFileSync(new URL(import.meta.resolve(`@pole/map/${n}.json`)), 'utf8'));
export const places: Places = read('places');
/** Every folder in /places is one building, see places/README.md */
const PLACES = new URL('../../../places/', import.meta.url);
const folders = readdirSync(PLACES, { withFileTypes: true }).filter(c => c.isDirectory()).flatMap(c => readdirSync(new URL(c.name, PLACES)).map(p => new URL(`${c.name}/${p}/place.json`, PLACES))).filter(f => existsSync(f));
export const doors = furnish(read('doors'), folders.map(f => JSON.parse(readFileSync(f, 'utf8')) as Place));
const campus = read('campus');
export const world = createWorld(worldData(campus, read('town').h, read('solids')), doors);
export const roads = createRoads(world, roadLines(campus), LIMITS);
