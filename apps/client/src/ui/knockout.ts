import { KO_WORDS } from '@pole/content';
import type { KoNews } from '@pole/shared';
import './knockout.css';

const kd = ([k, d]: [number, number]) => `${k} / ${d}  (${(k / Math.max(1, d)).toFixed(1)})`;

/** Who knocked me out, what they did so far, and how long until I stand again. */
export function createKnockout(toast: (t: string) => void) {
  const card = document.createElement('div');
  let tick = 0;
  card.id = 'ko'; card.hidden = true; card.setAttribute('role', 'status');
  card.innerHTML = '<small></small><b dir="auto"></b><p></p><p></p><i></i>';
  document.body.append(card);
  const [by, name, them, mine, count] = card.children as unknown as HTMLElement[];
  const close = () => { card.hidden = true; clearInterval(tick); };
  return {
    close,
    news({ won, name: who, them: t, me, s }: KoNews) {
      if (won) return toast(KO_WORDS.won.replace('{who}', who).replace('{kd}', kd(me)));
      const end = performance.now() + (s || 3) * 1000;
      const show = () => { const left = Math.ceil((end - performance.now()) / 1000); if (left <= 0) close(); else count.textContent = s ? KO_WORDS.back.replace('{s}', String(left)) : ''; };
      by.textContent = KO_WORDS.by; name.textContent = who;
      them.textContent = KO_WORDS.them.replace('{kd}', kd(t)); mine.textContent = KO_WORDS.mine.replace('{kd}', kd(me));
      card.hidden = false;
      clearInterval(tick); tick = window.setInterval(show, 100); show();
    },
  };
}
