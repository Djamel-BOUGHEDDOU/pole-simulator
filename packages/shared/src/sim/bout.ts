import type { ArenaBoard } from '../protocol/account.ts';
import { ARENA } from './arena.ts';
import { STEP } from './walk.ts';

/** How many on each side. 0: everyone against everyone. */
export const BOUT_MODES = { duel: 1, pairs: 2, fours: 4, all: 0 } as const;
export type BoutMode = keyof typeof BOUT_MODES;
/** near: how far from the middle of the ring one may join. fewest, most: everyone against everyone. open: seconds until nobody came. count: before each round.
 *  round: the longest round. pause: between two. wins: rounds to win. rounds: then it is over in any case. lost: seconds without a connection. shown: how long the result stays. */
export const BOUT = { near: 18, fewest: 3, most: 8, open: 120, count: 3, round: 90, pause: 4, wins: 2, rounds: 5, lost: 10, shown: 20 } as const;

export type BoutMsg = ['open', BoutMode] | ['join'] | ['leave'] | ['start'] | ['board'];
export function parseBout(m: unknown): BoutMsg | null {
  if (!Array.isArray(m)) return null;
  if (m.length == 1 && (m[0] == 'join' || m[0] == 'leave' || m[0] == 'start' || m[0] == 'board')) return [m[0]];
  return m.length == 2 && m[0] == 'open' && typeof m[1] == 'string' && Object.hasOwn(BOUT_MODES, m[1]) ? ['open', m[1] as BoutMode] : null;
}

/** side: 0 and 1, or a number for each person when everyone is against everyone. up: still on their feet. */
export interface BoutRow { id: number; name: string; side: number; up: 0 | 1; kos: number }
/** you: your row, -1 when you only watch. host: you may start it. need: how many are missing. wins: rounds won by each side. left: seconds of this phase.
 *  won: the side that won the last round, then the fight; -1: nobody; null: not known yet. */
export interface BoutView { phase: 'open' | 'count' | 'fight' | 'pause' | 'over'; mode: BoutMode; rows: BoutRow[]; you: number; host: boolean; need: number; wins: number[]; round: number; left: number; won: number | null }
/** 'e' to the phone. bout: what happens in the ring, null for nothing. call: somebody far away opened a fight. */
export type BoutNews = { bout: BoutView | null } | { call: [mode: BoutMode, name: string] } | { board: ArenaBoard };

interface Body { x: number; z: number; ry: number; sp: number; jh: number; vy: number }
export interface Boxer { id: number; name: string; body: Body }
/** won: 1, 0 for a loss, 0.5 when nobody won. outs: how often they were knocked out. */
export interface BoutResult { key: string; id: number; name: string; side: number; won: number; kos: number; outs: number }
export interface BoutHooks {
  /** May this player take part now? */
  free(key: string): boolean;
  /** Off the bench, the bike and so on. */
  prepare(key: string): void;
  /** On their feet with full health. go: can be hit at once. */
  heal(key: string, go: boolean): void;
  hp(key: string): number;
  onOpen?(mode: BoutMode, by: string): void;
  onResult?(mode: BoutMode, results: BoutResult[]): void;
}
interface Row extends Boxer { key: string; side: number; up: boolean; kos: number; outs: number; gone: boolean; lost: number }

/** The fights of one arena, one at a time. */
export function createBouts(h: BoutHooks) {
  let phase: BoutView['phase'] | null = null, mode: BoutMode = 'duel', rows: Row[] = [], wins: number[] = [], round = 0, t = 0, won: number | null = null;
  const sent = new Map<string, string>();
  const size = () => BOUT_MODES[mode] * 2, most = () => size() || BOUT.most, fewest = () => size() || BOUT.fewest;
  const running = () => phase == 'count' || phase == 'fight' || phase == 'pause';
  const find = (key: string) => rows.find(r => r.key == key);
  const sides = () => [...new Set(rows.map(r => r.side))];
  const near = (b: { x: number; z: number }) => Math.hypot(b.x - ARENA.x, b.z - ARENA.z) < BOUT.near;
  const close = () => { phase = null; rows = []; };

  /** Two rows that look at each other, or a circle that looks at its middle. */
  function place(r: Row) {
    const mates = rows.filter(o => o.side == r.side), i = mode == 'all' ? rows.indexOf(r) : mates.indexOf(r), a = i / rows.length * 2 * Math.PI;
    const x = mode == 'all' ? Math.cos(a) * 5.5 : r.side ? 4 : -4, z = mode == 'all' ? Math.sin(a) * 5.5 : (i - (mates.length - 1) / 2) * 2.6;
    Object.assign(r.body, { x: ARENA.x + x, z: ARENA.z + z, ry: mode == 'all' ? Math.atan2(-x, -z) : Math.atan2(-x, 0), sp: 0, jh: 0, vy: 0 });
  }
  function begin() {
    round++; phase = 'count'; t = BOUT.count; won = null;
    for (const r of rows) if (!r.gone) { r.up = true; h.prepare(r.key); h.heal(r.key, false); place(r); }
  }
  function start() {
    rows = rows.filter(r => h.free(r.key) && near(r.body)).slice(0, most());
    if (rows.length < fewest()) { if (!rows.length) close(); return; }
    rows.forEach((r, i) => { r.side = mode == 'all' ? i : i % 2; });
    wins = rows.length && mode == 'all' ? rows.map(() => 0) : [0, 0];
    round = 0;
    begin();
  }
  function finish(side: number) {
    phase = 'over'; t = BOUT.shown; won = side;
    for (const r of rows) if (!r.gone) h.heal(r.key, false);
    h.onResult?.(mode, rows.map(r => ({ key: r.key, id: r.id, name: r.name, side: r.side, won: side < 0 ? 0.5 : +(r.side == side), kos: r.kos, outs: r.outs })));
  }
  function endRound(side: number) {
    won = side;
    if (side >= 0) wins[side]++;
    const top = Math.max(...wins), best = wins.filter(w => w == top).length == 1 ? wins.indexOf(top) : -1;
    if (mode == 'all' || top >= BOUT.wins || round >= BOUT.rounds) return finish(best);
    phase = 'pause'; t = BOUT.pause;
  }
  /** One side left, or nobody. */
  function judge() {
    const here = sides().filter(s => rows.some(r => r.side == s && !r.gone));
    if (running() && here.length < 2) return finish(here[0] ?? -1); // the others left
    if (phase != 'fight') return;
    const up = sides().filter(s => rows.some(r => r.side == s && r.up));
    if (up.length < 2) endRound(up[0] ?? -1);
  }
  /** Time is up: whoever has more people standing, then more health. */
  function count() {
    const score = sides().map(s => { const l = rows.filter(r => r.side == s && r.up); return { s, n: l.length * 1000 + l.reduce((sum, r) => sum + h.hp(r.key), 0) }; }).sort((a, b) => b.n - a.n);
    endRound(score[0].n > score[1].n ? score[0].s : -1);
  }
  function leave(key: string) {
    const r = find(key);
    if (!r) return;
    if (!running()) { if (phase == 'open') { rows = rows.filter(o => o != r); if (!rows.length) close(); } return; }
    if (r.gone) return;
    if (r.up && phase == 'fight') r.outs++;
    r.gone = true; r.up = false;
    h.heal(key, false);
    judge();
  }
  return {
    message(key: string, who: Boxer, m: BoutMsg) {
      if (m[0] == 'leave') return leave(key);
      if (running() || !near(who.body) || !h.free(key)) return;
      const row = (): Row => ({ ...who, key, side: 0, up: true, kos: 0, outs: 0, gone: false, lost: 0 });
      if (m[0] == 'open' && phase != 'open') { mode = m[1]; phase = 'open'; t = BOUT.open; rows = [row()]; wins = []; won = null; h.onOpen?.(mode, who.name); }
      else if (phase != 'open') return;
      else if (m[0] == 'join' && !find(key) && rows.length < most()) { rows.push(row()); if (rows.length == most()) start(); }
      else if (m[0] == 'start' && rows[0].key == key && rows.length >= fewest()) start();
    },
    step() {
      if (!phase) return;
      if (phase == 'open') { const before = rows.length; rows = rows.filter(r => near(r.body)); if (before && !rows.length) return close(); } // walked away
      for (const r of rows) if (running() && r.lost > 0 && (r.lost += STEP) > BOUT.lost) leave(r.key);
      t -= STEP;
      if (t > 0) return;
      if (phase == 'open' || phase == 'over') close();
      else if (phase == 'count') { phase = 'fight'; t = BOUT.round; for (const r of rows) if (!r.gone) h.heal(r.key, true); }
      else if (phase == 'fight') count();
      else begin();
    },
    /** A knock-out in the ring. */
    out(key: string, by: string | undefined) {
      const r = find(key), o = by == undefined ? undefined : find(by);
      if (!r || phase != 'fight' || !r.up) return;
      r.up = false; r.outs++;
      if (o && o.side != r.side) o.kos++;
      judge();
    },
    leave,
    /** The line of this player is cut, or back. */
    lost(key: string, on: boolean) { const r = find(key); if (r) r.lost = on ? STEP : 0; },
    /** The same player on a new line. */
    swap(from: string, to: string, who: Boxer) { const r = find(from); if (r) Object.assign(r, who, { key: to, lost: 0 }); },
    /** The ring belongs to the fighters now. */
    get running() { return running(); },
    /** Takes part, from the first count to the last round. */
    busy(key: string) { const r = find(key); return running() && !!r && !r.gone; },
    /** Nobody moves or hits before the start and between rounds. */
    held(key: string) { return phase != 'fight' && this.busy(key); },
    against(a: string, b: string) { const x = find(a), y = find(b); return !!x && !!y && x.side != y.side && !x.gone && !y.gone; },
    /** What this phone does not know yet. watches: near enough to see the ring. */
    news(key: string, watches: boolean, again: boolean): { bout: BoutView | null } | null {
      const you = rows.findIndex(r => r.key == key), v: BoutView | null = phase && (watches || you >= 0) ? {
        phase, mode, rows: rows.map(r => ({ id: r.id, name: r.name, side: r.side, up: r.up ? 1 : 0, kos: r.kos })), you: rows[you]?.gone ? -1 : you, host: phase == 'open' && you == 0,
        need: phase == 'open' ? Math.max(0, fewest() - rows.length) : 0, wins: [...wins], round, left: Math.max(0, Math.ceil(t)), won,
      } : null, s = JSON.stringify(v);
      if (!again && s == (sent.get(key) ?? 'null')) return null;
      sent.set(key, s);
      return { bout: v };
    },
    forget(key: string) { leave(key); sent.delete(key); },
  };
}
