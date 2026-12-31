import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createRecords, type Best, type RaceSetup, type Records } from '@pole/shared';
import { DATA } from '../feedback/store.ts';

/** How many times are kept for each course, number of laps and way to move. */
const KEEP = 50;
// Plain SQL on purpose, like the feedback. One line for each name: usernames are all we know about players.
const TABLE = `
CREATE TABLE IF NOT EXISTS race_best (
  course TEXT NOT NULL,
  laps INTEGER NOT NULL,
  bike INTEGER NOT NULL CHECK (bike IN (0, 1)),
  name TEXT NOT NULL,
  seconds REAL NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (course, laps, bike, name)
);`;

/** The best times, read once and then answered from memory. A race never waits for the disk, and goes on without it. */
export function openRecords(folder = DATA, problem: (e: Error) => void = e => console.error('race times:', e.message)): Records & { close(): void } {
  let db: DatabaseSync | null = null, saved: (RaceSetup & Best)[] = [];
  try {
    mkdirSync(folder, { recursive: true });
    db = new DatabaseSync(folder + '/pole.db');
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 2000;' + TABLE);
    saved = db.prepare('SELECT course, laps, bike, name, seconds FROM race_best').all().map((r: any) => ({ ...r, bike: !!r.bike })); // any: a row
  } catch (e) { problem(e as Error); }
  const records = createRecords(KEEP, saved, (s, b) => {
    try {
      db?.prepare('INSERT INTO race_best (course, laps, bike, name, seconds, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET seconds = excluded.seconds, at = excluded.at WHERE excluded.seconds < seconds').run(s.course, s.laps, +s.bike, b.name, b.seconds, new Date().toISOString());
      db?.prepare('DELETE FROM race_best WHERE course = ? AND laps = ? AND bike = ? AND name NOT IN (SELECT name FROM race_best WHERE course = ? AND laps = ? AND bike = ? ORDER BY seconds LIMIT ?)').run(s.course, s.laps, +s.bike, s.course, s.laps, +s.bike, KEEP);
    } catch (e) { problem(e as Error); }
  });
  return { ...records, close() { db?.close(); db = null; } };
}
