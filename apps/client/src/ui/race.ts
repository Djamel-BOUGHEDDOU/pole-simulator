import { COURSES, RACE_WORDS, type CourseInfo } from '@pole/content';
import { ACT, RACE, SPORT_TIME, along, markAt, measure, progress, type Heading, type Look, type RaceMsg, type RaceSetup, type RaceState, type RaceView, type Track, type World } from '@pole/shared';
import { createAlone } from '../race/alone.ts';
import { createRaceScene } from '../render/race.ts';
import './race.css';

/** any: a group of Three.js r128, which has no types. */
interface Actor { x: number; z: number; ry: number; sp: number; y?: number; act?: number; bike?: any; g?: any }
interface Me extends Actor { jh: number }
export interface RaceUiHooks {
  /** any: Three.js r128. */
  T: any; scene: any; tex: any; still: boolean;
  world: World; me: Me;
  /** The camera's angle. */
  yaw(): number;
  /** The connection, or null when playing alone. */
  net(): { race(m: RaceMsg): void; actor(id: number): Actor | undefined; id: number } | null;
  /** Alone: may the player race now? */
  free(): boolean;
  /** Alone: leaves the bike, the bench, the fight. */
  prepare(): void;
  /** Alone: on the race bike, or off it. */
  ride(bike: number): void;
  /** Alone: a body for a runner of the computer. */
  cast(l: Look): Actor; drop(c: Actor): void;
  /** A race bike to put under somebody. */
  bike(): any;
  /** Nothing else is open on the screen? */
  idle(): boolean;
  /** A box of the race covers the lower part of the screen, or not any more. */
  cover(on: boolean): void;
  /** The race can go to Jerya: opens its page. */
  save(): (() => void) | null;
  tone(f: number, d: number): void; win(): void; toast(t: string): void;
  /** The drawn map: picture, its first corner, pixels per unit. */
  plan(): { c: HTMLCanvasElement; x: number; z: number; s: number };
}

const el = (h: string) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild as HTMLElement; };
const make = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const set = (e: Element, t: string) => { if (e.textContent != t) e.textContent = t; };
/** Seconds of play as sport time, the only place where they are changed. digits: 0 to 2 after the second. */
export const clockText = (played: number, digits = 2) => { const f = 10 ** digits, n = Math.floor(played * SPORT_TIME * f + 1e-6), m = Math.floor(n / f / 60); return `${m}:${((n - m * 60 * f) / f).toFixed(digits).padStart(digits ? 3 + digits : 2, '0')}`; };
export const lengthText = (m: number) => (m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');

export function createRaceUi(h: RaceUiHooks) {
  const tracks = new Map<string, Track>(COURSES.map(c => [c.id, measure(c)])), info = (id: string): CourseInfo => COURSES.find(c => c.id == id) ?? COURSES[0], trackOf = (s: RaceSetup) => tracks.get(s.course) ?? tracks.get(COURSES[0].id)!;
  const line = along(tracks.get(COURSES[0].id)!, 0), scene = createRaceScene({ T: h.T, scene: h.scene, tex: h.tex, still: h.still, height: h.world.height });
  scene.line(line);
  const join = el('<button id="racejoin" hidden><b>🏁 Race</b><span></span></button>') as HTMLButtonElement;
  const hud = el('<div id="racehud" hidden><div class="top"><span class="place"></span><span class="time"></span></div><div class="mark"></div><div class="left"></div><div class="way"><i></i></div></div>');
  const arrow = el('<div id="racearrow" hidden><svg viewBox="0 0 24 24"><path d="M12 3l7 9h-4.200v8H9.200v-8H5z"/></svg><b></b></div>');
  const quit = el('<button id="racequit" hidden aria-label="Give up the race">🏳️</button>'), count = el('<div id="racecount" role="status" hidden></div>'), box = el('<div id="racebox" hidden role="dialog" aria-label="Race"></div>');
  document.body.append(join, hud, arrow, quit, count, box);
  const q = (e: HTMLElement, s: string) => e.querySelector(s) as HTMLElement;

  let state: RaceState | null = null, at = 0, shown: RaceView | null = null, drawn = '', covered = false, said = '', sure = 0, alone: ReturnType<typeof createAlone> | null = null, place = 0;
  const lent = new Map<number, Actor>(), cast = new Map<number, Actor>();
  const send = (m: RaceMsg) => { const n = h.net(); if (n) n.race(m); else alone?.message(m); };
  const mine = (v: RaceView | null | undefined) => v?.rows[v.you];
  /** On the way, or held at the line. */
  const running = (v = state?.race) => !!v && (v.phase == 'countdown' || v.phase == 'racing') && mine(v)?.place == null && !mine(v)?.out;
  const clock = () => (h.net() ? (state?.clock ?? 0) + (state?.race?.phase == 'racing' ? 1 : -1) * (performance.now() - at) / 1000 : alone?.clock ?? 0);
  const actor = (id: number) => { const n = h.net(); return n ? n.actor(id) : id ? cast.get(id) : h.me; };
  const isMe = (id: number) => id == (h.net()?.id ?? 0);

  function picture(s: RaceSetup) {
    const c = document.createElement('canvas'), t = trackOf(s), P = t.course.path, plan = h.plan(), W = 744, H = 300, xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    c.width = W; c.height = H;
    const k = Math.min((W - 70) / (x1 - x0), (H - 60) / (z1 - z0)), X = (x: number) => W / 2 + (x - (x0 + x1) / 2) * k, Z = (z: number) => H / 2 + (z - (z0 + z1) / 2) * k, g = c.getContext('2d')!;
    g.fillStyle = '#b5c485'; g.fillRect(0, 0, W, H);
    g.drawImage(plan.c, X(plan.x), Z(plan.z), plan.c.width / plan.s * k, plan.c.height / plan.s * k);
    g.lineJoin = g.lineCap = 'round';
    for (const [w, col] of [[13, '#fff'], [8, '#d8402a']] as const) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1]))); g.stroke(); }
    const dot = (p: { x: number; z: number }, r: number, col: string) => { g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(X(p.x), Z(p.z), r, 0, 7); g.fill(); g.stroke(); };
    const end = P[P.length - 1];
    dot({ x: end[0], z: end[1] }, 12, '#19a866'); dot(line, 12, '#ffb400');
    // which way round
    const a = along(t, 14); g.save(); g.translate(X(a.x), Z(a.z)); g.rotate(Math.PI - a.ry); g.fillStyle = '#14213a'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -17); g.lineTo(13, 12); g.lineTo(-13, 12); g.closePath(); g.stroke(); g.fill(); g.restore();
    return c;
  }

  const button = (t: string, on: () => void, cls = '') => { const b = make('button', t, cls) as HTMLButtonElement; b.onclick = () => { h.tone(520, 0.06); on(); }; return b; };
  const bests = (v: RaceView) => {
    const d = make('div', '', 'best');
    if (!v.best.length) d.append(make('div', h.net() ? 'Nobody has a time here yet. Be the first!' : 'No time yet. Set your first one!'));
    v.best.slice(0, h.net() ? 3 : 1).forEach((b, i) => { const r = make('div'); r.append(make('span', h.net() ? `${i + 1}. ${b.name}` : 'Your best'), make('time', clockText(b.seconds))); d.append(r); });
    return d;
  };

  /** The group at the line: who is there, and what will be run. */
  function lobby(v: RaceView) {
    const s = v.setup, choose = (n: Partial<RaceSetup>) => send(['setup', { ...s, ...n }]), c = info(s.course), first = v.rows[0]?.name ?? '';
    const names = make('div', '', 'names'), courses = make('div', '', 'courses'), pair = make('div', '', 'pair'), row = make('div', '', 'row');
    v.rows.forEach((r, i) => names.append(make('span', i == v.you ? 'You' : r.name, i == v.you ? 'me' : '')));
    for (const o of COURSES) {
      const b = button('', () => choose({ course: o.id, laps: Math.min(s.laps, o.laps) }));
      b.append(make('i', o.icon), make('span', o.name), make('small', lengthText(tracks.get(o.id)!.length * 2)));
      b.setAttribute('aria-pressed', String(o.id == s.course)); b.disabled = !v.host; courses.append(b);
    }
    const seg = make('div', '', 'seg2');
    for (const [t, bike] of [['🏃 Run', false], ['🚲 Bike', true]] as const) { const b = button(t, () => choose({ bike })); b.setAttribute('aria-pressed', String(s.bike == bike)); b.disabled = !v.host; seg.append(b); }
    pair.append(seg);
    if (c.laps > 1) {
      const laps = make('div', '', 'laps'), less = button('−', () => choose({ laps: s.laps - 1 })), more = button('+', () => choose({ laps: s.laps + 1 }));
      less.setAttribute('aria-label', 'Fewer laps'); more.setAttribute('aria-label', 'More laps'); less.disabled = !v.host || s.laps < 2; more.disabled = !v.host || s.laps >= c.laps;
      laps.append(less, make('b', s.laps > 1 ? `${s.laps} laps` : '1 lap'), more); pair.append(laps);
    }
    const about = c.about + (s.laps > 1 ? `. ${s.laps} laps, ${lengthText(trackOf(s).length * 2 * s.laps).replace(' ', '\u00a0')}` : '');
    if (v.host) row.append(button('Leave', () => send(['leave']), 'alt2'), button('Start', () => send(['start']), 'go'));
    else row.append(button('Leave', () => send(['leave']), 'alt2'));
    box.replaceChildren(make('h2', '🏁 Race'), make('p', v.rows.length > 1 ? (v.host ? 'You came first: you choose.' : `${first} came first and chooses.`) : h.net() ? 'Alone you race three computer runners. Friends can join at the line.' : 'You race three computer runners.'), names, courses, make('p', about), picture(s), pair, bests(v), make('p', '', 'auto'), row);
  }

  /** The finish list. It goes on changing while others are still on their way. */
  function sheet(v: RaceView) {
    const me = mine(v)!, list = make('ol'), row = make('div', '', 'row'), c = info(v.setup.course), bestOne = v.best[0];
    v.order.forEach(i => {
      const r = v.rows[i], li = make('li', '', i == v.you ? 'me' : '');
      li.append(make('b', r.place ? String(r.place) : '–'), make('span', i == v.you ? 'You' : r.name), make('time', r.seconds != null ? clockText(r.seconds) : r.out ? RACE_WORDS.out[r.out] : 'On the way'));
      list.append(li);
    });
    const close = () => { send(['leave']); shown = null; };
    row.append(button('Close', close, 'alt2'));
    if (Math.hypot(h.me.x - line.x, h.me.z - line.z) < RACE.join) row.append(button('Race again', () => { close(); send(['join']); }, 'go'));
    const save = me.place ? h.save() : null;
    if (save) row.prepend(button('Save to Jerya', () => { close(); save(); }, 'go save'));
    const title = me.place == 1 ? '🥇 You won!' : me.place ? `${me.place == 2 ? '🥈' : me.place == 3 ? '🥉' : '🏁'} You came ${nth(me.place)}` : `🏁 ${me.out ? RACE_WORDS.out[me.out] : 'Finished'}`;
    box.replaceChildren(make('h2', title), make('p', `${c.name}, ${lengthText(trackOf(v.setup).length * 2 * v.setup.laps)}, ${v.setup.bike ? 'by bike' : 'on foot'}${me.seconds ? `. Your time: ${clockText(me.seconds)}` : ''}`), ...(v.record ? [make('div', h.net() ? 'New record of this course!' : 'Your new best time!', 'new')] : []), list, ...(bestOne && !v.record ? [bests(v)] : []), row);
  }

  function update(s: RaceState) {
    const was = state?.race, v = s.race, ran = running(was);
    state = s; at = performance.now();
    if (v && v.phase == 'countdown' && was?.phase != 'countdown') { said = ''; place = 0; const t = trackOf(v.setup), end = markAt(t, t.marks * v.setup.laps); scene.finish(Math.hypot(end.x - line.x, end.z - line.z) > 2 ? end : null); }
    if (ran && !v) h.toast('The race was interrupted');
    if (ran && v && mine(v)!.next > mine(was)!.next) h.tone(700 + (mine(v)!.next % 8) * 40, 0.12);
    if (v?.phase == 'racing' && was?.phase == 'countdown') { said = 'GO!'; big('GO!', true); h.tone(1040, 0.5); }
    if (ran && v && !running(v)) { if (mine(v)!.place) h.win(); else h.tone(180, 0.4); shown = v; }
    if (v?.phase == 'gathering' || running(v)) shown = null; else if (v && shown) shown = v;
  }
  function big(t: string, go = false) { count.hidden = false; count.textContent = t; count.className = ''; void count.offsetWidth; count.className = 'pop' + (go ? ' go' : ''); }

  /** Race bikes under everybody but the player, whose own is drawn by the game. */
  function bikes() {
    const now = new Set(state?.bikes);
    for (const id of now) {
      const c = isMe(id) ? undefined : actor(id), old = lent.get(id);
      if (old && old != c) give(id, old);
      if (c && c.act == ACT.ride && !c.bike) { c.bike = h.bike(); c.g.add(c.bike); lent.set(id, c); }
    }
    for (const [id, c] of lent) if (!now.has(id)) give(id, c);
  }
  function give(id: number, c: Actor) { lent.delete(id); if (c.bike) { c.g.remove(c.bike); c.bike = null; c.g.rotation.x = c.g.rotation.z = 0; } }

  join.onclick = () => { h.tone(520, 0.06); send(['join']); };
  quit.onclick = () => { if (performance.now() < sure) { send(['leave']); sure = 0; } else sure = performance.now() + 3000; };

  let goal: Heading | null = null, s = 0;
  return {
    /** Between the countdown and the finish: no fighting, no doors, no phone. */
    get on() { return running(); },
    get held() { return state?.race?.phase == 'countdown' && running(); },
    /** Somebody in a race: nobody walks around them. */
    racing: (id: number) => !!state?.on.includes(id),
    /** The next checkpoint, for the map. */
    get goal() { return running() ? goal : null; },
    /** The way from here to the end of this lap. */
    ahead(): [number, number][] {
      const v = state?.race; if (!v) return [];
      const t = trackOf(v.setup), lap = Math.floor((mine(v)!.next - 1) / t.marks) * t.length, from = s - lap;
      return [[h.me.x, h.me.z], ...t.course.path.filter((_, i) => t.way[i] > from)];
    },
    update,
    quit() { if (running()) { if (alone) alone.quit(); else send(['leave']); } },
    /** Playing online from now on: nothing is left of what happened alone. */
    reset() { for (const c of cast.values()) h.drop(c); cast.clear(); alone = null; state = shown = null; },
    get state() { return state; },
    line, tracks,
    /** Every frame, before the poses. play: the world goes on (only asked alone). */
    frame(dt: number, play: boolean) {
      if (!h.net() && play) {
        alone ??= createAlone({ world: h.world, me: h.me as any, free: h.free, prepare: h.prepare, ride: h.ride }); // any: the player has far more fields
        alone.step(dt);
        const now = alone.people;
        for (const [id, c] of cast) if (!now.some(p => p.look.id == id)) { lent.delete(id); h.drop(c); cast.delete(id); }
        for (const p of now) { let c = cast.get(p.look.id); if (!c) { cast.set(p.look.id, c = h.cast(p.look)); c.y = h.world.height(p.x, p.z); } c.x = p.x; c.z = p.z; c.ry = p.ry; c.sp = p.sp; c.act = p.act; }
        const n = alone.news(); if (n) update(n);
      }
      bikes();
      const v = state?.race, lob = v?.phase == 'gathering' ? v : null, open = lob ?? shown, on = running(), cover = !!open && !on;
      if (cover != covered) { covered = cover; document.body.classList.toggle('racebox', cover); h.cover(cover); box.hidden = !cover; drawn = ''; }
      if (open) {
        const key = JSON.stringify([open, !!h.save(), lob ? 0 : Math.hypot(h.me.x - line.x, h.me.z - line.z) < RACE.join]);
        if (key != drawn) { const y = box.scrollTop; drawn = key; if (lob) lobby(open); else sheet(open); box.scrollTop = y; } // the same buttons stay under the finger
        if (lob) { const w = Math.ceil(clock()); set(q(box, '.auto'), lob.rows.length > 1 && w > 0 ? `Starts by itself in ${w} s` : ''); }
      }
      join.hidden = cover || on || !state || !h.idle() || !h.free() || Math.hypot(h.me.x - line.x, h.me.z - line.z) > RACE.join;
      if (!join.hidden) set(q(join, 'span'), state!.waiting.length ? `${state!.waiting[0]}${state!.waiting.length > 1 ? ` and ${state!.waiting.length - 1} more` : ''} waiting for you` : 'Run or ride, 1 to 12 people');
      document.body.classList.toggle('racing', on);
      hud.hidden = quit.hidden = !on;
      arrow.hidden = !on || v?.phase != 'racing';
      if (!on || !v) { scene.step(dt, h.me, null); if (!v || !shown && !on) scene.finish(null); if (count.className != 'pop go') count.hidden = true; return; }
      const t = trackOf(v.setup), me = mine(v)!, last = t.marks * v.setup.laps, end = last * t.gap, m = goal = markAt(t, me.next), c = clock();
      s = progress(t, me.next, h.me.x, h.me.z);
      if (v.phase == 'countdown') { s = 0; const n = String(Math.max(1, Math.ceil(c))); if (n != said) { said = n; big(n); h.tone(+n > 3 ? 330 : 520, 0.18); } }
      scene.step(dt, h.me, { track: t, s, end: Math.min(end, Math.floor((me.next - 1) / t.marks) * t.length + t.length), next: m, after: me.next < last ? markAt(t, me.next + 1) : null, last: me.next == last });
      const rank = v.order.indexOf(v.you) + 1, left = Math.max(0, end - s) * 2, time = v.phase == 'racing' ? Math.max(0, c) : 0;
      if (rank != place) { place = rank; q(hud, '.place').innerHTML = `${rank}<small>/${v.rows.length}</small>`; }
      set(q(hud, '.time'), clockText(time, v.phase == 'racing' ? 1 : 0));
      set(q(hud, '.mark'), v.limit - time < 30 ? `Hurry! ${clockText(Math.max(0, v.limit - time), 0)} left` : `Checkpoint ${me.next}/${last}${v.setup.laps > 1 ? ` · Lap ${Math.floor((me.next - 1) / t.marks) + 1}/${v.setup.laps}` : ''}`);
      set(q(hud, '.left'), `${left < 995 ? Math.round(left) + ' m' : (left / 1000).toFixed(2) + ' km'} to go`);
      q(hud, '.way i').style.width = 100 * s / end + '%';
      const dx = m.x - h.me.x, dz = m.z - h.me.z, y = h.yaw(), a = Math.atan2(dx * Math.cos(y) - dz * Math.sin(y), -dx * Math.sin(y) - dz * Math.cos(y));
      (arrow.firstElementChild as SVGElement).style.transform = `rotate(${a}rad)`;
      arrow.classList.toggle('last', me.next == last);
      set(q(arrow, 'b'), Math.round(Math.hypot(dx, dz) * 2) + ' m');
      const ask = performance.now() < sure;
      quit.classList.toggle('sure', ask); set(quit, ask ? 'Give up?' : '🏳️');
    },
  };
}
