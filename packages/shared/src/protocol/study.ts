import { isDeed, isField, type Deed, type Field, type Passed, type Score } from '../sim/study.ts';

/** 'st' from the phone, only in the Simulator. in: I study, at this school if I am new. */
export type StudyMsg = ['in', Field] | ['out'] | ['answer', number] | ['hint'] | ['do', Deed, Field?] | ['enroll'] | ['excuse'];
export interface StudyView {
  school: Field; year: number; semester: number; energy: number; money: number; respect: number; knowledge: Record<Field, number>;
  absences: number; excuse: boolean; passed: Passed[]; slot: number; names: Record<string, string>;
  /** hours: when it is given, minutes after midnight. */
  next: { kind: 'class' | 'exam' | 'retake'; name: string; room: string; hours: number[] } | null;
  /** What can be done in this building, and what is being done: left in seconds. */
  deeds: string[]; busy: { deed: Deed; left: number } | null;
  /** The fields of this semester, to study alone. */
  fields: Field[];
  /** The next semester is written and can start. */
  more: boolean;
}
/** What happens in class right now. left: seconds. gone: answers taken away. said: after the answer. */
export interface ClassView {
  kind: 'class' | 'exam' | 'retake'; name: string; step: 'wait' | 'idea' | 'ask' | 'said'; i: number; n: number; text: string; left: number; here: number;
  answers?: string[]; gone?: number[]; hints?: number; said?: { right: number; mine: number; why: string };
}
export interface ClassEnd { kind: 'class' | 'exam' | 'retake'; score: Score; passed?: Passed; retake?: string[]; again?: true }
/** 'st' to the phone. no: it did not work, and why. off: not studying here any more. */
export type StudyNews = { me?: StudyView; class?: ClassView | null; end?: ClassEnd; missed?: number; no?: string; off?: 'elsewhere' | 'moved' | 'none' };

export function parseStudy(m: unknown): StudyMsg | null {
  if (!Array.isArray(m) || m.length > 3) return null;
  const [what, a, b] = m;
  if (what == 'in') return isField(a) ? ['in', a] : null;
  if (what == 'answer') return Number.isInteger(a) && a >= 0 && a < 4 ? ['answer', a] : null;
  if (what == 'do') return isDeed(a) && (b == undefined || isField(b)) ? ['do', a, b] : null;
  return what == 'out' || what == 'hint' || what == 'enroll' || what == 'excuse' ? [what] : null;
}
