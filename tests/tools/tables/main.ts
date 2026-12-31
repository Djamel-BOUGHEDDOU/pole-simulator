/**
 * Shows the board of a table game with computer players, without the game around it. For working on a board:
 *   npx vite tests/tools/tables --port 2621
 *   http://localhost:2621/?game=lastcard&seats=10&seat=0      seat=-1: watch. auto=1: the computer also plays for me. fast=1: no waiting
 * `window.dev` lets a script set any state.
 */
import '../../../apps/client/src/style.css';
import type { Board } from '../../../apps/client/src/ui/tables/board.ts';
import { board as fourBoard } from '../../../apps/client/src/ui/tables/four.ts';
import { board as lastcardBoard } from '../../../apps/client/src/ui/tables/lastcard.ts';
import { board as ludoBoard } from '../../../apps/client/src/ui/tables/ludo.ts';
import { seeded } from '../../../packages/shared/src/sim/rng.ts';
import { four } from '../../../packages/shared/src/tables/four.ts';
import { lastcard } from '../../../packages/shared/src/tables/lastcard.ts';
import { ludo } from '../../../packages/shared/src/tables/ludo.ts';
import type { TableGame } from '../../../packages/shared/src/tables/table.ts';

const GAMES: Record<string, [TableGame<any, any, any>, Board]> = { lastcard: [lastcard, lastcardBoard], ludo: [ludo, ludoBoard], four: [four, fourBoard] };
const p = new URLSearchParams(location.search), id = p.get('game') ?? 'lastcard', [g, board] = GAMES[id], fast = p.has('fast');
const seats = Number(p.get('seats') ?? g.usual), seat = Number(p.get('seat') ?? 0) < 0 ? null : Number(p.get('seat') ?? 0), rand = seeded(Number(p.get('seed') ?? 1));
const names = ['Ali', 'Abderrahmane', 'Student 3', 'Sara', 'Omar', 'Student 6', 'Yasmine_2006', 'Student 8', 'Lina', 'Student 10'].slice(0, seats);
for (const k in GAMES) document.getElementById('bar')!.append(Object.assign(document.createElement('a'), { href: `?game=${k}`, textContent: k }));

let s = g.start(seats, rand), left = g.seconds, wait = 0, who = -1;
const show = () => board.draw(JSON.parse(JSON.stringify(g.view(s, seat))), seat, names, g.turns(s), left);
const plan = () => { const t = g.turns(s)[0] ?? -1; if (t != who) left = g.seconds; who = t; wait = g.pause?.(s) || (fast ? 0.05 : 0.9 + rand() * 1.2); };
function play(by: number, m: unknown) {
  const move = g.parse(JSON.parse(JSON.stringify(m))), ok = !!move && g.play(s, by, move, rand);
  dev.log.push([by, m, ok]);
  if (ok) { plan(); show(); }
  return ok;
}
const dev = {
  log: [] as unknown[], stop: p.has('stop'), g, names, get s() { return s; }, show, play,
  set(n: object) { Object.assign(s, n); plan(); show(); },
  bot() { const t = g.turns(s)[0]; return t == null ? (g.next?.(s, rand), plan(), show(), true) : play(t, g.bot(s, t, rand)); },
};
(window as any).dev = dev;
board.mount(document.getElementById('table')!, { send: m => play(seat!, m), beep() {} });
plan(); show();
setInterval(() => {
  if (dev.stop || g.over(s)) return;
  left = Math.max(0, left - 0.05); wait -= 0.05;
  if (wait <= 0 && (g.turns(s)[0] !== seat || p.has('auto')) || left <= 0) dev.bot();
}, 50);
