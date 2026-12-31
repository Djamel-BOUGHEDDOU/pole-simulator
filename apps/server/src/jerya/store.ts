import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { FEED_PAGE, SMALL_WAY, SPORTS, TITLE_MAX, cleanLine, cleanName, farText, paceUnit, sportClock, sportPace, thinWay, tooLittle, topSpeed, type Activity, type ActivityMore, type RaceNote, type RunComment, type RunResult, type RunTotals } from '@pole/shared';
import { DATA } from '../feedback/store.ts';

/** Kept in all. Of the older ones only the sums of their author stay. */
export const KEPT = 2000;
/** For one author, in one day. */
export const UPLOADS_A_DAY = 20, COMMENTS_A_DAY = 60;
const MOST_COMMENTS = 200;
const DAY = 864e5, WEEK = 7 * DAY;

/** An author is this hash of a random key made on their phone. It never leaves the server, and no name, address or account hangs on it. */
export const authorOf = (key: string) => createHash('sha256').update('jerya ' + key).digest('base64url');

// Plain SQL like the feedback, in the same file. Every value is bound, never written into the text.
const TABLES = `
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,       -- never used twice, so a late bravo cannot land on another one
  at INTEGER NOT NULL,                        -- ms
  author TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  sport TEXT NOT NULL CHECK (sport IN ('run','ride')),
  seconds REAL NOT NULL, metres INTEGER NOT NULL, climb INTEGER NOT NULL, -- seconds of play, everywhere in here
  splits TEXT NOT NULL, step INTEGER NOT NULL, half REAL, km REAL,
  way TEXT NOT NULL, small TEXT NOT NULL,     -- JSON: lines of x, z
  party TEXT,                                 -- the same for everybody who ran together
  race TEXT                                   -- JSON: course, place, of
);
CREATE INDEX IF NOT EXISTS activities_author ON activities(author, id DESC);
CREATE INDEX IF NOT EXISTS activities_party ON activities(party) WHERE party IS NOT NULL;
CREATE TABLE IF NOT EXISTS bravos (
  activity INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  author TEXT NOT NULL, name TEXT NOT NULL,
  PRIMARY KEY (activity, author)
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  at INTEGER NOT NULL, author TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS comments_activity ON comments(activity, id DESC);
CREATE TABLE IF NOT EXISTS jerya_reports (    -- the hash only so that nobody counts twice. Never shown, also not to the owner
  what TEXT NOT NULL CHECK (what IN ('activity','comment')), target INTEGER NOT NULL, author TEXT NOT NULL,
  PRIMARY KEY (what, target, author)
);
CREATE TABLE IF NOT EXISTS jerya_day (        -- counts of today: deleting gives nothing back
  author TEXT NOT NULL, day INTEGER NOT NULL, uploads INTEGER NOT NULL DEFAULT 0, comments INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (author, day)
);
CREATE TABLE IF NOT EXISTS jerya_past (       -- sums of activities that were too old to keep
  author TEXT PRIMARY KEY, n INTEGER NOT NULL, metres INTEGER NOT NULL, seconds REAL NOT NULL, climb INTEGER NOT NULL, longest INTEGER NOT NULL, half REAL, km REAL
);`;

export type What = 'activity' | 'comment';
export interface Upload { author: string; name: string; title: string; result: RunResult; /** the same text for everybody who ran together */ party?: string | null; race?: RaceNote | null }
export type Saved = { id: number } | { wrong: string };
/** For the owner. reports: how many people, never who. */
export interface Row { what: What; id: number; at: number; by: string; text: string; /** of an activity, as the players see them */ numbers: string; reports: number; activity: number }

type Raw = any; // a row of the database

export function openActivities(folder = DATA, now: () => number = Date.now, kept = KEPT) {
  mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(folder + '/pole.db');
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 2000; PRAGMA foreign_keys = ON;' + TABLES);
  const together = <T>(f: () => T): T => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const ago = (at: number) => Math.max(0, Math.round((now() - at) / 1000));

  /** False when those of today are used up. */
  function spend(author: string, what: 'uploads' | 'comments', most: number): boolean {
    const day = Math.floor(now() / DAY);
    db.prepare('DELETE FROM jerya_day WHERE day < ?').run(day);
    db.prepare('INSERT OR IGNORE INTO jerya_day (author, day) VALUES (?, ?)').run(author, day);
    const sql = what == 'uploads' ? 'UPDATE jerya_day SET uploads = uploads + 1 WHERE author = ? AND day = ? AND uploads < ?' : 'UPDATE jerya_day SET comments = comments + 1 WHERE author = ? AND day = ? AND comments < ?';
    return Number(db.prepare(sql).run(author, day, most).changes) == 1;
  }

  function prune(): void {
    const old = db.prepare('SELECT id FROM activities ORDER BY id DESC LIMIT -1 OFFSET ?').all(kept) as { id: number }[];
    for (const { id } of old) {
      db.prepare(`INSERT INTO jerya_past (author, n, metres, seconds, climb, longest, half, km) SELECT author, 1, metres, seconds, climb, metres, half, km FROM activities WHERE id = ?
        ON CONFLICT(author) DO UPDATE SET n = n + 1, metres = metres + excluded.metres, seconds = seconds + excluded.seconds, climb = climb + excluded.climb, longest = max(longest, excluded.longest),
        half = min(ifnull(half, excluded.half), ifnull(excluded.half, half)), km = min(ifnull(km, excluded.km), ifnull(excluded.km, km))`).run(id);
      erase('activity', id);
    }
  }

  function erase(what: What, id: number): boolean {
    if (what == 'activity') db.prepare("DELETE FROM jerya_reports WHERE what = 'comment' AND target IN (SELECT id FROM comments WHERE activity = ?)").run(id);
    db.prepare('DELETE FROM jerya_reports WHERE what = ? AND target = ?').run(what, id);
    return Number(db.prepare(what == 'activity' ? 'DELETE FROM activities WHERE id = ?' : 'DELETE FROM comments WHERE id = ?').run(id).changes) == 1;
  }

  function add(u: Upload, quick = false): Saved {
    const r = u.result, few = tooLittle(r, quick);
    if (few) return { wrong: few };
    // measured by the server, so this only catches our own mistakes
    if (!SPORTS.includes(r.sport) || ![r.s, r.m, r.up].every(Number.isFinite) || r.m / r.s > topSpeed(r.sport)) return { wrong: 'This cannot be right, so it was not saved.' };
    return together(() => {
      if (!spend(u.author, 'uploads', UPLOADS_A_DAY)) return { wrong: `${UPLOADS_A_DAY} uploads a day are the most. Come back tomorrow.` };
      const id = Number(db.prepare('INSERT INTO activities (at, author, name, title, sport, seconds, metres, climb, splits, step, half, km, way, small, party, race) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        now(), u.author, cleanName(u.name), cleanLine(u.title, TITLE_MAX) ?? (r.sport == 'run' ? 'Run on the campus' : 'Ride on the campus'), r.sport, r.s, r.m, r.up, JSON.stringify(r.splits), r.step, r.half, r.km,
        JSON.stringify(r.lines), JSON.stringify(thinWay(r.lines, SMALL_WAY)), u.party ?? null, u.race ? JSON.stringify({ course: u.race.course, place: u.race.place, of: u.race.of }) : null).lastInsertRowid);
      prune();
      return { id };
    });
  }

  const COLUMNS = `a.*, (SELECT COUNT(*) FROM bravos b WHERE b.activity = a.id) AS bravos, (SELECT COUNT(*) FROM comments c WHERE c.activity = a.id) AS comments, EXISTS (SELECT 1 FROM bravos b WHERE b.activity = a.id AND b.author = ?) AS liked`;
  /** Whoever reported something does not have to see it again. */
  const SEEN = "NOT EXISTS (SELECT 1 FROM jerya_reports r WHERE r.what = 'activity' AND r.target = a.id AND r.author = ?)";
  const show = (a: Raw, me: string, way: string): Activity => ({
    id: a.id, ago: ago(a.at), by: a.name, title: a.title, sport: a.sport, s: a.seconds, m: a.metres, up: a.climb, way: JSON.parse(way), race: a.race ? JSON.parse(a.race) : null,
    with: a.party ? (db.prepare('SELECT DISTINCT name FROM activities WHERE party = ? AND author != ? ORDER BY id LIMIT 12').all(a.party, a.author) as Raw[]).map(o => o.name) : [],
    bravos: a.bravos, comments: a.comments, mine: a.author == me, liked: !!a.liked,
  });
  const exists = (id: number) => !!db.prepare('SELECT 1 FROM activities WHERE id = ?').get(id);

  return {
    add: (u: Upload): Saved => add(u),
    /**
     * For the races: a finished race, once the runner asks to upload it. `author`: what `athlete` of the runner says in the room, never a key.
     * `result`: from `trackResult()` of a track measured on the server. The same limits as for a run, but a short course may be quick.
     */
    fromRace: (u: Upload & { race: RaceNote }): Saved => {
      const { course, place, of } = u.race, name = cleanLine(course, TITLE_MAX);
      if (!name || !Number.isInteger(place) || !Number.isInteger(of) || place < 1 || place > of) return { wrong: 'This race has no result.' };
      return add({ ...u, race: { course: name, place, of } }, true);
    },
    /** The newest first. before: the last number of the page above. me: a hash, or '' for somebody unknown. */
    feed: (me: string, before = 0, mine = false): Activity[] => (mine
      ? db.prepare(`SELECT ${COLUMNS} FROM activities a WHERE a.author = ? AND (? = 0 OR a.id < ?) ORDER BY a.id DESC LIMIT ?`).all(me, me, before, before, FEED_PAGE)
      : db.prepare(`SELECT ${COLUMNS} FROM activities a WHERE ${SEEN} AND (? = 0 OR a.id < ?) ORDER BY a.id DESC LIMIT ?`).all(me, me, before, before, FEED_PAGE)).map((a: Raw) => show(a, me, a.small)),
    get(id: number, me: string): ActivityMore | null {
      const a = db.prepare(`SELECT ${COLUMNS} FROM activities a WHERE a.id = ?`).get(me, id) as Raw;
      return a ? { ...show(a, me, a.way), splits: JSON.parse(a.splits), step: a.step, half: a.half, km: a.km, fans: (db.prepare('SELECT name FROM bravos WHERE activity = ? ORDER BY rowid DESC LIMIT 3').all(id) as Raw[]).map(f => f.name) } : null;
    },
    comments: (id: number, me: string, before = 0): RunComment[] => (db.prepare("SELECT * FROM comments c WHERE activity = ? AND (? = 0 OR id < ?) AND NOT EXISTS (SELECT 1 FROM jerya_reports r WHERE r.what = 'comment' AND r.target = c.id AND r.author = ?) ORDER BY id DESC LIMIT ?").all(id, before, before, me, FEED_PAGE) as Raw[])
      .map(c => ({ id: c.id, ago: ago(c.at), by: c.name, text: c.text, mine: c.author == me })),
    bravo(id: number, author: string, name: string, on: boolean): string | null {
      const a = db.prepare('SELECT author FROM activities WHERE id = ?').get(id) as Raw;
      if (!a) return 'This activity is gone.';
      if (a.author == author) return 'A bravo comes from the others.';
      if (on) db.prepare('INSERT OR IGNORE INTO bravos (activity, author, name) VALUES (?, ?, ?)').run(id, author, cleanName(name)); else db.prepare('DELETE FROM bravos WHERE activity = ? AND author = ?').run(id, author);
      return null;
    },
    /** text: already cleaned. */
    comment(id: number, author: string, name: string, text: string): Saved {
      if (!exists(id)) return { wrong: 'This activity is gone.' };
      if ((db.prepare('SELECT COUNT(*) AS n FROM comments WHERE activity = ?').get(id) as Raw).n >= MOST_COMMENTS) return { wrong: 'There are enough comments here.' };
      return together(() => spend(author, 'comments', COMMENTS_A_DAY) ? { id: Number(db.prepare('INSERT INTO comments (activity, at, author, name, text) VALUES (?, ?, ?, ?, ?)').run(id, now(), author, cleanName(name), text).lastInsertRowid) } : { wrong: `${COMMENTS_A_DAY} comments a day are the most. Come back tomorrow.` });
    },
    totals(me: string): RunTotals {
      const sum = (since: number) => db.prepare('SELECT COUNT(*) AS n, ifnull(SUM(metres), 0) AS m, ifnull(SUM(seconds), 0) AS s FROM activities WHERE author = ? AND at > ?').get(me, since) as Raw;
      const best = db.prepare('SELECT ifnull(MAX(metres), 0) AS longest, MIN(half) AS half, MIN(km) AS km, ifnull(SUM(climb), 0) AS up FROM activities WHERE author = ?').get(me) as Raw, w = sum(now() - WEEK), a = sum(0);
      const p = db.prepare('SELECT * FROM jerya_past WHERE author = ?').get(me) as Raw, low = (x: number | null, y?: number | null) => x == null ? y ?? null : y == null ? x : Math.min(x, y);
      return { week: { n: w.n, m: w.m, s: w.s }, all: { n: a.n + (p?.n ?? 0), m: a.m + (p?.metres ?? 0), s: a.s + (p?.seconds ?? 0) }, longest: Math.max(best.longest, p?.longest ?? 0), half: low(best.half, p?.half), km: low(best.km, p?.km), up: best.up + (p?.climb ?? 0) };
    },
    /** Only what this author wrote. */
    remove(what: What, id: number, author: string): boolean {
      const own = db.prepare(what == 'activity' ? 'SELECT 1 FROM activities WHERE id = ? AND author = ?' : 'SELECT 1 FROM comments WHERE id = ? AND author = ?').get(id, author);
      return !!own && together(() => erase(what, id));
    },
    report(what: What, id: number, author: string): boolean {
      const r = db.prepare(what == 'activity' ? 'SELECT author FROM activities WHERE id = ?' : 'SELECT author FROM comments WHERE id = ?').get(id) as Raw;
      if (!r || r.author == author) return false;
      db.prepare('INSERT OR IGNORE INTO jerya_reports (what, target, author) VALUES (?, ?, ?)').run(what, id, author);
      return true;
    },
    /** For the owner: what was reported first, then the newest. */
    review(): Row[] {
      const all = `SELECT 'activity' AS what, a.id, a.at, a.name AS by, a.title AS text, a.id AS activity, a.sport, a.metres, a.seconds, (SELECT COUNT(*) FROM jerya_reports r WHERE r.what = 'activity' AND r.target = a.id) AS reports FROM activities a
        UNION ALL SELECT 'comment', c.id, c.at, c.name, c.text, c.activity, NULL, NULL, NULL, (SELECT COUNT(*) FROM jerya_reports r WHERE r.what = 'comment' AND r.target = c.id) FROM comments c`;
      return (db.prepare(`SELECT * FROM (${all}) ORDER BY reports DESC, at DESC LIMIT 200`).all() as Raw[]).map(({ sport, metres, seconds, ...r }) => ({ ...r, numbers: sport ? `${farText(metres)}, ${sportClock(seconds)}, ${sportPace(sport, metres, seconds)} ${paceUnit(sport)}` : '' }) as Row);
    },
    /** By the owner. keep: it is fine, forget the reports. */
    judge(what: What, id: number, keep: boolean): boolean {
      if (keep) return Number(db.prepare('DELETE FROM jerya_reports WHERE what = ? AND target = ?').run(what, id).changes) > 0;
      return together(() => erase(what, id));
    },
    close() { db.close(); },
  };
}
export type Activities = ReturnType<typeof openActivities>;
