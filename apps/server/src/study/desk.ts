import { act, arrive, depart, endSlot, enroll, excuse, failed, helpIn, nextSlot, parseStudy, pass, seeded, sessionAt, sit, upNext, type ClassEnd, type ClassView, type Outcome, type Semester, type Score, type Student, type StudyNews, type StudyView } from '@pole/shared';
import type { Lesson, Question } from '@pole/content/lessons';
import type { Study } from './store.ts';

const IDEA = 13, ASK = 20, SAID = 5, EACH = 3, DAY = 1440;
interface Item { idea?: string; q?: Question; order: number[]; module: string }
/** One class or exam of one student. It stays when they get up, so nobody sees the questions and starts again. */
interface Talk { id: string; items: Item[]; at: number; until: number; step: ClassView['step']; scores: Record<string, Score>; gone: number[]; hints: Record<string, number>; mine: number }
interface Seat { who: string; rev: number; s: Student; c: Semester; told: string; /** how many were in class, as last said */ here: number; send(m: StudyNews): void }

interface Setup {
  store: Study; semesters: Semester[]; lessons: Record<string, Record<string, Lesson[]>>; rooms: Record<string, { name: string }>;
  /** In which of these rooms this player sits, null for none. */
  where(key: string): string | null;
  /** The door of the building this player is in, null outside, and what can be done there. */
  place(key: string): string | null; places: Record<string, string[]>;
  /** Minutes of the campus in one second. */
  speed: number; log?(what: string, data: Record<string, unknown>): void;
  /** Tests: everything in class this many times faster. */
  pace?: number;
}

/** Everybody who plays the Simulator: reads what a phone asks, lets time pass, gives the classes, and writes down what changed. */
export function createStudyDesk({ store, semesters, lessons, rooms, where, place, places, speed, log = () => {}, pace = 1 }: Setup) {
  const seats = new Map<string, Seat>(), talks = new Map<string, Talk>();
  let now = 0;
  const sec = (s: number) => s * speed / pace;
  const courseOf = (s: Student) => semesters.find(c => c.school == s.school && c.year == s.year && c.semester == s.semester);
  const nextOf = (s: Student) => { const n = s.phase == 'between' ? upNext(s) : null; return n ? semesters.find(c => c.school == s.school && c.year == n.year && c.semester == n.semester) : undefined; };

  const deedsAt = (key: string) => places[place(key) ?? ''] ?? [];
  function view(key: string, { s, c }: Seat): StudyView {
    const n = nextSlot(s, c);
    return { school: s.school, year: s.year, semester: s.semester, energy: Math.round(s.energy), money: s.money, respect: s.respect, knowledge: s.knowledge, absences: s.absences, excuse: typeof excuse(s, c) != 'string', passed: s.passed, slot: s.slot,
      names: Object.fromEntries(semesters.flatMap(x => x.modules.map(m => [m.id, m.name]))), next: n && { kind: n.kind, name: c.modules.find(m => m.id == n.module)?.name ?? '', room: rooms[n.room].name, hours: c.hours }, more: !!nextOf(s),
      deeds: deedsAt(key), busy: s.busy && { deed: s.busy.deed, left: Math.round(Math.max(0, s.busy.until - now) / speed * 10) / 10 }, fields: [...new Set(c.modules.map(m => m.field))] };
  }
  function tell(key: string, p: Seat) { const me = view(key, p), t = JSON.stringify({ ...me, busy: me.busy?.deed }); if (t != p.told) { p.told = t; p.send({ me }); } }
  /** False: another server or phone wrote in between, or the student moved to an account. */
  function keep(key: string, p: Seat) {
    const rev = store.keep(p.who, p.rev, p.s);
    if (rev == null) { seats.delete(key); p.send({ off: 'moved' }); return false; }
    p.rev = rev;
    return true;
  }
  function take(key: string, p: Seat, o: Outcome) {
    if (typeof o == 'string') return p.send({ no: o });
    p.s = o; p.c = courseOf(o) ?? p.c;
    if (keep(key, p)) tell(key, p);
  }

  function prepare({ who, s, c }: Seat): Talk {
    const id = [s.school, s.year, s.semester, s.repeats, s.slot].join('.'), old = talks.get(who);
    if (old?.id == id) { if (old.step != 'wait') old.until = now + sec(old.step == 'idea' ? IDEA : ASK); if (old.step == 'said') next(old, s, c); return old; }
    const n = nextSlot(s, c)!, rand = seeded([...who + id].reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 7)), all = lessons[c.id];
    const mix = <T>(l: readonly T[]) => l.map(v => [rand(), v] as const).sort((a, b) => a[0] - b[0]).map(v => v[1]), ask = (module: string) => (q: Question): Item => ({ q, module, order: mix([0, 1, 2, 3]) });
    let items: Item[];
    if (n.kind == 'class') {
      const l = all[n.module!][c.slots.slice(0, s.slot).filter(x => x.kind == 'class' && x.module == n.module).length];
      items = [...l.ideas.map(idea => ({ idea, module: n.module!, order: [] })), ...l.questions.map(ask(n.module!))];
    } else {
      const bad = failed(s, c);
      items = c.modules.filter(m => n.kind == 'exam' ? !s.lost.includes(m.id) : bad.includes(m.id)).flatMap(m => mix(all[m.id].flatMap(l => l.exam)).slice(0, EACH).map(ask(m.id)));
    }
    const hour = ((now % DAY) + DAY) % DAY, t: Talk = { id, items, at: -1, until: now + Math.max(0, (sessionAt(c, now) ?? hour) - hour), step: 'wait', scores: {}, gone: [], hints: Object.fromEntries(c.modules.map(m => [m.id, n.kind == 'class' ? 0 : helpIn(s, m.field).hints])), mine: -1 };
    talks.set(who, t);
    return t;
  }
  function next(t: Talk, s: Student, c: Semester) {
    const from = Math.max(t.until, now - sec(1)), i = t.items[++t.at]; // from the planned moment: a whole class stays together
    t.gone = []; t.mine = -1;
    if (!i) return;
    t.step = i.q ? 'ask' : 'idea';
    t.until = from + sec(i.q ? ASK + (nextSlot(s, c)?.kind == 'class' ? 0 : helpIn(s, c.modules.find(m => m.id == i.module)!.field).seconds) : IDEA);
  }
  function answer(t: Talk, a: number) {
    const i = t.items[t.at], [r, n] = t.scores[i.module] ?? [0, 0];
    t.mine = a; t.step = 'said'; t.until = now + sec(SAID);
    t.scores[i.module] = [r + +(a >= 0 && i.order[a] == 0), n + 1];
  }
  const company = (room: string) => [...seats].filter(([k, o]) => o.s.sits != null && where(k) == room).length;
  function show(p: Seat, t: Talk) {
    const n = nextSlot(p.s, p.c)!, i = t.items[t.at], kind = i?.q ? t.items.filter(x => x.q) : t.items.filter(x => x.idea), here = p.here = company(n.room);
    const v: ClassView = { kind: n.kind, name: p.c.modules.find(m => m.id == (i?.module ?? n.module))?.name ?? '', step: t.step, i: i ? kind.indexOf(i) + 1 : 0, n: i ? kind.length : 0, text: i?.idea ?? i?.q?.ask ?? '', left: Math.max(0, Math.round((t.until - now) / speed * 10) / 10), here,
      ...(i?.q && { answers: i.order.map(a => i.q!.answers[a]), gone: t.gone, hints: t.hints[i.module] }), ...(t.step == 'said' && { said: { right: i.order.indexOf(0), mine: t.mine, why: i.q!.why } }) };
    p.send({ class: v });
  }
  function close(key: string, p: Seat, t: Talk) {
    const before = p.s, kind = nextSlot(before, p.c)!.kind, o = endSlot(before, p.c, now, t.scores);
    talks.delete(p.who);
    if (typeof o == 'string') return;
    p.s = o;
    const all = Object.values(t.scores), end: ClassEnd = { kind, score: [all.reduce((a, x) => a + x[0], 0), all.reduce((a, x) => a + x[1], 0)] };
    if (kind != 'class') { if (o.phase != 'on') end.passed = o.passed.at(-1); else if (o.repeats > before.repeats) end.again = true; else end.retake = failed(o, p.c).map(id => p.c.modules.find(m => m.id == id)!.name); }
    if (!keep(key, p)) return;
    p.send({ class: null, end });
    tell(key, p);
    log('study', { kind, right: end.score[0], of: end.score[1], ...(end.passed && { average: end.passed.average }) });
  }

  return {
    get size() { return seats.size; },
    message(key: string, who: string, raw: unknown, send: (m: StudyNews) => void) {
      const m = parseStudy(raw), p = seats.get(key);
      if (!m) return;
      if (m[0] == 'in') {
        if (p) { p.told = ''; return tell(key, p); }
        for (const [k, o] of seats) if (o.who == who) { this.leave(k); o.send({ off: 'elsewhere' }); }
        const kept = store.load(who) ?? store.start(who, m[1]), c = kept && courseOf(kept.student);
        if (!kept || !c) return send({ off: 'none' });
        const seat: Seat = { who, rev: kept.rev, s: arrive(kept.student, now), c, told: '', here: 0, send };
        seats.set(key, seat);
        log('studies', { year: seat.s.year, semester: seat.s.semester });
        return tell(key, seat);
      }
      if (!p) return;
      const t = p.s.sits != null ? talks.get(p.who) : undefined, i = t?.items[t.at];
      if (m[0] == 'out') this.leave(key);
      else if (m[0] == 'answer') { if (t?.step == 'ask' && !t.gone.includes(m[1])) { answer(t, m[1]); show(p, t); } }
      else if (m[0] == 'hint') {
        if (t?.step != 'ask' || !i || !(t.hints[i.module] > 0) || t.gone.length > 1) return;
        t.hints[i.module]--;
        t.gone = [...t.gone, i.order.findIndex((a, k) => a != 0 && !t.gone.includes(k))];
        show(p, t);
      }
      else if (m[0] == 'enroll') { const c = nextOf(p.s); take(key, p, c ? enroll(p.s, c) : 'The next semester is not written yet.'); }
      else if (m[0] == 'excuse') take(key, p, excuse(p.s, p.c));
      else if (m[0] == 'do') {
        if (!deedsAt(key).includes(m[1])) return;
        // two who study in the same building at the same time learn more
        const at = place(key), friend = m[1] == 'study' && [...seats].some(([k, o]) => k != key && o.s.busy && (o.s.busy.deed == 'study' || o.s.busy.deed == 'together') && place(k) == at), o = act(p.s, p.c, friend ? 'together' : m[1], now, m[2]);
        if (typeof o == 'string') return p.send({ no: o });
        p.s = o;
        tell(key, p);
      }
    },
    /** minutes: how much time of the campus passed. clock: its time of day now. */
    step(minutes: number, clock: number) {
      now += minutes;
      const off = ((clock - now) % DAY + DAY) % DAY;
      if (Math.min(off, DAY - off) > 1) { // the clock was set, by a test or by the first player after a restart: a new day for everybody
        now += off;
        for (const p of seats.values()) p.s = arrive(p.s, now);
      }
      for (const [key, p] of seats) {
        // whoever walks out did not finish
        if (p.s.busy && !deedsAt(key).includes(p.s.busy.deed == 'together' ? 'study' : p.s.busy.deed)) p.s = { ...p.s, busy: null };
        const before = p.s;
        p.s = pass(before, p.c, now);
        if (p.s.slot != before.slot || p.s.repeats != before.repeats || p.s.phase != before.phase) {
          talks.delete(p.who);
          if (!keep(key, p)) continue;
          p.send({ class: null, missed: p.s.absences });
        } else if (before.busy && !p.s.busy && !keep(key, p)) continue;
        tell(key, p);
        const n = nextSlot(p.s, p.c), here = !!n && where(key) == n.room;
        if (p.s.sits != null && !here) { p.s = { ...p.s, sits: null }; p.send({ class: null }); continue; }
        if (!here) continue;
        if (p.s.sits == null) {
          const o = sit(p.s, p.c, now);
          if (typeof o == 'string') continue;
          p.s = o;
          show(p, prepare(p));
          continue;
        }
        const t = talks.get(p.who)!;
        if (now < t.until) { if (p.here != company(n.room)) show(p, t); continue; }
        if (t.step == 'ask') answer(t, -1); else next(t, p.s, p.c);
        if (t.at >= t.items.length) close(key, p, t); else show(p, t);
      }
    },
    /** Back after a short cut. */
    again(key: string) { const p = seats.get(key), t = p && talks.get(p.who); if (!p) return; p.told = ''; tell(key, p); if (t && p.s.sits != null) show(p, t); },
    leave(key: string) {
      const p = seats.get(key);
      if (!p) return;
      seats.delete(key);
      p.s = depart(p.s);
      store.keep(p.who, p.rev, p.s);
      if (talks.size > 2000) talks.clear();
    },
    close() { for (const k of [...seats.keys()]) this.leave(k); },
  };
}
