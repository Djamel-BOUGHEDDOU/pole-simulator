import { clamp, type Pt } from './geom.ts';
import type { Rider } from './bike.ts';
import type { Intent } from './walk.ts';

/** A course as people see it. The names live in packages/content. */
export interface Course { id: string; laps: number; path: Pt[] }
export interface Heading { x: number; z: number; ry: number }
/** A course that was measured. All lengths along the way, in units. */
export interface Track { course: Course; length: number; /** Length up to each point of the path. */ way: number[]; /** From one checkpoint to the next. */ gap: number; /** Checkpoints of one lap. The last one is the line. */ marks: number }

/** About this far from one checkpoint to the next. Close enough that cutting across the square between two of them gains nothing. */
const GAP = 34;
/** Somebody this near to a checkpoint has passed it: the road with both sidewalks. */
export const MARK_REACH = 7;

export function measure(course: Course): Track {
  const way = [0], P = course.path;
  for (let i = 1; i < P.length; i++) way.push(way[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const length = way[way.length - 1], marks = Math.max(2, Math.round(length / GAP));
  return { course, length, way, gap: length / marks, marks };
}

/** The place this far along the course, and where the road goes from there. Above one lap it starts again; behind the line and after the end it goes straight on. */
export function along(t: Track, s: number): Heading {
  const P = t.course.path, n = P.length - 1;
  if (t.course.laps > 1 && s > t.length) s %= t.length;
  let i = 1;
  while (i < n && t.way[i] < s) i++;
  const [a, b] = [P[i - 1], P[i]], L = t.way[i] - t.way[i - 1], k = (s - t.way[i - 1]) / L;
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}

/** Checkpoint number k, counted from 1 over all laps. */
export const markAt = (t: Track, k: number): Heading => along(t, k * t.gap - (t.course.laps > 1 ? t.length * Math.floor((k - 1) / t.marks) : 0));

/** How far somebody is along the whole race, when `next` is their next checkpoint: the nearest point of the way between the last checkpoint and this one. */
export function progress(t: Track, next: number, x: number, z: number): number {
  const to = next * t.gap, from = to - t.gap, lap = t.length * Math.floor((next - 1) / t.marks), P = t.course.path;
  let best = from, near = Infinity;
  for (let i = 1; i < P.length; i++) {
    const a = t.way[i - 1] + lap, L = t.way[i] - t.way[i - 1];
    if (a + L < from - 1e-6 || a > to + 1e-6) continue;
    const [p, q] = [P[i - 1], P[i]], ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
    const s = clamp((x - p[0]) * ux + (z - p[1]) * uz, Math.max(0, from - a), Math.min(L, to - a)), d = Math.hypot(p[0] + ux * s - x, p[1] + uz * s - z);
    if (d < near) { near = d; best = a + s; }
  }
  return best;
}

/** Behind (below 0) or past (above 0) the line across the road at this place. */
export const across = (m: Heading, x: number, z: number) => (x - m.x) * Math.sin(m.ry) + (z - m.z) * Math.cos(m.ry);

const angle = (a: number) => { a %= 6.2832; return a > Math.PI ? a - 6.2832 : a < -Math.PI ? a + 6.2832 : a; };

/** What a computer runner does with the stick, on foot or on a bike. s: how far along it is, side: which side of the road it keeps to, effort: 0-1. */
export function steer(t: Track, c: Rider, s: number, side: number, effort: number): Intent {
  const bike = c.bike >= 0, look = bike ? 4 + Math.max(0, c.v) * 0.4 : 4.5, p = along(t, s + look);
  if (Math.abs(angle(p.ry - along(t, s).ry)) > 0.7) side = 0; // around a sharp corner everybody takes the middle
  const x = p.x + Math.cos(p.ry) * side, z = p.z - Math.sin(p.ry) * side, a = Math.atan2(x - c.x, z - c.z);
  if (!bike) return { a, l: effort, j: false };
  // on a bike the stick turns the handlebar, and a bend has to be seen coming
  const off = angle(a - c.ry), bend = Math.max(Math.abs(off), Math.abs(angle(along(t, s + 3 + Math.max(0, c.v)).ry - c.ry)) * 0.7);
  const fast = clamp(1.25 - bend * 0.75, 0.35, 1) * effort, sx = clamp(-off * 2.2, -1, 1);
  if (c.v > 5 && c.v > fast * 18 + 5) return { a: Math.PI, l: 1, j: false };
  return { a: Math.atan2(sx, fast), l: Math.min(1, Math.hypot(sx, fast)), j: false };
}
