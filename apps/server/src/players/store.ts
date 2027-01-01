import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { SAVE_SLOTS, type ArenaBoard, type BoutResult, type SaveSlot, type ScoreLine } from '@pole/shared';
import { DATA } from '../feedback/store.ts';
import { STUDY_TABLES, giveStudent } from '../study/store.ts';

// No email, no real name, no picture: an account is a fingerprint of the number Google gives, which means nothing anywhere else.
// Without an account a player is a fingerprint of the random key of their phone.
const TABLES = `
CREATE TABLE IF NOT EXISTS account (id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS account_session (token TEXT PRIMARY KEY, account TEXT NOT NULL, day TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS account_session_of ON account_session(account);
CREATE TABLE IF NOT EXISTS account_save (account TEXT NOT NULL, slot TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (account, slot));
CREATE TABLE IF NOT EXISTS arena_score (
  player TEXT NOT NULL, week TEXT NOT NULL, name TEXT NOT NULL,
  wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, draws INTEGER NOT NULL DEFAULT 0, kos INTEGER NOT NULL DEFAULT 0, outs INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player, week)
);
CREATE INDEX IF NOT EXISTS arena_score_week ON arena_score(week, wins DESC);
CREATE TABLE IF NOT EXISTS kd (player TEXT PRIMARY KEY, kills INTEGER NOT NULL DEFAULT 0, deaths INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS arena_met (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, who));`;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
/** The campus is one hour ahead of UTC all year. */
const local = (ms: number) => new Date(ms + 3600e3);
export const dayOf = (ms: number) => local(ms).toISOString().slice(0, 10);
/** A week has the date of its Sunday. */
export const weekOf = (ms: number) => dayOf(ms - local(ms).getUTCDay() * 864e5);
/** The same people may fight this often a day before it stops counting. */
export const SAME = 3;
/** A phone that was not used for so many days has to sign in again. */
const SESSION_DAYS = 400;
export const BOARD = 10, SAVE_MOST = 64000;

/** The phone of somebody without an account. */
export const phoneKey = (device: string) => 'd' + sha('phone ' + device).slice(0, 32);
export const googleKey = (sub: string) => 'g' + sha('google ' + sub).slice(0, 32);

export function openPlayers(folder = DATA, now: () => number = Date.now) {
  mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(folder + '/pole.db');
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 2000;' + TABLES + STUDY_TABLES);
  const all = (f: () => void) => { db.exec('BEGIN IMMEDIATE'); try { f(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const SUM = 'SUM(wins) AS wins, SUM(losses) AS losses, SUM(draws) AS draws, SUM(kos) AS kos, SUM(outs) AS outs';
  const line = (r: any): ScoreLine => [r.wins ?? 0, r.losses ?? 0, r.draws ?? 0, r.kos ?? 0, r.outs ?? 0]; // any: a row
  const ORDER = 'wins DESC, kos - outs DESC, kos DESC, losses, player';
  return {
    /** Every fighter of one fight. False: the same people met too often today, or somebody fought against themselves. */
    fought(results: (BoutResult & { player: string })[]): boolean {
      const who = results.map(r => r.player).sort(), key = who.join(' '), day = dayOf(now()), week = weekOf(now());
      if (new Set(who).size < who.length) return false;
      const met = Number((db.prepare('SELECT n FROM arena_met WHERE day = ? AND who = ?').get(day, key) as any)?.n ?? 0);
      if (met >= SAME) return false;
      all(() => {
        db.prepare('DELETE FROM arena_met WHERE day < ?').run(day);
        db.prepare('INSERT INTO arena_met (day, who, n) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1').run(day, key);
        for (const r of results) db.prepare(`INSERT INTO arena_score (player, week, name, wins, losses, draws, kos, outs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT DO UPDATE SET name = excluded.name, wins = wins + excluded.wins, losses = losses + excluded.losses, draws = draws + excluded.draws, kos = kos + excluded.kos, outs = outs + excluded.outs`)
          .run(r.player, week, r.name, +(r.won == 1), +(r.won == 0), +(r.won == 0.5), r.kos, r.outs);
      });
      return true;
    },
    /** One player knocked another out, anywhere. Returns what both did so far. */
    knocked(by: string, out: string): { by: [number, number]; out: [number, number] } {
      const add = db.prepare('INSERT INTO kd (player, kills, deaths) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET kills = kills + excluded.kills, deaths = deaths + excluded.deaths');
      const of = (p: string): [number, number] => { const r = db.prepare('SELECT kills, deaths FROM kd WHERE player = ?').get(p) as any; return [r.kills, r.deaths]; }; // any: a row
      all(() => { add.run(by, 1, 0); add.run(out, 0, 1); });
      return { by: of(by), out: of(out) };
    },
    board(player?: string): ArenaBoard {
      const week = weekOf(now()), rows = db.prepare(`SELECT * FROM arena_score WHERE week = ? ORDER BY ${ORDER}`).all(week) as any[], at = player ? rows.findIndex(r => r.player == player) : -1;
      const ever = player ? db.prepare(`SELECT ${SUM} FROM arena_score WHERE player = ?`).get(player) : null;
      return { top: rows.slice(0, BOARD).map(r => [r.name, ...line(r)]), me: player ? { place: at + 1, week: line(rows[at] ?? {}), ever: line(ever) } : null };
    },
    /** Signs in, and gives what this phone did so far to the account. Returns the secret of this phone. */
    signIn(account: string, device?: string): string {
      const token = randomBytes(24).toString('base64url'), phone = device && phoneKey(device);
      all(() => {
        db.prepare('INSERT INTO account (id, created_at) VALUES (?, ?) ON CONFLICT DO NOTHING').run(account, dayOf(now()));
        db.prepare('DELETE FROM account_session WHERE day < ?').run(dayOf(now() - SESSION_DAYS * 864e5));
        db.prepare('INSERT INTO account_session (token, account, day) VALUES (?, ?, ?)').run(sha(token), account, dayOf(now()));
        if (!phone) return;
        db.prepare(`INSERT INTO arena_score (player, week, name, wins, losses, draws, kos, outs) SELECT ?, week, name, wins, losses, draws, kos, outs FROM arena_score WHERE player = ?
          ON CONFLICT DO UPDATE SET name = excluded.name, wins = wins + excluded.wins, losses = losses + excluded.losses, draws = draws + excluded.draws, kos = kos + excluded.kos, outs = outs + excluded.outs`).run(account, phone);
        db.prepare('DELETE FROM arena_score WHERE player = ?').run(phone);
        db.prepare('INSERT INTO kd (player, kills, deaths) SELECT ?, kills, deaths FROM kd WHERE player = ? ON CONFLICT DO UPDATE SET kills = kills + excluded.kills, deaths = deaths + excluded.deaths').run(account, phone);
        db.prepare('DELETE FROM kd WHERE player = ?').run(phone);
        giveStudent(db, phone, account);
      });
      return token;
    },
    /** Whose secret this is, null for nobody. */
    who(token: string | undefined): string | null {
      if (!token) return null;
      const r = db.prepare('SELECT account, day FROM account_session WHERE token = ?').get(sha(token)) as any, today = dayOf(now());
      if (r && r.day != today) db.prepare('UPDATE account_session SET day = ? WHERE token = ?').run(today, sha(token));
      return r?.account ?? null;
    },
    signOut(token: string) { db.prepare('DELETE FROM account_session WHERE token = ?').run(sha(token)); },
    save(account: string, slot: SaveSlot): { rev: number; data: unknown; at: string } | null {
      const r = db.prepare('SELECT rev, data, at FROM account_save WHERE account = ? AND slot = ?').get(account, slot) as any;
      return r ? { rev: r.rev, data: JSON.parse(r.data), at: r.at } : null;
    },
    /** rev: what the phone knew. Returns the new number, or null when another phone saved in between. */
    keep(account: string, slot: SaveSlot, rev: number, data: unknown): number | null {
      const old = Number((db.prepare('SELECT rev FROM account_save WHERE account = ? AND slot = ?').get(account, slot) as any)?.rev ?? 0);
      if (old != rev) return null;
      db.prepare('INSERT INTO account_save (account, slot, rev, data, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET rev = excluded.rev, data = excluded.data, at = excluded.at').run(account, slot, rev + 1, JSON.stringify(data), new Date(now()).toISOString());
      return rev + 1;
    },
    /** Everything about this account, for good. */
    erase(account: string) { all(() => { for (const [t, c] of [['account_save', 'account'], ['account_session', 'account'], ['arena_score', 'player'], ['kd', 'player'], ['student', 'player'], ['diploma', 'player'], ['account', 'id']]) db.prepare(`DELETE FROM ${t} WHERE ${c} = ?`).run(account); }); },
    close() { db.close(); },
  };
}
export type Players = ReturnType<typeof openPlayers>;
export const isSlot = (s: unknown): s is SaveSlot => SAVE_SLOTS.includes(s as SaveSlot);
