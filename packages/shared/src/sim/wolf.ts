import type { Rand } from './rng.ts';

/** Loup-Garou, played for real in a circle: an animator calls the roles, everybody else keeps their eyes closed. */
export type Role = 'wolf' | 'salvateur' | 'chasseur' | 'villager';
export type WolfPhase = 'lobby' | 'deal' | 'sleep' | 'salvateur' | 'wolves' | 'dawn' | 'hunter' | 'shot' | 'day' | 'verdict' | 'end';
/** What the animator announces. seat: who it is about. */
export interface News { kind: 'none' | 'quiet' | 'killed' | 'voted' | 'tie' | 'shot' | 'spared' | 'village' | 'wolves'; seat: number }
export const POSTURE = { sit: 5, closed: 6, out: 7, point: 8 } as const;

export interface SeatView { name: string; human: boolean; alive: boolean; act: number; /** Only if this viewer may know it. */ role?: Role; /** Only if this viewer may see it. */ pick?: number }
export interface You { seat: number; role: Role | null; open: boolean; can: number[]; pick: number }
/** Everything one person may know, and nothing more. */
export interface WolfView { phase: WolfPhase; night: number; len: number; news: News; humans: number; seats: SeatView[]; you?: You }

interface Seat { bot: string; key: string | null; name: string; role: Role; alive: boolean; pick: number; think: number }

export const WOLF_SEATS = 8;
/** Between the Library and the Auditorium: flat and free of obstacles. Units. */
export const CIRCLE = { x: -20, z: -53, r: 4.4, join: 14 };
export const seatAt = (i: number, r = CIRCLE.r) => { const a = (i / WOLF_SEATS) * Math.PI * 2; return { x: CIRCLE.x + Math.sin(a) * r, z: CIRCLE.z + Math.cos(a) * r, ry: a + Math.PI }; };

const ROLES: Role[] = ['wolf', 'wolf', 'salvateur', 'chasseur', 'villager', 'villager', 'villager', 'villager'];
const TIME: Record<WolfPhase, number> = { lobby: 12, deal: 7, sleep: 5, salvateur: 12, wolves: 16, dawn: 7, hunter: 14, shot: 6, day: 32, verdict: 7, end: 12 };
/** A phase never ends sooner than this, so that its length does not tell who was called. */
const LEAST: Partial<Record<WolfPhase, number>> = { salvateur: 6, wolves: 8, hunter: 3, day: 9 };

const HUNCH = 2.4;

export interface WolfGame {
  readonly phase: WolfPhase;
  readonly left: number;
  join(key: string, name: string): number;
  leave(key: string): void;
  /** Do not wait for more players. */
  start(key: string): void;
  pick(key: string, target: number): void;
  seatOf(key: string): number;
  isHuman(seat: number): boolean;
  step(dt: number): void;
  /** key: null for people who only watch. */
  view(key: string | null): WolfView;
}

export function createWolf(rand: Rand, names: string[]): WolfGame {
  const seats: Seat[] = names.slice(0, WOLF_SEATS).map(n => ({ bot: n, key: null, name: n, role: 'villager', alive: true, pick: -1, think: 0 }));
  let phase: WolfPhase = 'lobby', t = 0, len = TIME.lobby, night = 0, guarded = -1, news: News = { kind: 'none', seat: -1 }, shooter = -1, next: 'day' | 'sleep' = 'day';

  const alive = () => seats.map((_, i) => i).filter(i => seats[i].alive);
  const humans = () => seats.filter(s => s.key).length;
  const isWolf = (i: number) => seats[i].role == 'wolf';
  const oneOf = (l: number[]) => (l.length ? l[(rand() * l.length) | 0] : -1);

  function set(p: WolfPhase) {
    phase = p; t = 0; len = TIME[p];
    const slow = p == 'day' ? 14 : 4;
    for (const s of seats) { s.pick = -1; s.think = 2.5 + rand() * slow; }
  }

  /** Who this seat may choose now. Empty: nothing to do. */
  function targets(i: number): number[] {
    const s = seats[i], all = alive();
    if (phase == 'hunter') return i == shooter ? all : [];
    if (!s.alive) return [];
    if (phase == 'salvateur' && s.role == 'salvateur') return all.filter(j => j != guarded);
    if (phase == 'wolves' && s.role == 'wolf') return all.filter(j => !isWolf(j));
    if (phase == 'day') return all.filter(j => j != i);
    return [];
  }
  const NIGHT = () => phase == 'sleep' || phase == 'salvateur' || phase == 'wolves';
  const opened = (i: number) => !seats[i].alive || !NIGHT() || (phase == 'salvateur' && seats[i].role == 'salvateur') || (phase == 'wolves' && isWolf(i));

  function think(i: number) { // a player the computer moves
    const s = seats[i], can = targets(i);
    if (s.key || !can.length || t < s.think) return;
    if (phase == 'wolves') { // follow the human wolf
      const boss = seats.find(o => o.key && o.alive && o.role == 'wolf' && o.pick >= 0);
      if (boss) { s.pick = boss.pick; return; }
      const mate = seats.find(o => o != s && o.alive && o.role == 'wolf' && o.pick >= 0);
      if (s.pick < 0) s.pick = mate ? mate.pick : oneOf(can);
      return;
    }
    if (s.pick >= 0) return;
    if (phase != 'day') { s.pick = oneOf(can); return; }
    // by day people follow each other, and wolves never accuse a wolf. HUNCH: villagers sometimes notice something, or they would nearly always lose
    const from = s.role == 'wolf' ? can.filter(j => !isWolf(j)) : can, w = from.map(j => (s.role != 'wolf' && isWolf(j) ? HUNCH : 1) + 1.6 * seats.filter(o => o.alive && o.pick == j).length);
    let r = rand() * w.reduce((a, b) => a + b, 0), k = 0;
    while (k < from.length - 1 && (r -= w[k]) > 0) k++;
    s.pick = from[k];
  }

  function count(): { top: number; tie: boolean } {
    const n = seats.map((_, j) => seats.filter((s, i) => s.pick == j && targets(i).includes(j)).length), m = Math.max(...n), best = n.map((v, j) => (v == m ? j : -1)).filter(j => j >= 0);
    return m ? { top: best[0], tie: best.length > 1 } : { top: -1, tie: false };
  }

  function kill(i: number) { seats[i].alive = false; if (seats[i].role == 'chasseur') shooter = i; }
  const winner = (): 'village' | 'wolves' | null => { const l = alive(), w = l.filter(isWolf).length; return !w ? 'village' : w >= l.length - w ? 'wolves' : null; };

  function go(to: 'day' | 'sleep') {
    if (shooter >= 0) { next = to; return set('hunter'); }
    const w = winner();
    if (w) { news = { kind: w, seat: -1 }; return set('end'); }
    if (to == 'sleep') night++;
    set(to);
  }

  function wolvesTurn() { set('wolves'); }
  function advance() {
    switch (phase) {
      case 'lobby': {
        const deck = [...ROLES];
        for (let i = deck.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
        seats.forEach((s, i) => { s.role = deck[i]; s.alive = true; });
        night = 0; guarded = shooter = -1; news = { kind: 'none', seat: -1 };
        return set('deal');
      }
      case 'deal': night = 1; return set('sleep');
      case 'sleep': return seats.some(s => s.alive && s.role == 'salvateur') ? set('salvateur') : wolvesTurn();
      case 'salvateur': guarded = seats.find(s => s.role == 'salvateur')!.pick; return wolvesTurn();
      case 'wolves': {
        const c = count(), boss = seats.find(s => s.key && s.alive && s.role == 'wolf' && s.pick >= 0), victim = c.tie && boss ? boss.pick : c.top;
        const safe = victim < 0 || (victim == guarded && seats.some(s => s.alive && s.role == 'salvateur'));
        if (!safe) kill(victim);
        news = safe ? { kind: 'quiet', seat: -1 } : { kind: 'killed', seat: victim };
        return set('dawn');
      }
      case 'dawn': return go('day');
      case 'day': {
        const c = count();
        if (c.top < 0 || c.tie) news = { kind: 'tie', seat: -1 }; else { kill(c.top); news = { kind: 'voted', seat: c.top }; }
        return set('verdict');
      }
      case 'verdict': return go('sleep');
      case 'hunter': {
        const p = seats[shooter].pick;
        shooter = -1;
        if (p >= 0) kill(p);
        news = p >= 0 ? { kind: 'shot', seat: p } : { kind: 'spared', seat: -1 };
        return set('shot');
      }
      case 'shot': return go(next);
      case 'end': for (const s of seats) s.alive = true; return set('lobby');
    }
  }

  const seatOf = (key: string) => seats.findIndex(s => s.key == key);
  return {
    get phase() { return phase; },
    get left() { return Math.max(0, len - t); },
    seatOf,
    isHuman: i => !!seats[i].key,
    join(key, name) {
      if (seatOf(key) >= 0) return seatOf(key);
      if (phase != 'lobby') return -1;
      const free = seats.map((_, i) => i).filter(i => !seats[i].key), i = free[0] ?? -1;
      if (i >= 0) { seats[i].key = key; seats[i].name = name; t = Math.min(t, len - 8); }
      return i;
    },
    leave(key) { const s = seats[seatOf(key)]; if (s) { s.key = null; s.name = s.bot; s.think = t + 3; } }, // the computer takes the card over
    start(key) { if (phase == 'lobby' && seatOf(key) >= 0) t = Math.max(t, len - 1); },
    pick(key, target) { const i = seatOf(key); if (i >= 0 && targets(i).includes(target)) seats[i].pick = target; },
    step(dt) {
      if (phase == 'lobby' && !humans()) { t = 0; return; }
      t += dt;
      seats.forEach((_, i) => think(i));
      const busy = seats.map((_, i) => i).filter(i => targets(i).length), least = LEAST[phase];
      if (t >= len || (least != null && t > least && busy.every(i => seats[i].pick >= 0))) advance();
    },
    view(key) {
      const me = key == null ? -1 : seatOf(key), lobby = phase == 'lobby', truth = phase == 'end' || (me >= 0 && !seats[me].alive), awake = me >= 0 && opened(me);
      const wolfEyes = me >= 0 && isWolf(me) && !lobby;
      return {
        phase, night, len, news, humans: humans(),
        seats: seats.map((s, i) => {
          // with closed eyes, or from outside, everybody looks asleep
          const sees = i == me || truth || (awake && phase == 'wolves' && isWolf(i));
          const act = !s.alive ? POSTURE.out : NIGHT() && !(sees && opened(i)) ? POSTURE.closed : s.pick >= 0 && (phase == 'day' || phase == 'hunter') ? POSTURE.point : POSTURE.sit;
          const v: SeatView = { name: s.name, human: !!s.key, alive: s.alive, act };
          if (!lobby && (!s.alive || truth || i == me || (wolfEyes && isWolf(i)))) v.role = s.role;
          if (s.pick >= 0 && (i == me || truth || phase == 'day' || phase == 'hunter' || (phase == 'wolves' && wolfEyes && isWolf(i)))) v.pick = s.pick;
          return v;
        }),
        ...(me >= 0 && { you: { seat: me, role: lobby ? null : seats[me].role, open: awake, can: targets(me), pick: seats[me].pick } }),
      };
    },
  };
}
