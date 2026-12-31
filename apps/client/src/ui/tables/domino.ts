import { halves, pipsOf, type DominoView, type Tile } from '@pole/shared';
import type { Board } from './board.ts';
import { layChain } from './domino-chain.ts';
import './domino.css';

const DOTS: readonly (readonly (readonly [number, number])[])[] = [[], [[10, 10]], [[5.5, 5.5], [14.5, 14.5]], [[5.2, 5.2], [10, 10], [14.8, 14.8]], [[5.5, 5.5], [14.5, 5.5], [5.5, 14.5], [14.5, 14.5]], [[5.2, 5.2], [14.8, 5.2], [10, 10], [5.2, 14.8], [14.8, 14.8]], [[5.5, 4.6], [14.5, 4.6], [5.5, 10], [14.5, 10], [5.5, 15.4], [14.5, 15.4]]];
/** The dots of one half. On a tile that lies on its side they lie too. */
const half = (n: number, x: number, y: number, wide = false) => DOTS[n].map(([a, b]) => `<circle cx="${x + (wide ? b : a)}" cy="${y + (wide ? a : b)}" r="2.1"/>`).join('');
const face = (a: number, b: number, wide: boolean) => (wide
  ? `<svg viewBox="0 0 40 20">${half(a, 0, 0, true)}${half(b, 20, 0, true)}<path d="M20 3v14"/></svg>`
  : `<svg viewBox="0 0 20 40">${half(a, 0, 0)}${half(b, 0, 20)}<path d="M3 20h14"/></svg>`);
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const name = (t: Tile) => halves(t).join(' and ');

let root: HTMLElement, send: (m: unknown) => void, beep: (up: boolean) => void;
let picked: Tile | null = null, now: { v: DominoView; seat: number | null; names: string[]; turns: number[] } | null = null, lying = new Map<string, HTMLElement>(), round = 0, watch: ResizeObserver | null = null;
const q = (s: string) => root.querySelector(s) as HTMLElement;

function play(t: Tile, side: 0 | 1) { picked = null; beep(true); send(['play', t, side]); }
function tap(t: Tile, sides: number) {
  const { v } = now!, same = v.chain.length && halves(v.chain[0])[0] == halves(v.chain.at(-1)!)[1];
  if (!sides) return beep(false);
  if (sides < 3 || same) return play(t, sides & 2 ? 1 : 0);
  picked = picked == t ? null : t; // it fits both ends: which one?
  beep(true);
  draw();
}

function chain(v: DominoView) {
  const felt = q('.felt'), pad = 14, foot = 12, { tiles, u } = layChain(v.chain, v.before, felt.clientWidth - pad * 2, felt.clientHeight - pad * 2 - foot);
  if (v.round != round || v.chain.length < lying.size) { for (const e of lying.values()) e.remove(); lying.clear(); round = v.round; }
  const seen = new Set<string>();
  tiles.forEach((t, i) => {
    const key = halves(v.chain[i]).sort().join(''); // the same tile stays the same element and slides to its new place
    let e = lying.get(key);
    seen.add(key);
    if (!e) { e = el('div', 'tile new'); lying.set(key, e); felt.append(e); }
    const f = `${t.a}${t.b}${t.wide}`;
    if (e.dataset.f != f) { e.dataset.f = f; e.innerHTML = face(t.a, t.b, t.wide); }
    e.style.cssText = `width:${t.w - 1.5}px;height:${t.h - 1.5}px;transform:translate(${pad + t.x - t.w / 2 + 0.75}px,${pad + t.y - t.h / 2 + 0.75}px);border-radius:${u * 0.2}px`;
    const sides = picked == null ? 0 : v.can.find(c => c.tile == picked)?.sides ?? 0, side = i == 0 && sides & 1 ? 0 : i == tiles.length - 1 && sides & 2 ? 1 : -1;
    e.classList.toggle('open', side >= 0);
    e.onclick = side < 0 ? null : () => play(picked!, side as 0 | 1);
  });
  for (const [k, e] of lying) if (!seen.has(k)) { e.remove(); lying.delete(k); }
  felt.classList.toggle('empty', !tiles.length);
}

function players(v: DominoView, seat: number | null, names: string[], turns: number[]) {
  q('.who').replaceChildren(...names.map((n, i) => {
    const d = el('div', 'p'), l = v.last?.seat == i ? v.last : null;
    if (turns.includes(i)) d.classList.add('on');
    if (i == seat) d.classList.add('me');
    d.append(el('b', '', i == seat ? 'You' : n));
    const row = el('div', 'n'), tiles = el('span', 'left', String(v.counts[i]));
    tiles.setAttribute('aria-label', `${v.counts[i]} tiles`);
    row.append(tiles, el('span', 'score', `${v.scores[i]} pts`));
    d.append(row);
    if (l && l.what != 'play') d.append(el('em', '', l.what == 'pass' ? 'passes' : `draws ${l.n}`));
    return d;
  }));
}

function result(v: DominoView, seat: number | null, names: string[]) {
  const box = q('.result'), r = v.result;
  box.hidden = !r;
  if (!r) return;
  const who = r.winner == seat ? 'You' : names[r.winner];
  const rows = r.hands.map((h, i) => {
    const d = el('div', 'r'), tiles = el('span', 'tiles');
    if (i == r.winner) d.classList.add('won');
    tiles.innerHTML = h.map(t => `<i class="tile">${face(...halves(t), false)}</i>`).join('');
    d.append(el('b', '', i == seat ? 'You' : names[i]), tiles, el('span', 'sum', i == r.winner ? `+${r.points}` : String(pipsOf(h))));
    return d;
  });
  box.replaceChildren(el('h3', '', r.winner < 0 ? 'Blocked. Nobody scores' : `${who} ${r.winner == seat ? 'win' : 'wins'} the round`), el('p', '', r.kind == 'out' ? 'No tiles left.' : r.winner < 0 ? 'The fewest points are shared.' : 'Blocked: the fewest points win.'), ...rows);
}

function hand(v: DominoView, seat: number | null) {
  const box = q('.hand'), l = v.hand ?? [], mine = v.can.length > 0;
  box.hidden = seat == null;
  box.className = `hand ${l.length > 14 ? 'most' : l.length > 7 ? 'more' : ''} ${mine ? 'mine' : ''}`;
  box.replaceChildren(...l.map(t => {
    const b = el('button', 'tile') as HTMLButtonElement, sides = v.can.find(c => c.tile == t)?.sides ?? 0;
    b.innerHTML = face(...halves(t), false);
    b.setAttribute('aria-label', `${name(t)}${sides ? ', fits' : ''}`);
    b.dataset.tile = String(t);
    if (sides) b.classList.add('fits');
    if (picked == t) b.classList.add('picked');
    b.onclick = () => tap(t, sides);
    return b;
  }));
}

function actions(v: DominoView, seat: number | null) {
  const box = q('.act'), button = (t: string, cls: string, on: () => void) => { const b = el('button', cls, t) as HTMLButtonElement; b.onclick = on; return b; };
  if (v.must) box.replaceChildren(button(v.must == 'draw' ? `Nothing fits. Draw a tile` : 'Nothing fits. Pass', 'big', () => { beep(true); send([v.must]); }));
  else if (picked != null) {
    const ends = [halves(v.chain[0])[0], halves(v.chain.at(-1)!)[1]];
    box.replaceChildren(...ends.map((n, i) => {
      const b = button(`Next to the ${n}`, 'end', () => play(picked!, i as 0 | 1));
      b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 20 20">${half(n, 0, 0)}</svg>`);
      return b;
    }));
  } else box.replaceChildren(el('p', '', v.can.length ? (v.chain.length ? 'Tap a raised tile' : v.can.length == 1 ? 'You begin with the highest tile' : 'You begin, with any tile') : seat == null ? 'You watch. You can play in the next match' : ''));
}

function draw() {
  const { v, seat, names, turns } = now!;
  if (picked != null && !v.can.some(c => c.tile == picked)) picked = null;
  root.classList.toggle('turn', v.can.length > 0 || !!v.must);
  players(v, seat, names, turns);
  hand(v, seat);
  actions(v, seat);
  q('.yard b').textContent = String(v.pile);
  q('.yard').hidden = v.scores.length == 4;
  q('.goal').textContent = `Round ${v.round} · first to ${v.goal}`;
  result(v, seat, names);
  chain(v); // last: the others decide how much room is left
}

export const board: Board = {
  title: 'Domino', icon: '⚅',
  rules: [
    'Everybody gets 7 tiles. The highest double begins.',
    'Put a tile next to one end of the chain. The halves that touch must have the same number of dots.',
    'Nothing fits? Draw a tile until one does. When no tiles are left to draw, you pass.',
    'Whoever has no tiles left wins the round, and gets the dots on the tiles of all the others as points.',
    'When nobody can play, the round is blocked: the fewest dots win.',
    'The first one with 50 points wins the match.',
  ],
  mount(r, h) {
    root = r; send = h.send; beep = h.beep; picked = null; now = null; lying = new Map(); round = 0;
    r.classList.add('domino');
    r.innerHTML = '<div class="who"></div><div class="felt"><span class="goal"></span><span class="yard" title="Tiles to draw"><b></b> to draw</span><div class="result" hidden></div></div><div class="act"></div><div class="hand"></div>';
    watch?.disconnect();
    watch = new ResizeObserver(() => { if (now) chain(now.v); });
    watch.observe(q('.felt'));
  },
  draw(view, seat, names, turns) { now = { v: view as DominoView, seat, names, turns }; draw(); },
};
