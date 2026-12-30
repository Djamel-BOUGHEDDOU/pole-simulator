import { expect, test } from 'vitest';
import { WOLF_BOTS } from '../../packages/content/src/index.ts';
import { POSTURE, WOLF_SEATS, createWolf, seeded, type WolfGame, type WolfPhase } from '../../packages/shared/src/index.ts';

const names = WOLF_BOTS.map(b => b.name), NIGHT = ['sleep', 'salvateur', 'wolves'];
const until = (g: WolfGame, p: WolfPhase, max = 4000) => { while (g.phase != p && max--) g.step(0.05); return g.phase == p; };

test('200 matches with the computer all end, and both sides can win', () => {
  const r = seeded(4), won = { village: 0, wolves: 0 }; let long = 0;
  for (let k = 0; k < 200; k++) {
    const g = createWolf(r, names);
    g.join('a', 'Ali'); g.start('a');
    let s = 0;
    while (g.phase != 'end' && s < 1200) { g.step(0.1); s += 0.1; if (g.phase != 'lobby') { const v = g.view('a').you!; if (v.can.length && v.pick < 0) g.pick('a', v.can[(r() * v.can.length) | 0]); } }
    expect(g.phase).toBe('end');
    won[g.view(null).news.kind as 'village' | 'wolves']++; long += s;
  }
  console.log(`loup-garou: village ${won.village}, wolves ${won.wolves}, average ${Math.round(long / 200)} s`);
  expect(won.village).toBeGreaterThan(60); expect(won.wolves).toBeGreaterThan(60);
});

test('nobody ever receives a secret: roles, votes and open eyes', () => {
  const r = seeded(8), leaks: string[] = []; let checks = 0;
  for (let k = 0; k < 40; k++) {
    const g = createWolf(r, names), keys = ['a', 'b', 'c'];
    keys.forEach(x => g.join(x, x)); g.start('a');
    until(g, 'deal');
    const real = keys.map(x => g.view(x).you!.role);
    for (let i = 0; i < 1500; i++) {
      g.step(0.2);
      const now = g.view(null).phase;
      if (now == 'end') break;
      for (const x of [null, ...keys]) {
        const v = g.view(x), me = v.you, night = NIGHT.includes(v.phase);
        if (me && !v.seats[me.seat].alive) continue; // the dead see everything, and cannot act
        checks++;
        v.seats.forEach((s, j) => {
          if (!s.alive || j == me?.seat) return;
          const mate = me?.role == 'wolf' && s.role == 'wolf';
          if (s.role && !mate) leaks.push(`role ${s.role} to ${me?.role}`);
          if (night && !(mate && v.phase == 'wolves') && (s.act != POSTURE.closed || s.pick != null)) leaks.push(`night ${v.phase} to ${me?.role}`);
        });
        if (me && night && me.open != ((v.phase == 'salvateur' && me.role == 'salvateur') || (v.phase == 'wolves' && me.role == 'wolf'))) leaks.push('eyes ' + v.phase);
      }
    }
    expect(real.every(Boolean)).toBe(true);
  }
  expect(leaks).toEqual([]); expect(checks).toBeGreaterThan(20000);
});

/** Find a match where player a has this card. */
function dealt(role: string, seed = 1) {
  for (let s = seed; ; s++) { const g = createWolf(seeded(s), names); g.join('a', 'Ali'); g.start('a'); until(g, 'deal'); if (g.view('a').you!.role == role) return g; }
}

test('the Salvateur saves, but not the same person twice in a row', () => {
  let saved = 0, again = 0;
  for (let s = 1; s < 60; s++) {
    const g = dealt('salvateur', s * 50);
    until(g, 'salvateur'); const me = g.view('a').you!.seat;
    g.pick('a', me); until(g, 'wolves'); until(g, 'dawn');
    if (g.view('a').news.kind == 'quiet') saved++;
    expect(g.view('a').seats[me].alive).toBe(true);
    for (let i = 0; i < 3000 && g.phase != 'end' && g.phase != 'salvateur'; i++) g.step(0.05);
    if (g.phase == 'salvateur') { again++; expect(g.view('a').you!.can).not.toContain(me); }
  }
  expect(saved).toBeGreaterThan(1); expect(again).toBeGreaterThan(5);
});

test('the Chasseur shoots when he dies', () => {
  for (let s = 1; s < 40; s++) {
    const g = dealt('chasseur', s * 70);
    for (let i = 0; i < 9000 && g.phase != 'end' && g.phase != 'hunter'; i++) g.step(0.05);
    if (g.phase != 'hunter') continue;
    const v = g.view('a').you!, t = v.can[0];
    expect(g.view('a').seats[v.seat].alive).toBe(false);
    g.pick('a', t); until(g, 'shot');
    expect(g.view(null).news).toEqual({ kind: 'shot', seat: t }); expect(g.view(null).seats[t].alive).toBe(false);
    return;
  }
  throw new Error('no Chasseur died');
});

test('cheats are ignored: choosing out of turn, dead or wrong targets, joining in the middle', () => {
  const g = dealt('villager');
  until(g, 'wolves'); g.pick('a', 0); g.pick('a', 99); expect(g.view('a').you!.pick).toBe(-1);
  expect(g.join('late', 'Late')).toBe(-1); g.pick('nobody', 1);
  until(g, 'day'); const me = g.view('a').you!; if (me.can.length) { g.pick('a', me.seat); expect(g.view('a').you!.pick).toBe(-1); }
  g.leave('a'); expect(g.view('a').you).toBeUndefined(); expect(g.view(null).seats.length).toBe(WOLF_SEATS);
  for (let i = 0; i < 20000 && g.phase != 'lobby'; i++) g.step(0.05);
  expect(g.phase).toBe('lobby'); // goes on without the player, then waits for the next ones
});
