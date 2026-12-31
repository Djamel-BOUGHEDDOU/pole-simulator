import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { Context, FeedbackMsg, Kind, Status } from '@pole/shared';

/** Not in Git: it holds what players wrote. */
export const DATA = process.env.DATA_DIR || fileURLToPath(new URL('../../../../data', import.meta.url));

// Plain SQL on purpose, so it can move to PostgreSQL together with the accounts.
const TABLES = `
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('bug','feature','mode','feedback')),
  text TEXT NOT NULL,
  username TEXT NOT NULL,
  context TEXT NOT NULL,                      -- JSON: place, graphics level, frames, ping, device
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','discussing','approved','building','done','declined','duplicate')),
  priority INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3),
  feasible TEXT CHECK (feasible IN ('easy','medium','hard','no')),
  plan TEXT NOT NULL DEFAULT '',              -- what it would take, or why not
  duplicate_of INTEGER REFERENCES feedback(id),
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_status ON feedback(status, priority DESC, id);
CREATE TABLE IF NOT EXISTS feedback_history (
  id INTEGER PRIMARY KEY,
  feedback_id INTEGER NOT NULL REFERENCES feedback(id),
  at TEXT NOT NULL,
  who TEXT NOT NULL CHECK (who IN ('owner','agent')),
  change TEXT NOT NULL
);`;

export interface Entry { id: number; created_at: string; kind: Kind; text: string; username: string; context: Context; status: Status; priority: number; feasible: Feasible | null; plan: string; duplicate_of: number | null; updated_at: string; same: number }
export const FEASIBLE = ['easy', 'medium', 'hard', 'no'] as const;
export type Feasible = (typeof FEASIBLE)[number];
export type Who = 'owner' | 'agent';
export interface Change { status?: Status; priority?: number; feasible?: Feasible; plan?: string; duplicate_of?: number }

/** What the coding agent may do without the owner: talk about it, and work on what is already approved. */
const AGENT: Partial<Record<Status, Status[]>> = { new: ['discussing', 'duplicate'], discussing: ['duplicate'], approved: ['building'], building: ['done', 'approved'] };

export function openStore(folder = DATA) {
  mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(folder + '/pole.db');
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 2000; PRAGMA foreign_keys = ON;' + TABLES);
  const now = () => new Date().toISOString();
  const read = (r: any): Entry => ({ ...r, context: JSON.parse(r.context) }); // any: a row
  const ALL = 'SELECT f.*, (SELECT COUNT(*) FROM feedback d WHERE d.duplicate_of = f.id) AS same FROM feedback f';
  const get = (id: number) => { const r = db.prepare(ALL + ' WHERE f.id = ?').get(id); return r ? read(r) : null; };
  return {
    add(m: FeedbackMsg) {
      const t = now();
      return Number(db.prepare('INSERT INTO feedback (created_at, kind, text, username, context, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(t, m.kind, m.text, m.name, JSON.stringify(m.context), t).lastInsertRowid);
    },
    get,
    list: (status?: Status) => (status ? db.prepare(ALL + ' WHERE f.status = ? ORDER BY f.priority DESC, f.id DESC LIMIT 500').all(status) : db.prepare(ALL + ' ORDER BY f.priority DESC, f.id DESC LIMIT 500').all()).map(read),
    /** Asked for by status, so that a flood of new entries cannot push these out. */
    kept: () => db.prepare(ALL + " WHERE f.status IN ('discussing', 'approved', 'building', 'done') ORDER BY f.priority DESC, f.id DESC LIMIT 500").all().map(read),
    history: (id: number) => db.prepare('SELECT at, who, change FROM feedback_history WHERE feedback_id = ? ORDER BY id').all(id) as { at: string; who: Who; change: string }[],
    /** Returns what is wrong, or null when it is saved. */
    change(id: number, c: Change, who: Who, allowed = false): string | null { // allowed: the owner told the agent to decide this one. The history says so
      const e = get(id);
      if (!e) return `There is no entry ${id}.`;
      if (c.status && c.status != e.status && who == 'agent' && !allowed && !AGENT[e.status]?.includes(c.status)) return `Only the owner can move it from ${e.status} to ${c.status}.`;
      if (who == 'agent' && !allowed && c.priority != null) return 'Only the owner sets the priority.';
      if (c.status == 'duplicate' && (!c.duplicate_of || c.duplicate_of == id || !get(c.duplicate_of))) return 'A duplicate needs the number of the first entry.';
      const n: Change = { status: c.status ?? e.status, priority: c.priority ?? e.priority, feasible: c.feasible ?? e.feasible ?? undefined, plan: c.plan ?? e.plan, duplicate_of: c.status && c.status != 'duplicate' ? undefined : c.duplicate_of ?? e.duplicate_of ?? undefined };
      const said = (['status', 'priority', 'feasible', 'plan'] as const).filter(k => (n[k] ?? null) !== (e[k] ?? null)).map(k => k == 'plan' ? 'plan written' : `${k}: ${e[k] ?? 'none'} -> ${n[k]}`);
      if (!said.length) return null;
      db.exec('BEGIN');
      try {
        db.prepare('UPDATE feedback SET status = ?, priority = ?, feasible = ?, plan = ?, duplicate_of = ?, updated_at = ? WHERE id = ?').run(n.status!, n.priority!, n.feasible ?? null, n.plan!, n.duplicate_of ?? null, now(), id);
        db.prepare('INSERT INTO feedback_history (feedback_id, at, who, change) VALUES (?, ?, ?, ?)').run(id, now(), who, said.join(', ') + (allowed ? ' (allowed by the owner)' : ''));
        db.exec('COMMIT');
      } catch (x) { db.exec('ROLLBACK'); return (x as Error).message; }
      return null;
    },
    close() { db.close(); },
  };
}
/** What a contributor sees: what was read and kept, nothing new or refused. Never who wrote it. The phone and the place only for a bug, because they help to repair it. */
export function requests(store: Store) {
  return store.kept().map(e => ({
    id: e.id, kind: e.kind, text: e.text, status: e.status, priority: e.priority, feasible: e.feasible, plan: e.plan, asked: e.same + 1, day: e.created_at.slice(0, 10),
    ...(e.kind == 'bug' ? { bug: { device: e.context.device, level: e.context.level, x: e.context.x, z: e.context.z } } : {}),
  }));
}
export type Store = ReturnType<typeof openStore>;
