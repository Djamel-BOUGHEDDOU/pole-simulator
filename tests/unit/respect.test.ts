import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createRespect } from '../../apps/server/src/systems/respect.ts';
import { REASONS } from '../../packages/content/src/index.ts';
import { BREAK, isReason, parseJoin, parseRefusal, parseRespect, type RespectNews } from '../../packages/shared/src/index.ts';

const folder = mkdtempSync(join(tmpdir(), 'pole-'));
afterAll(() => rmSync(folder, { recursive: true }));
let files = 0;
function world(file = join(folder, `${files++}.json`)) {
  const w = { t: 1798800000000, file, out: [] as string[], got: new Map<string, RespectNews[]>(), ids: 0 };
  const r = createRespect({ file, now: () => w.t, out: (key, why) => w.out.push(`${key} ${why}`) });
  const enter = (key: string, o: { device?: string; address?: string; before?: { words: number; reports: { by: string; from: string }[] } } = {}) => { w.got.set(key, []); r.enter(key, { id: ++w.ids, name: key, device: o.device ?? 'phone-' + key, address: o.address ?? 'at-' + key, before: o.before, send: m => w.got.get(key)!.push(m) }); };
  return Object.assign(w, { r, enter });
}

describe('covered words', () => {
  it('two warnings, then a break of ten minutes, then a new start', () => {
    const w = world();
    w.enter('ali'); w.enter('sara');
    w.r.rude('ali'); w.r.rude('ali');
    expect(w.got.get('ali')).toEqual([['warn', 1, 3, 10], ['warn', 2, 3, 10]]);
    expect(w.out).toEqual([]);
    w.r.rude('ali');
    expect(w.got.get('ali')!.at(-1)).toEqual(['break', BREAK, 'words']);
    expect(w.out).toEqual(['ali words']);
    expect(w.r.refused('phone-ali', 'another name', 'elsewhere')).toEqual({ seconds: 600, why: 'words' });
    expect(w.r.refused('new phone', 'ALI', 'at-ali')).not.toBeNull();
    expect(w.r.refused('new phone', 'omar', 'at-ali')).toBeNull(); // others in the same residence
    expect(w.r.refused('new phone', 'ali', 'elsewhere')).toBeNull();
    w.t += 601000;
    expect(w.r.refused('phone-ali', 'ali', 'at-ali')).toBeNull();
    w.enter('ali'); w.r.rude('ali');
    expect(w.got.get('ali')).toEqual([['warn', 1, 3, 10]]);
  });
  it('loading the page again does not take the warnings away, an hour does', () => {
    const w = world();
    w.enter('a', { device: 'p' }); w.r.rude('a'); w.r.leave('a');
    w.enter('b', { device: 'p' }); w.r.rude('b'); w.r.leave('b');
    w.t += 61 * 6e4; w.r.tidy();
    w.enter('c', { device: 'p' });
    expect(w.r.rude('c')).toBe(1);
  });
});

describe('reports', () => {
  const three = (w: ReturnType<typeof world>) => { for (const k of ['a', 'b', 'c', 'bad']) w.enter(k); };
  it('three people in one visit, however long it takes', () => {
    const w = world(); three(w);
    expect(w.r.report('a', 'bad', 'words', 'voice')).toBe(true);
    expect(w.r.report('a', 'bad', 'noise', 'voice')).toBe(false); // the same person twice
    w.t += 5 * 36e5;
    w.r.report('b', 'bad', 'hate', 'chat');
    expect(w.out).toEqual([]);
    w.r.report('c', 'bad', 'bother', 'voice');
    expect(w.out).toEqual(['bad reports']);
    expect(w.got.get('a')).toEqual([]); // nobody is told
  });
  it('not from one phone, not oneself, no unknown reason', () => {
    const w = world();
    w.enter('bad'); w.enter('me', { device: 'phone-bad' }); w.enter('a');
    expect(w.r.report('me', 'bad', 'words', 'voice')).toBe(false);
    expect(w.r.report('a', 'bad', 'ugly', 'voice')).toBe(false);
    expect(w.r.report('a', 'nobody', 'words', 'voice')).toBe(false);
    w.enter('a2', { device: 'phone-a' });
    w.r.report('a', 'bad', 'words', 'voice');
    expect(w.r.report('a2', 'bad', 'words', 'voice')).toBe(false);
  });
  it('three phones on one connection are not enough, one from elsewhere is', () => {
    const w = world(); w.enter('bad');
    for (const k of ['a', 'b', 'c', 'd']) { w.enter(k, { address: 'sofa' }); w.r.report(k, 'bad', 'words', 'voice'); }
    expect(w.out).toEqual([]);
    w.enter('e'); w.r.report('e', 'bad', 'words', 'voice');
    expect(w.out).toEqual(['bad reports']);
  });
  it('at most six in an hour from one person', () => {
    const w = world(); w.enter('a');
    const ok = [...Array(8)].map((_, i) => { w.enter('p' + i); return w.r.report('a', 'p' + i, 'words', 'voice'); });
    expect(ok.filter(Boolean)).toHaveLength(6);
  });
});

describe('an update of the server', () => {
  it('keeps breaks and strikes, and no address or phone in the file', () => {
    const w = world(); w.enter('ali', { address: '41.100.1.2' }); w.enter('sara'); w.r.rude('sara');
    const next = world(w.file); // starts before the break
    for (let i = 0; i < 3; i++) w.r.rude('ali');
    expect(next.r.refused('phone-ali', 'x', 'y')).toEqual({ seconds: 600, why: 'words' });
    expect(readFileSync(w.file, 'utf8')).not.toMatch(/phone-ali|41\.100/);
    next.enter('sara', { before: w.r.keep('sara') }); next.r.rude('sara');
    expect(next.got.get('sara')).toEqual([['warn', 2, 3, 10]]);
  });
  it('the owner lets somebody back, and it stays so', () => {
    const w = world(); w.enter('ali'); for (let i = 0; i < 3; i++) w.r.rude('ali');
    const [b] = w.r.desk().breaks;
    const next = world(w.file);
    expect(w.r.forgive(b.n)).toBe(true);
    expect(w.r.forgive(b.n)).toBe(false);
    expect(next.r.refused('phone-ali', 'ali', '')).toBeNull();
    expect(w.r.refused('phone-ali', 'ali', '')).toBeNull();
    expect(w.r.desk().breaks).toEqual([]);
  });
});

it('what travels is checked', () => {
  for (const r of REASONS) expect(isReason(r.key)).toBe(true);
  expect(parseRespect(['report', 5, 'name'])).toEqual(['report', 5, 'name']);
  expect(parseRespect(['report', 5, 'words'])).toEqual(['report', 5, 'words']);
  for (const m of [null, ['report', 5], ['report', '5', 'words'], ['report', 5, 'A B'], ['report', -1, 'words'], ['warn', 1, 'words']]) expect(parseRespect(m)).toBeNull();
  expect(parseRefusal('599 words')).toEqual({ seconds: 599, why: 'words' });
  expect(parseRefusal('no')).toBeNull();
  const j = { v: 1, name: 'a', g: 'm', sch: 'ai', hj: 0, av: '' };
  expect(parseJoin({ ...j, dev: 'a'.repeat(24) })!.dev).toBe('a'.repeat(24));
  expect(parseJoin({ ...j, dev: '<x>' })!.dev).toBeUndefined();
});
