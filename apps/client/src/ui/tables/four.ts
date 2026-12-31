import { FOUR, four, fourDrop, type FourMove, type FourView } from '../../../../../packages/shared/src/tables/four.ts';
import type { Board } from './board.ts';
import { calm, el, suit, suitVars, turnLine } from './parts.ts';
import './four.css';

/** Seat 0 plays suns, seat 1 plays the sea. */
const disc = (seat: number) => `<span class="disc" style="${suitVars(seat)}">${suit(seat)}</span>`;

let ui: { draw: Board['draw'] };

function build(root: HTMLElement, h: { send(move: unknown): void; beep(up: boolean): void }) {
  const box = el('<div class="four"></div>');
  root.querySelector(':scope>.four')?.remove(); // built again for another table
  root.append(box);
  const line = turnLine(box, four.seconds);
  box.append(...el(`<div><div class="sides">${[0, 1].map(i => `<div>${disc(i)}<p><b></b><span class="wins"></span></p></div>`).join('')}</div><div class="grid">${'<i></i>'.repeat(FOUR.cols * FOUR.rows)}<div class="cols"></div></div><p class="event" role="status"></p></div>`).children);
  const q = (s: string) => box.querySelector(s) as HTMLElement, cells = [...box.querySelectorAll<HTMLElement>('.grid>i')], sides = [...q('.sides').children];
  let v: FourView | null = null, me: number | null = null;
  const cols = Array.from({ length: FOUR.cols }, (_, col) => {
    const b = el<HTMLButtonElement>(`<button aria-label="Column ${col + 1}"><span></span></button>`);
    b.onclick = () => { h.beep(true); h.send({ col } satisfies FourMove); };
    return b;
  });
  q('.cols').append(...cols);

  return {
    draw(view: unknown, seat: number | null, names: string[], turns: number[], left: number) {
      const was = v; v = view as FourView; me = seat;
      const mine = me != null && turns.includes(me), who = (i: number) => (i == me ? 'You' : names[i]), over = v.phase != 'play', winner = v.line.length ? v.cells[v.line[0]] : -1;
      cells.forEach((e, c) => {
        const o = v!.cells[c], now = e.firstElementChild ? Number(e.dataset.o) : -1;
        if (o != now) {
          e.dataset.o = String(o);
          e.innerHTML = o < 0 ? '' : disc(o);
          const row = (c / FOUR.cols) | 0;
          if (o >= 0 && was && c == v!.last && !calm()) e.firstElementChild!.animate([{ transform: `translateY(-${(row + 1) * 112}%)`, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'none', offset: 0.7, easing: 'ease-out' }, { transform: `translateY(-${row * 4 + 4}%)`, offset: 0.84, easing: 'ease-in' }, { transform: 'none' }], 230 + row * 60);
        }
        e.className = [c == v!.last ? 'last' : '', v!.line.includes(c) ? 'won' : v!.line.length ? 'pale' : ''].join(' ');
      });
      cols.forEach((b, i) => { b.disabled = !mine || fourDrop(v!.cells, i) < 0; b.style.cssText = suitVars(me ?? 0); });
      sides.forEach((e, i) => {
        e.classList.toggle('on', !over && v!.turn == i);
        e.querySelector('b')!.textContent = who(i);
        e.querySelector('.wins')!.innerHTML = [0, 1].map(k => `<u class="${v!.wins[i] > k ? 'yes' : ''}"></u>`).join('');
        (e as HTMLElement).setAttribute('aria-label', `${v!.wins[i]} rounds won`);
      });
      line(v.phase == 'done' ? 'The match is over' : over ? `Round ${v.round} is over` : mine ? 'Your turn: choose a column' : `${names[v.turn]} is thinking`, mine, over ? 0 : left);
      const match = v.phase == 'done' ? (v.wins[0] == v.wins[1] ? -1 : v.wins[0] > v.wins[1] ? 0 : 1) : -2;
      q('.event').textContent = match == -1 ? 'The match is a draw.' : match >= 0 ? `${who(match)} win${match == me ? '' : 's'} the match, ${Math.max(...v.wins)} to ${Math.min(...v.wins)}!`
        : winner >= 0 ? `${who(winner)} win${winner == me ? '' : 's'} this round. The next one begins soon.` : over ? 'The board is full: a draw.' : `Round ${v.round} of ${FOUR.rounds}`;
      if (was && was.n != v.n && me != null) { if (winner >= 0) h.beep(winner == me); else if (mine) h.beep(true); }
    },
  };
}

export const board: Board = {
  title: 'Four in a row', icon: '🔵',
  rules: [
    'Touch a column: your piece falls to the lowest free place.',
    'Four of yours in a line win the round: across, up, or on a slope.',
    'A full board is a draw.',
    'Best of three rounds. The other person begins the next one.',
  ],
  mount(root, h) { ui = build(root, h); },
  draw(...a) { ui.draw(...a); },
};
