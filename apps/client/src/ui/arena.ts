import { ARENA_WORDS, BOUT_WORDS } from '@pole/content';
import { ARENA, inArena, type BoutMode } from '@pole/shared';
import './arena.css';

interface Setup { me: { x: number; z: number }; toast(t: string): void; /** Draws the way to the gate. */ go(): void }
const STAYS = 7000, NEAR = 26;

/** The invitation that the punch button shows outside the ring, and the sign that says you are in it. */
export function createArenaUi({ me, toast, go }: Setup) {
  const card = document.createElement('div'), badge = document.createElement('div');
  let hide = 0, inside = false;
  card.id = 'duel'; card.hidden = true; card.setAttribute('role', 'status');
  card.innerHTML = '<b></b><p></p><div><button type="button"></button><button type="button"></button></div>';
  const [way, later] = card.querySelectorAll('button');
  way.textContent = ARENA_WORDS.way; later.textContent = ARENA_WORDS.later;
  const close = () => { card.hidden = true; clearTimeout(hide); };
  const show = (title: string, text: string) => {
    card.querySelector('b')!.textContent = title;
    card.querySelector('p')!.textContent = text;
    card.hidden = false;
    clearTimeout(hide);
    hide = window.setTimeout(close, STAYS);
  };
  way.onclick = () => { close(); go(); };
  later.onclick = close;
  badge.id = 'ring'; badge.hidden = true; badge.textContent = ARENA_WORDS.badge;
  document.body.append(card);
  document.getElementById('hud')!.append(badge);
  return {
    /** Somebody wants to fight outside the ring. */
    invite() {
      if (Math.hypot(me.x - ARENA.x, me.z - ARENA.z) < NEAR) return toast(ARENA_WORDS.close);
      show(ARENA_WORDS.invite, ARENA_WORDS.invitedText);
    },
    /** Somebody opened a fight, far from here. */
    call(mode: BoutMode, who: string) { show(BOUT_WORDS.call, BOUT_WORDS.callText.replace('{who}', who).replace('{mode}', BOUT_WORDS.modes[mode][0])); },
    /** A few times a second. */
    update(walking: boolean) {
      const now = walking && inArena(me);
      if (now == inside) return;
      inside = now;
      badge.hidden = !now;
      if (now) close();
      if (walking) toast(now ? ARENA_WORDS.enter : ARENA_WORDS.leave);
    },
  };
}
