/**
 * The life of a student, for the Simulator: energy, money, time, marks. Pure rules: the server runs them, a phone only shows the result.
 * `now` is the time of the campus in minutes, counted from any midnight and always going on: 1440 is the next midnight.
 * Every function returns a new student, or a sentence that says why not. docs/SIMULATION.md explains the numbers.
 */
export const FIELDS = ['ai', 'math', 'cyber', 'nano', 'auto'] as const;
export type Field = (typeof FIELDS)[number];
export const isField = (f: unknown): f is Field => FIELDS.includes(f as Field);

export const LIFE = {
  energy: 100, money: 200, grant: 150,
  years: 5, semesters: 2,
  /** Minutes: how long before and after its start a class can be entered, and when a place left empty for long is taken away. */
  early: 30, late: 45, sitMost: 360,
  /** Nobody has to attend more in one day. Whoever wants may. */
  daily: 2,
  /** What a class or an exam costs and teaches. */
  class: { energy: -20, knowledge: 4 }, exam: { energy: -20 },
  /** A mark out of 20: the part of the exercises in class, the part of the exam, and what is needed. */
  exercises: 0.4, pass: 10, absences: 2,
  /** In bed between these hours (20:00 to 01:00) is a full night. Later, or by day, only `short`. */
  night: { from: 20 * 60, to: 25 * 60, until: 29 * 60, minutes: 60, short: 70 },
  /** Meals of any kind between two nights. */
  meals: 3,
} as const;

/** What a student can do with free time. Minutes of the campus: 60 are about 43 seconds. */
export const DEEDS = {
  study: { energy: -15, money: 0, minutes: 60 },
  together: { energy: -15, money: 0, minutes: 60 },
  /** An older student explains, a younger one of the same school listens. The server checks who is who. */
  teach: { energy: -15, money: 0, minutes: 60 },
  taught: { energy: -15, money: 0, minutes: 60 },
  job: { energy: -15, money: 60, minutes: 60 },
  help: { energy: -10, money: 0, minutes: 15 },
  restaurant: { energy: 25, money: -10, minutes: 20 },
  kiosk: { energy: 15, money: -30, minutes: 5 },
  sleep: { energy: 0, money: 0, minutes: 60 },
} as const;
export type Deed = keyof typeof DEEDS;
export const isDeed = (d: unknown): d is Deed => typeof d == 'string' && Object.hasOwn(DEEDS, d);
const STUDY: Partial<Record<Deed, number>> = { study: 3, together: 4, teach: 2, taught: 5 }, RESPECT: Partial<Record<Deed, number>> = { help: 5, teach: 5 }, MEALS: Deed[] = ['restaurant', 'kiosk'];

/** One semester of one school: data, in packages/content. The exam is about every module. room: a key of STUDY_ROOMS. */
export interface Slot { kind: 'class' | 'exam'; module?: string; room: string }
export interface Semester { id: string; school: Field; year: number; semester: number; modules: { id: string; name: string; field: Field; /** how much it weighs in the average */ coef: number }[]; slots: Slot[]; /** Every class and exam is given at each of these hours, minutes after midnight, for another group. */ hours: number[] }

/** right answers out of all */
export type Score = [right: number, of: number];
export interface Passed { course: string; year: number; semester: number; marks: Record<string, number>; average: number }
export interface Student {
  v: 1;
  school: Field; year: number; semester: number;
  /** studying, between two semesters, or with a diploma */
  phase: 'on' | 'between' | 'graduate';
  energy: number; money: number; respect: number;
  knowledge: Record<Field, number>;
  /** The next slot of the course. After the last one: the retake. */
  slot: number;
  exercises: Record<string, Score>; exam: Record<string, number>;
  /** Classes and exams since the last evening. */
  today: number;
  absences: number; excused: boolean;
  /** The slots of the classes nobody saw them in. */
  missed: number[];
  /** Modules with too many absences: only the retake counts. */
  lost: string[];
  repeats: number;
  meals: number; napped: boolean;
  passed: Passed[];
  /** Only while playing: when they came in, until when everything was counted, what they are doing, since when they sit in class. */
  since: number | null; seen: number;
  busy: { deed: Deed; until: number; field?: Field } | null;
  sits: number | null;
}
export type Outcome = Student | string;

const DAY = 1440, clamp = (v: number) => Math.max(0, Math.min(100, v)), half = (v: number) => Math.round(v * 2) / 2;
const hourOf = (now: number) => ((now % DAY) + DAY) % DAY;
/** The first time after `after` at this hour. */
const nextAt = (hour: number, after: number) => after + ((((hour - after) % DAY) + DAY) % DAY || DAY);
/** The session whose door is open now, null for none. */
export const sessionAt = (c: Semester, now: number) => c.hours.find(h => hourOf(now) >= h - LIFE.early && hourOf(now) <= h + LIFE.late) ?? null;
/** The next session that can still be entered, in minutes after midnight. */
export const nextSession = (c: Semester, now: number) => c.hours.find(h => hourOf(now) <= h + LIFE.late) ?? c.hours[0];
const cent = (v: number) => Math.round(v * 100) / 100, mean = (m: number[]) => cent(m.reduce((a, b) => a + b, 0) / (m.length || 1));

const fresh = () => ({ slot: 0, exercises: {}, exam: {}, absences: 0, excused: false, missed: [] as number[], lost: [] as string[] });
export function newStudent(c: Semester): Student {
  return { v: 1, school: c.school, year: c.year, semester: c.semester, phase: 'on', energy: LIFE.energy, money: LIFE.money, respect: 0, knowledge: { ai: 0, math: 0, cyber: 0, nano: 0, auto: 0 },
    ...fresh(), repeats: 0, today: 0, meals: 0, napped: false, passed: [], since: null, seen: 0, busy: null, sits: null };
}
/** The semester after this one: where it is, or null with a diploma. */
export const upNext = (s: Student) => s.semester < LIFE.semesters ? { year: s.year, semester: s.semester + 1 } : s.year < LIFE.years ? { year: s.year + 1, semester: 1 } : null;
/** Starts the next semester, or the first year of another school after a diploma. */
export function enroll(s: Student, c: Semester): Outcome {
  if (s.phase == 'on') return 'Finish this semester first.';
  const n = s.phase == 'graduate' ? { year: 1, semester: 1 } : upNext(s);
  if (!n || c.year != n.year || c.semester != n.semester) return 'This is not your next semester.';
  if (s.phase == 'between' ? c.school != s.school : s.passed.some(p => p.course == c.id)) return s.phase == 'between' ? 'You study at another school.' : 'You have this diploma already.';
  return { ...s, ...fresh(), ...n, school: c.school, phase: 'on', money: s.money + LIFE.grant, repeats: 0 };
}

/** Who may teach whom: the same school, a later year, or the diploma of it. */
export const mayTeach = (a: Student, b: Student) => a.school == b.school && (a.phase == 'graduate' || a.year > b.year);

/** The final project of the last year is done by two: the same school and the same level, and neither has a partner yet. */
export const mayPair = (a: Student, b: Student) => a.phase == 'on' && b.phase == 'on' && a.school == b.school && a.year == LIFE.years && b.year == a.year && a.semester == b.semester;

/** What comes next, null between two semesters. */
export function nextSlot(s: Student, c: Semester): (Omit<Slot, 'kind'> & { kind: 'class' | 'exam' | 'retake' }) | null {
  return s.phase != 'on' ? null : s.slot < c.slots.length ? c.slots[s.slot] : { kind: 'retake', room: c.slots.at(-1)!.room };
}
export function markOf(s: Student, c: Semester, module: string): number {
  const all = c.slots.filter(x => x.kind == 'class' && x.module == module).length, [r, n] = s.exercises[module] ?? [0, 0];
  // a missed class is an exercise with nothing right. n holds the questions of the classes attended
  const went = c.slots.filter((x, i) => i < s.slot && x.kind == 'class' && x.module == module && !s.missed.includes(i)).length, e = n ? r / n * went / (all || 1) : 0;
  return half(20 * (LIFE.exercises * e + (1 - LIFE.exercises) * (s.exam[module] ?? 0)));
}
/** Modules that still need the retake. */
export const failed = (s: Student, c: Semester) => c.modules.filter(m => markOf(s, c, m.id) < LIFE.pass).map(m => m.id);

/** After the exam or the retake: passed, one more chance, or the semester again. */
function judge(s: Student, c: Semester, last: boolean): Student {
  const bad = failed(s, c);
  if (bad.length) return last ? { ...s, ...fresh(), repeats: s.repeats + 1 } : s;
  const marks = Object.fromEntries(c.modules.map(m => [m.id, markOf(s, c, m.id)]));
  const passed = [...s.passed, { course: c.id, year: s.year, semester: s.semester, marks, average: cent(c.modules.reduce((a, m) => a + marks[m.id] * m.coef, 0) / c.modules.reduce((a, m) => a + m.coef, 0)) }];
  return { ...s, passed, phase: upNext(s) ? 'between' : 'graduate' };
}
/** The mean of all semesters at this school, for the diploma. */
export const averageOf = (s: Student, school: Semester[]) => mean(s.passed.filter(p => school.some(c => c.id == p.course)).map(p => p.average));

function miss(s: Student, c: Semester): Student {
  const n = nextSlot(s, c)!, t: Student = { ...s, slot: s.slot + 1, sits: null };
  if (n.kind == 'retake') return judge(t, c, true);
  if (n.kind == 'exam') return judge(t, c, false);
  return lose({ ...t, absences: s.absences + 1, missed: [...s.missed, s.slot] }, c);
}
/** With too many absences, the modules of the missed classes are lost. */
function lose(s: Student, c: Semester): Student {
  return { ...s, lost: s.absences >= LIFE.absences ? [...new Set(s.missed.map(i => c.slots[i].module!))] : [] };
}

/** "I am in today." Classes count only from here on. */
export const arrive = (s: Student, now: number): Student => ({ ...s, since: now, seen: now, busy: null, sits: null });
/** Gone, or the connection broke: nothing is counted, and what was not finished did not happen. */
export const depart = (s: Student): Student => ({ ...s, since: null, busy: null, sits: null });

/** Time goes on: what was being done is finished, and a class that started without them is an absence. */
export function pass(s: Student, c: Semester, now: number): Student {
  if (s.since == null || now <= s.seen) return s;
  for (;;) {
    const n = nextSlot(s, c), since: number = s.since!;
    // nobody is absent from a class that had started before they came in
    const last = c.hours.at(-1)!, end = !n ? Infinity : s.sits != null ? s.sits + LIFE.sitMost : nextAt(last + LIFE.late, s.seen);
    const free = s.busy?.until ?? Infinity, t = Math.min(end, free);
    if (t > now) return { ...s, seen: now };
    if (free <= end) s = finish({ ...s, seen: t });
    else if (s.sits != null) s = miss({ ...s, seen: t }, c);
    else {
      // the evening: the last session is over
      const here = since <= end - LIFE.late - last + c.hours[0];
      s = here && s.today < LIFE.daily ? miss({ ...s, seen: t }, c) : { ...s, seen: t };
      s.today = 0;
    }
  }
}
function finish(s: Student): Student {
  const { deed, field, until } = s.busy!, d = DEEDS[deed], t: Student = { ...s, busy: null, energy: clamp(s.energy + d.energy), money: Math.max(0, s.money + d.money) };
  if (field) t.knowledge = { ...s.knowledge, [field]: clamp(s.knowledge[field] + (STUDY[deed] ?? 0)) };
  t.respect += RESPECT[deed] ?? 0;
  if (MEALS.includes(deed)) t.meals++;
  if (deed == 'sleep') {
    const began = nightly(until - d.minutes), full = began >= LIFE.night.from && began <= LIFE.night.to;
    t.energy = Math.max(t.energy, full ? LIFE.energy : LIFE.night.short);
    if (began >= LIFE.night.from) { t.meals = 0; t.napped = false; } else t.napped = true;
  }
  return t;
}
/** After midnight the hours go on, 24, 25, as long as it is the same night. */
const nightly = (now: number) => { const h = hourOf(now); return h + DAY < LIFE.night.until ? h + DAY : h; };

/** Starts something. field: for studying. */
export function act(s: Student, c: Semester, deed: Deed, now: number, field?: Field): Outcome {
  s = pass(s, c, now);
  if (s.since == null) return 'Say that you are in today first.';
  if (s.sits != null) return 'You are in class.';
  if (s.busy) return 'One thing at a time.';
  const d = DEEDS[deed], studies = deed in STUDY;
  if (studies && !field) return 'What do you want to study?';
  if (d.energy < 0 && s.energy < -d.energy) return 'You are too tired. Eat or sleep first.';
  if (MEALS.includes(deed)) {
    if (s.meals >= LIFE.meals) return 'You are full until tomorrow.';
    // the university restaurant feeds everybody: no money is never a dead end
    if (deed != 'restaurant' && s.money < -d.money) return `You need ${-d.money} DA.`;
  }
  if (deed == 'sleep' && nightly(now) < LIFE.night.from && s.napped) return 'You had a nap already. The night comes soon.';
  return { ...s, busy: { deed, until: now + d.minutes, ...(studies && { field }) } };
}

/** Sits down for the next class or exam. */
export function sit(s: Student, c: Semester, now: number): Outcome {
  s = pass(s, c, now);
  const n = nextSlot(s, c);
  if (s.since == null) return 'Say that you are in today first.';
  if (!n) return 'No class now. The next semester has not started.';
  if (s.sits != null) return 'You sit already.';
  if (s.busy) return 'Finish what you are doing first.';
  if (sessionAt(c, now) == null) return 'No session now. The door opens half an hour before the next one.';
  return { ...s, sits: now };
}
const share = ([r, n]: Score) => (n > 0 ? Math.max(0, Math.min(1, r / n)) : 0);
/** The class or exam is over. scores: for a class its module, for an exam every module. The server counted the right answers. */
export function endSlot(s: Student, c: Semester, now: number, scores: Record<string, Score>): Outcome {
  s = pass(s, c, now);
  const n = nextSlot(s, c);
  if (!n || s.sits == null) return 'You are not in class.';
  const t: Student = { ...s, slot: s.slot + 1, today: s.today + 1, sits: null };
  if (n.kind == 'class') {
    const m = c.modules.find(x => x.id == n.module)!, [r, of] = scores[m.id] ?? [0, 0], [r0, n0] = s.exercises[m.id] ?? [0, 0];
    return { ...t, energy: clamp(s.energy + LIFE.class.energy), exercises: { ...s.exercises, [m.id]: [r0 + Math.min(r, of), n0 + of] }, knowledge: { ...s.knowledge, [m.field]: clamp(s.knowledge[m.field] + LIFE.class.knowledge) } };
  }
  const again = n.kind == 'retake', bad = failed(s, c);
  t.energy = clamp(s.energy + LIFE.exam.energy);
  t.exam = { ...s.exam };
  // a lost module has no first exam. The retake is only for what failed, and the better result counts
  for (const m of c.modules) if (again ? bad.includes(m.id) : !s.lost.includes(m.id)) t.exam[m.id] = Math.max(s.exam[m.id] ?? 0, share(scores[m.id] ?? [0, 0]));
  return judge(t, c, again);
}
/** The administration takes one absence away, once in a semester and before the exam. */
export function excuse(s: Student, c: Semester): Outcome {
  if (!s.absences) return 'You have no absence.';
  if (s.excused) return 'Only once in a semester.';
  if (s.phase != 'on' || s.slot > c.slots.findIndex(x => x.kind == 'exam')) return 'It is too late for that.';
  return lose({ ...s, absences: s.absences - 1, excused: true }, c);
}
/** Help in an exam: answers taken away, and more seconds for a question. Never the answer itself. */
export const helpIn = (s: Student, f: Field) => ({ hints: Math.min(3, Math.floor(s.knowledge[f] / 8)), seconds: Math.min(10, Math.floor(s.knowledge[f] / 5)) });
