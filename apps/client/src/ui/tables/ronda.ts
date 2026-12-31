import { RONDA_SUITS, rondaNumber, rondaRank, rondaTakes, type RondaMove, type RondaPlay, type RondaView } from '../../../../../packages/shared/src/tables/ronda.ts';
import type { Board } from './board.ts';
import { countdown } from './countdown.ts';
import './ronda.css';

/* Our own drawings. Each is about 24 wide around 0, 0. */
const INK = ['#8a5a06', '#a3201c', '#1f4e86', '#2c6a26'];
const SUIT = [
  '<circle r="11.5" fill="#f0b429" stroke="#8a5a06" stroke-width="1.6"/><circle r="7.6" fill="#ffdc6e" stroke="#8a5a06"/><path d="M0-6.500 1.700-1.700 6.500 0 1.700 1.700 0 6.500-1.700 1.700-6.500 0-1.700-1.700Z" fill="#c67c0a"/>',
  '<path d="M-9.500-11H9.500C9.500-2 5 3 2.200 4V7.500H7.500V11.500H-7.500V7.500H-2.200V4C-5 3-9.500-2-9.500-11Z" fill="#d23a30" stroke="#7d1512" stroke-width="1.4"/><path d="M-9-7H9" stroke="#ffd257" stroke-width="2.600"/>',
  '<path d="M0-13 3.200-8.500V4H-3.200V-8.500Z" fill="#a9cdee" stroke="#1f4e86" stroke-width="1.300"/><path d="M0-11V4" stroke="#1f4e86" stroke-width=".8"/><rect x="-7.500" y="3.500" width="15" height="3.200" rx="1.600" fill="#f0b429" stroke="#1f4e86"/><rect x="-1.700" y="6.500" width="3.400" height="6" rx="1.400" fill="#1f4e86"/>',
  '<g transform="rotate(22)"><path d="M-4.500-11C-3-13.500 3-13.500 4.500-11 7-4 3 4 2.400 12.500H-2.400C-3 4-7-4-4.500-11Z" fill="#5ea845" stroke="#24561f" stroke-width="1.400"/><path d="M-5.500-5-8.500-7M5.400-2 8.500-4M-3.800 3-6.500 2" stroke="#24561f" stroke-width="2.400" stroke-linecap="round"/><path d="M-1-9V-3M1.500-1V4" stroke="#24561f" stroke-linecap="round"/></g>',
];
const PIPS: number[][][] = [
  [[50, 77]], [[50, 53], [50, 103]], [[50, 47], [50, 77], [50, 107]], [[32, 55], [68, 55], [32, 101], [68, 101]], [[32, 52], [68, 52], [50, 78], [32, 104], [68, 104]],
  [[33, 48], [67, 48], [33, 77], [67, 77], [33, 106], [67, 106]], [[31, 48], [69, 48], [31, 77], [69, 77], [31, 106], [69, 106], [50, 62]],
];
const FACE = '<circle cx="50" cy="60" r="13" fill="#f2c79c" stroke="#5a3515" stroke-width="1.500"/><circle cx="45.500" cy="59" r="1.600"/><circle cx="54.500" cy="59" r="1.600"/>';
const figure = (rank: number, c: string) => [
  // The page: a hat with a feather, a belt, short hair.
  `<path d="M36 64C34 50 40 46 50 46S66 50 64 64L60 56H40Z" fill="#5a3515"/>${FACE}<path d="M46 66Q50 69 54 66" fill="none" stroke="#5a3515" stroke-width="1.500"/><path d="M33 51Q50 57 67 51L61 41Q50 36 39 41Z" fill="${c}"/><path d="M61 45Q74 41 72 27Q62 30 61 45Z" fill="#f0b429" stroke="#8a5a06"/><path d="M29 124C29 92 36 78 50 76S71 92 71 124Z" fill="${c}"/><path d="M42 78 50 88 58 78" fill="#fff6df"/><path d="M29.500 110H70.500" stroke="#f0b429" stroke-width="5"/>`,
  // The horse, with its bridle.
  `<path d="M30 124C28 98 36 84 36 70 36 50 44 40 56 38L60 28 65 40C72 46 76 56 82 68 85 75 78 82 71 79L60 74C58 84 70 100 70 124Z" fill="#a8672f" stroke="#4d2a0e" stroke-width="2"/><path d="M56 37C38 38 29 54 30 74 30 86 24 94 24 108 34 100 38 88 38 74 38 56 46 46 58 43Z" fill="#4d2a0e"/><circle cx="62" cy="53" r="2.600"/><circle cx="78" cy="71" r="1.700"/><path d="M57 72 71 58M63 45 57 72M71 58 74 79" stroke="${c}" stroke-width="3.400" fill="none"/><path d="M31 112Q50 104 69 112V124H30Z" fill="${c}"/>`,
  // The king: crown, beard, coat with a white collar.
  `<path d="M26 124C24 94 34 80 50 78S76 94 74 124Z" fill="${c}"/><path d="M43 80H57L59 124H41Z" fill="#f0b429"/><path d="M32 88Q50 72 68 88L64 95Q50 84 36 95Z" fill="#fffdf6" stroke="#5a3515"/>${FACE}<path d="M37 61C37 82 45 88 50 88S63 82 63 61C59 69 55 66 50 66S41 69 37 61Z" fill="#7a5230"/><path d="M46 70H54" stroke="#f2c79c" stroke-width="2"/><path d="M34 51 31 30 41 39 50 26 59 39 69 30 66 51Z" fill="#f0b429" stroke="#8a5a06" stroke-width="1.800"/><circle cx="50" cy="43" r="3" fill="${c}"/>`,
][rank - 7];
const at = (suit: number, x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${SUIT[suit]}</g>`;
const name = (c: number) => `${rondaNumber(rondaRank(c))} of ${RONDA_SUITS[Math.floor(c / 10)]}`;

function face(c: number) {
  const suit = Math.floor(c / 10), rank = rondaRank(c), n = rondaNumber(rank), ink = INK[suit];
  const body = rank > 6 ? figure(rank, ink) + at(suit, 19, 124, 1.05) : PIPS[rank].map(([x, y]) => at(suit, x, y, rank ? [0, 1.35, 1.05, 1.2][rank] ?? 1 : 2.7)).join('');
  const corner = `<text x="7" y="31" ${n > 9 ? 'textLength="27" lengthAdjust="spacingAndGlyphs"' : ''}>${n}</text>`;
  return `<svg viewBox="0 0 100 150" role="img" aria-label="${name(c)}"><rect x="1" y="1" width="98" height="148" rx="10" fill="#fffaf0" stroke="#3a2c16" stroke-width="2"/><rect x="5" y="5" width="90" height="140" rx="7" fill="none" stroke="${ink}" stroke-width="1.200" opacity=".55"/>${body}<g class="n" fill="${ink}">${corner}<g transform="rotate(180 50 75)">${corner}</g></g></svg>`;
}

const HTML = `<div class="ronda"><div class="sides"></div>
 <div class="turn" role="status"><b></b><span class="sec"></span></div>
 <div class="cloth"><div class="slots">${Array.from({ length: 10 }, (_, r) => `<div class="slot"><i>${rondaNumber(r)}</i></div>`).join('')}</div><div class="sum" hidden></div></div>
 <p class="news" aria-live="polite"></p><div class="hand"></div></div>`;

const POINTS = (n: number) => `${n} ${n == 1 ? 'point' : 'points'}`;

function make(): Pick<Board, 'mount' | 'draw'> {
  let root: HTMLElement, h: Parameters<Board['mount']>[1], clock: (left: number) => void, seen = '', drawn = '', first = true;
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  const node = (cls: string, text = '') => { const e = document.createElement('span'); e.className = cls; e.textContent = text; return e; };

  /** What the last card did, for a moment, before the cards leave the table. */
  function show(p: RondaPlay, mine: boolean, dx: number) {
    root.querySelectorAll('.ghost').forEach(g => g.remove());
    const slots = root.querySelectorAll<HTMLElement>('.slot'), rank = rondaRank(p.card);
    root.style.setProperty('--dx', dx + 'px');
    root.style.setProperty('--dy', mine ? '190px' : '-190px');
    if (p.n == 1) { slots[rank].querySelector('.card')?.classList.add('laid'); return; }
    const ghost = (c: number, cls: string) => {
      const g = document.createElement('div');
      g.className = `card ghost ${cls}`; g.innerHTML = face(c);
      slots[rondaRank(c)].append(g);
      setTimeout(() => g.remove(), 1500);
    };
    p.took.forEach(c => ghost(c, ''));
    ghost(p.card, p.took.length ? 'over' : 'alone');
  }

  function news(v: RondaView, who: (i: number) => string, seat: number | null) {
    const p = v.last;
    if (v.calls.length && v.paid && (v.phase == 'deal' || (v.phase == 'end' && !p?.points))) {
      const to = v.paid.flatMap((n, i) => (n ? [`${team(v, i, who, seat)} +${n}`] : []));
      return `${v.calls.some(c => c.kind == 'tringla') ? 'Tringla' : 'Ronda'}: ${to.join(', ') || 'shared, no points'}`;
    }
    if (v.phase == 'count') return '';
    if (!p) return v.calls.length ? '' : 'Same number takes the card, and all that follow.';
    if (p.n == 1) return `${who(p.seat)} laid down a ${rondaNumber(rondaRank(p.card))}.`;
    const say = ['', '', 'Wahed!', 'Khamsa!', 'Achra!'][p.n];
    return [`${who(p.seat)} ${p.n > 2 ? 'took them all back' : `took ${p.took.map(c => rondaNumber(rondaRank(c))).join(', ')}`}.`, say, p.missa ? 'Missa!' : '', p.points ? `+${p.points}` : ''].filter(Boolean).join(' ');
  }
  const team = (v: RondaView, side: number, who: (i: number) => string, seat: number | null) => v.side.flatMap((s, i) => (s == side ? [i] : [])).sort((a, b) => +(b == seat) - +(a == seat)).map(who).join(' + ');

  return {
    mount(el, hooks) {
      h = hooks; el.innerHTML = HTML; root = el.querySelector('.ronda')!; seen = drawn = ''; first = true;
      clock = countdown(root, left => { const s = q('.sec'); s.textContent = left ? String(Math.ceil(left)) : ''; s.classList.toggle('low', left > 0 && left <= 5); });
    },
    draw(view, seat, names, turns, left) {
      const v = view as RondaView, who = (i: number) => (i == seat ? 'You' : names[i] ?? `Seat ${i + 1}`), mine = seat !== null && turns.includes(seat), my = seat === null ? 0 : v.side[seat];
      const sides = v.scores.map((_, i) => (i + my) % v.scores.length);

      q('.sides').classList.toggle('three', sides.length == 3);
      q('.sides').replaceChildren(...sides.map(i => {
        const box = document.createElement('div'); box.className = 'side'; box.classList.toggle('me', seat !== null && i == my);
        const top = node('score'); top.append(node('pts', String(v.scores[i])), node('of', `/ ${v.target}`), node('won', `${v.cards[i]} cards`)); top.querySelector('.won')!.setAttribute('aria-label', `${v.cards[i]} cards taken`);
        const bar = node('bar'), fill = document.createElement('i'); fill.style.width = `${Math.min(100, (v.scores[i] / v.target) * 100)}%`; bar.append(fill);
        box.append(top, bar);
        for (const p of v.side.flatMap((s, k) => (s == i ? [k] : [])).sort((a, b) => +(b == seat) - +(a == seat))) {
          const row = node('who' + (turns.includes(p) ? ' now' : '')), call = v.calls.find(c => c.seat == p), backs = node('backs');
          for (let k = 0; k < v.left[p]; k++) backs.append(node('back'));
          backs.setAttribute('aria-label', `${v.left[p]} cards in the hand`);
          row.append(node('name', who(p)), call ? node('call', (call.kind == 'ronda' ? 'Ronda' : 'Tringla') + (call.rank === undefined ? '' : ' ' + rondaNumber(call.rank))) : '', backs);
          box.append(row);
        }
        return box;
      }));

      const slots = root.querySelectorAll<HTMLElement>('.slot');
      slots.forEach((s, r) => {
        const c = v.table.find(x => rondaRank(x) == r), old = s.querySelector<HTMLElement>('.card:not(.ghost)');
        if (old?.dataset.c == String(c)) return;
        old?.remove();
        if (c === undefined) return;
        const card = document.createElement('div'); card.className = 'card'; card.dataset.c = String(c); card.innerHTML = face(c);
        s.prepend(card);
      });

      const key = v.last ? `${v.round}:${v.last.id}` : '';
      if (key && key != seen && !first) {
        const p = v.last!, i = sides.indexOf(v.side[p.seat]);
        show(p, p.seat == seat, p.seat == seat ? 0 : (i - (sides.length - 1) / 2) * 110);
        if (p.points && seat !== null) h.beep(v.side[p.seat] == my);
      }
      seen = key; first = false;

      const line = q('.turn'); line.classList.toggle('mine', mine);
      (line.firstElementChild as HTMLElement).textContent = v.phase == 'end' ? 'The match is over' : v.phase == 'count' ? 'The pack is empty: count the cards' : v.phase == 'deal' ? `Three new cards, ${v.deck} left in the pack` : mine ? 'Your turn: tap a card' : `${who(v.turn)} plays`;
      clock(v.phase == 'play' ? left : 0);
      q('.news').textContent = news(v, who, seat);
      q('.news').classList.toggle('good', !!v.last?.points && v.phase == 'play');

      const hand = q('.hand'), sig = JSON.stringify([v.hand, v.table, v.hot, mine, v.round]);
      if (sig != drawn) {
        const before = new Set([...hand.querySelectorAll<HTMLElement>('button')].map(b => b.dataset.c));
        hand.replaceChildren(...(v.hand ?? []).map(c => {
          const b = document.createElement('button'), took = rondaTakes(v.table, c).length, back = v.hot?.rank == rondaRank(c) ? [0, 1, 5, 10][v.hot.n] ?? 0 : 0;
          b.dataset.c = String(c); b.disabled = !mine; b.innerHTML = face(c);
          if (!before.has(String(c))) b.classList.add('dealt');
          if (mine && (took || back > 1)) b.append(node('takes' + (back ? ' hot' : ''), back ? `takes back +${back}` : `takes ${took}`));
          b.setAttribute('aria-label', name(c) + (took ? `, takes ${took}` : ''));
          b.onclick = () => { hand.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.classList.add('sent'); drawn = ''; h.send({ card: c } satisfies RondaMove); };
          return b;
        }));
        if (!v.hand?.length) hand.append(node('empty', seat === null ? 'You are watching' : v.phase == 'play' ? 'No cards left. Wait for the next three.' : ''));
        drawn = sig;
      }

      const sum = q('.sum'), end = v.phase == 'end', open = end || v.phase == 'count';
      sum.hidden = !open; sum.classList.toggle('late', end);
      if (open) {
        const best = Math.max(...v.scores), title = end ? sides.filter(i => v.scores[i] == best).map(i => team(v, i, who, seat)).join(' and ') + (seat !== null && v.scores[my] == best && v.side.filter(s => s == my).length == 1 ? ' win!' : v.side.length == 4 ? ' win!' : ' wins!') : `Cards above ${v.scores.length == 3 ? 13 : 20} are points`;
        sum.replaceChildren(node('title', title), ...sides.map(i => {
          const r = node('row'); r.append(node('name', team(v, i, who, seat)), node('add', v.count ? `${v.count.cards[i]} cards, +${v.count.add[i]}` : ''), node('all', POINTS(v.scores[i]))); return r;
        }));
        if (!end && v.count?.rest && v.count.to >= 0) sum.append(node('rest', `Last on the table: ${v.count.rest}, for ${team(v, v.count.to, who, seat)}.`));
      }
    },
  };
}

export const board: Board = {
  ...make(),
  title: 'Ronda', icon: '🃏',
  rules: [
    'Everybody gets three cards. Four cards lie on the table.',
    'Play one card. The same number takes the card on the table, and all that follow: a 5 takes 5, 6, 7 if they are there.',
    'After 7 comes 10. There is no 8 and no 9.',
    'No equal number? Your card stays on the table.',
    'Take the card that was laid just before you: Wahed, 1 point. If the next one takes it back: Khamsa, 5 points. And once more: Achra, 10.',
    'Take everything on the table: Missa, 1 point. Not with the very last card.',
    'Two equal cards in your hand: Ronda, 1 point. Three equal: Tringla, 5 points. The game announces them. The best one takes the points of all.',
    'When the pack is empty, whoever took last gets the cards on the table. Every card above 20 is a point, above 13 with three players.',
    'Four players make two teams, partners sit opposite each other.',
    'First to 21 points wins. Rules differ from town to town: these are the ones we play here.',
  ],
};
