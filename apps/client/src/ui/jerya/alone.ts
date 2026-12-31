import { newTrack, tooLittle, trackPause, trackResult, trackStep, type RunLive, type RunMsg, type RunNews, type RunResult, type RunSpot, type RunTrack, type Sport } from '@pole/shared';

export interface Best { n: number; m: number; s: number; longest: number; half: number | null; km: number | null }
const KEEP = 'polelife-jerya-best';
const none = (): Best => ({ n: 0, m: 0, s: 0, longest: 0, half: null, km: null });

export function bests(): Record<Sport, Best> {
  try { const b = JSON.parse(localStorage.getItem(KEEP) || '{}'); return { run: { ...none(), ...b.run }, ride: { ...none(), ...b.ride } }; } catch { return { run: none(), ride: none() }; }
}
/** Adds it to the sums of this phone. Returns what was never this good. */
export function keepBest(r: RunResult): string[] {
  if (tooLittle(r)) return [];
  const all = bests(), b = all[r.sport], news: string[] = [];
  if (b.n && r.m > b.longest) news.push('Longest so far');
  if (r.half != null && b.half != null && r.half < b.half) news.push('Fastest 500 m');
  if (r.km != null && b.km != null && r.km < b.km) news.push('Fastest kilometre');
  const low = (x: number | null, y: number | null) => x == null ? y : y == null ? x : Math.min(x, y);
  all[r.sport] = { n: b.n + 1, m: b.m + r.m, s: b.s + r.s, longest: Math.max(b.longest, r.m), half: low(b.half, r.half), km: low(b.km, r.km) };
  try { localStorage.setItem(KEEP, JSON.stringify(all)); } catch { /* no room on the phone: it counts for today */ }
  return news;
}

/** What the server does online, for somebody who plays alone: the same measuring, no groups and no feed. */
export function createAlone(at: (s: Sport) => RunSpot, tell: (m: RunNews) => void) {
  let t: RunTrack | null = null, look = false, wait = 0;
  const live = (): RunLive | null => t && { sport: t.sport, phase: t.phase, wait: t.wait, s: t.s, m: Math.floor(t.m), up: Math.round(t.up), splits: t.splits, step: t.step, part: Math.floor(t.m - t.splits.length * t.step), group: 0, with: [] };
  const say = (more: RunNews = {}) => { tell({ me: live(), near: [], ...(look && t && { way: t.lines }), ...more }); look = false; wait = 0; };
  return {
    message(m: RunMsg) {
      if (m[0] == 'look') { look = true; return; }
      if (m[0] == 'start' && !t) t = newTrack(m[1]);
      else if (m[0] == 'pause' && t) trackPause(t, true);
      else if (m[0] == 'go' && t) trackPause(t, false);
      else if (m[0] == 'finish' && t) { if (t.s) { t.phase = 'done'; return say({ result: trackResult(t) }); } t = null; }
      else if (m[0] == 'drop') t = null;
      say();
    },
    step(dt: number) {
      if (!t || t.phase == 'done' || !dt) return;
      trackStep(t, at(t.sport), dt);
      if ((t.phase as string) == 'done') return say({ result: trackResult(t) });
      if ((wait += dt) > 0.5) say();
    },
  };
}
