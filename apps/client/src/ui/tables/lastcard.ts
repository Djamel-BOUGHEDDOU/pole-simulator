import { lastcard, lastcardFace, type LastcardMove, type LastcardView } from '../../../../../packages/shared/src/tables/lastcard.ts';
import type { Board } from './board.ts';
import { SUITS, arrive, calm, drawing, el, suit, suitVars, turnLine } from './parts.ts';
import './lastcard.css';

const SIGN = {
  skip: drawing('<path d="M3.5 16C5 6 16 5 19 13.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M21.8 9.800L19.6 16.4 13.6 12.900z" fill="currentColor"/><circle cx="11.5" cy="18.5" r="2.8" fill="currentColor"/>'),
  back: drawing('<path d="M4 8.500h13M20 15.500H7" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M15 3.500l6 5-6 5zM9 10.500l-6 5 6 5z" fill="currentColor"/>'),
};
const FAN = `<span class="fan">${SUITS.map((_, i) => `<i style="${suitVars(i)}">${suit(i)}</i>`).join('')}</span>`;
const WORD = { skip: 'skip', back: 'turn back', two: 'take two', choose: 'choose a colour', four: 'choose and take four' } as Record<string, string>;
const nameOf = (c: number) => { const f = lastcardFace(c); return (WORD[f.kind] ?? f.kind) + (f.colour < 0 ? '' : ' ' + SUITS[f.colour].name); };

/** The front of a card: the horseshoe arch of an old door, the number inside. */
function front(c: number): string {
  const f = lastcardFace(c), sign = f.kind == 'skip' || f.kind == 'back' ? SIGN[f.kind] : f.kind == 'two' ? '+2' : f.kind == 'four' ? '+4' : f.kind == 'choose' ? '★' : f.kind, own = f.colour < 0 ? '' : suit(f.colour);
  return `<span class="corner">${sign}${own}</span><span class="arch">${own ? `<em>${sign}</em>${own}` : FAN}</span>`;
}
const vars = (c: number) => { const f = lastcardFace(c); return f.colour < 0 ? '--bg:#1b2140;--ink:#fff;--deep:#1b2140' : suitVars(f.colour); };
const order = (c: number) => { const f = lastcardFace(c); return (f.colour < 0 ? 4 : f.colour) * 1000 + ['skip', 'back', 'two', 'choose', 'four'].indexOf(f.kind) * 20 + 20 + (Number(f.kind) || 0); };

let ui: { draw: Board['draw'] };

function build(root: HTMLElement, h: { send(move: unknown): void; beep(up: boolean): void }) {
  const box = el('<div class="lastcard"></div>');
  root.querySelector(':scope>.lastcard')?.remove(); // built again for another table
  root.append(box);
  const line = turnLine(box, lastcard.seconds);
  box.append(...el(`<div><div class="people"></div>
    <div class="middle"><button class="pile" aria-label="Take a card"><span class="cover"></span><span class="cover"></span><span class="cover top"></span><b>Take</b></button><div class="heap"></div>
      <div class="side"><div class="colour"></div><p class="next"></p></div></div>
    <p class="event" role="status"></p><div class="acts"></div><div class="hand"></div>
    <div class="pick" hidden><p>Which colour?</p><div></div><button class="no">Not this card</button></div></div>`).children);
  const q = (s: string) => box.querySelector(s) as HTMLElement;
  const people = q('.people'), pile = q('.pile') as HTMLButtonElement, heap = q('.heap'), hand = q('.hand'), pick = q('.pick');
  const cards = new Map<number, HTMLButtonElement>();
  let v: LastcardView | null = null, me: number | null = null, chosen = -1;

  const send = (m: LastcardMove) => { h.beep(true); h.send(m); };
  const shut = () => { chosen = -1; pick.hidden = true; };
  SUITS.forEach((s, i) => {
    const b = el<HTMLButtonElement>(`<button style="${suitVars(i)}">${suit(i)}<b>${s.name}</b></button>`);
    b.onclick = () => { if (chosen >= 0) send({ t: 'play', card: chosen, colour: i }); shut(); };
    pick.children[1].append(b);
  });
  (pick.querySelector('.no') as HTMLElement).onclick = shut;
  pile.onclick = () => send({ t: 'take' });

  function tap(c: number) {
    if (!v?.can.includes(c)) { const b = cards.get(c)!; if (!calm()) b.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], 180); return; }
    if (lastcardFace(c).colour >= 0) return send({ t: 'play', card: c });
    chosen = c; pick.hidden = false; h.beep(true);
  }

  function drawPeople(names: string[], was: LastcardView | null) {
    while (people.children.length > v!.counts.length) people.lastChild!.remove();
    while (people.children.length < v!.counts.length) people.append(el('<div><span></span><b></b><em></em></div>'));
    people.style.setProperty('--cols', String(v!.counts.length > 5 ? Math.ceil(v!.counts.length / 2) : v!.counts.length));
    v!.counts.forEach((n, i) => {
      const e = people.children[i] as HTMLElement, one = n == 1 && !v!.done;
      e.className = [!v!.done && i == v!.turn ? 'on' : '', !v!.done && i == v!.next ? 'then' : '', i == me ? 'me' : '', one ? 'one' : ''].join(' ');
      e.children[0].textContent = i == me ? 'You' : names[i];
      e.children[1].textContent = String(n);
      e.children[2].textContent = n == 0 ? 'Winner' : one ? 'Last card' : '';
      if (was && was.counts[i] != n && !calm()) e.children[1].animate([{ scale: '1.7' }, { scale: '1' }], 300);
    });
  }

  function drawHand(fresh: boolean) {
    const mine = v!.can.length > 0, list = [...v!.hand].sort((a, b) => order(a) - order(b) || a - b);
    for (const [c, b] of cards) if (!list.includes(c)) { b.remove(); cards.delete(c); }
    // rows of at most eight: every card keeps a piece as wide as a thumb
    const rows = Math.min(3, Math.ceil(list.length / 8)) || 1, per = Math.ceil(list.length / rows);
    hand.style.setProperty('--gap', rows > 2 ? '42px' : '60px');
    hand.style.setProperty('--rows', String(rows));
    let late = 0;
    list.forEach((c, k) => {
      let b = cards.get(c); const isNew = !b;
      if (!b) { b = el<HTMLButtonElement>(`<button class="card" style="${vars(c)}" aria-label="${nameOf(c)}">${front(c)}</button>`); b.onclick = () => tap(c); cards.set(c, b); }
      if (hand.children[k] != b) hand.insertBefore(b, hand.children[k] ?? null);
      const row = (k / per) | 0, inRow = Math.min(per, list.length - row * per);
      b.style.setProperty('--i', String(k % per)); b.style.setProperty('--n', String(Math.max(1, inRow - 1))); b.style.setProperty('--up', String(rows - 1 - row));
      b.classList.toggle('can', v!.can.includes(c)); b.classList.toggle('dim', mine && !v!.can.includes(c)); b.classList.toggle('drew', c == v!.drew);
      if (isNew && !fresh) arrive(b, pile.getBoundingClientRect(), 380, 90 * late++);
    });
  }

  function drawHeap(was: LastcardView | null, from: DOMRect | undefined) {
    if (was && was.top == v!.top && heap.children.length) return;
    if (!was) heap.replaceChildren();
    const c = el(`<div class="card" style="${vars(v!.top)};--r:${was ? ((v!.top * 37) % 15) - 7 : 0}deg" aria-label="${nameOf(v!.top)}">${front(v!.top)}</div>`);
    heap.append(c);
    while (heap.children.length > 3) heap.firstChild!.remove();
    arrive(c, from, 340);
  }

  function said(names: string[]): string {
    const l = v!.last, who = (i: number) => (i == me ? 'You' : names[i]), a = who(l.seat), s = l.seat == me ? '' : 's';
    switch (l.t) {
      case 'start': return `${a} begin${s}.`;
      case 'take': return l.n ? `${a} take${s} a card.` : `Nothing left to take.`;
      case 'keep': return `${a} keep${s} it.`;
      case 'call': return `${a}: “Last card!”`;
      case 'catch': return `${a} caught ${l.to == me ? 'you' : names[l.to!]}! Two more cards.`;
      case 'play': {
        const f = lastcardFace(l.card!), t = l.to == null ? '' : l.n != null ? ` ${who(l.to)} take${l.to == me ? '' : 's'} ${l.n}.` : f.kind == 'skip' || v!.counts.length == 2 ? ` ${who(l.to)} wait${l.to == me ? '' : 's'}.` : '';
        return f.colour < 0 ? `${a} chose ${SUITS[v!.colour].name}.${t}` : `${a}: ${nameOf(l.card!)}.${t}`;
      }
    }
  }

  function drawActs(names: string[]) {
    const list: HTMLElement[] = [], b = (t: string, cls: string, m: LastcardMove) => { const e = document.createElement('button'); e.textContent = t; e.className = cls; e.onclick = () => send(m); list.push(e); };
    if (me != null && !v!.done) {
      if (v!.open == me || (v!.hand.length == 2 && v!.can.length && !v!.called[me])) b('Last card!', v!.open == me ? 'call hurry' : 'call', { t: 'call' });
      if (v!.open >= 0 && v!.open != me) b(`Catch ${names[v!.open]}!`, 'catch', { t: 'catch', who: v!.open });
      if (v!.drew >= 0) b('Keep it', 'keep', { t: 'keep' });
      else if (v!.turn == me && !v!.can.length) b('Take a card', 'keep', { t: 'take' });
    }
    const box = q('.acts'), key = list.map(e => e.className + e.textContent).join();
    if (box.dataset.key != key) { box.dataset.key = key; box.replaceChildren(...list); } // the same button stays under the finger
  }

  return {
    draw(view: unknown, seat: number | null, names: string[], turns: number[], left: number) {
      const next = view as LastcardView, fresh = !v || seat != me || next.n < v.n || next.n == 0, was = fresh ? null : v, l = next.last;
      // where the card on the heap comes from: my hand, or the place of the one who played it
      const from = was && l.t == 'play' && was.top != next.top ? (cards.get(next.top) ?? people.children[l.seat])?.getBoundingClientRect() : undefined;
      v = next; me = seat;
      if (chosen >= 0 && !v.can.includes(chosen)) shut();
      const mine = seat != null && turns.includes(seat);
      box.classList.toggle('watch', seat == null);
      line(v.done ? 'The match is over' : mine ? (v.drew >= 0 ? 'Play it, or keep it' : v.can.length ? 'Your turn' : 'Nothing fits: take a card') : `${names[v.turn]} is playing`, mine, v.done ? 0 : left);
      drawPeople(names, was);
      drawHeap(was, from);
      drawHand(fresh);
      pile.disabled = !mine || v.drew >= 0; pile.classList.toggle('must', mine && !v.can.length);
      pile.title = `${v.pile} cards`;
      q('.colour').innerHTML = `<span style="${suitVars(v.colour)}">${suit(v.colour)}<b>${SUITS[v.colour].name}</b></span>`;
      const arrow = drawing(v.dir > 0 ? '<path d="M3 12h13" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M14 5l8 7-8 7z" fill="currentColor"/>' : '<path d="M21 12H8" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M10 5l-8 7 8 7z" fill="currentColor"/>');
      q('.next').innerHTML = `${arrow}<span>Next</span><b></b>`;
      q('.next b').textContent = v.next == me ? 'You' : names[v.next];
      q('.next').hidden = v.done;
      q('.event').textContent = v.done && v.counts.includes(0) ? `${v.counts.indexOf(0) == me ? 'You win' : names[v.counts.indexOf(0)] + ' wins'}!` : said(names);
      drawActs(names);
      if (was && was.n != v.n && l.to === me && me != null) h.beep(false);
      else if (was && mine && was.turn != v.turn) h.beep(true);
    },
  };
}

export const board: Board = {
  title: 'Last Card', icon: '🃏',
  rules: [
    'Be the first without cards. Everybody starts with seven.',
    'Put down a card with the same colour, or the same number or sign, as the one on the table.',
    'Nothing fits? Take one from the pile. If it fits, you may play it at once.',
    'The jumping arrow: the next person is skipped. Two arrows: the direction turns.',
    '+2: the next person takes two cards and is skipped.',
    'The card with four colours fits everything, and you choose the colour. With +4, the next person also takes four.',
    'With two cards left, press “Last card!” before you play, or quickly after.',
    'Somebody forgot? Press “Catch” before the next person has played: they take two.',
  ],
  mount(root, h) { ui = build(root, h); },
  draw(...a) { ui.draw(...a); },
};
