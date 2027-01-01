import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CHAT_KEPT, parseChat, type ChatLine, type ChatNews, type ChatNo, type ChatState } from '@pole/shared';
import { check, mask } from './mask.ts';

const HOUR = 36e5, DAY = 24 * HOUR;
/** ms between two messages, messages in a minute, and for how long the same text is not sent again. */
const EVERY = 2000, PER_MINUTE = 12, SAME = 5 * 6e4;
/** From one address, everybody together. High, because a whole residence can share one. */
const PER_ADDRESS = 60;
const REPORTS_PER_HOUR = 20, MOST_REPORTS = 100;
/** The owner stops somebody: their ticket for a day. New players from the same address for two hours only, because others can share it. */
const MUTE = DAY, MUTE_ADDRESS = 2 * HOUR;
/** Somebody who leaves and comes back as a new player goes on with the limits they had. */
const GHOST = 6e4;

/** One person, whatever number they carry. who: made here, never sent to a phone. */
interface Person { who: string; address: string; born: number; seen: number; said: number[]; last: string; lastAt: number; reported: number[]; taken?: true }
interface Kept { line: ChatLine; who: string }
interface Case { line: ChatLine; who: string; count: number; by: string[]; removed?: true; done?: true }
interface Mute { n: number; who: string; name: string; until: number }
interface File { lines: Kept[]; gone: number[]; cases: Omit<Case, 'by'>[]; mutes: Mute[] }
interface Here { id: number; name: string; person: Person; match: boolean; send(m: ChatNews): void }
export interface Newcomer { id: number; name: string; address: string; ticket: string; /** The ticket they came back with. */ from?: string; /** From the seat of another version of the server. */ who?: string; send(m: ChatNews): void }

/** What the owner sees. Never who reported. */
export interface ChatDesk { reports: { id: number; name: string; text: string; times: number; removed: boolean; muted: boolean }[]; muted: { n: number; name: string; until: number }[] }
interface Setup {
  /** Where the messages survive an update. Nothing older than a day is in it, and never an address. */
  file: string;
  places: ReadonlySet<string>;
  /** Plays a match, where a word from outside or from the dead would be unfair. */
  match(key: string): boolean;
  /** This player wrote a word that was covered. */
  onRude?(key: string): void;
  /** Somebody reported a message of a player who is still here. */
  onReport?(by: string, about: string, why: string): void;
  now?(): number;
}

/** The chat of everybody who is online. */
export function createChat({ file, places, match, onRude, onReport, now = Date.now }: Setup) {
  const here = new Map<string, Here>(), tickets = new Map<string, Person>(), left: Person[] = [], address = new Map<string, number[]>();
  let lines: Kept[] = [], cases: Case[] = [], gone: number[] = [], last = 0, dirty = false, read = '';
  let mutes: (Mute & { address?: string })[] = [];

  const mutedBy = (p: Person) => mutes.find(m => (m.who == p.who && m.until > now()) || (m.address == p.address && p.born > m.n && m.n + MUTE_ADDRESS > now() && m.until > now()));
  const state = (key: string, h: Here): ChatState => match(key) ? 1 : mutedBy(h.person) ? 2 : 0;
  const all = (key: string, h: Here) => { const s = state(key, h); h.match = s == 1; h.send(s == 1 ? ['state', 1] : ['all', lines.map(l => l.line), s]); };
  const recent = (l: number[], ms: number) => { while (l.length && l[0] <= now() - ms) l.shift(); return l; };

  /** Nothing stays longer than a day. */
  function prune() {
    const old = now() - DAY, before = lines.length + cases.length + gone.length + mutes.length;
    lines = lines.filter(l => l.line[0] > old).slice(-CHAT_KEPT);
    cases = cases.filter(c => c.line[0] > old).slice(-MOST_REPORTS);
    gone = gone.filter(id => id > old);
    mutes = mutes.filter(m => m.n > old);
    if (lines.length + cases.length + gone.length + mutes.length != before) dirty = true;
  }
  /** Adds what another version of the server wrote. What is known here wins. */
  /** The time alone is not enough: two servers may save within the same tick of the clock. */
  const stamp = () => { const f = statSync(file); return `${f.mtimeMs} ${f.ino} ${f.size}`; };
  function load() {
    let f: File;
    try { const t = stamp(); if (t == read) return; f = JSON.parse(readFileSync(file, 'utf8')); read = t; } catch { return; }
    gone = [...new Set([...gone, ...f.gone])];
    lines = [...lines, ...f.lines.filter(l => !lines.some(o => o.line[0] == l.line[0]))].filter(l => !gone.includes(l.line[0])).sort((a, b) => a.line[0] - b.line[0]);
    cases = [...f.cases.filter(c => !cases.some(o => o.line[0] == c.line[0])).map(c => ({ ...c, by: [] })), ...cases];
    mutes = [...mutes, ...f.mutes.filter(m => !mutes.some(o => o.n == m.n))];
    last = Math.max(last, lines.at(-1)?.line[0] ?? 0);
    prune();
  }
  function save() {
    if (!dirty) return;
    load();
    dirty = false;
    if (!lines.length && !cases.length && !gone.length && !mutes.length) { rmSync(file, { force: true }); return; }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + '.new', JSON.stringify({ lines, gone, cases: cases.map(({ by: _by, ...c }) => c), mutes: mutes.map(({ address: _a, ...m }) => m) } satisfies File), { mode: 0o600 });
    renameSync(file + '.new', file); // never half written
    read = stamp();
  }
  load();

  function say(key: string, h: Here, text: string, place?: string) {
    const p = h.person, t = now(), no = (why: ChatNo, ms = 0) => h.send(['no', why, Math.ceil(ms / 1000)]), s = state(key, h);
    if (s) return no(s == 1 ? 'match' : 'muted');
    const said = recent(p.said, 6e4), ours = address.get(p.address) ?? [];
    recent(ours, 6e4);
    if (said.length && said.at(-1)! + EVERY > t) return no('fast', said.at(-1)! + EVERY - t);
    if (said.length >= PER_MINUTE) return no('many', said[0] + 6e4 - t);
    if (ours.length >= PER_ADDRESS) return no('many', ours[0] + 6e4 - t);
    const same = text.toLowerCase();
    if (same == p.last && t - p.lastAt < SAME) return no('same');
    said.push(t); ours.push(t); address.set(p.address, ours);
    p.last = same;
    p.lastAt = t;
    last = Math.max(t, last + 1);
    const { text: shown, rude } = check(text), line: ChatLine = [last, h.id, mask(h.name), shown];
    if (place && places.has(place)) line.push(place);
    lines.push({ line, who: p.who });
    if (lines.length > CHAT_KEPT) lines.shift();
    dirty = true;
    for (const [k, o] of here) if (!match(k)) o.send(['new', line]);
    if (rude) onRude?.(key);
  }

  function report(h: Here, id: number) {
    const p = h.person, l = lines.find(l => l.line[0] == id);
    if (!l || l.who == p.who || recent(p.reported, HOUR).length >= REPORTS_PER_HOUR) return;
    let c = cases.find(c => c.line[0] == id);
    if (c?.by.includes(p.who)) return;
    if (!c) { cases.push(c = { line: l.line, who: l.who, count: 0, by: [] }); if (cases.length > MOST_REPORTS) cases.shift(); }
    c.by.push(p.who);
    c.count++;
    p.reported.push(now());
    dirty = true;
  }

  const tell = () => { for (const [k, h] of here) if (!match(k)) h.send(['state', state(k, h)]); };
  return {
    enter(key: string, { id, name, address, ticket, from, who, send }: Newcomer) {
      if (who) load(); // the version before this one has just written it
      let p = (from && tickets.get(from)) || (who && [...tickets.values()].find(p => p.who == who)) || null;
      if (!p) {
        p = { who: who || randomBytes(9).toString('base64url'), address, born: who ? 0 : now(), seen: now(), said: [], last: '', lastAt: 0, reported: [] };
        const ghost = who ? undefined : left.findLast(g => g.address == address && !g.taken && now() - g.seen < GHOST);
        if (ghost) { ghost.taken = true; p.said = [...ghost.said]; p.reported = [...ghost.reported]; p.last = ghost.last; p.lastAt = ghost.lastAt; }
      }
      if (left.includes(p)) left.splice(left.indexOf(p), 1);
      p.address = address;
      if (from) tickets.delete(from);
      tickets.set(ticket, p);
      const h: Here = { id, name, person: p, match: false, send };
      here.set(key, h);
      all(key, h);
    },
    leave(key: string) {
      const p = here.get(key)?.person;
      here.delete(key);
      if (p) { p.seen = now(); delete p.taken; if (!left.includes(p)) left.push(p); }
    },
    message(key: string, raw: unknown) {
      const h = here.get(key), m = parseChat(raw);
      if (!h) return;
      if (!m) h.send(['no', 'bad', 0]);
      else if (m[0] == 'say') say(key, h, m[1], m[2]);
      else if (!match(key)) { report(h, m[1]); const l = lines.find(l => l.line[0] == m[1]), by = l && [...here].find(([, o]) => o.person.who == l.who); if (by) onReport?.(key, by[0], m[2]); }
    },
    /** Back after a cut: say everything again. */
    again(key: string) { const h = here.get(key); if (h) all(key, h); },
    /** A few times a second: a match begins or ends. */
    step() { for (const [k, h] of here) if (h.match != match(k)) all(k, h); },
    /** Once a minute, also when nobody is there. */
    tidy() {
      prune();
      for (let i = left.length; i--;) if (now() - left[i].seen > GHOST) left.splice(i, 1);
      const on = new Set([...here.values()].map(h => h.person));
      for (const [t, p] of tickets) if (!on.has(p) && now() - p.seen > DAY) tickets.delete(t);
      for (const [a, l] of address) if (!recent(l, 6e4).length) address.delete(a);
      save();
    },
    save,
    /** Written with the seat, so that the next version knows who this is. */
    whoOf: (key: string) => here.get(key)?.person.who,

    desk: (): ChatDesk => ({
      reports: cases.filter(c => !c.done).sort((a, b) => b.count - a.count || b.line[0] - a.line[0]).map(c => ({ id: c.line[0], name: c.line[2], text: c.line[3], times: c.count, removed: !!c.removed, muted: mutes.some(m => m.who == c.who && m.until > now()) })),
      muted: mutes.filter(m => m.until > now()).map(m => ({ n: m.n, name: m.name, until: m.until })),
    }),
    /** From the inspector. Each returns whether there was something to do. */
    remove(id: number): boolean {
      const c = cases.find(c => c.line[0] == id);
      if (!c && !lines.some(l => l.line[0] == id)) return false;
      if (c) c.removed = true;
      lines = lines.filter(l => l.line[0] != id);
      gone.push(id);
      dirty = true;
      for (const h of here.values()) h.send(['gone', id]);
      return true;
    },
    /** Whoever wrote this message cannot write any more. */
    mute(id: number): boolean {
      const c = cases.find(c => c.line[0] == id) ?? lines.find(l => l.line[0] == id);
      if (!c || mutes.some(m => m.who == c.who && m.until > now())) return false;
      const n = Math.max(now(), (mutes.at(-1)?.n ?? 0) + 1);
      mutes.push({ n, who: c.who, name: c.line[2], until: n + MUTE, address: [...tickets.values()].find(p => p.who == c.who)?.address });
      dirty = true;
      tell();
      return true;
    },
    allow(n: number): boolean {
      const m = mutes.find(m => m.n == n && m.until > now());
      if (!m) return false;
      m.until = 0; // kept until tomorrow: the file must not bring it back
      dirty = true;
      tell();
      return true;
    },
    /** The message is fine: off the list. */
    keep(id: number): boolean { const c = cases.find(c => c.line[0] == id && !c.done); if (c) c.done = dirty = true; return !!c; },
  };
}
export type Chat = ReturnType<typeof createChat>;
