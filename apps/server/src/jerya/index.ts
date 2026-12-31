import { openActivities } from './store.ts';

/** The feed of Jerya, one for the whole server. Races: `activities.fromRace(...)`. */
export const activities = openActivities();
