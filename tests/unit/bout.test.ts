import { describe, expect, it } from 'vitest';
import { ARENA, BOUT, STEP, createBouts, inArena, keepOut, parseBout, ropes, type BoutResult } from '../../packages/shared/src/index.ts';

function ring() {
  const hp: Record<string, number> = {}, people: Record<string, any> = {}, results: BoutResult[][] = [], opened: string[] = [];
  let ids = 0;
  const b = createBouts({ free: () => true, prepare() {}, heal(k) { hp[k] = 6; }, hp: k => hp[k], onOpen: (m, n) => opened.push(`${m} ${n}`), onResult: (_m, r) => results.push(r) });
  const who = (k: string) => (people[k] ??= { id: ++ids, name: k, body: { x: ARENA.x + 2, z: ARENA.z, ry: 0, sp: 0, jh: 0, vy: 0 } });
  const wait = (s: number) => { for (let i = 0; i < s / STEP + 1; i++) b.step(); };
  const say = (k: string, ...m: any) => b.message(k, who(k), m);
  const view = (k: string) => b.news(k, true, true)!.bout;
  return { b, hp, results, opened, who, wait, say, view };
}

describe('fights in the arena', () => {
  it('starts when full, and two rounds win', () => {
    const r = ring();
    r.say('a', 'open', 'duel');
    expect(r.view('c')).toMatchObject({ phase: 'open', need: 1, you: -1 });
    r.say('b', 'join');
    expect(r.view('a')).toMatchObject({ phase: 'count', round: 1, you: 0 });
    expect(r.b.held('a')).toBe(true);
    expect(Math.abs(r.who('a').body.x - r.who('b').body.x)).toBe(8);
    for (let n = 1; n <= 2; n++) { r.wait(BOUT.count); expect(r.b.held('a')).toBe(false); r.b.out('b', 'a'); if (n == 1) { expect(r.view('a')).toMatchObject({ phase: 'pause', wins: [1, 0], won: 0 }); r.wait(BOUT.pause); } }
    expect(r.view('b')).toMatchObject({ phase: 'over', won: 0 });
    expect(r.results[0]).toMatchObject([{ name: 'a', won: 1, kos: 2, outs: 0 }, { name: 'b', won: 0, kos: 0, outs: 2 }]);
    expect(r.b.running).toBe(false);
  });
  it('mates are not enemies, and a side is out when its last one is', () => {
    const r = ring();
    r.say('a', 'open', 'pairs'); for (const k of 'bcd') r.say(k, 'join');
    r.wait(BOUT.count);
    expect([r.b.against('a', 'c'), r.b.against('a', 'b')]).toEqual([false, true]);
    r.b.out('b', 'a'); expect(r.view('a')!.phase).toBe('fight');
    r.b.out('d', 'a'); expect(r.view('a')).toMatchObject({ phase: 'pause', wins: [1, 0] });
  });
  it('everyone against everyone is one round, started by the host', () => {
    const r = ring();
    r.say('a', 'open', 'all'); r.say('b', 'join'); r.say('a', 'start');
    expect(r.view('a')!.phase).toBe('open'); // three at least
    r.say('c', 'join'); r.say('b', 'start'); expect(r.view('a')!.phase).toBe('open');
    r.say('a', 'start'); r.wait(BOUT.count);
    r.b.out('a', 'b'); r.b.out('b', 'c');
    expect(r.results[0].map(x => x.won)).toEqual([0, 0, 1]);
  });
  it('time decides by health, and equal is nobody', () => {
    const r = ring();
    r.say('a', 'open', 'duel'); r.say('b', 'join'); r.wait(BOUT.count); r.hp.b = 2; r.wait(BOUT.round);
    expect(r.view('a')).toMatchObject({ wins: [1, 0] });
    for (let i = 0; i < 4; i++) r.wait(BOUT.pause + BOUT.count + BOUT.round + 0.2);
    expect(r.view('a')).toMatchObject({ phase: 'over', won: 0 }); // the first round decided after four draws
  });
  it('leaving, or a lost line, gives the fight away', () => {
    const r = ring();
    r.say('a', 'open', 'duel'); r.say('b', 'join'); r.wait(BOUT.count); r.b.lost('a', true); r.wait(BOUT.lost - 1); expect(r.b.running).toBe(true);
    r.b.lost('a', false); r.wait(3); expect(r.b.running).toBe(true);
    r.b.lost('a', true); r.wait(BOUT.lost); expect(r.results[0].map(x => x.won)).toEqual([0, 1]);
  });
  it('a new line keeps the place, and nobody comes late', () => {
    const r = ring();
    r.say('a', 'open', 'duel'); r.say('b', 'join'); r.b.swap('b', 'b2', r.who('b')); r.b.forget('b');
    expect(r.b.busy('b2')).toBe(true); r.say('c', 'join'); expect(r.b.busy('c')).toBe(false);
  });
  it('whoever walks away is no longer waited for', () => {
    const r = ring(); r.say('a', 'open', 'duel'); r.who('a').body.x += 60; r.wait(0.1); expect(r.view('b')).toBeNull();
  });
  it('reads only what it knows', () => {
    expect(parseBout(['open', 'duel'])).toEqual(['open', 'duel']);
    for (const m of [null, ['open'], ['open', 'toString'], ['open', 1], ['x'], ['join', 1]]) expect(parseBout(m)).toBeNull();
  });
  it('the edge keeps fighters in and the others out', () => {
    const p = { x: ARENA.x, z: ARENA.z }, q = { x: ARENA.x + 20, z: ARENA.z }; keepOut(p); ropes(q); expect([inArena(p), inArena(q)]).toEqual([false, true]);
  });
});
