import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openPlayers, phoneKey } from '../../apps/server/src/players/store.ts';
import { openStudy } from '../../apps/server/src/study/store.ts';
import { SEMESTERS, STUDY_PLACES, STUDY_ROOMS } from '../../packages/content/src/index.ts';
import { LESSONS } from '../../packages/content/src/lessons/index.ts';
import { createStudyDesk } from '../../apps/server/src/study/desk.ts';
import { DEEDS, LIFE, act, arrive, depart, endSlot, enroll, excuse, failed, markOf, mayPair, mayTeach, newStudent, nextSlot, pass, seeded, sit, type Semester, parseStudy, type Deed, type StudyNews, type Outcome, type Student } from '../../packages/shared/src/index.ts';

const C = SEMESTERS[0], at = (day: number, h: number, m = 0) => day * 1440 + h * 60 + m;
const ok = (o: Outcome): Student => { if (typeof o == 'string') throw new Error(o); return o; };
const all = { maths: [2, 2], dsa1: [2, 2] } as Record<string, [number, number]>, none = { maths: [0, 2], dsa1: [0, 2] } as Record<string, [number, number]>;
const start = (h = 8) => arrive(newStudent(C), at(0, h));
const attend = (s: Student, now: number, sc = all) => ok(endSlot(ok(sit(s, C, now)), C, now + 90, sc));
const did = (s: Student, d: Deed, now: number, f?: 'math') => pass(ok(act(s, C, d, now, f)), C, now + DEEDS[d].minutes);

describe('a day of a student', () => {
  it('two classes, one study, one job and one lunch leave half of the energy, as in the plan', () => {
    let s = attend(start(), at(0, 9));
    s = did(s, 'restaurant', at(0, 12)); s = attend(s, at(0, 14)); s = did(s, 'study', at(0, 16), 'math'); s = did(s, 'job', at(0, 18));
    expect(s).toMatchObject({ energy: 50, money: 250, knowledge: { math: 7, ai: 4 }, slot: 2, absences: 0 });
    expect(did(s, 'sleep', at(0, 22))).toMatchObject({ energy: 100, meals: 0 });
    expect(did(s, 'sleep', at(1, 2)).energy).toBe(LIFE.night.short);
  });
  it('a class has a door that opens and closes, and leaving it in between counts nothing', () => {
    const s = start();
    for (const t of [at(0, 8, 20), at(0, 10), at(0, 20)]) expect(sit(s, C, t)).toMatch(/No session now/);
    for (const h of C.hours) expect(ok(sit(start(h / 60 - 0.5), C, h)).sits).toBe(h);
    expect(depart(ok(sit(s, C, at(0, 9))))).toMatchObject({ slot: 0, absences: 0, energy: 100 });
    expect(act(ok(sit(s, C, at(0, 9))), C, 'job', at(0, 9, 5))).toBe('You are in class.');
  });
  it('nobody is absent from a class that started before they came in, or on a day they do not play', () => {
    expect(pass(start(9.5), C, at(1, 8))).toMatchObject({ slot: 0, absences: 0 });
    expect(pass(start(), C, at(0, 18))).toMatchObject({ slot: 0, absences: 0 }); // the last session is still to come
    expect(pass(depart(start()), C, at(9, 8))).toMatchObject({ slot: 0, absences: 0 });
    expect(pass(start(), C, at(0, 19))).toMatchObject({ slot: 1, absences: 1, missed: [0], today: 0 });
    const two = attend(attend(start(), at(0, 9)), at(0, 14));
    expect(pass(two, C, at(0, 23))).toMatchObject({ slot: 2, absences: 0, today: 0 }); // two a day are enough
  });
  it('many small steps of time and one large one give the same', () => {
    let s = start(); for (let t = at(0, 8); t <= at(3, 8); t += 0.07) s = pass(s, C, t);
    expect(pass(s, C, at(3, 8))).toEqual(pass(start(), C, at(3, 8)));
  });
  it('without money the university restaurant still feeds, and three meals are enough', () => {
    let s: Student = { ...start(10), money: 0, energy: 5 };
    expect([act(s, C, 'kiosk', at(0, 10)), act(s, C, 'job', at(0, 10))]).toEqual(['You need 30 DA.', 'You are too tired. Eat or sleep first.']);
    for (let i = 0; i < 3; i++) s = did(s, 'restaurant', at(0, 11 + i));
    expect(s).toMatchObject({ money: 0, energy: 80 });
    expect(act(s, C, 'restaurant', at(0, 15))).toBe('You are full until tomorrow.');
  });
  it('one nap between two nights', () => {
    const s = did({ ...start(10), energy: 10 }, 'sleep', at(0, 11));
    expect(s.energy).toBe(70);
    expect(act(s, C, 'sleep', at(0, 15))).toMatch(/nap/);
    expect(did(s, 'sleep', at(0, 23))).toMatchObject({ energy: 100, napped: false });
  });
  it('an older student teaches a younger one of the same school', () => {
    const a = { ...start(), year: 2 }, b = start();
    expect([mayTeach(a, b), mayTeach(b, a), mayTeach({ ...a, school: 'math' }, b)]).toEqual([true, false, false]);
    expect(did(a, 'teach', at(0, 10), 'math')).toMatchObject({ respect: 5, knowledge: { math: 2 } });
    expect(did(start(10), 'taught', at(0, 10), 'math').knowledge.math).toBe(5);
  });
});

describe('marks and semesters', () => {
  const classes = (sc = all) => attend(attend(attend(start(), at(0, 9), sc), at(0, 14), sc), at(1, 9), sc);
  it('everything right is 20 and passes, and the next semester needs its course', () => {
    const s = attend(classes(), at(1, 14));
    expect(s).toMatchObject({ phase: 'between', passed: [{ marks: { maths: 20, dsa1: 20 }, average: 20 }] });
    const two: Semester = { ...C, id: 'x', semester: 2 };
    expect(ok(enroll(s, two))).toMatchObject({ semester: 2, phase: 'on', money: 350, slot: 0, exam: {} });
    expect(enroll(s, C)).toMatch(/next semester/);
    expect(enroll(s, { ...two, school: 'nano' })).toMatch(/another school/);
  });
  it('a failed exam gives one retake, only for what failed', () => {
    const s = attend(classes(), at(1, 14), { maths: [2, 2], dsa1: [0, 2] });
    expect([s.phase, failed(s, C), nextSlot(s, C)!.kind, markOf(s, C, 'dsa1')]).toEqual(['on', ['dsa1'], 'retake', 8]);
    expect(attend(s, at(2, 9), { maths: [0, 2], dsa1: [1, 2] })).toMatchObject({ phase: 'between', passed: [{ marks: { maths: 20, dsa1: 14 } }] });
  });
  it('a failed or missed retake repeats the semester and keeps the knowledge', () => {
    const s = attend(classes(none), at(1, 14), none), again = attend(s, at(2, 9), none);
    expect(again).toMatchObject({ phase: 'on', slot: 0, repeats: 1, exam: {}, missed: [], knowledge: { math: 8, ai: 4 } });
    expect(pass(pass(s, C, at(2, 2)), C, at(2, 19))).toMatchObject({ slot: 0, repeats: 1 });
  });
  it('two absences lose the module, an excuse takes one away', () => {
    let s = pass(start(), C, at(0, 20)); s = attend(s, at(1, 9)); s = pass(s, C, at(1, 20));
    expect(s).toMatchObject({ absences: 2, lost: ['maths'] });
    expect(ok(excuse(s, C))).toMatchObject({ absences: 1, lost: [] });
    expect(excuse(ok(excuse(s, C)), C)).toBe('Only once in a semester.');
    expect(failed(attend(s, at(2, 14)), C)).toEqual(['maths']);
  });
  it('somebody who comes to class and eats passes every time, and somebody who only guesses often does not', () => {
    const play = (right: (r: () => number) => number, seed: number) => {
      const r = seeded(seed), sc = () => ({ maths: [right(r), 2], dsa1: [right(r), 2] }) as Record<string, [number, number]>; let s = start(), n = 0;
      for (let d = 0; n < 5 && s.phase == 'on' && !s.repeats; n++) { if (n && n % 2 == 0) { s = did(s, 'restaurant', at(d, 17)); s = did(s, 'sleep', at(d, 22)); d++; } s = attend(s, at(d, n % 2 ? 14 : 9), sc()); }
      return s.phase == 'between';
    };
    const good = Array.from({ length: 200 }, (_, i) => play(() => 2, i + 1)).filter(Boolean).length, guess = Array.from({ length: 200 }, (_, i) => play(r => +(r() < 1 / 3) + +(r() < 1 / 3), i + 1)).filter(Boolean).length;
    expect(good).toBe(200); expect(guess).toBeLessThan(60);
  });
  it('whatever somebody does for forty days, nothing leaves its limits or gets stuck', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = seeded(seed), deeds = Object.keys(DEEDS) as Deed[]; let s = start(7), t = at(0, 7), done = 0;
      while (t < at(40, 0)) {
        t += r() * 90; s = pass(s, C, t);
        if (r() < 0.02) s = arrive(depart(s), t);
        const sat = s.sits != null ? endSlot(s, C, t, { maths: [Math.round(r() * 2), 2], dsa1: [Math.round(r() * 2), 2] }) : r() < 0.6 ? sit(s, C, t) : act(s, C, deeds[Math.floor(r() * deeds.length)], t, 'math');
        if (typeof sat != 'string') s = sat;
        if (s.phase != 'on') { done++; s = arrive({ ...newStudent(C), energy: s.energy, money: s.money }, t); }
        expect(s.energy >= 0 && s.energy <= 100 && s.money >= 0 && s.slot <= C.slots.length && s.meals <= LIFE.meals).toBe(true);
      }
      expect(done + s.repeats, 'seed ' + seed).toBeGreaterThan(3); // the calendar always goes on
    }
  });
});

it('the final project needs two of the same school and level', () => {
  const a = { ...start(), year: 5 };
  expect([mayPair(a, { ...a }), mayPair(a, { ...a, semester: 2 }), mayPair(a, { ...a, school: 'math' }), mayPair(start(), start())]).toEqual([true, false, false, false]);
});

describe('the timetables', () => {
  it('name real modules, with one exam at the end, and never two slots at once', () => {
    expect(new Set(SEMESTERS.map(c => c.id)).size).toBe(SEMESTERS.length);
    for (const c of SEMESTERS) {
      expect(c.slots.map(s => s.kind).lastIndexOf('class')).toBe(c.slots.length - 2); expect(c.slots.at(-1)!.kind).toBe('exam');
      for (const m of c.modules) expect(c.slots.some(s => s.module == m.id), m.id).toBe(true);
      for (const s of c.slots) if (s.kind == 'class') expect(c.modules.some(m => m.id == s.module), s.module).toBe(true);
      for (const s of c.slots) expect(STUDY_ROOMS[s.room], s.room).toBeTruthy();
      expect(c.hours.every((h, i) => !i || h - c.hours[i - 1] >= LIFE.early + LIFE.late)).toBe(true);
      for (const m of c.modules) {
        const l = LESSONS[c.id][m.id];
        expect(l.length, m.id).toBe(c.slots.filter(s => s.module == m.id).length);
        for (const q of l.flatMap(x => [...x.questions, ...x.exam])) { expect(new Set(q.answers).size, q.ask).toBe(4); expect(q.ask.length < 130 && q.why.length < 130 && q.answers.every(a => a.length < 60), q.ask).toBe(true); }
        for (const x of l) for (const i of x.ideas) expect(i.length, i).toBeLessThan(190);
        expect(l.flatMap(x => x.exam).length).toBeGreaterThanOrEqual(6);
      }
    }
  });
});

describe('students on the server', () => {
  const made: (() => void)[] = [];
  afterEach(() => { for (const f of made.splice(0)) f(); });
  function open(courses = SEMESTERS) {
    const folder = mkdtempSync(join(tmpdir(), 'pole-')), t = () => Date.UTC(2027, 0, 1, 12), players = openPlayers(folder, t), study = openStudy(courses, folder, t), other = openStudy(courses, folder, t);
    made.push(() => { players.close(); study.close(); other.close(); rmSync(folder, { recursive: true }); });
    return { players, study, other };
  }
  it('starts once, keeps the progress, and forgets that somebody was in', () => {
    const { study } = open();
    expect(study.start('p', 'nano')).toBeNull();
    const a = study.start('p', 'ai')!;
    expect(study.start('p', 'ai')).toBeNull();
    expect(study.keep('p', a.rev, attend(arrive(a.student, at(0, 8)), at(0, 9)))).toBe(2);
    expect(study.load('p')).toMatchObject({ rev: 2, student: { slot: 1, energy: 80, since: null } });
    expect(study.load('nobody')).toBeNull();
  });
  it('two servers during an update do not write over each other', () => {
    const { study, other } = open(), a = study.start('p', 'ai')!;
    expect(other.keep('p', a.rev, { ...a.student, money: 1 })).toBe(2);
    expect(study.keep('p', a.rev, { ...a.student, money: 999 })).toBeNull();
    expect(study.load('p')!.student.money).toBe(1);
  });
  it('a graduate gets one diploma, with the average of that school', () => {
    const { study } = open(), a = study.start('p', 'ai')!, s: Student = { ...a.student, phase: 'graduate', passed: [{ course: C.id, year: 1, semester: 1, marks: {}, average: 14 }, { course: 'other', year: 1, semester: 1, marks: {}, average: 2 }] };
    const rev = study.keep('p', a.rev, s)!; study.keep('p', rev, s);
    expect(study.diplomas('p')).toEqual([{ school: 'ai', average: 14, at: '2027-01-01' }]);
  });
  it('linking moves the student, never over the one of the account, and erasing takes everything', () => {
    const { players, study } = open(), one = 'phone-number-one-1', two = 'phone-number-two-2';
    const a = study.start(phoneKey(one), 'ai')!; study.keep(phoneKey(one), a.rev, { ...a.student, money: 77 }); study.start(phoneKey(two), 'ai');
    players.signIn('gA', one);
    expect([study.load('gA')!.student.money, study.load(phoneKey(one))]).toEqual([77, null]);
    players.signIn('gA', two);
    expect([study.load('gA')!.student.money, study.load(phoneKey(two))!.student.money]).toEqual([77, LIFE.money]);
    players.erase('gA');
    expect(study.load('gA')).toBeNull();
  });

  /** Right answers by their text, as a student who knows them. */
  const RIGHT = new Map(Object.values(LESSONS).flatMap(c => Object.values(c)).flat().flatMap(l => [...l.questions, ...l.exam]).map(q => [q.ask, q.answers[0]]));
  function school(courses = SEMESTERS) {
    const o = open(courses), room: Record<string, string | null> = {}, house: Record<string, string | null> = {}, got: Record<string, StudyNews[]> = {}, skill: Record<string, boolean | null> = {};
    const desk = createStudyDesk({ store: o.study, semesters: courses, lessons: LESSONS, rooms: STUDY_ROOMS, where: k => room[k] ?? null, place: k => house[k] ?? null, places: STUDY_PLACES, speed: 1.4 });
    let clock = 480;
    const say = (k: string, m: unknown, who = k) => desk.message(k, who, m, n => { (got[k] ??= []).push(n); const c = n.class; if (c?.step == 'ask' && !n.class!.gone!.length && skill[k] != null) { const right = c.answers!.indexOf(RIGHT.get(c.text)!); queueMicrotask(() => {}); todo.push(() => say(k, ['answer', skill[k] ? right : (right + 1) % 4], who)); } });
    const todo: (() => void)[] = [];
    const run = (minutes: number) => { for (let i = 0; i < minutes / 0.35; i++) { clock = (clock + 0.35) % 1440; desk.step(0.35, clock); for (const f of todo.splice(0)) f(); } };
    const me = (k: string) => got[k].filter(n => n.me).at(-1)!.me!, last = (k: string) => got[k].filter(n => n.class !== undefined).at(-1)?.class, ends = (k: string) => got[k].flatMap(n => n.end ?? []);
    return { ...o, desk, room, house, got, skill, say, run, me, last, ends };
  }
  it('a whole semester, sitting in the real order of the rooms: everything right is 20, everything wrong repeats it', () => {
    const s = school();
    s.skill.a = true; s.skill.b = false;
    for (const k of ['a', 'b']) s.say(k, ['in', 'ai']);
    expect(s.me('a')).toMatchObject({ energy: 100, next: { kind: 'class', name: 'Foundational Mathematics', room: 'TD classroom' } });
    for (let d = 0; d < 1440 * 4 && !(s.ends('a').some(e => e.passed) && s.ends('b').some(e => e.again)); d += 10) { for (const k of ['a', 'b']) s.room[k] = { 'TD classroom': 'td', 'Computer lab': 'lab' }[s.me(k).next?.room ?? ''] ?? null; s.run(10); }
    expect(s.ends('a').map(e => [e.kind, ...e.score])).toEqual([['class', 2, 2], ['class', 2, 2], ['class', 2, 2], ['exam', 6, 6]]);
    expect(s.ends('a').at(-1)!.passed!.average).toBe(20);
    expect(s.ends('b').slice(0, 5).map(e => [e.kind, e.score[0], !!e.retake, !!e.again])).toEqual([['class', 0, false, false], ['class', 0, false, false], ['class', 0, false, false], ['exam', 0, true, false], ['retake', 0, false, true]]);
    expect(s.study.load('a')!.student).toMatchObject({ phase: 'between', since: null });
  });
  it('a class is shared: who is on time sees the same idea at the same moment', () => {
    const s = school(); for (const k of ['a', 'b']) s.say(k, ['in', 'ai']);
    s.run(35); s.room.a = 'td'; s.run(10); s.room.b = 'td'; s.run(16);
    expect(s.last('a')).toMatchObject({ step: 'idea', here: 2, i: 1 });
    expect(s.last('b')).toEqual(s.last('a'));
  });
  it('the answer is not in what the phone receives, and getting up does not start the questions again', () => {
    const s = school(); s.say('a', ['in', 'ai']); s.run(45); s.room.a = 'td'; s.run(15 + 3 * 18.2 + 5);
    const q = s.last('a')!;
    expect(q).toMatchObject({ step: 'ask', i: 1, n: 2 });
    expect(JSON.stringify(q)).not.toMatch(/right|why/);
    s.say('a', ['answer', 0]); expect(s.last('a')!.said).toBeTruthy();
    s.room.a = null; s.run(2); expect(s.last('a')).toBeNull();
    s.room.a = 'td'; s.run(1); if (s.last('a')) expect(s.last('a')!.text).not.toBe(q.text);
  });
  it('sleeps, eats, works and studies only in the right building, and walking out ends it', () => {
    const s = school(); for (const k of ['a', 'b']) s.say(k, ['in', 'ai']);
    for (const d of [['study', 'math'], ['restaurant'], ['job'], ['sleep']]) s.say('a', ['do', ...d]);
    s.run(70); expect(s.me('a')).toMatchObject({ energy: 100, money: 200, busy: null, deeds: [] });
    s.house.a = 'resto'; s.run(1); expect(s.me('a').deeds).toEqual(['restaurant', 'job']);
    s.say('a', ['do', 'job']); s.run(30); s.house.a = null; s.run(40); expect(s.me('a')).toMatchObject({ money: 200, busy: null });
    s.house.a = 'resto'; s.run(1); s.say('a', ['do', 'job']); s.run(62); expect(s.me('a')).toMatchObject({ money: 260, energy: 85 });
    expect(s.study.load('a')!.student.money).toBe(260);
    s.house.a = s.house.b = 'lib'; s.run(1); s.say('a', ['do', 'study', 'math']); s.run(1); s.say('b', ['do', 'study', 'ai']); s.run(62);
    expect([s.me('a').knowledge.math, s.me('b').knowledge.ai]).toEqual([3, 4]);
    s.say('a', ['do', 'teach', 'math']); s.say('a', ['do', 'sleep']); s.run(62); expect(s.me('a')).toMatchObject({ energy: 70, respect: 0 });
  });
  it('the same student on a second phone takes over, and a phone cannot ask for anything else', () => {
    const s = school(); s.say('one', ['in', 'ai'], 'p'); s.say('two', ['in', 'ai'], 'p');
    expect(s.got.one.at(-1)).toEqual({ off: 'elsewhere' }); expect(s.desk.size).toBe(1);
    s.say('x', ['in', 'nano']); expect(s.got.x).toEqual([{ off: 'none' }]);
    for (const m of [null, ['in', 'law'], ['answer', 9], ['answer', 1.5], ['do', 'toString'], ['money', 999], ['in', 'ai', 1, 2]]) expect(parseStudy(m)).toBeNull();
    s.say('two', ['do', 'job'], 'p'); s.say('two', ['enroll'], 'p'); s.desk.close();
    expect(s.study.load('p')!.student).toMatchObject({ money: LIFE.money, energy: 100, semester: 1 });
  });
});
