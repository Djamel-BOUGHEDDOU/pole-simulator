import { SPORT_TIME } from '../sport.ts';
import type { Sport } from './measure.ts';

/** How numbers of Jerya look. Everything that is measured, limited or stored is in seconds of play; only here do they become sport time. */

const clock = (seconds: number) => { const n = Math.floor(seconds + 1e-6), z = String(n % 60).padStart(2, '0'), m = Math.floor(n / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${z}` : `${m}:${z}`; };
/** s: seconds of play. */
export const sportClock = (s: number) => clock(s * SPORT_TIME);
/** Runners think in minutes for a kilometre, riders in kilometres an hour. */
export const sportPace = (sport: Sport, m: number, s: number) => m < 20 || !s ? '–' : sport == 'run' ? sportClock(s / m * 1000) : (m / (s * SPORT_TIME) * 3.6).toFixed(1);
export const paceUnit = (sport: Sport) => sport == 'run' ? 'min/km' : 'km/h';
export const farText = (m: number) => m < 1000 ? `${Math.floor(m)} m` : `${(Math.floor(m / 10) / 100).toFixed(2)} km`;
