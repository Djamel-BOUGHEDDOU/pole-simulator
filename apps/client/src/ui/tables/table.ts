import { GAMES, OFFERED, STOOLS, type TableGameId, type TableHere, type TableMsg, type TablesNews } from '@pole/shared';
import type { Board } from './board.ts';
import * as all from './boards.ts';
import './table.css';

const BOARDS: Partial<Record<TableGameId, Board>> = all, CHOICE = OFFERED.filter(g => BOARDS[g]);
/** Seconds to look at the last move before the list of places covers a part of the board. */
const LOOK = 3;
interface Actor { x: number; z: number; ry: number; act?: number }
export interface TableHooks {
  send(m: TableMsg): void;
  actor(id: number): Actor | undefined;
  /** The table in reach, when I am free to sit down. -1: none. */
  near(): number;
  /** My stool at this table, also when it changes. null: I got up. */
  seated(at: { table: number; stool: number } | null): void;
  /** The number above somebody the computer moves. Empty: none. */
  label(c: Actor, t: string): void;
  beep(up: boolean): void;
}

const el = (h: string) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild as HTMLElement; };
const make = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');
const people = (n: number) => (n == 1 ? '1 player' : `${n} players`);

export function createTableUi(h: TableHooks) {
  const join = el('<button id="tablejoin" hidden><b>Play at the table</b><span></span></button>') as HTMLButtonElement;
  const root = el(`<div id="table" hidden><div class="sheet">
    <div class="head"><i></i><h2></h2><button class="how">How to play</button><button class="out">Leave</button></div>
    <div class="now"><p role="status"></p><button class="back" hidden>I am back</button><div class="time"><i></i></div></div>
    <div class="lobby" hidden></div><div class="place" hidden></div>
    <div class="over" hidden></div>
    <div class="rules" hidden><h3></h3><ul></ul><button class="big">Close</button></div>
  </div></div>`);
  document.body.append(join, root);
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  let news: TablesNews | null = null, here: TableHere | null = null, left = 0, close = -1, mounted = '', over = 0, labelled = new Set<Actor>(), stool = '', turn = false;

  const button = (t: string, cls: string, on: () => void, off = false) => { const b = make('button', t, cls) as HTMLButtonElement; b.disabled = off; b.onclick = () => { h.beep(true); on(); }; return b; };
  const names = (t: TableHere) => t.seats.map(s => s.name);

  function lobby(t: TableHere) {
    const box = q('.lobby'), g = GAMES[t.game]!, players = t.seats.filter(s => s.human).length + t.watching.length;
    const key = JSON.stringify([t.game, t.seats, t.host, t.watching]);
    if (box.dataset.key == key) return; // the same buttons stay under the finger
    box.dataset.key = key;
    const setup = (game: TableGameId, size: number) => h.send(['setup', game, size]), kids: HTMLElement[] = [];
    if (t.host) {
      const games = make('div', '', 'games');
      for (const id of CHOICE) {
        const b = button('', '', () => setup(id, Math.min(GAMES[id]!.max, Math.max(GAMES[id]!.usual, players)))), r = GAMES[id]!;
        b.append(make('i', BOARDS[id]!.icon), make('b', BOARDS[id]!.title), make('span', r.min == r.max ? `${r.max} people` : `${r.min} to ${r.max} people`));
        b.setAttribute('aria-pressed', String(id == t.game));
        b.dataset.game = id;
        games.append(b);
      }
      kids.push(make('h3', 'Which game?'), games);
      if (g.min < g.max) {
        const n = t.seats.length, step = make('div', '', 'step'), less = button('−', '', () => setup(t.game, n - 1), n <= Math.max(g.min, Math.min(players, g.max))), more = button('+', '', () => setup(t.game, n + 1), n >= g.max);
        less.setAttribute('aria-label', 'Fewer people'); more.setAttribute('aria-label', 'More people');
        step.append(less, make('b', `${n} people play`), more);
        kids.push(step);
      }
    } else kids.push(make('h3', `${t.seats.length} people play`), make('p', `${t.seats.find(s => s.human)?.name ?? 'Somebody'} chooses the game.`));
    const seats = make('div', '', 'seats');
    t.seats.forEach((s, i) => { const d = make('div', '', s.human ? 'human' : ''); d.append(make('i', s.human ? '●' : '○'), make('b', i == t.seat ? `${s.name == 'You' ? '' : `${s.name}, `}you`.replace(/^you$/, 'You') : s.human ? s.name : 'Free'), ...(s.human ? [] : [make('span', 'computer')])); seats.append(d); });
    kids.push(make('h3', 'At the table'), seats);
    if (t.watching.length) kids.push(make('p', `${and(t.watching)}: no seat this time, you play in the next match.`));
    kids.push(button('Start now', 'big', () => h.send(['start'])));
    box.replaceChildren(...kids);
  }

  function ending(t: TableHere) {
    const box = q('.over'), me = t.seat == null ? null : t.seats[t.seat];
    box.hidden = t.phase != 'end' || over > 0 || !t.places;
    if (box.hidden) return;
    const list = make('ol');
    t.places!.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p).forEach(({ p, i }) => {
      const d = make('li', '', i == t.seat ? 'me' : '');
      d.append(make('i', ['', '🥇', '🥈', '🥉'][p] ?? String(p)), make('b', i == t.seat ? 'You' : t.seats[i].name), make('span', t.seats[i].ready ? 'ready' : ''));
      list.append(d);
    });
    const waiting = t.seats.filter(s => s.human && !s.ready && s != me).map(s => s.name), row = make('div', '', 'row');
    row.append(me?.ready ? make('p', `Waiting for ${and(waiting) || 'the others'}…`) : button('Next match', 'big', () => h.send(['start'])));
    if (t.host) row.append(button('Another game', 'big alt', () => h.send(['setup', t.game, t.seats.length])));
    box.replaceChildren(make('h3', winners(t)), list, row);
  }
  const winners = (t: TableHere) => {
    const won = t.places!.flatMap((p, i) => (p == 1 ? [i == t.seat ? 'You' : t.seats[i].name] : []));
    return won.length == t.seats.length ? 'A draw' : `${and(won)} ${won.length > 1 || won[0] == 'You' ? 'win' : 'wins'}!`;
  };

  function status(t: TableHere): string {
    if (t.phase == 'lobby') return 'The match starts soon';
    if (t.phase == 'end') return winners(t);
    if (t.seat != null && t.seats[t.seat].away) return 'The computer plays for you';
    if (!t.turns.length) return 'Look at the result';
    if (t.seat != null && t.turns.includes(t.seat)) return 'Your turn';
    return t.turns.length > 2 ? `Waiting for ${t.turns.length} people` : `${and(t.turns.map(i => t.seats[i].name))} ${t.turns.length > 1 ? 'play' : 'plays'}`;
  }

  function draw(t: TableHere) {
    const b = BOARDS[t.game], play = t.phase != 'lobby', place = q('.place');
    q('.head i').textContent = b?.icon ?? ''; q('h2').textContent = b?.title ?? t.game;
    q('.now p').textContent = status(t);
    const mine = t.phase == 'play' && t.seat != null && !t.seats[t.seat].away && t.turns.includes(t.seat);
    q('.now').classList.toggle('mine', mine);
    if (mine && !turn) h.beep(true);
    turn = mine;
    q('.back').hidden = !(t.phase == 'play' && t.seat != null && t.seats[t.seat].away);
    q('.lobby').hidden = play; place.hidden = !play;
    if (!play) { lobby(t); mounted = ''; place.replaceChildren(); } else if (b) {
      const key = `${t.game} ${t.table} ${t.match}`;
      if (mounted != key) {
        mounted = key;
        const r = make('div', '', `board ${t.game}`);
        place.replaceChildren(r);
        b.mount(r, { send: move => h.send(['move', move]), beep: h.beep });
      }
      b.draw(t.view, t.seat, names(t), t.turns, left);
    }
    ending(t);
  }

  function rules(on: boolean) {
    const b = here && BOARDS[here.game];
    q('.rules').hidden = !on || !b;
    if (b) { q('.rules h3').textContent = `How to play ${b.title}`; q('.rules ul').replaceChildren(...b.rules.map(r => make('li', r))); }
  }
  q('.how').onclick = () => rules(!!q('.rules').hidden);
  q('.rules .big').onclick = () => rules(false);
  q('.out').onclick = () => h.send(['leave']);
  q('.back').onclick = () => h.send(['back']);
  join.onclick = () => { if (close >= 0) { h.beep(true); h.send(['join', close]); } };

  function sit(t: TableHere | null) {
    const key = t ? `${t.table} ${t.stool}` : '';
    if (!t !== !here) { root.hidden = !t; for (const c of ['seated', 'attable']) document.body.classList.toggle(c, !!t); rules(false); mounted = ''; q('.place').replaceChildren(); delete q('.lobby').dataset.key; turn = false; }
    if (key != stool) { stool = key; h.seated(t && { table: t.table, stool: t.stool }); }
  }

  return {
    get state() { return news; },
    update(n: TablesNews) {
      const was = here, t = n.here ?? null;
      news = n;
      sit(t);
      here = t;
      if (!t) return;
      left = t.left;
      if (t.phase == 'end' && was?.phase != 'end') over = LOOK;
      draw(t);
    },
    /** Every frame, after everybody was moved. busy: another window is open. */
    frame(dt: number, busy: boolean) {
      close = here || busy || !news ? -1 : h.near();
      join.hidden = close < 0;
      if (close >= 0) {
        const [game, phase, n, seats] = news!.all[close], title = BOARDS[game]?.title ?? '', full = n >= STOOLS;
        join.disabled = full;
        const text = full ? 'Every stool is taken' : phase == 'lobby' ? (n ? `${people(n)} at ${title}, sit down with them` : CHOICE.length > 1 ? 'Sit down and choose a game' : `Sit down for ${title}`) : n ? `${title}, ${seats} people. Watch, then play` : `${title}: an unfinished match`;
        if (join.children[1].textContent != text) join.children[1].textContent = text;
      }
      // numbers above whom the computer moves, only for the people at the table
      const now = new Set<Actor>();
      if (here) here.seats.forEach((s, i) => { const c = s.human ? undefined : h.actor(s.id); if (c) { now.add(c); h.label(c, String(i + 1)); } });
      for (const c of labelled) if (!now.has(c)) h.label(c, '');
      labelled = now;
      if (!here) return;
      left = Math.max(0, left - dt);
      q('.time i').style.transform = `scaleX(${here.len ? Math.min(1, left / here.len) : 0})`;
      root.classList.toggle('hurry', turn && left < 6);
      if (over > 0 && (over -= dt) <= 0) ending(here);
    },
  };
}
