import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readCredential } from '../../apps/server/src/players/google.ts';
import { SAME, dayOf, googleKey, openPlayers, phoneKey, weekOf } from '../../apps/server/src/players/store.ts';
import { ratio } from '../../packages/shared/src/index.ts';

const made: (() => void)[] = [];
afterEach(() => { for (const f of made.splice(0)) f(); });
function open() {
  const folder = mkdtempSync(join(tmpdir(), 'pole-')), t = { now: Date.UTC(2027, 0, 1, 12) }, p = openPlayers(folder, () => t.now); // a Friday
  made.push(() => { p.close(); rmSync(folder, { recursive: true }); });
  const fight = (a: string, b: string, kos = 2) => p.fought([{ key: a, id: 1, name: a, side: 0, won: 1, kos, outs: 0, player: a }, { key: b, id: 2, name: b, side: 1, won: 0, kos: 0, outs: kos, player: b }]);
  return { p, t, fight };
}

describe('scores of the arena', () => {
  it('a week starts on Sunday, at the time of Algiers', () => {
    expect(weekOf(Date.UTC(2027, 0, 1, 12))).toBe('2026-12-27');
    expect(weekOf(Date.UTC(2027, 0, 2, 22, 59))).toBe('2026-12-27');
    expect(weekOf(Date.UTC(2027, 0, 2, 23, 1))).toBe('2027-01-03');
    expect(dayOf(Date.UTC(2027, 0, 1, 23, 30))).toBe('2027-01-02');
  });
  it('keeps wins, losses and knock-outs, the best first', () => {
    const { p, fight } = open();
    fight('a', 'b'); fight('c', 'b'); fight('c', 'a');
    expect(p.board('b').top).toEqual([['c', 2, 0, 0, 4, 0], ['a', 1, 1, 0, 2, 2], ['b', 0, 2, 0, 0, 4]]);
    expect(p.board('b').me).toEqual({ place: 3, week: [0, 2, 0, 0, 4], ever: [0, 2, 0, 0, 4] });
    expect(p.board('nobody').me).toMatchObject({ place: 0, ever: [0, 0, 0, 0, 0] });
    expect([ratio([2, 0, 0, 4, 0]), ratio([0, 0, 0, 1, 3])]).toEqual(['4.0', '0.3']);
  });
  it('the same two count a few times a day, in any order, and nobody fights themselves', () => {
    const { p, t, fight } = open();
    for (let i = 0; i < SAME; i++) expect(i % 2 ? fight('a', 'b') : fight('b', 'a')).toBe(true);
    expect(fight('a', 'b')).toBe(false); expect(fight('a', 'c')).toBe(true); expect(fight('a', 'a')).toBe(false);
    t.now += 864e5; expect(fight('a', 'b')).toBe(true);
    expect(p.board('a').me!.week[0]).toBe(3);
  });
  it('the board is new every week, the total stays', () => {
    const { p, t, fight } = open();
    fight('a', 'b'); t.now += 3 * 864e5;
    expect(p.board('a')).toMatchObject({ top: [], me: { place: 0, week: [0, 0, 0, 0, 0], ever: [1, 0, 0, 2, 0] } });
  });
});

describe('accounts', () => {
  it('linking takes what the phone did along, once', () => {
    const { p, fight } = open(), a = googleKey('123'), d = 'phone-number-one-1';
    fight(phoneKey(d), 'x'); const one = p.signIn(a, d); fight(a, 'x'); const two = p.signIn(a, d);
    expect(p.who(one)).toBe(a); expect(p.who(two)).toBe(a); expect(p.who('wrong')).toBeNull();
    expect(p.board(a).me!.ever).toEqual([2, 0, 0, 4, 0]); expect(p.board(phoneKey(d)).me!.ever[0]).toBe(0);
    p.signOut(one); expect(p.who(one)).toBeNull(); expect(p.who(two)).toBe(a);
  });
  it('two phones never write over each other unseen', () => {
    const { p } = open();
    expect(p.save('g1', 'story')).toBeNull();
    expect(p.keep('g1', 'story', 0, { day: 1 })).toBe(1); expect(p.keep('g1', 'story', 0, { day: 9 })).toBeNull(); expect(p.keep('g1', 'story', 1, { day: 2 })).toBe(2);
    expect(p.save('g1', 'story')).toMatchObject({ rev: 2, data: { day: 2 } }); expect(p.save('g1', 'sim')).toBeNull();
  });
  it('erasing leaves nothing', () => {
    const { p, fight } = open(), a = googleKey('5'), t = p.signIn(a); p.keep(a, 'sim', 0, { y: 1 }); fight(a, 'z'); p.erase(a);
    expect([p.who(t), p.save(a, 'sim'), p.board(a).me!.ever[0]]).toEqual([null, null, 0]);
  });
});

describe('what Google signed', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }), other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey, now = Date.UTC(2027, 0, 1), t = now / 1000;
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = (more = {}, head = {}, by = privateKey) => { const m = `${b64({ alg: 'RS256', kid: 'k', ...head })}.${b64({ iss: 'https://accounts.google.com', aud: 'us', sub: '42', iat: t, exp: t + 3600, nonce: 'n', ...more })}`; return `${m}.${sign('RSA-SHA256', Buffer.from(m), by).toString('base64url')}`; };
  const read = (jwt: unknown) => readCredential(jwt, 'us', n => n == 'n', async k => (k == 'k' ? publicKey.export({ format: 'jwk' }) as any : undefined), now);
  it('is believed only when everything is right', async () => {
    expect(await read(token())).toBe('42');
    for (const bad of [token({ aud: 'others' }), token({ iss: 'https://evil.example' }), token({ exp: t - 999 }), token({ iat: t + 999 }), token({ nonce: 'x' }), token({ sub: 42 }), token({}, { alg: 'none' }), token({}, { alg: 'HS256' }), token({}, { kid: 'z' }), token({}, {}, other), token().slice(0, -4) + 'AAAA', 'a.b.c', '', null, token() + '.x'])
      expect(await read(bad)).toBeNull();
  });
});
