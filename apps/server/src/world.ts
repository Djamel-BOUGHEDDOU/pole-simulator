import { readFileSync } from 'node:fs';
import { roadLines, worldData, type Places } from '@pole/map';
import { LIMITS, createRoads, createWorld, type Door } from '@pole/shared';

const read = (n: string) => JSON.parse(readFileSync(new URL(import.meta.resolve(`@pole/map/${n}.json`)), 'utf8'));
export const places: Places = read('places');
export const doors: Door[] = read('doors');
const campus = read('campus');
export const world = createWorld(worldData(campus, read('town').h, read('solids')));
export const roads = createRoads(world, roadLines(campus), LIMITS);
