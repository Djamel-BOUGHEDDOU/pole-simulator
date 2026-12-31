import { expect, test } from 'vitest';
import { WOLF_BOTS } from '../../packages/content/src/index.ts';
import { POSTURE, SPECIALS, WOLF_IDLE, WOLF_MAX, WOLF_MIN, createCircle, createWolf, goodSetup, mostWolves, parseWolf, seeded, suggest, type Rand, type Role, type Special, type WolfGame, type WolfPhase, type WolfSetup } from '../../packages/shared/src/index.ts';

const names = WOLF_BOTS.map(b => b.name), NIGHT = ['sleep', 'cupidon', 'lovers', 'salvateur', 'voyante', 'wolves', 'sorciere'];
const CALLED: Record<string, string> = { cupidon: 'cupidon', salvateur: 'salvateur', voyante: 'voyante', wolves: 'wolf', sorciere: 'sorciere' };
const until = (g: WolfGame, p: WolfPhase, max = 6000) => { while (g.phase != p && max--) g.step(0.05); return g.phase == p; };
const all = (size: number, wolves = 1): WolfSetup => ({ size, wolves, roles: SPECIALS.slice(0, size - wolves) as Special[] });

/** One whole match. The player chooses at random. */
function match(r: Rand, setup: WolfSetup) {
  const g = createWolf(r, names);
  g.join('a', 'Ali'); g.setup('a', setup); g.start('a');
  let s = 0;
  while (g.phase != 'end' && s < 1500) {
    g.step(0.1); s += 0.1;
    const v = g.phase == 'lobby' ? null : g.view('a').you;
    if (v?.can.length && v.pick < 0) g.pick('a', g.phase == 'sorciere' && r() < 0.6 ? -1 : v.can[(r() * v.can.length) | 0]);
  }
  return { g, s };
}

test('every size plays to the end, and both sides can win', () => {
  const r = seeded(4), rows: string[] = [];
  for (let size = WOLF_MIN; size <= WOLF_MAX; size++) {
    const won: Record<string, number> = { village: 0, wolves: 0, lovers: 0 }; let long = 0;
    expect(goodSetup(suggest(size))).toBe(true);
    for (let k = 0; k < 100; k++) { const { g, s } = match(r, suggest(size)); expect(g.phase).toBe('end'); won[g.view(null).news.kind]++; long += s; }
    rows.push(`${size}: village ${won.village}, wolves ${won.wolves}, lovers ${won.lovers}, ${Math.round(long / 100)} s`);
    expect(won.village, rows.at(-1)).toBeGreaterThan(20); expect(won.wolves, rows.at(-1)).toBeGreaterThan(20);
  }
  console.log('loup-garou\n' + rows.join('\n'));
}, 60000);

test('any allowed choice of cards plays to the end', () => {
  const r = seeded(11);
  for (let k = 0; k < 150; k++) {
    const size = WOLF_MIN + ((r() * (WOLF_MAX - WOLF_MIN + 1)) | 0), wolves = 1 + ((r() * mostWolves(size)) | 0), roles = SPECIALS.filter(() => r() < 0.5).slice(0, size - wolves), s = { size, wolves, roles };
    expect(goodSetup(s)).toBe(true);
    const { g } = match(r, s), cards = g.view(null).seats.map(x => x.role!);
    expect(g.phase, JSON.stringify(s)).toBe('end');
    expect(cards.length).toBe(size); expect(cards.filter(c => c == 'wolf').length).toBe(wolves);
    for (const x of SPECIALS) expect(cards.filter(c => c == x).length).toBe(roles.includes(x) ? 1 : 0);
  }
}, 60000);

test('nobody ever receives a secret: roles, votes, lovers, potions and open eyes', () => {
  const r = seeded(8), leaks: string[] = []; let checks = 0;
  for (let k = 0; k < 50; k++) {
    const g = createWolf(r, names), keys = ['a', 'b', 'c'], size = 7 + (k % 6);
    keys.forEach(x => g.join(x, x)); g.setup('a', all(size, mostWolves(size))); g.start('a');
    until(g, 'deal');
    const looked = new Map<string, Set<number>>(keys.map(x => [x, new Set()]));
    for (let i = 0; i < 2000; i++) {
      g.step(0.2);
      if (g.phase == 'end') break;
      for (const x of [null, ...keys]) {
        const v = g.view(x), me = v.you, night = NIGHT.includes(v.phase);
        if (me && !v.seats[me.seat].alive) continue; // the dead see everything, and cannot act
        checks++;
        if (me?.role == 'voyante' && v.phase == 'voyante' && me.pick >= 0) looked.get(x!)!.add(me.pick);
        const loves = !!me && !!v.seats[me.seat].love;
        v.seats.forEach((s, j) => {
          if (!s.alive || j == me?.seat) return;
          const mate = me?.role == 'wolf' && s.role == 'wolf';
          if (s.role && !mate && !looked.get(x!)?.has(j)) leaks.push(`role ${s.role} to ${me?.role}`);
          if (s.love && !loves && me?.role != 'cupidon') leaks.push(`love to ${me?.role}`);
          if (night && !(mate && v.phase == 'wolves') && !(v.phase == 'lovers' && loves && s.love) && (s.act != POSTURE.closed || s.pick != null)) leaks.push(`night ${v.phase} to ${me?.role}`);
        });
        if (me?.potions && !(me.role == 'sorciere' && v.phase == 'sorciere')) leaks.push('potions to ' + me.role);
        if (me?.first != null && me.role != 'cupidon') leaks.push('first lover to ' + me.role);
        if (me && night && me.open != (v.phase == 'lovers' ? loves : me.role == CALLED[v.phase])) leaks.push('eyes ' + v.phase);
        if (me && me.can.length && r() < 0.05) g.pick(x!, me.can[(r() * me.can.length) | 0]);
      }
    }
  }
  expect([...new Set(leaks)]).toEqual([]); expect(checks).toBeGreaterThan(20000);
}, 60000);

/** Find a match where player a has this card. */
function dealt(role: Role, seed = 1, setup = all(9, 2)) {
  for (let s = seed; ; s++) { const g = createWolf(seeded(s), names); g.join('a', 'Ali'); g.setup('a', setup); g.start('a'); until(g, 'deal'); if (g.view('a').you!.role == role) return g; }
}
const me = (g: WolfGame) => g.view('a').you!;

test('the Salvateur saves, but not the same person twice in a row', () => {
  let saved = 0, again = 0;
  for (let s = 1; s < 60; s++) {
    const g = dealt('salvateur', s * 50, { size: 8, wolves: 2, roles: ['salvateur'] });
    until(g, 'salvateur'); const seat = me(g).seat;
    g.pick('a', seat); until(g, 'dawn');
    if (g.view('a').news.kind == 'quiet') saved++;
    expect(g.view('a').seats[seat].alive).toBe(true);
    for (let i = 0; i < 3000 && g.phase != 'end' && g.phase != 'salvateur'; i++) g.step(0.05);
    if (g.phase == 'salvateur') { again++; expect(me(g).can).not.toContain(seat); }
  }
  expect(saved).toBeGreaterThan(1); expect(again).toBeGreaterThan(5);
});

test('the Chasseur shoots when he dies', () => {
  for (let s = 1; s < 60; s++) {
    const g = dealt('chasseur', s * 70, { size: 8, wolves: 2, roles: ['chasseur'] });
    for (let i = 0; i < 9000 && g.phase != 'end' && g.phase != 'hunter'; i++) g.step(0.05);
    if (g.phase != 'hunter') continue;
    const v = me(g), t = v.can[0];
    expect(g.view('a').seats[v.seat].alive).toBe(false);
    g.pick('a', t); until(g, 'shot');
    expect(g.view(null).news).toEqual({ kind: 'shot', who: [t] }); expect(g.view(null).seats[t].alive).toBe(false);
    return;
  }
  throw new Error('no Chasseur died');
});

test('the Voyante sees one card a night, and keeps knowing it', () => {
  const g = dealt('voyante', 3);
  until(g, 'voyante'); const t = me(g).can[0];
  expect(g.view('a').seats[t].role).toBeUndefined();
  g.pick('a', t); const role = g.view('a').seats[t].role;
  expect(role).toBeTruthy(); expect(me(g).can).toEqual([]);
  g.step(3); expect(g.phase).toBe('voyante'); // time to read it
  until(g, 'dawn'); expect(g.view('a').seats[t].role).toBe(role); expect(g.view(null).seats[t].alive ? g.view(null).seats[t].role : undefined).toBeUndefined();
});

test('the Sorcière saves once, kills once', () => {
  const g = dealt('sorciere', 5, { size: 9, wolves: 2, roles: ['sorciere'] });
  until(g, 'sorciere'); const v = me(g).potions!;
  expect(v.life && v.death).toBe(true); expect(v.victim).toBeGreaterThanOrEqual(0);
  g.pick('a', v.victim); expect(me(g).potions!.saved).toBe(true);
  const t = me(g).can.find(i => i != v.victim)!;
  g.pick('a', t); g.pick('a', -1); until(g, 'dawn');
  expect(g.view(null).news).toEqual({ kind: 'killed', who: [t] }); expect(g.view(null).seats[v.victim].alive).toBe(true);
  for (let i = 0; i < 4000 && g.phase != 'end' && g.phase != 'sorciere'; i++) g.step(0.05);
  if (g.phase == 'sorciere' && g.view('a').seats[me(g).seat].alive) { expect(me(g).can).toEqual([]); expect(me(g).potions).toEqual({ life: false, death: false, victim: -1, saved: false }); }
});

test('Cupidon: whoever loves does not stay alone', () => {
  let pairs = 0;
  for (let s = 1; s < 30; s++) {
    const g = dealt('cupidon', s * 90, { size: 9, wolves: 2, roles: ['cupidon'] });
    until(g, 'cupidon'); const [a, b] = me(g).can;
    g.pick('a', a); expect(me(g).first).toBe(a); expect(me(g).can).not.toContain(a); g.pick('a', b);
    until(g, 'end', 30000);
    const v = g.view(null).seats;
    expect(v[a].alive).toBe(v[b].alive); if (!v[a].alive) pairs++;
  }
  expect(pairs).toBeGreaterThan(5);
});

test('the wolves need two nights for the Ancien', () => {
  let held = 0;
  for (let s = 1; s < 40; s++) {
    const g = dealt('wolf', s * 30, { size: 6, wolves: 1, roles: ['ancien'] });
    until(g, 'wolves'); g.pick('a', me(g).can[s % me(g).can.length]); const t = me(g).pick;
    until(g, 'dawn'); if (g.view(null).news.kind == 'quiet') { held++; until(g, 'end', 30000); expect(g.view(null).seats[t].role).toBe('ancien'); }
  }
  expect(held).toBeGreaterThan(1);
});

test('the lobby: the first player chooses, the circle grows for friends and shrinks when empty', () => {
  const g = createWolf(seeded(2), names);
  g.step(1); expect(g.size).toBe(WOLF_IDLE);
  g.join('a', 'Ali'); g.join('b', 'Omar');
  g.setup('b', all(12, 3)); expect(g.size).toBe(WOLF_IDLE); // not the host
  g.setup('a', { size: 13, wolves: 1, roles: [] }); g.setup('a', { size: 6, wolves: 3, roles: [] }); expect(g.size).toBe(WOLF_IDLE);
  g.setup('a', { size: 12, wolves: 3, roles: ['voyante'] }); expect(g.size).toBe(12);
  for (let i = 0; i < 10; i++) g.join('p' + i, 'P' + i);
  expect(g.join('late', 'Late')).toBe(-1); expect(g.view(null).humans).toBe(12);
  g.setup('a', suggest(8)); expect(g.size).toBe(12); // nobody loses a seat
  for (let i = 0; i < 10; i++) g.leave('p' + i);
  g.setup('a', suggest(5)); expect(g.size).toBe(5); expect(g.seatOf('a')).toBeGreaterThanOrEqual(0); expect(g.seatOf('b')).toBeGreaterThanOrEqual(0); expect(g.seatOf('a')).not.toBe(g.seatOf('b'));
  g.leave('a'); expect(g.view('b').you!.host).toBe(true);
  g.leave('b'); g.step(1); expect(g.size).toBe(WOLF_IDLE);
  for (let i = 0; i < 9; i++) expect(g.join('q' + i, 'Q')).toBeGreaterThanOrEqual(0);
  expect(g.size).toBe(9);
});

test('the circle: one body for each seat, and no name on whoever is not a player', () => {
  let id = 0;
  const c = createCircle(seeded(5), () => ++id, { players: WOLF_BOTS, animator: 'Animator' }), body = () => ({ x: -20, z: -45, ry: 0, sp: 0 }), a = { id: 900, name: 'Ali', body: body() }, b = { id: 901, name: 'Omar', body: body() };
  expect(c.people.length).toBe(WOLF_IDLE + 1); expect(c.people.filter(p => p.look.kind == 'student').every(p => !p.look.name)).toBe(true);
  c.message('a', a, ['join']); c.message('b', b, ['join']); expect(c.people.length).toBe(WOLF_IDLE - 1);
  c.message('a', a, ['setup', suggest(12)]); c.step();
  const n = c.news('a')!, spots = [...c.people.slice(0, -1).map(p => p.body), a.body, b.body];
  expect(n.ids.length).toBe(12); expect(new Set(n.ids).size).toBe(12); expect(n.ids).toContain(900);
  spots.forEach((p, i) => spots.slice(0, i).forEach(q => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(1.5)));
});

test('cheats are ignored: wrong messages, choosing out of turn, wrong targets, joining in the middle', () => {
  for (const m of [['setup'], ['setup', null], ['setup', { size: 8 }], ['setup', { size: 8, wolves: 2, roles: ['king'] }], ['setup', { size: 8, wolves: 2, roles: ['voyante', 'voyante'] }], ['setup', { size: 99, wolves: 2, roles: [] }], ['setup', { size: 5, wolves: 4, roles: [] }], ['setup', { size: 8, wolves: 2, roles: 'x' }], ['pick', -2], ['pick', 1.5]]) expect(parseWolf(m), JSON.stringify(m)).toBeNull();
  expect(parseWolf(['setup', { size: 8, wolves: 2, roles: ['voyante'], more: 1 }])).toEqual(['setup', { size: 8, wolves: 2, roles: ['voyante'] }]);
  const g = dealt('villager', 1, suggest(8));
  until(g, 'wolves'); g.pick('a', 0); g.pick('a', 99); expect(me(g).pick).toBe(-1); g.setup('a', suggest(5)); expect(g.size).toBe(8);
  expect(g.join('late', 'Late')).toBe(-1); g.pick('nobody', 1);
  until(g, 'day'); const v = me(g); if (v.can.length) { g.pick('a', v.seat); expect(me(g).pick).toBe(-1); }
  g.leave('a'); expect(g.view('a').you).toBeUndefined();
  for (let i = 0; i < 20000 && g.phase != 'lobby'; i++) g.step(0.05);
  expect(g.phase).toBe('lobby'); // goes on without the player, then waits for the next ones
});
