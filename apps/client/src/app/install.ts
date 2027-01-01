/** The button that puts the game on the home screen, and the invitation to do it. */
import { APP_WORDS as W } from '@pole/content';
import './app.css';

interface Ask extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
type Way = 'ask' | 'ios' | 'menu' | 'inside' | null;
const ICON = '/app/icon-192.png', KEY = 'polelife-app', AFTER = 4 * 60, AGAIN = 3 * 864e5, MOST = 3;

const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
/** Browsers inside another app cannot install anything. */
const inside = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Snapchat|Messenger|Line\//.test(ua);
export const installed = () => matchMedia('(display-mode: standalone)').matches || !document.fullscreenElement && matchMedia('(display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;

let ask: Ask | null = null, done = false;
const told = new Set<() => void>(), tell = () => { for (const f of told) f(); };
// heard at once: the browser says it only one time, often before the game is ready
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e as Ask; tell(); });
addEventListener('appinstalled', () => { ask = null; done = true; tell(); });

/** How this browser installs, null when it is done or not possible. */
export const way = (): Way => done || installed() ? null : inside ? 'inside' : ask ? 'ask' : apple ? 'ios' : /Android/.test(ua) && /Firefox|SamsungBrowser/.test(ua) ? 'menu' : null;

interface Kept { n: number; at: number }
const kept = (): Kept => { try { const k = JSON.parse(localStorage.getItem(KEY) || '{}'); return { n: Number(k.n) || 0, at: Number(k.at) || 0 }; } catch { return { n: 0, at: 0 }; } };
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text: string, f: () => void, cls = '') => { const b = el('button', text, cls); b.type = 'button'; b.onclick = f; return b; };

/** place: where the button of the title goes. calm: walking, nothing open, no fight or race. */
export function createInstall({ place, calm, toast }: { place: HTMLElement; calm(): boolean; toast(t: string): void }) {
  const root = el('div'), box = el('div', '', 'in'), card = el('div'), first = button('', () => open());
  root.id = 'install'; root.hidden = true; root.append(box);
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', W.title);
  card.id = 'getapp'; card.hidden = true;
  first.id = 'instb';
  const face = () => { const i = el('img'); i.src = ICON; i.alt = ''; i.width = i.height = 46; return i; }, words = (a: string, b: string) => { const s = el('span'); s.append(el('b', a), el('small', b)); return s; };
  first.append(face(), words(W.title, W.why));
  place.append(first);
  document.body.append(root, card);
  const close = () => { root.hidden = true; }, shut = () => { card.hidden = true; };
  root.onclick = e => { if (e.target == root) close(); };
  for (const t of ['keydown', 'keyup'] as const) root.addEventListener(t, e => { e.stopPropagation(); if (e.key == 'Escape') close(); });

  async function open() {
    shut();
    const w = way();
    if (w == 'ask' && ask) {
      const a = ask;
      ask = null; // it can be used only once, the browser sends another one later
      await a.prompt();
      if ((await a.userChoice).outcome == 'accepted') { done = true; toast(W.done); }
      tell();
      return;
    }
    if (!w || w == 'ask') return;
    const list = el('ol');
    for (const s of W.steps[w]) list.append(el('li', s));
    box.replaceChildren(face(), el('h2', W.title), el('p', W.why), list);
    if (w == 'inside') box.append(button(W.copy, () => { navigator.clipboard?.writeText(location.origin).then(() => toast(W.copied), () => toast(location.host)); }, 'main'));
    box.append(button(W.close, close));
    root.hidden = false;
  }

  card.append(face(), words(W.title, W.why), button(W.yes, () => void open(), 'main'), button('×', shut, 'x'));
  card.lastElementChild!.setAttribute('aria-label', W.later);
  const show = () => { first.hidden = !way(); if (!way()) { shut(); close(); } };
  told.add(show); show();

  // after some minutes of play, at a calm moment, and only a few times ever
  let played = 0;
  setInterval(() => {
    if (!card.hidden) { if (!calm()) shut(); return; }
    if (!way() || document.hidden || !calm() || ++played < AFTER) return;
    const k = kept();
    played = 0;
    if (k.n >= MOST || Date.now() - k.at < AGAIN) return;
    try { localStorage.setItem(KEY, JSON.stringify({ n: k.n + 1, at: Date.now() })); } catch { return; }
    card.hidden = false;
    setTimeout(shut, 20000);
  }, 1000);
  return { open: () => void open(), get can() { return !!way(); }, /** For the tests. */ hurry() { played = AFTER; } };
}
