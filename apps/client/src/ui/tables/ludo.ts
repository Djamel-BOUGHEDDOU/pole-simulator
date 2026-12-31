import { LUDO, ludo, ludoCorner, ludoSafe, ludoSquare, type LudoMove, type LudoView } from '../../../../../packages/shared/src/tables/ludo.ts';
import type { Board } from './board.ts';
import { SUITS, calm, el, suit, suitVars, turnLine } from './parts.ts';
import './ludo.css';

/** Places on the board, in squares: 15 x 15, the middle of a square ends in .5. For the corner at the bottom left, the others are turned. */
type Spot = [number, number];
const QUARTER: Spot[] = [[6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6]];
const turned = ([x, y]: Spot, quarters: number): Spot => { for (let k = 0; k < ((quarters % 4) + 4) % 4; k++) [x, y] = [15 - y, x]; return [x, y]; };
const ring = (square: number): Spot => { const [x, y] = QUARTER[square % LUDO.quarter]; return turned([x + 0.5, y + 0.5], (square / LUDO.quarter) | 0); };
/** Where a piece stands, before the board is turned towards the player. */
function spot(corner: number, p: number): Spot {
  const q = ludoSquare(corner, p);
  if (q >= 0) return ring(q);
  return p < 0 ? turned([3, 12], corner) : turned([7.5, p == LUDO.home ? 8.45 : 13.5 - (p - LUDO.lane)], corner);
}
const STEP = 115;
const DOTS = ['', '4', '08', '048', '0268', '02468', '023568'];

let ui: { draw: Board['draw'] };

function build(root: HTMLElement, h: { send(move: unknown): void; beep(up: boolean): void }) {
  const box = el('<div class="ludo"></div>');
  root.querySelector(':scope>.ludo')?.remove(); // built again for another table
  root.append(box);
  const line = turnLine(box, ludo.seconds);
  box.append(...el('<div><div class="field"></div><div class="foot"><div class="die" role="img"></div><div class="talk" role="status"><b></b><span></span></div><div class="ways"></div></div></div>').children);
  const q = (s: string) => box.querySelector(s) as HTMLElement, field = q('.field'), die = q('.die');
  let v: LudoView | null = null, me: number | null = null, face = 0, shown = -1, later = 0, pieces: HTMLButtonElement[][] = [], yards: HTMLElement[] = [];
  const send = (piece: number) => { h.beep(true); h.send({ piece } satisfies LudoMove); };

  const corner = (seat: number) => ludoCorner(seat, v!.at.length);
  /** My corner is always at the bottom left. */
  const spotOf = (c: number, piece: number, p: number): Spot => { const [x, y] = turned(spot(c, p), -face); return p < 0 ? [x + (piece % 2 ? 1.15 : -1.15), y + (piece > 1 ? 1.15 : -1.15)] : [x, y]; };
  const place = (seat: number, piece: number, p: number) => spotOf(corner(seat), piece, p);
  const pct = (n: number) => (n / 15) * 100 + '%';

  function ground() {
    const cell = ([x, y]: Spot, fill: string, more = '') => `<rect x="${x - 0.5}" y="${y - 0.5}" width="1" height="1" fill="${fill}" stroke="#b7a98a" stroke-width=".04"/>${more}`;
    const sign = ([x, y]: Spot, c: number, colour: string, s = 0.72) => `<svg x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" viewBox="0 0 24 24" color="${colour}">${SUITS[c].shape}</svg>`;
    let g = '';
    for (let c = 0; c < 4; c++) {
      const s = SUITS[c], [ax, ay] = turned([3, 12], c - face), used = v!.at.some((_, i) => corner(i) == c);
      g += `<rect x="${ax - 3}" y="${ay - 3}" width="6" height="6" fill="${s.bg}"${used ? '' : ' opacity=".45"'}/><rect x="${ax - 2.1}" y="${ay - 2.05}" width="4.2" height="4.1" rx="1" fill="#fffaf0"${used ? '' : ' opacity=".6"'}/>`;
      if (used) for (let i = 0; i < 4; i++) { const [x, y] = spotOf(c, i, -1); g += `<circle cx="${x}" cy="${y}" r=".82" fill="${s.bg}" opacity=".28"/>`; }
      for (let k = 0; k < LUDO.quarter; k++) {
        const n = c * LUDO.quarter + k, at = turned(ring(n), -face);
        g += k == 0 ? cell(at, s.bg, sign(at, c, s.ink)) : cell(at, '#fffaf0', ludoSafe(n) ? `<path d="M${at[0]} ${at[1] - 0.4}L${at[0] + 0.36} ${at[1] - 0.22}V${at[1] + 0.05}Q${at[0] + 0.3} ${at[1] + 0.32} ${at[0]} ${at[1] + 0.42}Q${at[0] - 0.3} ${at[1] + 0.32} ${at[0] - 0.36} ${at[1] + 0.05}V${at[1] - 0.22}Z" fill="#8b94a8"/>` : '');
      }
      for (let p = LUDO.lane; p < LUDO.home; p++) { const at = spotOf(c, 0, p); g += cell(at, s.bg, sign(at, c, s.ink, 0.5)); }
      const [a, b] = [turned([6, 9], c - face), turned([9, 9], c - face)];
      g += `<path d="M${a}L${b}L7.5 7.5Z" fill="${s.bg}" stroke="#fffaf0" stroke-width=".06"/>`;
    }
    field.innerHTML = `<svg viewBox="0 0 15 15" aria-hidden="true"><rect width="15" height="15" fill="#fffaf0"/>${g}</svg>`;
    yards = v!.at.map((_, i) => {
      const [x, y] = turned([3, 12], corner(i) - face), e = el('<div class="yard"></div>');
      e.style.cssText = `left:${pct(x - 3)};top:${pct(y < 7 ? 0 : 14)};color:${SUITS[corner(i)].ink}`;
      field.append(e);
      return e;
    });
    pieces = v!.at.map((l, i) => l.map((_, k) => {
      const b = el<HTMLButtonElement>(`<button class="piece" style="${suitVars(corner(i))}">${suit(corner(i))}<b>${k + 1}</b></button>`);
      b.onclick = () => { if (i == me && v!.turn == me && v!.can.includes(k)) send(k); };
      field.append(b);
      return b;
    }));
  }

  /** Everybody on their squares. Several on one square stand side by side, smaller. */
  function stand(wait: number) {
    const on = new Map<string, HTMLElement[]>();
    v!.at.forEach((l, i) => l.forEach((p, k) => {
      const [x, y] = place(i, k, p), key = x + ' ' + y, e = pieces[i][k];
      on.set(key, [...(on.get(key) ?? []), e]);
      e.classList.toggle('yarded', p < 0);
      e.dataset.at = key; e.style.transitionDelay = p < 0 && wait ? wait + 'ms' : '';
    }));
    for (const [key, l] of on) {
      const [x, y] = key.split(' ').map(Number), many = l.length > 1;
      l.forEach((e, k) => {
        const a = (k / l.length) * Math.PI * 2 - Math.PI * 0.75, r = many ? (l.length > 4 ? 0.42 : 0.27) : 0;
        e.classList.toggle('small', many);
        e.style.left = pct(x + Math.cos(a) * r * 1.25); e.style.top = pct(y + Math.sin(a) * r * 1.25);
      });
    }
  }
  /** Square by square. Returns how long it takes. */
  function walk(): number {
    const { seat, piece, from, to } = v!.last!, e = pieces[seat][piece], w = field.clientWidth / 15;
    if (calm() || !w) return 0;
    const end = place(seat, piece, to), path = [];
    for (let p = from; p <= to; p++) path.push(place(seat, piece, p));
    const ms = Math.max(2, path.length - 1) * STEP;
    e.style.transition = 'none';
    e.animate(path.map(([x, y]) => { const t = `translate(${(x - end[0]) * w}px,${(y - end[1]) * w}px)`; return { transform: t }; }), { duration: ms, easing: 'linear' }).onfinish = () => { e.style.transition = ''; };
    return ms;
  }

  function drawDie(roll: boolean) {
    die.innerHTML = Array.from({ length: 9 }, (_, i) => `<i${DOTS[v!.roll].includes(String(i)) ? ' class="dot"' : ''}></i>`).join('');
    die.setAttribute('aria-label', `The die: ${v!.roll}`);
    die.style.cssText = suitVars(corner(v!.turn));
    if (roll && !calm()) die.animate([{ transform: 'rotate(-300deg) scale(.5)' }, { transform: 'rotate(20deg) scale(1.15)', offset: 0.75 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  }
  function drawFoot(names: string[], mine: boolean) {
    const can = mine ? v!.can : [], ways = q('.ways'), a = v!.turn == me ? 'You' : names[v!.turn], l = v!.last;
    pieces.forEach((r, i) => r.forEach((e, k) => { const on = i == me && can.includes(k); e.classList.toggle('can', on); e.tabIndex = on ? 0 : -1; e.setAttribute('aria-label', `${i == me ? 'My' : names[i]} piece ${k + 1}`); }));
    // one button for pieces that would do the same thing
    const list = can.filter((k, i) => can.findIndex(o => v!.at[me!][o] == v!.at[me!][k]) == i);
    ways.hidden = !can.length; q('.talk').hidden = !!can.length;
    ways.replaceChildren(...list.map(k => {
      const from = v!.at[me!][k], to = from < 0 ? 0 : from + v!.roll, sq = ludoSquare(corner(me!), to);
      const hits = sq >= 0 && !ludoSafe(sq) && v!.at.some((o, i) => i != me && o.some(p => ludoSquare(corner(i), p) == sq));
      const b = el<HTMLButtonElement>(`<button class="${hits ? 'hit' : ''}" style="${suitVars(corner(me!))}"><b>${k + 1}</b><span>${from < 0 ? 'Out' : hits ? 'Hit!' : to == LUDO.home ? 'Home' : sq >= 0 && ludoSafe(sq) ? 'Safe' : to >= LUDO.lane ? 'Lane' : '+' + v!.roll}</span></button>`);
      b.onclick = () => send(k);
      return b;
    }));
    const talk = q('.talk').children, by = (i: number) => (i == me ? 'You' : names[i]);
    talk[0].textContent = v!.done ? `${l!.seat == me ? 'You win' : names[l!.seat] + ' wins'}!` : `${a} rolled ${v!.roll}`;
    talk[1].textContent = v!.done ? 'All four are home.' : v!.sixes == 3 ? 'Third six in a row: turn lost.' : !v!.can.length ? 'No piece can move.' : l?.hit.length ? `${by(l.seat)} sent ${[...new Set(l.hit.map(x => (x[0] == me ? 'you' : names[x[0]])))].join(' and ')} back.` : v!.roll == 6 ? 'A six: play, then roll again.' : '';
  }

  return {
    draw(view: unknown, seat: number | null, names: string[], turns: number[], left: number) {
      const was = v, next = view as LudoView, fresh = !was || was.at.length != next.at.length || seat != me || next.n < was.n;
      v = next; me = seat;
      if (fresh) { face = me == null ? 0 : corner(me); ground(); shown = -1; }
      const mine = me != null && turns.includes(me), l = v.last;
      yards.forEach((e, i) => { e.textContent = i == me ? 'You' : names[i]; e.classList.toggle('on', !v!.done && i == v!.turn); });
      const moved = !fresh && l && was!.n != v.n && was!.at[l.seat][l.piece] == l.from && v.at[l.seat][l.piece] == l.to;
      const ms = moved ? walk() : 0;
      stand(ms);
      line(v.done ? 'The match is over' : mine ? 'Your turn: choose a piece' : `${v.turn == me ? 'Your' : names[v.turn] + '’s'} turn`, mine, v.done ? 0 : left);
      if (moved && l!.hit.length) h.beep(!l!.hit.some(x => x[0] == me));
      else if (mine && !fresh && was!.n != v.n) h.beep(true);
      clearTimeout(later);
      const rolled = v.n != shown;
      const foot = () => { shown = v!.n; drawDie(rolled && !v!.done); drawFoot(names, mine); };
      if (ms) { drawFoot(names, false); q('.talk').children[0].textContent = ''; q('.talk').children[1].textContent = ''; later = window.setTimeout(foot, ms); } else foot();
    },
  };
}

export const board: Board = {
  title: 'Ludo', icon: '🎲',
  rules: [
    'Bring your four pieces around the board and home. The first with all four home wins.',
    'The die rolls by itself. You choose which piece moves: touch it, or its button below.',
    'A six brings a piece out of the yard. After a six you roll again, but the third six in a row is lost.',
    'Land on somebody and their piece goes back to its yard.',
    'On the squares with a shield, and on the four coloured starts, nobody can be hit.',
    'Your own lane is safe too. Home needs the exact number.',
  ],
  mount(root, h) { ui = build(root, h); },
  draw(...a) { ui.draw(...a); },
};
