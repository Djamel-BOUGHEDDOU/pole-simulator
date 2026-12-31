import './parts.css';

/** Pieces that several boards share: whose turn it is, the four colours with their symbols, and light movement. */
export const el = <T extends HTMLElement = HTMLElement>(h: string) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild as T; };
/** The place of a board: `root` itself when the panel already named it, else a new one inside. Empty, also when built again. */
export function frame(root: HTMLElement, id: string): HTMLElement {
  const old = root.classList.contains(id) ? root : root.querySelector<HTMLElement>(`:scope>.${id}`), box = old ?? el(`<div class="${id}"></div>`);
  if (!old) root.append(box);
  box.replaceChildren();
  return box;
}
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

const icon = (body: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
/** Every colour has a symbol, so nobody needs to see the colour. bg: the surface, ink: on it, deep: the same colour on paper. */
export const SUITS = [
  { name: 'Sun', bg: '#f4ae22', ink: '#2c1a00', deep: '#8a5000', shape: '<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4M4.6 4.6l2.8 2.8M16.6 16.6l2.8 2.8M4.6 19.4l2.8-2.8M16.6 7.4l2.8-2.8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' },
  { name: 'Sea', bg: '#1f66cf', ink: '#fff', deep: '#164d9e', shape: '<path d="M2 7.5q2.5-4 5 0t5 0 5 0 5 0M2 13.5q2.5-4 5 0t5 0 5 0 5 0M2 19.500q2.5-4 5 0t5 0 5 0 5 0" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round"/>' },
  { name: 'Star', bg: '#b52a68', ink: '#fff', deep: '#93194f', shape: '<path d="M5 5h14v14H5z" fill="currentColor"/><path d="M12 2.100l9.9 9.9-9.9 9.900L2.1 12z" fill="currentColor"/>' },
  { name: 'Leaf', bg: '#13834b', ink: '#fff', deep: '#0c6136', shape: '<path d="M4 20C3 9 9 3 21 3c0 12-6 18-17 17z" fill="currentColor"/><path d="M2.5 21.500L13 11" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' },
] as const;
export const suit = (i: number) => icon(SUITS[i].shape);
export const suitVars = (i: number) => `--bg:${SUITS[i].bg};--ink:${SUITS[i].ink};--deep:${SUITS[i].deep}`;
export const drawing = icon;

/** Lets `e` arrive from where `from` is or was. */
export function arrive(e: Element, from: DOMRect | undefined, ms = 320, delay = 0) {
  if (!from || calm()) return;
  const to = e.getBoundingClientRect();
  if (!to.width || !from.width) return;
  e.animate([{ transform: `translate(${from.x + from.width / 2 - to.x - to.width / 2}px,${from.y + from.height / 2 - to.y - to.height / 2}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: ms, delay, easing: 'cubic-bezier(.25,.8,.35,1)', fill: 'backwards' });
}

/** The line at the top of a board: who plays, and the seconds left. */
export function turnLine(parent: HTMLElement, total: number) {
  const e = el('<div class="turnline"><p role="status"></p><b></b><i></i></div>'), text = e.querySelector('p')!, secs = e.querySelector('b')!, bar = e.querySelector('i')!;
  parent.append(e);
  let end = 0, timer = 0;
  const tick = () => {
    const left = Math.max(0, (end - performance.now()) / 1000);
    secs.textContent = left ? String(Math.ceil(left)) : '';
    e.classList.toggle('late', left > 0 && left <= 5);
    bar.style.transform = `scaleX(${Math.min(1, left / total)})`;
    if (!left || !e.isConnected) { clearInterval(timer); timer = 0; }
  };
  return (t: string, mine: boolean, left: number) => {
    if (text.textContent != t) text.textContent = t;
    e.classList.toggle('mine', mine);
    end = performance.now() + left * 1000;
    timer ||= window.setInterval(tick, 200);
    tick();
  };
}
