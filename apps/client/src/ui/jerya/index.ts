import { COMMENT_MAX, TITLE_MAX, farText as far, isKey, paceUnit, sportClock as time, sportPace as pace, tooLittle, SPORT_TIME, type Activity, type ActivityMore, type RaceNote, type OpenRun, type RunComment, type RunLive, type RunMsg, type RunNews, type RunResult, type RunSpot, type RunTotals, type RunWait, type Sport } from '@pole/shared';
import { bests, createAlone, keepBest } from './alone.ts';
import { ICON, JERYA, ago, drawWay, nth, type Plan } from './draw.ts';
import './jerya.css';

interface Setup {
  /** To the server, or null when somebody plays alone. */
  send(): ((m: RunMsg) => void) | null;
  /** Where I am, for somebody who plays alone, and for the dot on the map. */
  at(s: Sport): RunSpot;
  plan(): Plan;
  /** 0-24, in the game. */
  hour(): number;
  toast(t: string): void;
  beep(): void;
  /** Takes the phone out with this app on it, or puts it away. */
  phone: { open(): void; close(): void };
}
type Page = 'feed' | 'start' | 'me' | 'live' | 'done' | 'more';
type Kid = Node | string | null | undefined | false;

/** Text only ever goes in as text. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k): k is Node | string => k != null && k !== false && k !== ''));
  return e;
}
/** Only for our own drawings. */
const pic = (html: string, cls = 'pic') => { const e = el('i', cls); e.innerHTML = html; return e; };
const button = (cls: string, f: () => void, ...kids: Kid[]) => { const b = el('button', cls, ...kids); b.type = 'button'; b.onclick = f; return b; };
const stat = (value: string, label: string, unit = '') => el('div', 'st', el('b', '', value, unit && el('small', '', ' ' + unit)), el('span', '', label));

const KEEP = 'polelife-jerya';
/** Made on this phone the first time Jerya is opened. Whoever has it is the author of these activities, so it goes to our server and nowhere else. */
let mine = '';
function key(make: boolean): string {
  try { const k = localStorage.getItem(KEEP); if (isKey(k)) return mine = k; } catch { /* no storage: this key lives as long as the page */ }
  if (mine || !make) return mine;
  mine = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_');
  try { localStorage.setItem(KEEP, mine); } catch { /* the same */ }
  return mine;
}
/** For the connection: says who writes, once this phone has used Jerya. */
export const runKey = () => key(false);

class Refused extends Error {}
async function ask<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/jerya/' + path, { method, cache: 'no-store', signal: AbortSignal.timeout(10000), headers: { 'x-jerya': key(true), ...(body !== undefined && { 'content-type': 'application/json' }) }, ...(body !== undefined && { body: JSON.stringify(body) }) });
  } catch { throw new Refused('Could not reach the server.'); }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Refused(d?.error ?? 'The server does not answer right now.'), { code: r.status });
  if (d == null) throw new Refused('The server does not answer right now.');
  return d;
}

const WAIT: Record<RunWait, string> = { bike: 'On a bike. Get off to go on running.', foot: 'On foot. Get on a bike to go on.', inside: 'Inside a building. It goes on outside.', down: 'The clock waits until you are up.' };
const VERB: Record<Sport, string> = { run: 'run', ride: 'ride' };

export function createJerya(h: Setup) {
  const root = el('div', 'jy'), top = el('div', 'top'), body = el('div', 'body'), tabs = el('div', 'tabs');
  root.append(top, body, tabs);
  const pill = button('', () => { if (pill.dataset.join) join(+pill.dataset.join); else { h.beep(); page = me?.phase == 'done' ? 'done' : 'live'; h.phone.open(); } }, el('i'), el('b'), el('span'));
  pill.id = 'jyrun';
  pill.hidden = true;
  document.getElementById('hud')!.append(pill);
  // letters are text here, not moves
  for (const t of ['keydown', 'keyup'] as const) root.addEventListener(t, e => { if (e.key != 'Escape') e.stopPropagation(); });

  let page: Page = 'feed', from: Page = 'feed', open = 0, shown = false, token = 0, away = 0;
  let me: RunLive | null = null, near: OpenRun[] = [], got: RunResult | null = null, race: RaceNote | null = null, way: number[][] = [], records: string[] = [];
  let sport: Sport = 'run', group = false, title: string | null = null, sending = false, nextLook = 0;
  const offered = new Map<number, number>();
  /** News comes about once a second. Until the next one the numbers on screen glide to it together, so clock, distance and pace always agree. */
  let since = { s: 0, m: 0 }, seen = { s: 0, m: 0 }, came = 0, every = 1000, drawn = 0;
  function glide() {
    if (!me) return;
    const k = me.phase == 'on' ? Math.min(1, (performance.now() - came) / every) : 1;
    seen = { s: since.s + (me.s - since.s) * k, m: since.m + (me.m - since.m) * k };
  }
  let numbers = () => {};
  /** The live page writes only what changed. */
  let paint = () => {};

  const alone = createAlone(h.at, m => news(m));
  const say = (m: RunMsg) => { (h.send() ?? alone.message)(m); };
  const online = () => !!h.send();

  /** Writing needs the server to know this phone. After a new connection it may not yet. */
  async function write<T>(path: string, method: string, data?: unknown): Promise<T> {
    if (!online() && method != 'DELETE') throw new Refused('Play online to do this.');
    try { return await ask<T>(path, method, data); } catch (e: any) { // any: the code is added above
      if (e.code != 409 || !online()) throw e;
      say(['hello', key(true)]);
      await new Promise(r => setTimeout(r, 500));
      return ask<T>(path, method, data);
    }
  }
  const failed = (e: unknown) => { if (e instanceof Refused) return e.message; console.warn(e); return 'Something went wrong.'; };

  function go(p: Page) { page = p; show(); }
  function show() {
    if (!shown) return;
    token++;
    paint = numbers = () => {};
    root.dataset.page = page;
    body.replaceChildren();
    body.scrollTop = 0;
    top.replaceChildren(...(page == 'more' ? [button('back', () => go(from), pic(ICON.back)), el('b', '', 'Activity')] : [pic(JERYA, 'mark'), el('b', '', 'Jerya'), el('span', '', 'جرية')]));
    if (page == 'more') top.firstElementChild!.setAttribute('aria-label', 'Back');
    const tab = (p: Page, icon: string, name: string, on: boolean) => { const b = button(p == 'start' ? 'big' : '', () => { h.beep(); go(p); }, pic(icon), name); if (on) b.setAttribute('aria-current', 'page'); return b; };
    const running = me ? (me.phase == 'done' ? 'done' : 'live') : 'start';
    const middle = tab('start', ICON[me?.sport ?? 'run'], me ? 'Now' : 'Start', ['start', 'live', 'done'].includes(page));
    middle.onclick = () => { h.beep(); go(running); };
    tabs.replaceChildren(tab('feed', ICON.feed, 'Campus', page == 'feed' || page == 'more' && from == 'feed'), middle, tab('me', ICON.me, 'Me', page == 'me' || page == 'more' && from == 'me'));
    ({ feed: feedPage, start: startPage, me: mePage, live: livePage, done: donePage, more: () => {} })[page]();
  }

  /* ---------- the feed ---------- */
  function card(a: Activity): HTMLElement {
    const map = el('canvas', 'map'), like = button('act', () => void cheer(a, like), pic(ICON.bravo), el('span'));
    map.setAttribute('role', 'img');
    map.setAttribute('aria-label', 'The way on the map');
    bravo(like, a);
    const open = () => void more(a.id);
    const c = el('article', a.sport,
      el('div', 'who', el('b', '', a.mine ? `${a.by} (you)` : a.by), el('span', '', `${ago(a.ago)}${a.with.length ? ', with ' + names(a.with) : ''}`)),
      button('ttl', open, a.title), a.race && medal(a), stats(a), map,
      el('div', 'acts', like, button('act', open, pic(ICON.talk), el('span', '', a.comments ? `${a.comments} comment${a.comments > 1 ? 's' : ''}` : 'Comment'))));
    map.onclick = open;
    requestAnimationFrame(() => drawWay(map, a.way, a.sport, h.plan()));
    return c;
  }
  /** n: how many there are, when not all of them are in the list. */
  const names = (l: string[], n = l.length) => n < 2 ? l.join() : n > 3 ? `${l[0]}, ${l[1]} and ${n - 2} more` : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
  const medal = (a: Pick<Activity, 'race'>) => el('div', 'race', el('b', '', `${nth(a.race!.place)} of ${a.race!.of}`), ` ${a.race!.course}`);
  const stats = (a: { sport: Sport; m: number; s: number; up: number }) => el('div', 'stats', stat(...split(far(a.m))), stat(time(a.s), 'Time'), stat(pace(a.sport, a.m, a.s), a.sport == 'run' ? 'Pace' : 'Speed', paceUnit(a.sport)));
  const split = (d: string): [string, string, string] => [d.split(' ')[0], 'Distance', d.split(' ')[1]];
  function bravo(b: HTMLElement, a: Activity) {
    b.setAttribute('aria-pressed', String(a.liked));
    b.lastElementChild!.textContent = a.bravos ? `${a.bravos} Bravo` : 'Bravo';
    (b as HTMLButtonElement).disabled = a.mine;
  }
  async function cheer(a: Activity, b: HTMLElement) {
    const set = (on: boolean) => { a.liked = on; a.bravos += on ? 1 : -1; bravo(b, a); };
    set(!a.liked);
    h.beep();
    try { await write(`a/${a.id}/bravo`, 'POST', { on: a.liked }); } catch (e) { set(!a.liked); h.toast(failed(e)); }
  }
  /** A list that grows by one page at a time. */
  function grow<T extends { id: number }>(box: HTMLElement, first: T[], draw: (t: T) => HTMLElement, next: (before: number) => Promise<T[]>) {
    let last = 0;
    const b = button('soft', async () => { b.disabled = true; try { add(await next(last)); } catch (e) { h.toast(failed(e)); } b.disabled = false; }, 'Show more');
    const add = (l: T[]) => { for (const t of l) { box.append(draw(t)); last = t.id; } if (l.length == 10) box.append(b); else b.remove(); };
    add(first);
  }
  /** Loads into the page, unless another page was opened meanwhile. */
  async function load<T>(into: HTMLElement, get: () => Promise<T>, then: (d: T) => void) {
    const t = token, note = el('p', 'note', 'Loading…');
    into.append(note);
    try { const d = await get(); if (t != token) return; note.remove(); then(d); }
    catch (e) { if (t != token) return; note.replaceChildren(failed(e), button('soft', () => { note.remove(); void load(into, get, then); }, 'Try again')); note.setAttribute('role', 'alert'); }
  }
  function feedPage() {
    void load(body, () => ask<Activity[]>('feed'), l => {
      if (!l.length) body.append(el('div', 'empty', pic(ICON.run), el('b', '', 'Nobody has run yet'), el('p', '', 'Put your shoes on and be the first name here.'), button('main', () => go('start'), 'Start')));
      grow(body, l, card, before => ask(`feed?before=${before}`));
    });
  }

  /* ---------- one activity ---------- */
  async function more(id: number) {
    if (page != 'more') from = page;
    page = 'more';
    open = id;
    show();
    await load(body, () => ask<ActivityMore & { talk: RunComment[] }>(`a/${id}`), a => {
      const map = el('canvas', 'map tall'), like = button('act', () => void cheer(a, like), pic(ICON.bravo), el('span')), list = el('div', 'talk'), text = el('input');
      bravo(like, a);
      body.append(el('article', a.sport,
        el('div', 'who', el('b', '', a.mine ? `${a.by} (you)` : a.by), el('span', '', ago(a.ago))), el('h2', '', a.title), a.race && medal(a), map, stats(a),
        el('div', 'stats', stat(`${a.up} m`, 'Climbed'), stat(a.half ? time(a.half) : '–', 'Best 500 m'), stat(a.km ? time(a.km) : '–', 'Best km')),
        a.with.length ? el('p', 'with', `Together with ${names(a.with)}`) : null, bars(a),
        el('div', 'acts', like, a.fans.length ? el('span', 'fans', `from ${names(a.fans, a.bravos)}`) : null)));
      requestAnimationFrame(() => drawWay(map, a.way, a.sport, h.plan()));
      text.maxLength = COMMENT_MAX;
      text.placeholder = 'Write a comment';
      text.setAttribute('aria-label', 'Write a comment');
      const send = el('button', 'send', 'Send'), form = el('form', 'write', text, send);
      form.onsubmit = async e => {
        e.preventDefault();
        if (!text.value.trim()) return;
        send.disabled = true;
        try { await write(`a/${id}/comments`, 'POST', { text: text.value }); text.value = ''; if (open == id && page == 'more') void more(id); } catch (x) { h.toast(failed(x)); }
        send.disabled = false;
      };
      body.append(el('h3', '', a.comments ? `Comments (${a.comments})` : 'No comments yet'), online() ? form : el('p', 'note', 'Play online to say bravo or to comment.'), list);
      grow(list, a.talk, c => {
        const row: HTMLElement = el('div', 'say', el('div', '', el('b', '', c.mine ? `${c.by} (you)` : c.by), el('span', '', ago(c.ago))), el('p', '', c.text), c.mine ? sure('Delete', () => write(`comment/${c.id}`, 'DELETE'), () => row.remove()) : sure('Report', () => write('report', 'POST', { what: 'comment', id: c.id }), () => { row.remove(); h.toast('Thank you. The owner will look at it.'); }));
        return row;
      }, before => ask(`a/${id}/comments?before=${before}`));
      body.append(a.mine ? sure('Delete this activity', () => write(`activity/${id}`, 'DELETE'), () => { h.toast('Deleted'); go(from); }) : sure('Report this activity', () => write('report', 'POST', { what: 'activity', id }), () => { h.toast('Thank you. The owner will look at it.'); go(from); }));
    });
  }
  /** A small button that asks once more before it does something. */
  function sure(name: string, f: () => Promise<unknown>, then: () => void) {
    let t = 0;
    const b = button('quiet', async () => {
      if (!t) { b.textContent = 'Sure? Tap again'; b.classList.add('ask'); t = window.setTimeout(() => { t = 0; b.textContent = name; b.classList.remove('ask'); }, 3000); return; }
      b.disabled = true;
      try { await f(); then(); } catch (e) { h.toast(failed(e)); }
      b.disabled = false;
    }, name);
    return b;
  }
  /** The time of each split. A longer bar is a slower one. The last one is what was left over. */
  function bars(a: { sport: Sport; splits: number[]; step: number; s: number; m: number }) {
    if (!a.splits.length) return null;
    const rest = a.m - a.splits.length * a.step, left = a.s - a.splits.reduce((x, y) => x + y, 0), most = Math.max(...a.splits), quick = Math.min(...a.splits);
    const row = (name: string, s: number, m: number) => { const i = el('i'); i.style.width = `${Math.max(12, Math.min(100, s / m * a.step / most * 100))}%`; return el('div', s == quick && a.splits.length > 1 && m == a.step ? 'fast' : '', el('span', '', name), el('div', '', i), el('b', '', time(s)), el('small', '', `${pace(a.sport, m, s)}`)); };
    return el('div', 'bars', el('h3', '', `Each ${far(a.step).replace('.00', '')}`), ...a.splits.map((s, i) => row(far((i + 1) * a.step).replace('.00', ''), s, a.step)), rest >= 20 && left > 0 ? row(`+${Math.floor(rest)} m`, left, rest) : null, el('p', 'unit', `Time, and ${paceUnit(a.sport)}`));
  }

  /* ---------- start ---------- */
  function startPage() {
    if (me) return go(me.phase == 'done' ? 'done' : 'live');
    const seg = (label: string, list: [string, string | null, boolean, () => void][]) => { const d = el('div', 'seg', ...list.map(([n, icon, on, f]) => { const b = button('', () => { h.beep(); f(); show(); }, icon && pic(icon), n); b.setAttribute('aria-pressed', String(on)); return b; })); d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); return d; };
    const joins = el('div', 'joins');
    body.append(el('h2', '', 'What today?'),
      seg('Sport', [['Run', ICON.run, sport == 'run', () => { sport = 'run'; }], ['Ride', ICON.ride, sport == 'ride', () => { sport = 'ride'; }]]));
    if (online()) body.append(seg('Company', [['Alone', null, !group, () => { group = false; }], ['Together', null, group, () => { group = true; }]]),
      el('p', 'note', group ? `Friends who stand near you see “Join” on their screen.` : sport == 'run' ? 'Runs on foot. A bike or a building stops the clock.' : 'Rides on a campus bike. On foot the clock stops.'));
    else body.append(el('p', 'note', 'You play alone: your best times stay on this phone. To upload a run and to see friends, choose Play online on the first screen.'));
    body.append(button(`main go-${sport}`, () => begin(['start', sport, group && online() ? 1 : 0]), pic(ICON[sport]), group && online() ? `Open a group ${sport}` : `Start the ${sport}`), joins);
    paint = () => {
      const k = JSON.stringify(near);
      if (joins.dataset.k == k) return;
      joins.dataset.k = k;
      joins.replaceChildren(...(near.length ? [el('h3', '', 'Next to you')] : []), ...near.map(g => button(`join ${g.sport}`, () => join(g.id), pic(ICON[g.sport]), el('span', '', el('b', '', `Join ${g.name}'s ${VERB[g.sport]}`), el('small', '', g.n > 1 ? `${g.n} people are in` : 'Waiting for company')))));
    };
    paint();
  }
  function begin(m: RunMsg) {
    h.beep();
    way = []; got = null; title = null; records = [];
    say(m);
    away = window.setTimeout(() => { if (me && me.phase == 'ready' && page == 'live') h.phone.close(); }, 2600); // so that the player can run
  }
  const join = (id: number) => { pill.hidden = true; offered.set(id, 0); page = 'live'; begin(['join', id]); };

  /* ---------- while it runs ---------- */
  function livePage() {
    if (!me) return go('start');
    const map = el('canvas', 'map tall'), note = el('p', 'state'), clock = el('div', 'clock'), fast = el('p', 'note', `The clock runs ${SPORT_TIME} times faster than yours.`), nums = el('div', 'stats'), splits = el('div', 'lap'), pals = el('div', 'pals'), keys = el('div', 'keys');
    let was = '';
    body.append(note, clock, fast, nums, keys, map, splits, pals);
    note.setAttribute('role', 'status');
    nextLook = 0;
    numbers = () => {
      if (!me) return;
      const t = time(seen.s);
      if (clock.textContent != t) clock.textContent = t;
      nums.replaceChildren(stat(...split(far(seen.m))), stat(pace(me.sport, seen.m, seen.s), me.sport == 'run' ? 'Pace' : 'Speed', paceUnit(me.sport)), stat(`${me.up}`, 'Climbed', 'm'));
    };
    paint = () => {
      if (!me) return go('start');
      if (me.phase == 'done') return go('done');
      root.dataset.sport = me.sport;
      note.className = 'state' + (me.wait || me.phase == 'paused' ? ' stop' : '');
      note.textContent = me.wait && me.phase != 'paused' ? WAIT[me.wait] : me.phase == 'ready' ? 'Ready. The clock starts with your first step.' : me.phase == 'paused' ? 'Paused' : `${me.sport == 'run' ? 'Running' : 'Riding'}${me.group ? ' together' : ''}`;
      numbers();
      const l = me.splits.at(-1);
      splits.textContent = l ? `Last ${far(me.step)}: ${time(l)}, ${pace(me.sport, me.step, l)} ${paceUnit(me.sport)}` : `${far(Math.max(0, me.step - me.part))} to the first split`;
      pals.replaceChildren(...me.with.map(([n, m]) => el('div', '', el('b', '', n), el('span', '', far(m)))), ...(me.group && !me.with.length ? [el('p', 'note', 'Nobody has joined yet. Stand near your friends.')] : []));
      const k = me.phase == 'paused' ? 'go' : 'pause';
      if (was != k + me.phase) {
        was = k + me.phase;
        keys.replaceChildren(button('hold', () => { h.beep(); say([k]); }, k == 'go' ? 'Go on' : 'Pause'), button('stop', () => { h.beep(); say(['finish']); }, me.phase == 'ready' ? 'Cancel' : 'Finish'));
      }
      const p = h.at(me.sport);
      drawWay(map, way, me.sport, h.plan(), p.out == 'inside' ? undefined : p);
      if (performance.now() > nextLook) { nextLook = performance.now() + 2500; say(['look']); }
    };
    paint();
  }

  /* ---------- the end ---------- */
  function donePage() {
    if (!got || !me) return go(me ? 'live' : 'start');
    const r = got, few = tooLittle(r, !!race), t = h.hour(), part = t < 5 ? 'Night' : t < 12 ? 'Morning' : t < 17 ? 'Afternoon' : t < 21 ? 'Evening' : 'Night', input = el('input'), map = el('canvas', 'map tall'), wrong = el('p', 'wrong');
    wrong.setAttribute('role', 'alert');
    input.maxLength = TITLE_MAX;
    input.value = title ??= race ? race.course : `${part} ${VERB[r.sport]}`;
    input.setAttribute('aria-label', 'Title');
    input.oninput = () => { title = input.value; };
    root.dataset.sport = r.sport;
    const drop = () => { say(['drop']); got = null; go('start'); };
    const words = few ?? (r.m >= 3000 ? 'What a distance!' : r.m >= 1000 ? 'Well done!' : 'A good start!');
    body.append(el('div', 'sheet', el('p', 'over', few ? 'Too short to keep' : words), el('div', 'dist', far(r.m).split(' ')[0], el('small', '', far(r.m).split(' ')[1])),
      el('div', 'stats', stat(time(r.s), 'Time'), stat(pace(r.sport, r.m, r.s), r.sport == 'run' ? 'Pace' : 'Speed', paceUnit(r.sport)), stat(`${r.up}`, 'Climbed', 'm'))), map);
    if (race) body.append(medal({ race }));
    for (const n of records) body.append(el('p', 'rec', pic(ICON.bravo), n));
    if (online()) {
      if (!few) {
        const up = button('main', () => { if (sending) return; sending = true; up.disabled = true; wrong.textContent = ''; say(['hello', key(true)]); say(['upload', input.value]); setTimeout(() => { if (sending) { sending = false; up.disabled = false; wrong.textContent = 'No answer yet. Try again.'; } }, 6000); }, 'Upload');
        body.append(el('label', 'name', 'Title', input), wrong, up);
      } else body.append(el('p', 'note', few));
      body.append(sure('Throw away', async () => {}, drop));
    } else body.append(el('p', 'note', few ?? 'Kept in your best times on this phone. To upload a run, choose Play online on the first screen.'), button('main', drop, 'Done'));
    body.append(bars(r) ?? '');
    requestAnimationFrame(() => drawWay(map, r.lines, r.sport, h.plan()));
    paint = () => { if (!me) go('start'); };
  }

  /* ---------- me ---------- */
  function mePage() {
    if (!online()) {
      const b = bests();
      for (const s of ['run', 'ride'] as const) body.append(el('div', `sums ${s}`, el('h3', '', pic(ICON[s]), s == 'run' ? 'My runs' : 'My rides'), b[s].n ? el('div', 'grid', stat(`${b[s].n}`, s == 'run' ? 'Runs' : 'Rides'), stat(far(b[s].m), 'In all'), stat(far(b[s].longest), 'Longest'), stat(b[s].half ? time(b[s].half!) : '–', 'Best 500 m'), stat(b[s].km ? time(b[s].km!) : '–', 'Best km')) : el('p', 'note', 'Nothing yet.')));
      body.append(el('p', 'note', 'These are the times you made alone. They stay on this phone.'));
    }
    void load(body, () => ask<{ list: Activity[]; totals: RunTotals }>('mine'), ({ list, totals: t }) => {
      if (!online() && !list.length) return;
      body.append(el('div', 'sums', el('h3', '', 'Last 7 days'), el('div', 'stats', stat(...split(far(t.week.m))), stat(time(t.week.s), 'Time'), stat(`${t.week.n}`, 'Activities'))),
        el('div', 'sums', el('h3', '', 'All time'), el('div', 'grid', stat(far(t.all.m), 'Distance'), stat(time(t.all.s), 'Time'), stat(`${t.all.n}`, 'Activities'), stat(far(t.longest), 'Longest'), stat(t.half ? time(t.half) : '–', 'Best 500 m'), stat(t.km ? time(t.km) : '–', 'Best km'))),
        el('h3', 'mine', list.length ? 'My activities' : 'Your uploads will be here'));
      grow(body, list, card, async before => (await ask<{ list: Activity[] }>(`mine?before=${before}`)).list);
    });
  }

  /* ---------- news from the measuring ---------- */
  function news(m: RunNews) {
    if (m.way) way = m.way;
    if (m.near) near = m.near;
    if (m.result) { got = m.result; if (JSON.stringify(m.race ?? null) != JSON.stringify(race)) title = null; race = m.race ?? null; if (!online()) records = keepBest(got); }
    if (m.no) { sending = false; h.toast(m.no); if (page == 'done') { show(); const w = body.querySelector('.wrong'); if (w) w.textContent = m.no; } }
    if (m.me !== undefined) {
      const was = me, now = performance.now();
      glide();
      me = m.me;
      since = was && me && me.s >= seen.s ? seen : { s: me?.s ?? 0, m: me?.m ?? 0 };
      every = Math.max(200, Math.min(1100, now - came));
      came = now;
      glide();
      if (m.sent) { sending = false; got = null; h.toast('Uploaded!'); void (shown ? (from = 'feed', page = 'feed', more(m.sent)) : 0); }
      else if (!was && me && shown) go(me.phase == 'done' ? 'done' : 'live');
      else if (!was && me && page == 'live') { /* joined from the pill */ h.toast(me.sport == 'run' ? 'Run! The clock starts with your first step.' : 'Get on a bike and ride!'); }
      else if (me?.phase == 'done' && was?.phase != 'done' && shown) go('done');
    }
    if (shown) paint();
    pillNow();
  }
  function pillNow() {
    const now = performance.now(), icon = pill.children[0], words = pill.children[1], more = pill.children[2];
    const set = (i: string, a: string, b: string) => { if (icon.getAttribute('data-i') != i) { icon.setAttribute('data-i', i); icon.innerHTML = ICON[i as Sport]; } if (words.textContent != a) words.textContent = a; if (more.textContent != b) more.textContent = b; };
    delete pill.dataset.join;
    if (me) {
      set(me.sport, me.phase == 'done' ? 'Finished' : me.phase == 'ready' ? (me.wait == 'foot' ? 'Get on a bike' : 'Ready, go!') : time(seen.s), me.phase == 'done' ? 'Tap to save it' : me.phase == 'paused' ? 'Paused' : me.phase == 'ready' ? '' : me.wait ? 'Waiting' : far(seen.m));
      pill.className = `${me.sport}${me.phase == 'paused' || me.wait ? ' stop' : ''}`;
      pill.hidden = shown;
      return;
    }
    for (const id of offered.keys()) if (!near.some(g => g.id == id)) offered.delete(id);
    // each group is offered for a while, then it is only in the app
    for (const g of near) if (!offered.has(g.id)) offered.set(g.id, now + 15000);
    const g = near.find(g => offered.get(g.id)! > now);
    pill.hidden = shown || !g;
    if (g) { set(g.sport, `Join ${g.name}'s ${VERB[g.sport]}`, ''); pill.className = g.sport; pill.dataset.join = String(g.id); }
  }

  return {
    app: {
      name: 'Jerya', icon: JERYA, cls: 'jerya',
      mount(scr: HTMLElement) {
        shown = true;
        scr.append(root);
        say(['hello', key(true)]);
        if (page == 'more') page = from;
        if (me) page = me.phase == 'done' ? 'done' : page == 'done' ? 'live' : page; else if (page == 'live' || page == 'done') page = 'start';
        show();
        pillNow();
      },
      leave() { shown = false; token++; clearTimeout(away); root.remove(); (document.activeElement as HTMLElement | null)?.blur?.(); pillNow(); },
    },
    news,
    /** A finished race waits to be uploaded. */
    get race() { return me?.phase == 'done' && !!race; },
    /** The page to upload what is finished. */
    save() { page = 'done'; h.phone.open(); },
    /** Once per frame. Measures when somebody plays alone. */
    step(dt: number) {
      if (!online()) alone.step(dt);
      if (me?.phase != 'on' || performance.now() - drawn < 80) return;
      drawn = performance.now();
      glide();
      numbers();
      pillNow();
    },
    /** Once per HUD refresh. */
    update() { if (!me && !pill.hidden) pillNow(); },
    get now() { return me; }, get page() { return page; }, get result() { return got; },
  };
}
