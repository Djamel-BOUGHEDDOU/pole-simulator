import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createChat, type Chat } from '../../apps/server/src/systems/chat.ts';
import { mask, SPELLINGS } from '../../apps/server/src/systems/mask.ts';
import { CHAT_PHRASES, MEET_AT } from '../../packages/content/src/index.ts';
import { CHAT_KEPT, CHAT_MAX, CHAT_SPOTS, cleanChat, createCircle, parseChat, seeded, type ChatLine, type ChatNews } from '../../packages/shared/src/index.ts';

const folder = mkdtempSync(join(tmpdir(), 'pole-'));
afterAll(() => rmSync(folder, { recursive: true }));

describe('what a phone sends', () => {
  it('is one visible line of at most 160 letters', () => {
    expect(parseChat(['say', '  hello \n\n  you\t! '])).toEqual(['say', 'hello you !']);
    expect(parseChat(['say', 'a'.repeat(CHAT_MAX)])).toHaveLength(2);
    expect(parseChat(['say', 'a'.repeat(CHAT_MAX + 1)])).toBeNull();
    for (const t of ['', '   ', '\u200B\u200E', '\u3164\u2800', '\u0301', '\u0000']) expect(parseChat(['say', t]), JSON.stringify(t)).toBeNull();
  });
  it('loses what turns the text round or is invisible, and keeps Arabic and emoji', () => {
    expect(cleanChat('ab\u202Ecd\u2066ef\u200Bg\u0007h\uFEFFi\u00ADj')).toBe('abcdefgh ij');
    for (const t of ['نتلاقاو قدام الأنسية', 'مَرْحَبًا', '👨‍👩‍👧 ❤️ 👍🏽 🇩🇿 1️⃣', 'on se voit à 5h?', '<script>alert(1)</script>']) expect(cleanChat(t), t).toBe(t.normalize('NFC'));
    expect(cleanChat('a\u200Db')).toBe('ab');
    expect(cleanChat('z' + '\u0335'.repeat(40)).length).toBe(5);
    expect(cleanChat('\uD83D x')).toBe('x');
  });
  it('is refused when it has another shape', () => {
    for (const m of [null, 5, 'say', [], ['say'], ['say', 5], ['say', {}], ['say', 'a', 5], ['say', 'a', '../x'], ['say', 'a', 'd0', 1], ['report'], ['report', -1], ['report', 1.5], ['report', '7'], ['report', 7], ['report', 7, 'No!'], ['remove', 7]]) expect(parseChat(m), JSON.stringify(m)).toBeNull();
    expect(parseChat(['say', 'a', 'd0'])).toEqual(['say', 'a', 'd0']);
    expect(parseChat(['report', 1798700000000, 'words'])).toEqual(['report', 1798700000000, 'words']);
  });
});

describe('masks', () => {
  it('hides links and addresses', () => {
    for (const t of ['https://evil.example/x?y=1', 'www.evil.dz', 'evil.com', 'Discord.gg/abc', 't.me/someone', 'me@gmail.com', 'HTTP://EVIL.example']) expect(mask(`see ${t} now`), t).toBe('see [link hidden] now');
    for (const t of ['wait...what', 'ok.me too', 'v0.6.0', '3.5/5', 'yes.no', 'at 14:30']) expect(mask(t)).toBe(t);
  });
  it('hides phone numbers, however they are written', () => {
    for (const t of ['0555123456', '05 55 12 34 56', '05.55.12.34.56', '+213 555 12 34 56', '00213555123456', '021 12 34 56', '٠٥٥٥١٢٣٤٥٦', '0 5 5 5 1 2 3 4 5 6', '555 123 456', '0️⃣5️⃣5️⃣5️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣']) expect(mask(`call ${t} ok`), t).toBe('call [number hidden] ok');
    for (const t of ['we are 12 of 200', '31/12/2026 18:00', '05-12-2026 18h', '2026 2027', 'room 104, 3 pm', '1 2 3 4 5 6 7 8']) expect(mask(t), t).toBe(t);
  });
  it('covers insults in four languages, also disguised', () => {
    for (const w of ['fuck', 'FUCKING', 'fuuuck', 'f u c k', 'putain', 'Enculé', 'connards', 'ka7ba', 'zebbi', 'nik mok', 'قحبة', 'القحبة', 'قَحْبَة', 'قـحـبـة', 'كس امك', 'ولد الحرام', 'b1tch', '@sshole']) expect(mask(`you ${w} !`).replace(/[* ]/g, ''), w).toBe('you!');
  });
  it('and leaves ordinary words alone', () => {
    for (const t of ['je suis en retard, attends', 'salam khouya labes?', 'وين راكم؟ نتلاقاو قدام المكتبة', 'class at the assembly', 'I passed the assessment', 'كلاس', 'لكس', 'الفاكس', 'زبدة', 'the dogs bite', 'nikon', 'reputed', 'Scunthorpe', 'a b c d']) expect(mask(t), t).toBe(t);
    for (const p of CHAT_PHRASES) expect(mask(p.text)).toBe(p.text);
  });
  it('every word of the list works', () => { for (const w of Object.values(SPELLINGS).flat()) expect(mask(w.replace(/[*!]/g, '')).replace(/[* ]/g, ''), w).toBe(''); });
  it('long nonsense takes no time', () => { const t = performance.now(); for (const s of ['0 ', 'a.', 'a-', '1.', 'ا ', '@']) mask(s.repeat(80)); expect(performance.now() - t).toBeLessThan(200); });
});

let files = 0;
function world(file = join(folder, `${files++}.json`), t = 1798700000000) {
  const w = { t, playing: new Set<string>(), got: new Map<string, ChatNews[]>(), file, chat: null as unknown as Chat, ids: 0 };
  w.chat = createChat({ file, places: new Set(['d0', ...CHAT_SPOTS]), match: k => w.playing.has(k), now: () => w.t });
  const enter = (key: string, o: { from?: string; who?: string; address?: string; name?: string; id?: number } = {}) => { w.got.set(key, []); w.chat.enter(key, { id: o.id ?? ++w.ids, name: o.name ?? key, address: o.address ?? key, ticket: 'ticket-' + key, from: o.from, who: o.who, send: m => w.got.get(key)!.push(m) }); };
  const say = (key: string, text: string, after = 3000, place?: string) => { w.t += after; w.chat.message(key, place ? ['say', text, place] : ['say', text]); return w.got.get(key)!.at(-1)!; };
  const texts = (key: string) => w.got.get(key)!.flatMap(m => m[0] == 'new' ? [m[1][3]] : []);
  const all = (key: string) => (w.got.get(key)!.findLast(m => m[0] == 'all')?.[1] as ChatLine[]).map(l => l[3]);
  return Object.assign(w, { enter, say, texts, all });
}

describe('the chat', () => {
  it('reaches everybody, and the last 50 whoever arrives', () => {
    const w = world();
    w.enter('ali'); w.enter('sara');
    w.say('ali', 'hello', 3000, 'd0');
    const l = w.got.get('sara')!.at(-1)![1] as ChatLine;
    expect(l.slice(1)).toEqual([1, 'ali', 'hello', 'd0']);
    expect(l[0]).toBe(w.t);
    w.say('ali', 'where?', 3000, 'nowhere');
    expect((w.got.get('sara')!.at(-1)![1] as ChatLine).length).toBe(4);
    for (let i = 0; i < 60; i++) w.say(i % 2 ? 'ali' : 'sara', 'n' + i, 6000);
    w.enter('omar');
    expect(w.all('omar')).toHaveLength(CHAT_KEPT);
    expect(w.all('omar').at(-1)).toBe('n59');
  });
  it('one in 2 seconds, 12 in a minute, not the same twice', () => {
    const w = world();
    w.enter('ali');
    expect(w.say('ali', 'a')[0]).toBe('new');
    expect(w.say('ali', 'b', 500)).toEqual(['no', 'fast', 2]);
    expect(w.say('ali', 'A', 2000)).toEqual(['no', 'same', 0]);
    for (let i = 0; i < 11; i++) expect(w.say('ali', 'm' + i, 2001)[0], String(i)).toBe('new');
    expect(w.say('ali', 'more', 2001).slice(0, 2)).toEqual(['no', 'many']);
    expect(w.say('ali', 'more', 60000)[0]).toBe('new');
    expect(w.say('ali', 'more', 6 * 6e4)[0]).toBe('new');
  });
  it('leaving and joining again does not give new limits', () => {
    const w = world();
    w.enter('ali', { address: 'x' });
    for (let i = 0; i < 12; i++) w.say('ali', 'm' + i, 2001);
    w.chat.leave('ali');
    w.enter('ali2', { address: 'x' });
    expect(w.say('ali2', 'again', 2001).slice(0, 2)).toEqual(['no', 'many']);
    w.chat.leave('ali2');
    w.enter('ali3', { address: 'moved', from: 'ticket-ali2' });
    expect(w.say('ali3', 'again', 2001).slice(0, 2)).toEqual(['no', 'many']);
    w.enter('neighbour', { address: 'x' });
    expect(w.say('neighbour', 'hi', 100)[0], 'one who leaves counts for one who comes').toBe('new');
  });
  it('is closed in a match, both ways, and gives what was missed', () => {
    const w = world();
    for (const k of ['dead', 'alive', 'outside']) w.enter(k);
    w.playing.add('dead').add('alive'); w.chat.step();
    expect(w.got.get('alive')!.at(-1)).toEqual(['state', 1]);
    expect(w.say('dead', 'Omar is the wolf')).toEqual(['no', 'match', 0]);
    w.playing.delete('dead'); w.chat.step(); // stands up and leaves the circle
    w.say('dead', 'Omar is the wolf');
    expect(w.texts('outside')).toEqual(['Omar is the wolf']);
    expect(w.texts('alive')).toEqual([]);
    w.chat.again('alive'); // reloading the connection does not help
    expect(JSON.stringify(w.got.get('alive'))).not.toContain('wolf');
    w.playing.clear(); w.chat.step();
    expect(w.all('alive')).toEqual(['Omar is the wolf']);
  });
  it('the circle knows who plays, and lets go when it is over', () => {
    const c = createCircle(seeded(4), (() => { let n = 0; return () => ++n; })(), { players: Array.from({ length: 6 }, (_, i) => ({ name: 'S' + i, g: 'm' as const })), animator: 'A' });
    c.message('ali', { id: 1, name: 'ali', body: { x: -20, z: -50, ry: 0, sp: 0 } }, ['join']);
    expect(c.playing('ali')).toBe(false);
    c.message('ali', { id: 1, name: 'ali', body: { x: -20, z: -50, ry: 0, sp: 0 } }, ['start']);
    for (let i = 0; i < 60; i++) c.step();
    expect(c.playing('ali')).toBe(true);
    expect(c.playing('sara')).toBe(false);
    let n = 0;
    while (c.playing('ali') && n++ < 40000) c.step();
    expect(c.playing('ali')).toBe(false);
  });
  it('reports say what, who, when and how often, never who reported', () => {
    const w = world();
    for (const k of ['bad', 'sara', 'omar']) w.enter(k);
    w.say('bad', 'something ugly');
    const id = (w.got.get('sara')!.at(-1)![1] as ChatLine)[0];
    for (const k of ['sara', 'sara', 'omar', 'bad']) w.chat.message(k, ['report', id, 'words']);
    w.chat.message('sara', ['report', 12345, 'words']);
    expect(w.chat.desk().reports).toEqual([{ id, name: 'bad', text: 'something ugly', times: 2, removed: false, muted: false }]);
    expect(w.chat.remove(id)).toBe(true);
    expect(w.got.get('omar')!.at(-1)).toEqual(['gone', id]);
    w.enter('late');
    expect(w.all('late')).toEqual([]);
    expect(w.chat.remove(99)).toBe(false);
    expect(w.chat.keep(id)).toBe(true);
    expect(w.chat.desk().reports).toEqual([]);
  });
  it('who is stopped stays stopped: same ticket, same address, next version of the server', () => {
    const w = world();
    w.enter('bad', { address: 'home' }); w.enter('friend', { address: 'home' }); w.enter('sara');
    w.say('bad', 'ugly');
    const id = (w.got.get('sara')!.at(-1)![1] as ChatLine)[0];
    expect(w.chat.mute(id)).toBe(true);
    expect(w.got.get('bad')!.at(-1)).toEqual(['state', 2]);
    expect(w.say('bad', 'more')).toEqual(['no', 'muted', 0]);
    expect(w.say('friend', 'I was here before')[0]).toBe('new');
    w.t += 1000; w.chat.leave('bad');
    w.enter('bad2', { address: 'home' });
    expect(w.say('bad2', 'more')).toEqual(['no', 'muted', 0]);
    w.enter('bad3', { address: 'elsewhere', from: 'ticket-bad' });
    expect(w.say('bad3', 'more')).toEqual(['no', 'muted', 0]);
    const who = w.chat.whoOf('bad3');
    w.chat.save();
    expect(readFileSync(w.file, 'utf8')).not.toContain('home');
    const v = world(w.file, w.t);
    v.enter('bad4', { address: 'elsewhere', who });
    expect(v.say('bad4', 'more')).toEqual(['no', 'muted', 0]);
    expect(v.chat.allow(v.chat.desk().muted[0].n)).toBe(true);
    expect(v.say('bad4', 'sorry')[0]).toBe('new');
    v.chat.save();
    expect(world(w.file, v.t).chat.desk().muted).toEqual([]);
    w.t += 2 * 36e5;
    w.enter('new', { address: 'home' });
    expect(w.say('new', 'hello')[0], 'an address is not held for long').toBe('new');
  });
  it('survives an update, a removed message stays away, and nothing is kept longer than a day', () => {
    const a = world(), b = world(a.file, a.t); // the new version starts while the old one still runs
    a.enter('ali');
    a.say('ali', 'one'); a.say('ali', 'two');
    const id = (a.got.get('ali')!.at(-1)![1] as ChatLine)[0];
    a.chat.save();
    b.t = a.t; b.enter('stranger');
    b.say('stranger', 'three');
    b.chat.save();
    a.chat.remove(id); a.chat.save();
    b.enter('ali', { who: a.chat.whoOf('ali') });
    expect(b.all('ali')).toEqual(['one', 'three']);
    b.chat.save();
    const c = world(a.file, b.t);
    c.enter('omar');
    expect(c.all('omar')).toEqual(['one', 'three']);
    c.t += 25 * 36e5; c.chat.tidy();
    expect(existsSync(a.file)).toBe(false);
    c.enter('late');
    expect(c.all('late')).toEqual([]);
  });
  it('one address cannot flood the room', () => {
    const w = world();
    for (let i = 0; i < 30; i++) w.enter('p' + i, { address: 'one' });
    let sent = 0;
    for (let r = 0; r < 4; r++) for (let i = 0; i < 30; i++) if (w.say('p' + i, `r${r}`, i ? 1 : 2500)[0] == 'new') sent++;
    expect(sent).toBeLessThanOrEqual(60 + 4);
  });
});

it('the ready messages can be sent', () => {
  for (const p of CHAT_PHRASES) expect(parseChat(p.place ? ['say', p.text, p.place] : ['say', p.text]), p.text).toEqual(p.place ? ['say', p.text, p.place] : ['say', p.text]);
  expect(MEET_AT).toContain('{place}');
});
