/**
 * The semesters of the Simulator: modules and timetable. The questions come later, and stay on the server.
 * Module names and coefficients of ENSIA: its public programme, https://www.ensia.edu.dz/program/, read on 1 January 2027.
 * A semester here has some of its modules, not all: the timetable and the lessons are ours, not those of the school.
 */
type Field = 'ai' | 'math' | 'cyber' | 'nano' | 'auto';
interface Semester { id: string; school: Field; year: number; semester: number; modules: { id: string; name: string; field: Field; coef: number }[]; slots: { kind: 'class' | 'exam'; module?: string; hour: number }[]; retake: number }

const AT = { morning: 9 * 60, afternoon: 14 * 60 };
export const SEMESTERS: Semester[] = [
  {
    id: 'ensia-y1-s1', school: 'ai', year: 1, semester: 1,
    modules: [{ id: 'maths', name: 'Foundational Mathematics', field: 'math', coef: 4 }, { id: 'dsa1', name: 'Data Structures and Algorithms 1', field: 'ai', coef: 3 }],
    slots: [
      { kind: 'class', module: 'maths', hour: AT.morning }, { kind: 'class', module: 'dsa1', hour: AT.afternoon },
      { kind: 'class', module: 'maths', hour: AT.morning }, { kind: 'exam', hour: AT.afternoon },
    ],
    retake: AT.morning,
  },
];
