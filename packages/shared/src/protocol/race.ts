import type { RaceState, RaceSetup } from '../sim/race.ts';

/** 'r' from the phone. leave: out of the group, giving up on the way, or closing the results. */
export type RaceMsg = ['join'] | ['leave'] | ['start'] | ['setup', RaceSetup];
/** 'r' to the phone, when something changed: RaceState. */
export type { RaceState };

/** The right shape. Whether the course exists is checked by the races themselves. */
export function parseRace(m: unknown): RaceMsg | null {
  if (!Array.isArray(m)) return null;
  if (m.length == 1 && (m[0] == 'join' || m[0] == 'leave' || m[0] == 'start')) return [m[0]];
  const s = m.length == 2 && m[0] == 'setup' && typeof m[1] == 'object' && m[1];
  return s && typeof s.course == 'string' && s.course.length < 20 && Number.isInteger(s.laps) && s.laps > 0 && s.laps < 10 && typeof s.bike == 'boolean' ? ['setup', { course: s.course, laps: s.laps, bike: s.bike }] : null;
}
