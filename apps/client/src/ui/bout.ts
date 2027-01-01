import { BOUT_WORDS as W } from '@pole/content';
import { ARENA, BOUT, BOUT_MODES, ratio, type ArenaBoard, type ScoreLine, type BoutMode, type BoutMsg, type BoutView } from '@pole/shared';
import './bout.css';

interface Actor { x: number; z: number; y?: number; jh?: number }
interface Setup {
  /** any: Three.js r128. */
  T: any; scene: any;
  me: Actor;
  net(): { bout(m: BoutMsg): void; actor(id: number): Actor | undefined; id: number } | null;
  /** Walking around online, nothing else open. */
  idle(): boolean;
  /** Turns the camera: everybody starts looking at the others. */
  face(): void;
  tone(f: number, d: number): void; win(): void;
  /** The board of the week, to write on the one at the gate. */
  board(top: ArenaBoard['top']): void;
}
/** The colours of the sides, and of each person when everyone is against everyone. */
const SIDES = ['#2f7bff', '#ff3b30'], EACH = ['#2f7bff', '#ff3b30', '#ffc53a', '#19c37d', '#b46bff', '#ff8a1f', '#25d0e6', '#ff6fb5'];
const fill = (s: string, o: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(o[k] ?? ''));
const node = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const button = (text: string, f: (b: HTMLButtonElement) => void, cls = '') => { const b = node('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.onclick = () => f(b); return b; };

/** The organised fights of the arena on this phone: the button at the ring, the list, the score, the count, the result. */
export function createBoutUi({ T, scene, me, net, idle, face, tone, win, board }: Setup) {
  const open = button('', () => tap()), menu = node('div'), bar = node('div'), big = node('div'), scores = button(W.board, () => { asking = true; send(['board']); });
  scores.id = 'boutboard';
  let asking = false, asked = false;
  open.id = 'boutopen'; menu.id = 'boutmenu'; bar.id = 'boutbar'; big.id = 'boutcount';
  menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', W.title); big.setAttribute('role', 'status');
  const quit = button('🏳️', () => { if (quit.className) return send(['leave']); quit.className = 'sure'; quit.textContent = W.sure; setTimeout(() => { quit.className = ''; quit.textContent = '🏳️'; }, 2500); });
  quit.id = 'boutquit'; quit.setAttribute('aria-label', W.giveUp);
  for (const e of [open, menu, bar, big, quit, scores]) { e.hidden = true; document.body.append(e); }
  let v: BoutView | null = null, at = 0, said = '', drawn = '', shown = false, hide = 0;

  const colour = (side: number) => (v?.mode == 'all' ? EACH : SIDES)[side] ?? '#fff';
  const sideName = (side: number) => (v?.mode == 'all' ? v.rows.find(r => r.side == side)?.name ?? '' : W.sides[side] ?? '');
  const mine = () => (v && v.you >= 0 ? v.rows[v.you] : null);
  const running = () => !!v && (v.phase == 'count' || v.phase == 'fight' || v.phase == 'pause');
  const send = (m: BoutMsg) => net()?.bout(m);
  const pop = (text: string, cls = '') => { big.textContent = text; big.className = ''; void big.offsetWidth; big.className = 'pop ' + cls; big.hidden = false; clearTimeout(hide); hide = window.setTimeout(() => { big.hidden = true; }, 1000); };

  // a coloured circle under every fighter: blue or red is seen from anywhere
  const flat = new T.RingGeometry(0.62, 0.9, 28).rotateX(-Math.PI / 2), marks: any[] = EACH.map(() => { const m = new T.Mesh(flat, new T.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -40 })); m.visible = false; m.renderOrder = 3; scene.add(m); return m; });

  function tap() {
    if (v?.phase == 'open') return send(['join']);
    menu.replaceChildren(node('h2', '', W.title), node('p', '', W.help));
    const grid = node('div', 'modes');
    for (const k of Object.keys(BOUT_MODES) as BoutMode[]) { const b = button('', () => { send(['open', k]); menu.hidden = true; }); b.dataset.mode = k; b.append(node('b', '', W.modes[k][0]), node('small', '', W.modes[k][1])); grid.append(b); }
    menu.append(grid, button(W.close, () => { menu.hidden = true; }, 'soft'));
    menu.hidden = false;
  }

  function result() {
    const you = mine(), good = you && v!.won == you.side;
    menu.replaceChildren(node('h2', '', v!.won == -1 ? W.draw : you ? (good ? W.won : W.lost) : fill(W.winner, { who: sideName(v!.won!) })));
    const list = node('ol');
    for (const r of [...v!.rows].sort((a, b) => +(b.side == v!.won) - +(a.side == v!.won) || a.side - b.side || b.kos - a.kos)) {
      const li = node('li', r == you ? 'me' : ''), dot = node('i'); dot.style.background = colour(r.side);
      li.append(dot, node('b', '', r.name), node('span', '', `${r.kos} ${W.kos}`)); list.append(li);
    }
    menu.append(list, button(W.ok, () => { menu.hidden = true; }));
    menu.hidden = false;
    if (good) win(); else tone(you ? 220 : 520, 0.25);
  }

  const lineOf = (s: ScoreLine) => fill(W.lineText, { wins: s[0], losses: s[1], kos: s[3], kd: ratio(s) });
  function showBoard({ top, me: mine }: ArenaBoard) {
    menu.replaceChildren(node('h2', '', W.best), node('p', '', W.again));
    const list = node('ol', 'best');
    top.forEach(([name, ...s], i) => { const li = node('li', i + 1 == mine?.place ? 'me' : ''); li.append(node('b', '', String(i + 1)), node('b', '', name), node('span', '', `${s[0]} ${W.head[0]} · ${W.head[1]} ${ratio(s)}`)); list.append(li); });
    menu.append(top.length ? list : node('p', 'none', W.nobody));
    if (mine) { const you = node('div', 'you'); you.append(node('b', '', mine.place ? fill(W.place, { n: mine.place }) : W.me), node('p', '', `${W.week}: ${lineOf(mine.week)}`), node('p', '', `${W.ever}: ${lineOf(mine.ever)}`)); menu.append(you); }
    menu.append(node('p', '', W.counts), button(W.ok, () => { menu.hidden = true; }));
    menu.hidden = false;
  }

  function drawBar() {
    bar.hidden = !v || v.phase == 'over';
    if (!v || bar.hidden) return;
    const key = JSON.stringify({ ...v, left: 0 });
    if (key != drawn) {
      drawn = key;
      const names = node('div', 'names');
      for (const r of v.rows) { const s = node('span', (r.up ? '' : 'out ') + (r.side == mine()?.side && r == mine() ? 'me' : ''), r.name); if (v.phase != 'open') s.style.borderColor = colour(r.side); names.append(s); }
      if (v.phase == 'open') {
        const row = node('div', 'row');
        if (v.host && v.mode == 'all') { const b = button(W.start, () => send(['start'])); b.disabled = v.need > 0; row.append(b); }
        if (v.you >= 0) row.append(button(W.leave, () => send(['leave']), 'soft'));
        bar.replaceChildren(node('b', 'head', `⚔️ ${W.modes[v.mode][0]} · ${v.need ? fill(W.waiting, { n: v.need }) : W.ready}`), names, row);
      } else {
        const head = node('div', 'score');
        if (v.mode != 'all') { const a = node('b', '', `${W.sides[0]} ${v.wins[0]}`), b = node('b', '', `${v.wins[1]} ${W.sides[1]}`); a.style.background = SIDES[0]; b.style.background = SIDES[1]; head.append(a, node('time'), b); } else head.append(node('time'));
        bar.replaceChildren(head, names);
        if (v.phase == 'pause') bar.append(node('p', '', v.won! < 0 ? W.drawRound : fill(W.wonRound, { who: sideName(v.won!) })));
        else if (mine() && !mine()!.up) bar.append(node('p', '', W.out));
      }
    }
    const time = bar.querySelector('time'), s = v.phase == 'fight' ? `${Math.floor(v.left / 60)}:${String(v.left % 60).padStart(2, '0')}` : fill(W.round, { n: v.round });
    if (time && time.textContent != s) time.textContent = s;
  }

  return {
    /** From the server, when something changed. */
    update(next: BoutView | null) {
      const before = v;
      v = next; at = performance.now();
      if (v?.phase == 'count' && v.you >= 0 && (before?.phase != 'count' || before.round != v.round)) { menu.hidden = true; face(); }
      const key = v ? `${v.phase} ${v.round} ${v.phase == 'count' ? v.left : ''}` : '';
      if (key != said && v) {
        if (v.phase == 'count' && v.left > 0) { pop(String(v.left)); tone(440, 0.12); }
        else if (v.phase == 'fight' && before?.phase == 'count') { pop(W.fight, 'now'); tone(880, 0.35); }
        // whoever comes by later does not see an old result
        else if (v.phase == 'over' && before && before.phase != 'over') result();
      }
      said = key;
      if (!v && shown) menu.hidden = true;
      shown = v?.phase == 'over';
      drawBar();
      quit.hidden = !running() || !mine();
      document.body.classList.toggle('bout', !quit.hidden);
    },
    board(b: ArenaBoard) { board(b.top); if (asking) { asking = false; showBoard(b); } },
    /** A few times a second. */
    hud() {
      // the board at the gate is written when somebody comes near
      const close = Math.hypot(me.x - ARENA.x, me.z - ARENA.z) < 45;
      if (close && !asked && net()) send(['board']);
      asked = close;
      const near = Math.hypot(me.x - ARENA.x, me.z - ARENA.z) < BOUT.near, can = idle() && near && !running() && menu.hidden && !(v?.phase == 'open' && (v.you >= 0 || v.rows.length >= (BOUT_MODES[v.mode] * 2 || BOUT.most)));
      open.hidden = !can;
      scores.hidden = !(idle() && near && !running() && menu.hidden);
      const text = v?.phase == 'open' ? `${W.join} · ${W.modes[v.mode][0]}` : W.organise;
      if (open.textContent != text) open.textContent = text;
      if (!menu.hidden && !near) menu.hidden = true;
      bar.classList.toggle('covered', !idle() && !mine());
      document.body.classList.toggle('boutbar', !bar.hidden && !bar.classList.contains('covered')); // the same place as "In the ring"
    },
    /** Once per picture. */
    frame() {
      const on = v && v.phase != 'open' && v.phase != 'over', n = net();
      marks.forEach((m, i) => {
        const r = on ? v!.rows[i] : undefined, a = r && n?.actor(r.id);
        m.visible = !!a && !!r!.up;
        if (a) { m.material.color.set(colour(r!.side)); m.position.set(a.x, ARENA.y + 0.12, a.z); }
      });
    },
    /** 1: I fight and the edge holds me. -1: others fight and I stay outside. 0: the ring is free. */
    get fence() { return !running() ? 0 : mine() ? 1 : -1; },
    get held() { return !!mine() && (v!.phase == 'count' || v!.phase == 'pause'); },
    get running() { return running(); },
    /** A menu or a result is open: the mouse is needed for it. */
    get isOpen() { return !menu.hidden; },
    get view() { return v; },
    get age() { return performance.now() - at; },
  };
}
