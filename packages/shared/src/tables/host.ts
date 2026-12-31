import type { Look } from '../protocol/index.ts';
import type { TableBrief, TableHere, TableMsg, TablePhase, TablesNews } from '../protocol/tables.ts';
import type { Guest, Sitter } from '../sim/circle.ts';
import { ACT } from '../sim/courier.ts';
import type { Rand } from '../sim/rng.ts';
import { STEP } from '../sim/walk.ts';
import { offered, type Games } from './games.ts';
import { STOOLS, TABLE, TABLES, stoolAt, stoolOf } from './places.ts';
import type { TableGame, TableGameId } from './table.ts';

/** Seconds. lobby: for friends to sit down. settle: at least this long after somebody came or chose. end: to read who won. alone: a match waits this long for somebody to come back. */
const WAIT = { lobby: 45, settle: 15, end: 25, alone: 60 };
/** Whoever misses so many turns in a row is asleep: the computer plays for them until they say that they are back. */
const ASLEEP = 2;
/** The phone draws you a little behind. */
const LAG = 0.8;

interface Person extends Guest { key: string; seat: number | null; stool: number; /** The line is cut. */ lost: boolean; asleep: boolean; missed: number; ready: boolean }
/** One seat of a match. owner: the player it belongs to, also after they left. */
interface Chair { owner: number | null; name: string; clock: number; think: number }
interface Table {
  phase: TablePhase; game: TableGameId; size: number; people: Person[];
  /** The rules' own state. any: only the game knows what is inside. */ state: any; chairs: Chair[];
  t: number; len: number; rest: number; alone: number; match: number; rev: number; places: number[] | null;
}

/** The tables of the campus: who sits where, whose turn it is, how long it may take, and the computer in the free seats. The rules come from outside. */
export function createTables(rand: Rand, newId: () => number, o: { games: Games; players: readonly { name: string; g: 'm' | 'f' }[]; /** The rules of a game failed. The table starts again. */ broke?(e: unknown, game: string): void }) {
  const GAMES = o.games;
  const fresh = (game: TableGameId = offered(GAMES)[0]) => ({ phase: 'lobby' as const, game, size: GAMES[game]!.usual, state: null, chairs: [], t: 0, len: WAIT.lobby, rest: 0, alone: 0, places: null });
  const tables: Table[] = TABLES.map(() => ({ ...fresh(), people: [], match: 0, rev: 1 })), at = new Map<string, Table>(), sent = new Map<string, string>();
  const bots: Sitter[][] = TABLES.map(() => []);
  let all = 1, told = ''; // all goes up when what everybody knows has changed

  const rules = (t: Table): TableGame<any, any, any> => GAMES[t.game]!;
  const bot = (k: number, seat: number): Sitter => {
    const c = o.players[(seat + k * 3) % o.players.length];
    return bots[k][seat] ??= { look: { id: newId(), kind: 'student', seed: (rand() * 2 ** 31) | 0, name: '', g: c.g } satisfies Look, body: { x: 0, z: 0, ry: 0, sp: 0 }, act: ACT.bench };
  };
  const sits = (t: Table, seat: number) => t.people.find(p => p.seat == seat);
  /** Does a person decide for this seat now? */
  const awake = (t: Table, seat: number) => { const p = sits(t, seat); return !!p && !p.lost && !p.asleep; };
  const briefs = () => tables.map((t): TableBrief => [t.game, t.phase, t.people.length, t.size]);
  const changed = (t: Table) => { t.rev++; const b = JSON.stringify(briefs()); if (b != told) { told = b; all++; } };
  const settle = (t: Table) => { t.t = Math.min(t.t, t.len - WAIT.settle); };

  /** Everybody on their stool. Before a match the first ones to come get the seats. */
  function place(t: Table) {
    const k = tables.indexOf(t);
    if (t.phase == 'lobby') t.people.forEach((p, i) => { p.seat = i < t.size ? i : null; });
    const taken = new Set(Array.from({ length: t.size }, (_, i) => stoolOf(i, t.size)));
    for (const p of t.people) {
      if (p.seat != null) p.stool = stoolOf(p.seat, t.size);
      else { p.stool = [...Array(STOOLS).keys()].find(i => !taken.has(i)) ?? 0; taken.add(p.stool); }
      Object.assign(p.body, stoolAt(k, p.stool), { sp: 0, jh: 0, vy: 0 });
    }
  }
  function toLobby(t: Table) {
    const size = t.size;
    Object.assign(t, fresh(t.game), { size });
    for (const p of t.people) Object.assign(p, { ready: false, asleep: false, missed: 0 });
    place(t); changed(t);
  }
  const wait = (c: Chair, t: Table, many: boolean) => { c.clock = 0; c.think = many ? 1.5 + rand() * rules(t).seconds * 0.6 : 1 + rand() * Math.min(1.6, rules(t).seconds * 0.15); };

  function begin(t: Table) {
    t.phase = 'lobby'; t.places = null;
    place(t); // whoever watched may play now
    t.chairs = Array.from({ length: t.size }, (_, i) => { const p = sits(t, i); return { owner: p?.id ?? null, name: p?.name ?? o.players[i].name, clock: 0, think: 0 }; });
    for (const p of t.people) Object.assign(p, { ready: false, asleep: false, missed: 0 });
    t.state = rules(t).start(t.size, rand);
    t.phase = 'play'; t.match++; t.alone = 0;
    after(t, []);
  }
  /** Something happened. before: whose turn it was, by: who did it. */
  function after(t: Table, before: number[], by = -1) {
    const g = rules(t), now = g.turns(t.state);
    t.rest = 0;
    t.places = g.over(t.state);
    if (t.places) { t.phase = 'end'; t.t = 0; t.len = WAIT.end; } else {
      t.rest = g.pause?.(t.state) ?? 0;
      t.len = t.rest || g.seconds;
      if (!t.rest && !now.length) throw new Error(`${t.game}: it is nobody's turn`);
      // whoever still thinks about the same thing gets no new time because somebody else has answered
      for (const i of now) if (i == by || !before.includes(i)) wait(t.chairs[i], t, now.length > 1);
    }
    changed(t);
  }
  /** Nobody has moved in time. A real player may lose more than the turn: in the quiz it is no answer, not the one of the computer. */
  function auto(t: Table, seat: number) {
    const g = rules(t), before = g.turns(t.state), move = g.late && sits(t, seat) ? g.late(t.state, seat) : g.bot(t.state, seat, rand);
    if (!g.play(t.state, seat, move, rand)) throw new Error(`${t.game}: the computer chose a move that is not allowed`);
    after(t, before, seat);
  }
  const read = (g: TableGame, m: unknown) => { try { return g.parse(m); } catch { return null; } };
  /** A mistake in one game must not stop the campus. */
  function safely(t: Table, f: () => void) { try { f(); } catch (e) { o.broke?.(e, t.game); toLobby(t); } }

  function leave(key: string) {
    const t = at.get(key), p = t?.people.find(p => p.key == key);
    if (!t || !p) return;
    at.delete(key);
    t.people = t.people.filter(q => q != p);
    const { x, z } = stoolAt(tables.indexOf(t), p.stool, TABLE.out);
    p.body.x = x; p.body.z = z;
    if (t.phase == 'play' && p.seat != null) wait(t.chairs[p.seat], t, false); // the computer takes over
    else if (t.phase == 'end' && !t.people.length) toLobby(t);
    else if (t.phase == 'lobby') { if (!t.people.length) t.t = 0; place(t); }
    t.alone = 0;
    changed(t);
  }

  function join(key: string, guest: Guest, k: number) {
    const t = tables[k], b = guest.body;
    if (!t || at.has(key) || Math.hypot(b.x - TABLES[k].x, b.z - TABLES[k].z) > TABLE.join + LAG) return;
    const mine = t.phase == 'play' ? t.chairs.findIndex((c, i) => c.owner == guest.id && !sits(t, i)) : -1;
    if (mine < 0 && t.phase != 'lobby' && !t.people.length) toLobby(t); // nobody is left who wants to finish it
    if (mine < 0 && t.people.length >= (t.phase == 'lobby' ? STOOLS : STOOLS - t.size + t.people.filter(p => p.seat != null).length)) return;
    t.people.push({ ...guest, key, seat: mine < 0 ? null : mine, stool: 0, lost: false, asleep: false, missed: 0, ready: false });
    at.set(key, t);
    if (mine >= 0) t.chairs[mine].clock = 0;
    if (t.phase == 'lobby') {
      t.size = Math.min(rules(t).max, Math.max(t.size, t.people.length)); // more friends than seats
      settle(t);
    }
    place(t); changed(t);
  }

  function setup(t: Table, p: Person, game: TableGameId, size: number) {
    const g = GAMES[game];
    if (t.phase == 'play' || p != t.people[0] || !g || size < g.min || size > g.max || size < Math.min(t.people.length, g.max)) return;
    t.game = game; t.size = size;
    if (t.phase == 'end') toLobby(t);
    settle(t); place(t); changed(t);
  }

  function step(t: Table, dt: number) {
    if (!t.people.length) { // a match waits a little for somebody to come back
      if (t.phase != 'lobby' && (t.alone += dt) > WAIT.alone) toLobby(t);
      return;
    }
    if (t.phase != 'play') {
      if ((t.t += dt) < t.len) return;
      if (t.phase == 'lobby' || t.people.some(p => p.ready)) return begin(t);
      for (const p of t.people.filter(p => p.asleep)) leave(p.key); // nobody is behind this phone: the stool is free again
      return toLobby(t);
    }
    const g = rules(t);
    if (t.rest > 0) {
      if ((t.rest -= dt) > 0) return;
      g.next?.(t.state, rand);
      return after(t, []);
    }
    for (const i of g.turns(t.state)) {
      const c = t.chairs[i], p = sits(t, i), human = awake(t, i);
      c.clock += dt;
      if (c.clock < (human ? g.seconds : c.think)) continue;
      if (p && human && ++p.missed >= ASLEEP) p.asleep = true;
      return auto(t, i); // the turns are not the same any more
    }
  }

  function left(t: Table, seat: number | null) {
    if (t.phase != 'play') return t.len - t.t;
    if (t.rest > 0) return t.rest;
    const turns = rules(t).turns(t.state), l = seat != null && turns.includes(seat) ? [seat] : turns;
    return Math.max(0, t.len - Math.min(...l.map(i => t.chairs[i].clock)));
  }
  function here(t: Table, p: Person): TableHere {
    const k = tables.indexOf(t), play = t.phase != 'lobby';
    return {
      table: k, game: t.game, phase: t.phase, match: t.match, seat: p.seat, stool: p.stool, host: p == t.people[0],
      seats: Array.from({ length: t.size }, (_, i) => {
        const s = sits(t, i);
        return { name: s?.name ?? o.players[i].name, id: s?.id ?? bot(k, i).look.id, human: !!s, ...(s && (s.lost || s.asleep) && { away: true as const }), ...(s?.ready && { ready: true as const }) };
      }),
      watching: t.people.filter(q => q.seat == null).map(q => q.name),
      turns: t.phase == 'play' && t.rest <= 0 ? rules(t).turns(t.state) : [], left: Math.round(left(t, p.seat) * 10) / 10, len: t.len,
      view: play ? rules(t).view(t.state, p.seat) : null, places: t.places,
    };
  }

  return {
    /** Players at a table do not walk. */
    has: (key: string) => at.has(key),
    /** Whom the computer moves: the free seats, once somebody has sat down. */
    get people(): Sitter[] {
      return tables.flatMap((t, k) => (!t.people.length ? [] : Array.from({ length: t.size }, (_, i) => i).filter(i => !sits(t, i)).map(i => { const b = bot(k, i); Object.assign(b.body, stoolAt(k, stoolOf(i, t.size))); return b; })));
    },
    leave,
    forget(key: string) { leave(key); sent.delete(key); },
    /** The line of this phone is cut, or back. Meanwhile the computer plays. */
    lost(key: string, on: boolean) {
      const t = at.get(key), p = t?.people.find(p => p.key == key);
      if (!t || !p || p.lost == on) return;
      p.lost = on;
      if (t.phase == 'play' && p.seat != null) wait(t.chairs[p.seat], t, false);
      changed(t);
    },
    message(key: string, guest: Guest, m: TableMsg) {
      if (m[0] == 'join') return join(key, guest, m[1]);
      const t = at.get(key), p = t?.people.find(p => p.key == key);
      if (!t || !p) return;
      if (m[0] == 'leave') leave(key);
      else if (m[0] == 'setup') setup(t, p, m[1], m[2]);
      else if (m[0] == 'start') safely(t, () => {
        if (t.phase == 'end') { p.ready = true; changed(t); }
        if (t.phase == 'lobby' || (t.phase == 'end' && t.people.every(q => q.ready || q.lost))) begin(t);
      });
      else if (m[0] == 'back') {
        if (!p.asleep) return;
        p.asleep = false; p.missed = 0;
        if (t.phase == 'play' && p.seat != null) t.chairs[p.seat].clock = 0;
        changed(t);
      } else if (t.phase == 'play' && p.seat != null && t.rest <= 0) safely(t, () => {
        const g = rules(t), move = read(g, m[1]), before = g.turns(t.state);
        if (move == null || !g.play(t.state, p.seat!, move, rand)) return;
        p.missed = 0; p.asleep = false;
        after(t, before, p.seat!);
      });
    },
    step(dt = STEP) { for (const t of tables) safely(t, () => step(t, dt)); },
    /** What to send to this player, or null when nothing changed. again: the phone lost what it knew. */
    news(key: string, again = false): TablesNews | null {
      const t = at.get(key), p = t?.people.find(p => p.key == key), s = `${all}/${t ? t.rev : ''}`;
      if (!again && sent.get(key) == s) return null;
      sent.set(key, s);
      return { all: briefs(), ...(t && p && { here: here(t, p) }) };
    },
  };
}
