import { readFileSync } from 'node:fs';
import { worldData, type Places } from '@pole/map';
import { createWorld } from '@pole/shared';

const read = (n: string) => JSON.parse(readFileSync(new URL(import.meta.resolve(`@pole/map/${n}.json`)), 'utf8'));
export const places: Places = read('places');
export const world = createWorld(worldData(read('campus'), read('town').h, read('solids')));
