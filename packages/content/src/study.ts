/**
 * The semesters of the Simulator: modules and timetable. The lessons are in lessons/, which only the server reads.
 * Module names and coefficients of ENSIA: its public programme, https://www.ensia.edu.dz/program/, read on 1 January 2027.
 * A semester here has some of its modules, not all: the timetable and the lessons are ours, not those of the school.
 */
type Field = 'ai' | 'math' | 'cyber' | 'nano' | 'auto';
interface Semester { id: string; school: Field; year: number; semester: number; modules: { id: string; name: string; field: Field; coef: number }[]; slots: { kind: 'class' | 'exam'; module?: string; room: string }[]; hours: number[] }

/** Where classes are: the door of the building, and a part of its inside, from the middle of the room. Names as on the signs. */
export const STUDY_ROOMS: Record<string, { door: string; name: string; x: [number, number]; z: [number, number] }> = {
  td: { door: 'ai', name: 'TD classroom', x: [11, 35], z: [-2, 12] },
  lab: { door: 'ai', name: 'Computer lab', x: [-35, -11], z: [-16, -2] },
};
/** What can be done inside which building, by the key of its door. A residence lets in only who may live there. */
const BED = ['sleep'], TABLE = ['restaurant'];
export const STUDY_PLACES: Record<string, string[]> = { lib: ['study'], resto: ['restaurant', 'job'], r0: TABLE, r1: TABLE, r2: TABLE, r3: TABLE, r4: TABLE, dorm: BED, d0: BED, d1: BED, d2: BED, d3: BED, d4: BED };
const HOURS = [9, 11, 14, 16, 18].map(h => h * 60);
export const SEMESTERS: Semester[] = [
  {
    id: 'ensia-y1-s1', school: 'ai', year: 1, semester: 1, hours: HOURS,
    modules: [{ id: 'maths', name: 'Foundational Mathematics', field: 'math', coef: 4 }, { id: 'dsa1', name: 'Data Structures and Algorithms 1', field: 'ai', coef: 3 }],
    slots: [{ kind: 'class', module: 'maths', room: 'td' }, { kind: 'class', module: 'dsa1', room: 'lab' }, { kind: 'class', module: 'maths', room: 'td' }, { kind: 'exam', room: 'td' }],
  },
];

export const STUDY_WORDS = {
  arcade: 'Arcade', arcadeWhy: 'Walk, chat, race, fight in the arena', sim: 'Simulator', simWhy: 'The student life, from year 1 to the diploma', alone: 'Play alone', note: 'You start in the first year. For now only ENSIA has lessons.',
  welcome: 'Your first year', intro: ['⚡ Energy goes down in class', '🎓 Exercises and the exam make your mark: 10 of 20 passes', '📚 Study at the Library, eat and work at the restaurant, sleep in your residence', '🪑 Follow the orange arrows to the room, sit on a free seat, and the class begins'], start: 'To class!',
  next: 'Next', open: 'Open now: sit down', far: 'Open now: go to ENSIA', way: 'Follow the orange line to ENSIA', arrows: '{room}: follow the orange arrows', left: '{m} m', door: 'Open the door', kinds: { class: 'Class', exam: 'Exam', retake: 'Retake' }, year: 'Year {y}, semester {s}', title: 'My studies', close: 'Close',
  soon: 'starts at {t}', idea: 'Lesson {i} of {n}', ask: 'Question {i} of {n}', right: 'Right!', wrong: 'Not this one.', late: 'Time is over.', hint: 'Remove a wrong answer ({n})', leave: 'Leave class', here: '{n} students in this class', alone1: 'You are alone in this class',
  done: 'Class over', examDone: 'Exam over', score: '{r} of {n} right', passed: 'Semester passed!', average: 'Average: {a} of 20', retake: 'One more chance: the retake, for {m}.', again: 'This semester starts again. You keep your knowledge.', missed: 'You missed a class. Absences: {n} of 2.',
  deeds: { study: '📚 Study {f}', restaurant: '🍽️ Eat, 10 DA', job: '🧽 Wash dishes, +60 DA', sleep: '😴 Sleep' } as Record<string, string>,
  doing: { study: '📚 Studying…', together: '📚 Studying together…', restaurant: '🍽️ Eating…', job: '🧽 Washing dishes…', sleep: '😴 Sleeping…' } as Record<string, string>, stay: 'Stay inside until it is done',
  first: 'This is a first version', ideas: '💬 Tell us what to change',
  absences: 'Absences', noAbsence: 'none', excuse: 'Ask the administration for an excuse', knowledge: 'Knowledge', marks: 'Passed', between: 'You finished everything that is written so far. The next semester is coming.', enroll: 'Start the next semester',
  keep: 'Keep your studies', keepWhy: 'Link an account, so a lost phone does not lose your years.', link: 'Continue with Google', later: 'Later, keep it on this phone', elsewhere: 'Your student is open on another phone.', moved: 'Your studies changed elsewhere. Open the game again.', none: 'This school has no lessons yet.',
  fields: { ai: 'AI', math: 'Mathematics', cyber: 'Cyber security', nano: 'Nanotechnology', auto: 'Autonomous systems' },
};
