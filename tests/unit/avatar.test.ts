import { expect, test } from 'vitest';
import { AVATAR_TABS, HEIGHTS } from '../../packages/content/src/index.ts';
import { AVATAR_PARTS, freeName, newAvatar, packAvatar, parseAvatar, parseDress, parseJoin, rollAvatar, seeded } from '../../packages/shared/src/index.ts';

test('the wardrobe offers exactly what the server accepts', () => {
  const rows = AVATAR_TABS.flatMap(t => t.rows).filter(r => r.part != 'hj');
  const count = Object.fromEntries(rows.map(r => [r.part, (r.first ? 1 : 0) + (r.names?.length ?? 0) + (r.colours?.length ?? 0)]));
  expect(count).toEqual(Object.fromEntries(AVATAR_PARTS));
  expect(HEIGHTS.length).toBe(count.height);
});

test('a look survives the trip, a false one does not', () => {
  const r = seeded(4);
  for (let i = 0; i < 300; i++) for (const a of [rollAvatar(r), newAvatar(r, 'f'), newAvatar(r, 'm')]) expect(parseAvatar(packAvatar(a))).toEqual(a);
  const ok = packAvatar(rollAvatar(r));
  for (const bad of [null, {}, [], ok.slice(1), [...ok, 0], ok.map(() => 99), ok.map(() => -1), ok.map(() => 0.5), ok.map(() => '1'), ok.map(() => NaN)]) {
    expect(parseAvatar(bad)).toBeNull();
    expect(parseDress([0, bad])).toBeNull();
    expect(parseAvatar(parseJoin({ v: 4, name: 'x', g: 'm', sch: 'ai', hj: 0, av: bad })!.av)).not.toBeNull(); // plain clothes instead
  }
});

test('usernames stay different and short', () => {
  expect(freeName('Ali', [])).toBe('Ali');
  expect(freeName('ali', ['Ali'])).toBe('ali2');
  expect(freeName('Ali', ['Ali', 'ALI2'])).toBe('Ali3');
  expect(freeName('ABCDEFGHIJKLMN', ['abcdefghijklmn'])).toBe('ABCDEFGHIJKLM2');
});
