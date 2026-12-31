import type { Rand } from './rng.ts';

/** Loup-Garou, played for real in a circle: an animator calls the roles, everybody else keeps their eyes closed. */
export const SPECIALS = ['voyante', 'sorciere', 'chasseur', 'cupidon', 'salvateur', 'ancien'] as const;
export type Special = (typeof SPECIALS)[number];
export type Role = 'wolf' | 'villager' | Special;
export type WolfPhase = 'lobby' | 'deal' | 'sleep' | 'cupidon' | 'lovers' | 'salvateur' | 'voyante' | 'wolves' | 'sorciere' | 'dawn' | 'hunter' | 'shot' | 'day' | 'verdict' | 'end';
/** What the animator announces. who: the people it is about. */
export interface News { kind: 'none' | 'quiet' | 'killed' | 'voted' | 'tie' | 'shot' | 'spared' | 'village' | 'wolves' | 'lovers'; who: number[] }
export const POSTURE = { sit: 5, closed: 6, out: 7, point: 8 } as const;

/** What the players choose before a match. The other cards are villagers. */
export interface WolfSetup { size: number; wolves: number; roles: Special[] }
/** Below 5 there is nothing to guess, above 12 the days get long and half the circle only watches. */
export const WOLF_MIN = 5, WOLF_MAX = 12, WOLF_IDLE = 6;
export const mostWolves = (size: number) => Math.max(1, Math.floor((size - 1) / 3));
/** A good mix for this many people. */
export function suggest(size: number): WolfSetup {
  const extra = [0, 0, 0, 0, 0, 2, 3, 3, 3, 4, 5, 5, 6][size];
  return { size, wolves: size < 8 ? 1 : size < 12 ? 2 : 3, roles: SPECIALS.slice(0, extra) };
}
export const goodSetup = (s: WolfSetup) => s.size >= WOLF_MIN && s.size <= WOLF_MAX && s.wolves >= 1 && s.wolves <= mostWolves(s.size) && s.wolves + s.roles.length <= s.size && new Set(s.roles).size == s.roles.length;

export interface SeatView { name: string; human: boolean; alive: boolean; act: number; /** Only if this viewer may know it. */ role?: Role; /** Only if this viewer may see it. */ pick?: number; /** Only for the two of them. */ love?: true }
export interface You {
  seat: number; role: Role | null; open: boolean; can: number[]; pick: number;
  /** Chooses the cards before the match. */ host: boolean;
  /** Cupidon: the first of the two. */ first?: number;
  /** Sorciere: what is left, and whom the wolves chose. */ potions?: { life: boolean; death: boolean; victim: number; saved: boolean };
}
/** Everything one person may know, and nothing more. */
export interface WolfView { phase: WolfPhase; night: number; len: number; news: News; humans: number; setup: WolfSetup; seats: SeatView[]; you?: You }

interface Seat { bot: string; key: string | null; since: number; name: string; role: Role; alive: boolean; pick: number; done: boolean; think: number }

/** Between the Library and the Auditorium: flat and free of obstacles. Units. */
export const CIRCLE = { x: -20, z: -53, r: 4.4, join: 14 };
export const ringOf = (seats: number) => CIRCLE.r + Math.max(0, seats - 8) * 0.25;
export const seatAt = (i: number, seats: number, r = ringOf(seats)) => { const a = (i / seats) * Math.PI * 2; return { x: CIRCLE.x + Math.sin(a) * r, z: CIRCLE.z + Math.cos(a) * r, ry: a + Math.PI }; };

const TIME: Record<WolfPhase, number> = { lobby: 40, deal: 7, sleep: 5, cupidon: 16, lovers: 6, salvateur: 12, voyante: 13, wolves: 16, sorciere: 15, dawn: 7, hunter: 14, shot: 6, day: 32, verdict: 7, end: 12 };
/** A phase never ends sooner than this, so that its length does not tell who was called. */
const LEAST: Partial<Record<WolfPhase, number>> = { cupidon: 7, salvateur: 6, voyante: 7, wolves: 8, sorciere: 7, hunter: 3, day: 9 };
/** Who opens their eyes when. */
const CALLED: Partial<Record<WolfPhase, Role>> = { cupidon: 'cupidon', salvateur: 'salvateur', voyante: 'voyante', wolves: 'wolf', sorciere: 'sorciere' };
const NIGHT: readonly WolfPhase[] = ['sleep', 'cupidon', 'lovers', 'salvateur', 'voyante', 'wolves', 'sorciere'];
/** The lobby waits at least this long after somebody came or changed the cards. */
const SETTLE = 12;

export interface WolfGame {
  readonly phase: WolfPhase;
  readonly left: number;
  readonly size: number;
  join(key: string, name: string): number;
  leave(key: string): void;
  /** Do not wait for more players. */
  start(key: string): void;
  setup(key: string, s: WolfSetup): void;
  /** target -1: nothing more to do this time. */
  pick(key: string, target: number): void;
  seatOf(key: string): number;
  isHuman(seat: number): boolean;
  step(dt: number): void;
  /** key: null for people who only watch. */
  view(key: string | null): WolfView;
}

export function createWolf(rand: Rand, names: readonly string[]): WolfGame {
  const chairs: Seat[] = names.slice(0, WOLF_MAX).map(n => ({ bot: n, key: null, since: 0, name: n, role: 'villager', alive: true, pick: -1, done: false, think: 0 }));
  let setup = suggest(WOLF_IDLE), chosen = false, seats = chairs.slice(0, setup.size), arrivals = 0;
  let phase: WolfPhase = 'lobby', t = 0, len = TIME.lobby, night = 0, news: News = { kind: 'none', who: [] }, shooter = -1, next: 'day' | 'sleep' = 'day';
  let guarded = -1, victim = -1, saved = false, life = true, death = true, shield = true, first = -1, lovers: number[] = [], hold = 0;
  let seen = new Set<number>();

  const all = () => seats.map((_, i) => i), alive = () => all().filter(i => seats[i].alive), has = (r: Role) => seats.findIndex(s => s.alive && s.role == r);
  const humans = () => seats.filter(s => s.key).length;
  const isWolf = (i: number) => seats[i].role == 'wolf';
  const oneOf = (l: number[]) => (l.length ? l[(rand() * l.length) | 0] : -1);
  const dark = () => NIGHT.includes(phase);
  const host = () => all().filter(i => seats[i].key).sort((a, b) => seats[a].since - seats[b].since)[0] ?? -1;

  function set(p: WolfPhase) {
    phase = p; t = 0; len = TIME[p]; first = -1; hold = 0;
    const slow = p == 'day' ? 14 : 4;
    for (const s of seats) { s.pick = -1; s.done = false; s.think = 2.5 + rand() * slow; }
  }
  /** The circle gets larger or smaller. Players keep a seat, the computer gives up its own. */
  function resize(s: WolfSetup) {
    setup = { size: s.size, wolves: s.wolves, roles: SPECIALS.filter(r => s.roles.includes(r)) };
    for (const far of chairs.slice(s.size)) if (far.key) {
      const to = chairs.find(c => !c.key)!;
      Object.assign(to, { key: far.key, name: far.name, since: far.since });
      Object.assign(far, { key: null, name: far.bot });
    }
    seats = chairs.slice(0, s.size);
  }

  /** Who this seat may choose now. Empty: nothing to do. */
  function targets(i: number): number[] {
    const s = seats[i], l = alive();
    if (phase == 'hunter') return i == shooter ? l : [];
    if (!s.alive || s.done) return [];
    if (phase == 'day') return l.filter(j => j != i);
    if (s.role != CALLED[phase]) return [];
    switch (phase) {
      case 'cupidon': return l.filter(j => j != first);
      case 'salvateur': return l.filter(j => j != guarded);
      case 'voyante': return l.filter(j => j != i && !seen.has(j));
      case 'wolves': return l.filter(j => !isWolf(j));
      case 'sorciere': return l.filter(j => (j == victim ? life && !saved : death && j != i));
      default: return [];
    }
  }
  const opened = (i: number) => !seats[i].alive || !dark() || (phase == 'lovers' ? lovers.includes(i) : seats[i].role == CALLED[phase]);

  function choose(i: number, target: number) {
    const s = seats[i];
    if (target == -1) { if (phase == 'sorciere' && targets(i).length) s.done = true; return; }
    if (!targets(i).includes(target)) return;
    if (phase == 'cupidon') { if (first < 0) first = target; else { lovers = [first, target]; s.done = true; } return; }
    if (phase == 'sorciere') { if (target == victim) { saved = true; life = false; } else s.pick = target; return; }
    s.pick = target;
    if (phase == 'voyante') { seen.add(target); s.done = true; hold = t + 4; len = Math.max(len, hold); } // time to read the card
  }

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
    if (phase == 'sorciere') { // saves one time in two, and rarely dares to kill
      if (can.includes(victim) && (victim == i || rand() < 0.5)) choose(i, victim);
      else if (death && night > 1 && rand() < 0.3) s.pick = oneOf(can.filter(j => j != victim));
      s.done = true;
      return;
    }
    if (s.pick >= 0) return;
    if (phase != 'day') return choose(i, oneOf(can));
    // by day people follow each other, and wolves never accuse a wolf. hunch: villagers sometimes notice something, or they would nearly always lose
    const kind = can.filter(j => !(s.role == 'wolf' && isWolf(j)) && !(lovers.includes(i) && lovers.includes(j))), from = kind.length ? kind : can, hunch = setup.wolves == 1 ? 1.7 : 2.3;
    const w = from.map(j => (s.role == 'voyante' && seen.has(j) ? (isWolf(j) ? 40 : 0.05) : s.role != 'wolf' && isWolf(j) ? hunch : 1) + 1.6 * seats.filter(o => o.alive && o.pick == j).length);
    let r = rand() * w.reduce((a, b) => a + b, 0), k = 0;
    while (k < from.length - 1 && (r -= w[k]) > 0) k++;
    s.pick = from[k];
  }

  function count(): { top: number; tie: boolean } {
    const n = all().map(j => seats.filter((s, i) => s.pick == j && targets(i).includes(j)).length), m = Math.max(...n), best = all().filter(j => n[j] == m);
    return m ? { top: best[0], tie: best.length > 1 } : { top: -1, tie: false };
  }

  /** Who falls. Whoever is in love does not stay alone. */
  function kill(i: number): number[] {
    if (i < 0 || !seats[i].alive) return [];
    seats[i].alive = false;
    if (seats[i].role == 'chasseur') shooter = i;
    return lovers.includes(i) ? [i, ...kill(lovers.find(j => j != i)!)] : [i];
  }
  function winner(): 'village' | 'wolves' | 'lovers' | null {
    const l = alive(), w = l.filter(isWolf).length;
    if (l.length == 2 && l.every(i => lovers.includes(i))) return 'lovers';
    return !w ? 'village' : w >= l.length - w ? 'wolves' : null;
  }

  function go(to: 'day' | 'sleep') {
    if (shooter >= 0) { next = to; return set('hunter'); }
    const w = winner();
    if (w) { news = { kind: w, who: w == 'lovers' ? lovers : [] }; return set('end'); }
    if (to == 'sleep') night++;
    set(to);
  }

  /** The next one the animator calls tonight. */
  function call(after: WolfPhase) {
    for (const p of NIGHT.slice(NIGHT.indexOf(after) + 1)) {
      if (p == 'cupidon' ? night == 1 && has('cupidon') >= 0 : p == 'lovers' ? night == 1 && lovers.length : has(CALLED[p]!) >= 0) return set(p);
    }
    const poisoned = seats.find(s => s.alive && s.role == 'sorciere')?.pick ?? -1, dead: number[] = [];
    if (phase == 'sorciere' && poisoned >= 0) death = false;
    if (victim >= 0 && !saved && victim != guarded) {
      if (seats[victim].role == 'ancien' && shield) shield = false; else dead.push(...kill(victim));
    }
    if (phase == 'sorciere') dead.push(...kill(poisoned));
    news = dead.length ? { kind: 'killed', who: dead } : { kind: 'quiet', who: [] };
    set('dawn');
  }

  function advance() {
    switch (phase) {
      case 'lobby': {
        const deck: Role[] = [...Array<Role>(setup.wolves).fill('wolf'), ...setup.roles];
        while (deck.length < setup.size) deck.push('villager');
        for (let i = deck.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
        seats.forEach((s, i) => { s.role = deck[i]; s.alive = true; });
        night = 0; guarded = victim = shooter = -1; saved = false; life = death = shield = true; lovers = []; seen = new Set(); news = { kind: 'none', who: [] };
        return set('deal');
      }
      case 'deal': night = 1; return set('sleep');
      case 'sleep': victim = -1; saved = false; return call('sleep');
      case 'cupidon': // nobody chosen in time: chance decides
        if (lovers.length < 2) { const a = first >= 0 ? first : oneOf(alive()); lovers = [a, oneOf(alive().filter(j => j != a))]; }
        return call(phase);
      case 'lovers': case 'voyante': return call(phase);
      case 'salvateur': guarded = seats[has('salvateur')].pick; return call(phase);
      case 'wolves': {
        const c = count(), boss = seats.find(s => s.key && s.alive && s.role == 'wolf' && s.pick >= 0);
        victim = c.tie && boss ? boss.pick : c.top;
        if (has('salvateur') < 0) guarded = -1;
        return call(phase);
      }
      case 'sorciere': return call(phase);
      case 'dawn': return go('day');
      case 'day': {
        const c = count();
        news = c.top < 0 || c.tie ? { kind: 'tie', who: [] } : { kind: 'voted', who: kill(c.top) };
        return set('verdict');
      }
      case 'verdict': return go('sleep');
      case 'hunter': {
        const p = seats[shooter].pick;
        shooter = -1;
        news = p >= 0 ? { kind: 'shot', who: kill(p) } : { kind: 'spared', who: [] };
        return set('shot');
      }
      case 'shot': return go(next);
      case 'end': for (const s of seats) s.alive = true; lovers = []; return set('lobby');
    }
  }

  const seatOf = (key: string) => seats.findIndex(s => s.key == key);
  const settle = () => { t = Math.min(t, len - SETTLE); };
  return {
    get phase() { return phase; },
    get left() { return Math.max(0, len - t); },
    get size() { return seats.length; },
    seatOf,
    isHuman: i => !!seats[i].key,
    join(key, name) {
      if (seatOf(key) >= 0) return seatOf(key);
      if (phase != 'lobby') return -1;
      // more friends than seats: the circle grows
      if (humans() == seats.length && seats.length < WOLF_MAX) resize(chosen ? { ...setup, size: setup.size + 1 } : suggest(setup.size + 1));
      const i = seats.findIndex(s => !s.key);
      if (i >= 0) { Object.assign(seats[i], { key, name, since: ++arrivals }); settle(); }
      return i;
    },
    leave(key) { // the computer takes the card over
      const s = seats[seatOf(key)];
      if (!s) return;
      s.key = null; s.name = s.bot; s.think = t + 3;
      if (phase == 'lobby' && !humans()) { chosen = false; resize(suggest(WOLF_IDLE)); }
    },
    start(key) { if (phase == 'lobby' && seatOf(key) >= 0) t = Math.max(t, len - 1); },
    setup(key, s) {
      if (phase != 'lobby' || seatOf(key) < 0 || seatOf(key) != host() || !goodSetup(s) || s.size < humans()) return;
      chosen = true;
      resize(s);
      settle();
    },
    pick(key, target) { const i = seatOf(key); if (i >= 0) choose(i, target); },
    step(dt) {
      if (phase == 'lobby' && !humans()) { // nobody plays: a small circle waits
        t = 0;
        if (chosen || seats.length != WOLF_IDLE) { chosen = false; resize(suggest(WOLF_IDLE)); }
        return;
      }
      t += dt;
      seats.forEach((_, i) => think(i));
      const least = LEAST[phase];
      if (t >= len || (least != null && t > Math.max(least, hold) && all().every(i => !targets(i).length || (phase != 'cupidon' && phase != 'sorciere' && seats[i].pick >= 0)))) advance();
    },
    view(key) {
      const me = key == null ? -1 : seatOf(key), lobby = phase == 'lobby', truth = phase == 'end' || (me >= 0 && !seats[me].alive), awake = me >= 0 && opened(me);
      const wolfEyes = me >= 0 && isWolf(me) && !lobby, inLove = me >= 0 && (lovers.includes(me) || seats[me].role == 'cupidon') && !lobby && NIGHT.indexOf(phase) != 1;
      return {
        phase, night, len, news, humans: humans(), setup,
        seats: seats.map((s, i) => {
          // with closed eyes, or from outside, everybody looks asleep
          const sees = i == me || truth || (awake && phase == 'wolves' && isWolf(i)) || (awake && phase == 'lovers' && lovers.includes(i));
          const act = !s.alive ? POSTURE.out : dark() && !(sees && opened(i)) ? POSTURE.closed : s.pick >= 0 && (phase == 'day' || phase == 'hunter') ? POSTURE.point : POSTURE.sit;
          const v: SeatView = { name: s.name, human: !!s.key, alive: s.alive, act };
          if (!lobby && (!s.alive || truth || i == me || (wolfEyes && isWolf(i)) || (me >= 0 && seats[me].role == 'voyante' && seen.has(i)))) v.role = s.role;
          if (s.pick >= 0 && (i == me || truth || phase == 'day' || phase == 'hunter' || (phase == 'wolves' && wolfEyes && isWolf(i)))) v.pick = s.pick;
          if (lovers.includes(i) && !lobby && (truth || inLove)) v.love = true;
          return v;
        }),
        ...(me >= 0 && { you: {
          seat: me, role: lobby ? null : seats[me].role, open: awake, can: targets(me), pick: seats[me].pick, host: me == host(),
          ...(phase == 'cupidon' && awake && seats[me].alive && first >= 0 && { first }),
          ...(phase == 'sorciere' && awake && seats[me].alive && { potions: { life, death, victim: life || saved ? victim : -1, saved } }),
        } }),
      };
    },
  };
}
