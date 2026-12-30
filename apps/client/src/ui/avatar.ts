import { AVATAR_TABS } from '@pole/content';
import { rollAvatar, type Avatar } from '@pole/shared';
import './avatar.css';

export interface Choice { av: Avatar; g: 'm' | 'f'; hj: number }
interface Hooks { change(c: Choice): void; done(c: Choice): void; turn(px: number): void }

/** The wardrobe: choices at the bottom, the real character in the game world above. */
export function createWardrobe(h: Hooks) {
  const root = document.createElement('section');
  root.id = 'wardrobe';
  root.hidden = true;
  root.setAttribute('aria-label', 'Your look');
  root.innerHTML = '<div class="turn"></div><div class="sheet"><div class="tabs" role="tablist"></div><div class="rows"></div><div class="end"><button class="dice">Surprise me</button><button class="go ok">Done</button></div></div>';
  document.body.append(root);
  const el = (s: string) => root.querySelector(s) as HTMLElement;
  let c: Choice | null = null, tab = 0;

  const value = (p: string) => p == 'hj' ? c!.hj : c!.av[p as keyof Avatar];
  const scarf = () => c!.g == 'f' && !!c!.hj;
  const shown = (only?: string) => !only || (only == 'girl' ? c!.g == 'f' : only == 'scarf' ? scarf() : only == 'hair' ? !scarf() : c!.av.hat > 0);

  function draw() {
    el('.tabs').innerHTML = AVATAR_TABS.map((t, i) => `<button role="tab" data-t="${i}" aria-selected="${i == tab}">${t.tab}</button>`).join('');
    el('.rows').innerHTML = AVATAR_TABS[tab].rows.filter(r => shown(r.only)).map(r => {
      const b = (i: number, name: string, colour?: string) => `<button data-p="${r.part}" data-i="${i}" aria-pressed="${value(r.part) == i}"${colour ? ` class="dot" style="--c:${colour}" aria-label="${name}"` : ''}>${colour ? '' : name}</button>`;
      const k = r.first ? 1 : 0;
      return `<h3>${r.label}</h3><div class="row" role="group" aria-label="${r.label}">${r.first ? b(0, r.first) : ''}${(r.names ?? []).map((n, i) => b(i, n)).join('')}${(r.colours ?? []).map(([n, col], i) => b(i + k, n, col)).join('')}</div>`;
    }).join('');
  }

  root.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b || !c) return;
    if (b.dataset.t) { tab = +b.dataset.t; el('.rows').scrollTop = 0; return draw(); }
    if (b.classList.contains('ok')) { const r = c; close(); return h.done(r); }
    if (b.classList.contains('dice')) c = { ...c, av: rollAvatar(Math.random) };
    else if (b.dataset.p == 'hj') c = { ...c, hj: +b.dataset.i! };
    else c = { ...c, av: { ...c.av, [b.dataset.p!]: +b.dataset.i! } };
    draw();
    h.change(c);
  });

  // drag beside the character to turn around it
  const area = el('.turn');
  let last: number | null = null;
  area.addEventListener('pointerdown', e => { last = e.clientX; area.setPointerCapture(e.pointerId); });
  area.addEventListener('pointermove', e => { if (last != null) { h.turn(e.clientX - last); last = e.clientX; } });
  for (const n of ['pointerup', 'pointercancel']) area.addEventListener(n, () => { last = null; });

  function close() { root.hidden = true; document.body.classList.remove('dressing'); c = null; }
  return {
    open(start: Choice) { c = { ...start, av: { ...start.av } }; tab = 0; root.hidden = false; document.body.classList.add('dressing'); draw(); },
    /** How far the middle of the free area is from the middle of the screen, in pixels. */
    shift(): [number, number] {
      const r = el('.sheet').getBoundingClientRect();
      return innerWidth > innerHeight ? [(innerWidth - r.left) / 2, 0] : [0, (innerHeight - r.top) / 2];
    },
  };
}
