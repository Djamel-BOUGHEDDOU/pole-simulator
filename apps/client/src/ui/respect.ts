import { REASONS, RESPECT, type Reason } from '@pole/content';
import type { BreakWhy, RespectNews } from '@pole/shared';
import './respect.css';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; }
const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));
/** A glass of tea. */
const TEA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.500 9h11l-1.200 11.500H7.700zM7 13h10"/><path d="M9.500 6.500c-1-1.200 1-1.800 0-3.200M14 6.500c-1-1.200 1-1.800 0-3.200"/></svg>';

function sheet(label: string, cls = '') {
  const root = make('div', '', 'rsp ' + cls), box = make('div', '', 'in');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', label);
  root.append(box);
  root.addEventListener('keydown', e => e.stopPropagation()); // not moves of the game
  document.body.append(root);
  return { root, box };
}

/** Asks what is wrong with this player. null: changed their mind. */
export function askReason(name: string): Promise<Reason | null> {
  return new Promise(done => {
    const { root, box } = sheet(`Report ${name}`), end = (r: Reason | null) => { root.remove(); done(r); };
    const who = make('p'), b = make('b', name);
    b.dir = 'auto';
    who.append('You report ', b, '.');
    box.append(make('h2', RESPECT.ask), who);
    for (const r of REASONS) { const e = make('button', r.label); e.type = 'button'; e.dataset.why = r.key; e.onclick = () => end(r.key); box.append(e); }
    const no = make('button', 'Cancel', 'plain');
    no.onclick = () => end(null);
    box.append(make('p', RESPECT.note), no);
    root.onclick = e => { if (e.target == root) end(null); };
    root.addEventListener('keydown', e => { if (e.key == 'Escape') end(null); });
    box.querySelector('button')!.focus({ preventScroll: true });
  });
}
export const thanks = (name: string) => RESPECT.thanks.replace('{name}', () => name);

export const warning = ([, n, most, minutes]: Extract<RespectNews, ['warn', ...unknown[]]>) => fill(n >= most - 1 ? RESPECT.last : RESPECT.first, { n, most, minutes });

/** The visit has ended for a while. again: back to the first screen. */
export function takeBreak(seconds: number, why: BreakWhy, again: () => void) {
  document.querySelector('.rsp.rest')?.remove();
  const { box } = sheet(RESPECT.title, 'rest'), until = Date.now() + seconds * 1000;
  box.innerHTML = TEA;
  const arabic = make('p', RESPECT.arabic), time = make('p', '', 'time'), go = make('button', 'Join again', 'main'), alone = make('button', 'Play alone until then', 'plain');
  arabic.lang = 'ar'; arabic.dir = 'rtl';
  time.setAttribute('role', 'timer');
  go.disabled = true;
  go.onclick = alone.onclick = again;
  box.append(make('h2', RESPECT.title), make('p', RESPECT.why[why]), make('p', RESPECT.text), arabic, time, go, alone);
  const tick = () => {
    const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    time.textContent = s ? fill(RESPECT.wait, { time: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }) : RESPECT.ready;
    go.disabled = s > 0;
    alone.hidden = !s;
    if (!s) clearInterval(timer);
  }, timer = setInterval(tick, 500);
  tick();
}
