import { QUIZ_TOPICS, type QuizTopic } from '../../../../../packages/content/src/quiz.ts';
import type { QuizMove, QuizView } from '../../../../../packages/shared/src/tables/quiz.ts';
import type { Board } from './board.ts';
import { countdown } from './countdown.ts';
import './quiz.css';

const HTML = `<div class="quiz"><div class="top"><span class="topic"></span><span class="no"></span><span class="sec"></span></div><div class="time"><i></i></div>
 <h3 class="q"></h3><div class="answers">${[...'ABCD'].map(l => `<button><b>${l}</b><span class="text"></span><span class="how"></span></button>`).join('')}</div>
 <p class="news" aria-live="polite"></p><div class="people"></div><div class="end" hidden></div></div>`;

function make(): Pick<Board, 'mount' | 'draw'> {
  let root: HTMLElement, h: Parameters<Board['mount']>[1], clock: (left: number) => void, full = 20, asked = -1, sent = -1, told = -1;
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  const node = (cls: string, text = '') => { const e = document.createElement('span'); e.className = cls; e.textContent = text; return e; };
  return {
    mount(el, hooks) {
      h = hooks; el.innerHTML = HTML; root = el.querySelector('.quiz')!; asked = sent = told = -1; full = 20;
      clock = countdown(root, left => {
        const s = q('.sec'); s.textContent = left ? String(Math.ceil(left)) : ''; s.classList.toggle('low', left > 0 && left <= 5);
        q('.time i').style.width = `${Math.min(100, (left / full) * 100)}%`;
      });
    },
    draw(view, seat, names, turns, left) {
      const v = view as QuizView, r = v.result, who = (i: number) => (i == seat ? 'You' : names[i] ?? `Seat ${i + 1}`), end = v.phase == 'end', topic = QUIZ_TOPICS[v.topic as QuizTopic];
      const fresh = asked != v.n;
      if (fresh) { asked = v.n; sent = -1; full = Math.max(left, 1); }
      root.classList.toggle('over', end);
      q('.topic').textContent = topic ? `${topic.icon} ${topic.name}` : v.topic;
      q('.no').textContent = `Question ${v.n + 1} of ${v.total}`;
      clock(v.phase == 'ask' ? left : 0);
      const title = q('.q'); title.textContent = v.q;
      if (fresh) { title.classList.remove('new'); void title.offsetWidth; title.classList.add('new'); }
      if (v.mine >= 0) sent = v.mine; // what the server has counts, not what I tapped
      const may = v.phase == 'ask' && seat !== null && turns.includes(seat);
      root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b, i) => {
        const mine = i == (may ? -1 : sent), n = r ? r.picks.filter(p => p == i).length : 0;
        b.querySelector('.text')!.textContent = v.a[i];
        b.disabled = !may;
        b.className = r ? (i == r.right ? 'right' : mine ? 'wrong' : 'off') : mine ? 'mine' : seat !== null && !may ? 'off' : '';
        b.querySelector('.how')!.textContent = r ? (n ? `${n} ${n == 1 ? 'person' : 'people'} ` : '') + (i == r.right ? '✓' : mine ? '✗' : '') : mine ? 'your answer' : '';
        b.onclick = () => {
          root.querySelectorAll<HTMLButtonElement>('.answers button').forEach(x => { x.disabled = true; });
          b.className = 'mine'; h.send({ n: v.n, a: i } satisfies QuizMove);
        };
      });
      const wait = v.answered.filter(a => !a).length, letter = r ? 'ABCD'[r.right] : '';
      let news = '';
      if (r && seat !== null) {
        const place = r.gains.filter(g => g > r.gains[seat]).length;
        news = r.gains[seat] ? `Right! +${r.gains[seat]}${place ? '' : ', and the fastest'}` : v.mine < 0 ? `No answer. It is ${letter}.` : `Not this time. It is ${letter}.`;
      } else if (r) news = `The answer is ${letter}.`;
      else news = may ? 'Tap the right answer. Faster is worth more.' : `Waiting for ${wait == 1 ? who(v.answered.indexOf(false)) : `${wait} people`}`;
      const line = q('.news'); line.textContent = news; line.className = 'news' + (r && seat !== null ? (r.gains[seat] ? ' good' : ' bad') : may ? ' may' : '');
      if (r && told != v.n && seat !== null && !end) { told = v.n; h.beep(r.gains[seat] > 0); }

      const count = v.points.length, columns = count < 6 ? count : count < 7 ? 3 : count < 9 ? 4 : 5;
      q('.people').style.setProperty('--columns', String(columns));
      q('.people').replaceChildren(...names.slice(0, v.points.length).map((_, i) => {
        const p = node('p' + (i == seat ? ' me' : '') + (r ? (r.gains[i] ? ' good' : ' bad') : v.answered[i] ? ' done' : ' now'));
        p.append(node('name', who(i).replace(/^Student (\d\d)$/, 'Stud. $1')), node('pts', r && columns > 3 ? '' : String(v.points[i])), node('st', r ? (r.gains[i] ? `+${r.gains[i]}` : '✗') : v.answered[i] ? '✓' : '…'));
        return p;
      }));

      const list = q('.end'); list.hidden = !end;
      for (const s of ['.top', '.time', '.q', '.answers', '.news', '.people']) q(s).hidden = end;
      if (end) {
        const order = v.points.map((_, i) => i).sort((a, b) => v.points[b] - v.points[a]), best = v.points[order[0]], first = order.filter(i => v.points[i] == best);
        list.replaceChildren(node('title', first.length > 1 ? 'A draw at the top!' : `${who(first[0])} ${first[0] == seat ? 'win' : 'wins'}!`), ...order.map(i => {
          const place = 1 + v.points.filter(p => p > v.points[i]).length, row = node('row' + (i == seat ? ' me' : '')), bar = document.createElement('i');
          bar.style.width = `${best ? (v.points[i] / best) * 100 : 0}%`;
          row.append(bar, node('place', ['🥇', '🥈', '🥉'][place - 1] ?? String(place)), node('name', who(i)), node('ok', `${v.rights[i]} right`), node('pts', String(v.points[i])));
          return row;
        }));
      }
    },
  };
}

export const board: Board = {
  ...make(),
  title: 'Quiz', icon: '🧠',
  rules: [
    'Ten questions. Everybody answers at the same time.',
    'Tap one of the four answers. You cannot change it.',
    'A right answer is worth 100 points. A wrong one costs nothing.',
    'The first right answer gets 50 points more, then 35, 25, 15, 10 and 5.',
    'You see the right answer when everybody has answered or the time is over.',
    'The most points after ten questions win.',
  ],
};
