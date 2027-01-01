import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { averageOf, depart, newStudent, type Semester, type Field, type Student } from '@pole/shared';
import { DATA } from '../feedback/store.ts';

// The students of the Simulator. Only the server writes here: no route takes marks, money or a diploma from a phone.
// rev: during an update two versions of the server run side by side. Who read an older copy does not write over a newer one.
export const STUDY_TABLES = `
CREATE TABLE IF NOT EXISTS student (player TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS diploma (player TEXT NOT NULL, school TEXT NOT NULL, average REAL NOT NULL, at TEXT NOT NULL, PRIMARY KEY (player, school));`;

export interface Diploma { school: Field; average: number; at: string }
export interface Kept { rev: number; student: Student }

/** Linking: the student of this phone goes to the account. An account that has one keeps it, and the other stays on the phone. */
export function giveStudent(db: DatabaseSync, phone: string, account: string) {
  const went = db.prepare('UPDATE OR IGNORE student SET player = ?, rev = rev + 1 WHERE player = ?').run(account, phone).changes;
  if (went) db.prepare('UPDATE OR IGNORE diploma SET player = ? WHERE player = ?').run(account, phone);
}

/** player: phoneKey or the account, see players/store.ts. */
export function openStudy(courses: Semester[], folder = DATA, now: () => number = Date.now) {
  mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(folder + '/pole.db');
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 2000;' + STUDY_TABLES);
  return {
    /** Starts at a school. Null when there is nothing to study there yet, or when this player studies already. */
    start(player: string, school: Field): Kept | null {
      const c = courses.find(x => x.school == school && x.year == 1 && x.semester == 1);
      if (!c) return null;
      const student = newStudent(c);
      return db.prepare('INSERT INTO student (player, rev, data, at) VALUES (?, 1, ?, ?) ON CONFLICT DO NOTHING').run(player, JSON.stringify(student), new Date(now()).toISOString()).changes ? { rev: 1, student } : null;
    },
    load(player: string): Kept | null {
      const r = db.prepare('SELECT rev, data FROM student WHERE player = ?').get(player) as { rev: number; data: string } | undefined;
      return r ? { rev: r.rev, student: JSON.parse(r.data) } : null;
    },
    /** Returns the new number, or null when somebody else wrote in between: load again. A graduate gets the diploma in the same step. */
    keep(player: string, rev: number, s: Student): number | null {
      db.exec('BEGIN IMMEDIATE');
      try {
        // whoever comes back says again that they are in: a restart of the server is never an absence
        const at = new Date(now()).toISOString(), ok = db.prepare('UPDATE student SET rev = rev + 1, data = ?, at = ? WHERE player = ? AND rev = ?').run(JSON.stringify(depart(s)), at, player, rev).changes;
        if (ok && s.phase == 'graduate') db.prepare('INSERT INTO diploma (player, school, average, at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING').run(player, s.school, averageOf(s, courses.filter(c => c.school == s.school)), at.slice(0, 10));
        db.exec('COMMIT');
        return ok ? rev + 1 : null;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    diplomas: (player: string) => db.prepare('SELECT school, average, at FROM diploma WHERE player = ? ORDER BY at, school').all(player).map(r => ({ ...r })) as unknown as Diploma[],
    close() { db.close(); },
  };
}
export type Study = ReturnType<typeof openStudy>;
