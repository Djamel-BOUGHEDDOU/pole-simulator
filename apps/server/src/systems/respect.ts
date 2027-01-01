import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { REASONS } from '@pole/content';
import { BREAK, REPORTS, WARNINGS, type BreakWhy, type RespectNews } from '@pole/shared';

/** From one phone, per hour. */
const MOST_BY_ONE = 6, HOUR = 36e5, KEPT = 50;
/** Somebody who leaves and comes back within this time goes on where they were. */
const FORGET = 60 * 6e4;

interface Mark { by: string; from: string }
/** What goes with a player to the next version of the server. */
export interface Strikes { words: number; reports: Mark[] }
interface Person extends Strikes { seen: number; sent: number[] }
interface Pause { n: number; device: string; name: string; until: number; why: BreakWhy }
interface Here { id: number; name: string; device: string; address: string; send(m: RespectNews): void }
export interface RespectDesk {
  reports: { at: number; about: string; by: string; why: string; where: string }[];
  breaks: { n: number; name: string; until: number; why: BreakWhy }[];
}
interface Setup {
  file: string;
  /** Ends the visit of this player. */
  out(key: string, why: BreakWhy): void;
  now?: () => number;
  seconds?: number;
}

/** Only a short fingerprint of a phone or an address is kept, never the thing itself. */
const mark = (s: string) => createHash('sha256').update('pole ' + s).digest('base64url').slice(0, 16);
const HOME = /^(?:|::1|(?:::ffff:)?127\..*)$/;

/** Warnings for covered words, reports by players, and the short break after too many of either. Counted per phone, for the whole visit. */
export function createRespect({ file, out, now = Date.now, seconds = BREAK }: Setup) {
  const here = new Map<string, Here>(), people = new Map<string, Person>(), places = new Map<number, string>(), list: RespectDesk['reports'] = [];
  let breaks: Pause[] = [], read = '';

  /** Two versions of the server run side by side during an update: read what the other one wrote. */
  function load() {
    try {
      const f = statSync(file), t = `${f.mtimeMs} ${f.ino} ${f.size}`;
      if (t == read) return;
      for (const b of JSON.parse(readFileSync(file, 'utf8')) as Pause[]) { const o = breaks.find(o => o.n == b.n); if (o) o.until = Math.min(o.until, b.until); else breaks.push(b); }
      read = t;
    } catch { /* nobody had a break yet */ }
  }
  function save() {
    load();
    breaks = breaks.filter(b => b.n > now() - 2 * HOUR); // one that was lifted stays a while, or the other file would bring it back
    for (const n of places.keys()) if (!breaks.some(b => b.n == n)) places.delete(n);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + '.new', JSON.stringify(breaks), { mode: 0o600 });
    renameSync(file + '.new', file); // never half written
  }
  load();

  const person = (device: string) => { let p = people.get(device); if (!p) people.set(device, p = { words: 0, reports: [], seen: now(), sent: [] }); return p; };
  function rest(h: Here, why: BreakWhy) {
    const n = Math.max(now(), (breaks.at(-1)?.n ?? 0) + 1);
    breaks.push({ n, device: h.device, name: h.name, until: now() + seconds * 1000, why });
    places.set(n, h.address);
    save();
    Object.assign(person(h.device), { words: 0, reports: [] }); // afterwards everybody starts again from zero
    for (const [key, o] of [...here]) if (o.device == h.device) { o.send(['break', seconds, why]); here.delete(key); out(key, why); }
  }
  /** Three friends on one sofa are not enough to send somebody away: at least two different connections. */
  const enough = (r: Mark[]) => r.length >= REPORTS && (new Set(r.map(m => m.from)).size > 1 || r.some(m => !m.from));

  return {
    /** Seconds left of a break, for whoever wants to join. The same phone, or the same name from the same connection: a whole residence can share one. */
    refused(device: string | undefined, name: string, address: string): { seconds: number; why: BreakWhy } | null {
      load();
      const d = device && mark(device), b = breaks.find(b => b.until > now() && (b.device == d || (places.get(b.n) == address && b.name.toLowerCase() == name.toLowerCase())));
      return b ? { seconds: Math.ceil((b.until - now()) / 1000), why: b.why } : null;
    },
    enter(key: string, o: { id: number; name: string; device: string; address: string; before?: Strikes; send(m: RespectNews): void }) {
      const device = mark(o.device);
      if (o.before && !people.has(device)) Object.assign(person(device), { words: o.before.words, reports: [...o.before.reports] });
      person(device).seen = now();
      here.set(key, { id: o.id, name: o.name, device, address: o.address, send: o.send });
    },
    leave(key: string) { const h = here.get(key); if (h) person(h.device).seen = now(); here.delete(key); },
    /** This player wrote a word that was covered. Returns which warning it is. */
    rude(key: string): number {
      const h = here.get(key);
      if (!h) return 0;
      const n = ++person(h.device).words;
      if (n >= WARNINGS) rest(h, 'words'); else h.send(['warn', n, WARNINGS, Math.round(seconds / 60)]);
      return n;
    },
    /** Returns whether it was accepted. The same phone counts once for each person. */
    report(key: string, about: string, why: string, where: 'voice' | 'chat' | 'name'): boolean {
      const h = here.get(key), o = here.get(about), reason = REASONS.find(r => r.key == why);
      if (!h || !o || !reason || h.device == o.device) return false;
      const me = person(h.device), p = person(o.device);
      while (me.sent.length && now() - me.sent[0] > HOUR) me.sent.shift();
      if (me.sent.length >= MOST_BY_ONE || p.reports.some(r => r.by == h.device)) return false;
      me.sent.push(now());
      list.unshift({ at: now(), about: o.name, by: h.name, why: reason.label, where });
      list.length = Math.min(list.length, KEPT);
      if (reason.counts) {
        p.reports.push({ by: h.device, from: HOME.test(h.address) ? '' : mark(h.address) });
        if (enough(p.reports)) rest(o, 'reports');
      }
      return true;
    },
    /** Written with the seat. */
    keep(key: string): Strikes | undefined { const h = here.get(key), p = h && people.get(h.device); return p && (p.words || p.reports.length) ? { words: p.words, reports: p.reports } : undefined; },
    /** Once a minute. */
    tidy() { const on = new Set([...here.values()].map(h => h.device)); for (const [d, p] of people) if (!on.has(d) && now() - p.seen > FORGET) people.delete(d); },
    desk: (): RespectDesk => { load(); return { reports: list, breaks: breaks.filter(b => b.until > now()).map(({ n, name, until, why }) => ({ n, name, until, why })) }; },
    /** From the inspector: they may come back now. */
    forgive(n: number): boolean { const b = breaks.find(b => b.n == n && b.until > now()); if (!b) return false; b.until = 0; save(); return true; },
  };
}
