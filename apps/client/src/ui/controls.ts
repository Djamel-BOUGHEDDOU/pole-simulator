import './controls.css';

/** Everything a key can do. The order is the order in the settings. */
const ACTIONS = {
  up: ['Walk forward', 'KeyW'], down: ['Walk back', 'KeyS'], left: ['Walk left', 'KeyA'], right: ['Walk right', 'KeyD'],
  jump: ['Jump, block', 'Space'], punch: ['Punch (hold: heavy)', 'KeyJ'], kick: ['Kick online, grab alone (hold: heavy)', 'KeyK'],
  use: ['Enter a building, action', 'KeyE'], talk: ['Hold to talk', 'KeyV'], map: ['Map', 'KeyM'], phone: ['Phone', 'KeyO'], chat: ['Chat, online', 'KeyC'], menu: ['Menu', 'KeyP'],
  lock: ['Lock on somebody', 'KeyL'], item: ['Throw item', 'KeyF'], next: ['Next item', 'KeyQ'], skate: ['Skateboard', 'KeyR'], greet: ['Greet', 'KeyG'], taunt: ['Taunt', 'KeyT'],
} as const;
export type Action = keyof typeof ACTIONS;
const NAMES = Object.keys(ACTIONS) as Action[], ALONE: Action[] = ['lock', 'item', 'next', 'skate', 'greet', 'taunt'];
const ARROWS: Record<string, Action> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const WALK = { up: 1, down: 1, left: 1, right: 1 };
const KEY = 'polelife-controls', TURN = 0.0023;

interface Saved { keys: Partial<Record<Action, string>>; look: boolean; speed: number; flip: boolean }
interface Setup {
  view: HTMLElement;
  /** Phones and tablets have their own buttons. */
  touch: boolean;
  /** True while the mouse belongs to the camera, false in menus. */
  walking(): boolean;
  turn(dx: number, dy: number): void;
  down(a: Action): void;
  up(a: Action): void;
}

/** Keyboard and mouse. Keys are places on the keyboard, not letters: WASD is ZQSD on a French one, without changing anything. */
export function createControls({ view, touch, walking, turn, down, up }: Setup) {
  const saved: Saved = { keys: {}, look: true, speed: 1, flip: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const a of NAMES) if (typeof s.keys?.[a] == 'string') saved.keys[a] = s.keys[a];
    if (typeof s.look == 'boolean') saved.look = s.look;
    if (s.speed >= 0.2 && s.speed <= 3) saved.speed = s.speed;
    saved.flip = s.flip === true;
  } catch { /* default */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* not kept */ } };
  let byCode = new Map<string, Action>(), letters: Map<string, string> | null = null;
  const taken = new Set<string>(NAMES.map(a => ACTIONS[a][1]));
  /** M for the map is the key with an M on it, wherever it is, unless that place already does something. Walking stays where the hand is. */
  function usual(a: Action): string {
    const code: string = ACTIONS[a][1];
    if (!letters || !code.startsWith('Key') || a in WALK) return code;
    const real = [...letters].find(([, l]) => l.toUpperCase() == code[3])?.[0];
    return real && !taken.has(real) ? real : code;
  }
  const codeOf = (a: Action) => saved.keys[a] ?? usual(a);
  const index = () => { byCode = new Map(NAMES.map(a => [codeOf(a), a])); };
  index();
  const nameOf = (code: string) => letters?.get(code)?.toUpperCase() ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ').replace(/(Left|Right)$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
  const label = (a: Action) => nameOf(codeOf(a));

  /* ---------- mouse ---------- */
  const locked = () => document.pointerLockElement == view, canLock = !touch && 'requestPointerLock' in view;
  let was = false, buttons = new Map<number, Action>();
  const lock = () => { if (canLock && saved.look && !locked()) try { void (view.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* the browser wants a click first */ } };
  const hint = document.createElement('div');
  hint.id = 'lookhint';
  hint.textContent = 'Click to look around with the mouse';
  hint.hidden = true;
  document.body.append(hint);
  const letGo = () => { for (const a of buttons.values()) up(a); buttons.clear(); };
  document.addEventListener('mousemove', e => { if (locked() && walking() && Math.abs(e.movementX) < 400) turn(e.movementX * TURN * saved.speed, e.movementY * TURN * saved.speed * (saved.flip ? -1 : 1)); });
  document.addEventListener('mousedown', e => {
    if (!locked() || !walking()) return;
    const a: Action | undefined = e.button == 0 ? 'punch' : e.button == 2 ? 'kick' : undefined;
    if (a && !buttons.has(e.button)) { buttons.set(e.button, a); down(a); }
  });
  document.addEventListener('mouseup', e => { const a = buttons.get(e.button); if (a) { buttons.delete(e.button); up(a); } });
  document.addEventListener('pointerlockchange', () => { if (!locked()) letGo(); });
  view.addEventListener('contextmenu', e => e.preventDefault());
  view.addEventListener('click', () => { if (walking()) lock(); });

  /* ---------- keys ---------- */
  const held = new Map<string, Action>();
  let asking: Action | null = null;
  const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  addEventListener('keydown', e => {
    if (asking) { e.preventDefault(); if (!e.repeat) answer(e.code); return; }
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = byCode.get(e.code) ?? ARROWS[e.code];
    if (!a) return;
    if (!(e.target instanceof HTMLButtonElement) || walking()) e.preventDefault();
    if (e.repeat || held.has(e.code)) return;
    held.set(e.code, a);
    down(a);
  });
  addEventListener('keyup', e => { const a = held.get(e.code); if (a) { held.delete(e.code); up(a); } });
  const free = () => { for (const a of held.values()) up(a); held.clear(); letGo(); };
  addEventListener('blur', free);

  /* ---------- settings ---------- */
  const sheet = document.createElement('div');
  sheet.id = 'controls';
  sheet.hidden = true;
  document.body.append(sheet);
  function draw() {
    const row = (a: Action) => `<div><span>${ACTIONS[a][0]}</span><button data-key="${a}"${asking == a ? ' class="ask"' : ''}>${asking == a ? 'Press a key' : esc(label(a))}</button></div>`;
    sheet.innerHTML = `<div class="in" role="dialog" aria-label="Controls"><h2>Controls</h2>
<h3>Mouse</h3><label><input type="checkbox" id="mlook"${saved.look ? ' checked' : ''}> The mouse always looks around, without holding a button</label>
<label><input type="checkbox" id="mflip"${saved.flip ? ' checked' : ''}> Mouse up looks down (inverted)</label>
<label for="mspeed">Speed</label><input type="range" id="mspeed" min="0.2" max="3" step="0.1" value="${saved.speed}">
<p>Left button: punch. Right button: kick. Hold for the heavy one. Esc gives the mouse back.</p>
<h3>Keys</h3><p>Click one, then press the new key.</p><div class="keys">${NAMES.filter(a => !ALONE.includes(a)).map(row).join('')}</div>
<h3>Only when you play alone</h3><div class="keys">${ALONE.map(row).join('')}</div>
<button class="alt" id="kreset">Put everything back</button><button class="go" id="kclose">Done</button></div>`;
  }
  const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  function answer(code: string) {
    const a = asking!;
    asking = null;
    if (code != 'Escape' && code != 'Tab' && !code.startsWith('Meta') && !ARROWS[code]) {
      const other = byCode.get(code);
      if (other && other != a) saved.keys[other] = codeOf(a); // they change places, so no action is ever without a key
      saved.keys[a] = code;
      index(); keep(); hints();
    }
    draw();
    sheet.querySelector<HTMLElement>(`[data-key=${a}]`)?.focus();
  }
  sheet.addEventListener('click', e => {
    const t = e.target as HTMLElement, k = t.closest<HTMLElement>('[data-key]');
    if (k) { asking = k.dataset.key as Action; draw(); } else if (t.id == 'kreset') { Object.assign(saved, { keys: {}, look: true, speed: 1, flip: false }); index(); keep(); hints(); draw(); } else if (t.id == 'kclose' || t == sheet) close();
  });
  sheet.addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (t.id == 'mlook') saved.look = t.checked;
    if (t.id == 'mflip') saved.flip = t.checked;
    if (t.id == 'mspeed') saved.speed = Number(t.value);
    keep();
  });
  function close() { asking = null; sheet.hidden = true; }
  function open() { free(); draw(); sheet.hidden = false; }

  /* ---------- guide: on the first screen, and small letters on the round buttons ---------- */
  const guide = document.createElement('div');
  guide.id = 'guide';
  /** alone: the round buttons do other things there. */
  let alone = true;
  function hints(online?: boolean) {
    if (online != null) alone = !online;
    const k = (...a: Action[]) => a.map(x => `<kbd>${esc(label(x))}</kbd>`).join('');
    guide.innerHTML = `<div>${k('up', 'left', 'down', 'right')}<span>Walk</span></div><div><kbd>Mouse</kbd><span>Look around</span></div><div><kbd>Left click</kbd>${k('punch')}<span>Punch</span></div><div><kbd>Right click</kbd>${k('kick')}<span>Kick</span></div><div>${k('jump')}<span>Jump</span></div><div>${k('use')}<span>Enter</span></div><div>${k('talk')}<span>Talk</span></div><div>${k('map')}<span>Map</span></div><div>${k('phone')}<span>Phone</span></div><div>${k('chat')}<span>Chat</span></div><button class="alt" id="gopen">Change the keys and the mouse</button>`;
    guide.querySelector<HTMLElement>('#gopen')!.onclick = open;
    for (const [id, a] of Object.entries({ ...(alone ? { bp: 'punch', bw: 'item' } : { bp: 'kick', bw: 'punch' }), bj: 'jump', ba: 'use', bl: 'lock', bx: 'next', bs: 'skate', bg: 'greet', bt: 'taunt', map: 'map', phoneb: 'phone', pause: 'menu', say: 'talk' }) as [string, Action][]) { const b = document.getElementById(id); if (b) b.dataset.hint = label(a); }
  }
  if (!touch) {
    document.documentElement.classList.add('keys');
    hints();
    (navigator as any).keyboard?.getLayoutMap?.().then((m: Iterable<[string, string]>) => { letters = new Map(m); index(); hints(); }, () => {}); // any: not in every browser. The letters printed on this keyboard
  }

  return {
    guide, open, close, label, codeOf, hints,
    get isOpen() { return !sheet.hidden; },
    get locked() { return locked(); },
    /** Once per frame: gives the mouse to the camera when the game goes on, and back when a menu opens. */
    frame() {
      const now = walking() && !!sheet.hidden;
      if (now != was) { was = now; if (now) lock(); else if (locked()) document.exitPointerLock(); if (!now) free(); }
      hint.hidden = !canLock || !saved.look || !now || locked();
    },
  };
}
