import { INSULTS } from '@pole/content';

/* What one player must not send to everybody: a way to be reached or led somewhere else, and insults. Not perfect, and not meant to be: reports are for the rest. */

const LINK = [
  /(?:https?:\/\/|www\.)\S+/giu,
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu,
  /(?<![\p{L}\p{N}])(?:[\p{L}\p{N}-]+\.)+(?:com|net|org|dz|info|app|dev|online|site|shop|store|xyz|tv|gg|fr|io|edu|gov|live|club|pro)(?![\p{L}\p{N}])(?:[/:?#]\S*)?/giu,
  /(?<![\p{L}\p{N}])(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}\/\S+/giu, // t.me/name: a short ending counts only with something after it
];
const GAP = '[\\s.\\-_()*~,\\uFE0F\\u20E3]{0,3}', ZERO = '[0٠۰０]', NEXT = `(?:${GAP}\\p{N})`;
/** 05 55 12 34 56, 021 12 34 56, +213 555 12 34 56, 555123456, and any 9 digits in a row. */
const PHONE = new RegExp(`(?<!\\p{N})(?:(?:\\+|${ZERO}${GAP}${ZERO})${NEXT}{9,14}|${ZERO}${NEXT}{8,9}|[5-7٥-٧۵-۷]${NEXT}{8}|\\p{N}{9,})(?!\\p{N})[\\uFE0F\\u20E3]*`, 'gu');
const DATE = /^\p{N}{1,2}\D{1,3}\p{N}{1,2}\D{1,3}(?:19|20)\p{N}{2}(?!\p{N})/u;

const LEET: Record<string, string> = { '@': 'a', '4': 'a', $: 's', '0': 'o', '1': 'i' };
/** The same word, however it is written. */
const plain = (t: string) => t.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu, '').replace(/[@4$01]/g, c => LEET[c]).replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/(.)\1+/gu, '$1');
const whole = new Set<string>(), starts: string[] = [], several = new Set<string>();
for (const w of INSULTS) {
  const p = plain(w.replace('*', '').replaceAll(' ', ''));
  if (w.endsWith('*')) starts.push(p); else whole.add(p);
  if (w.includes(' ')) several.add(p);
}
const bad = (p: string) => whole.has(p) || starts.some(s => p.startsWith(s));
/** Arabic writes "the", "and", "with" together with the word. */
const insult = (t: string) => { const p = plain(t), bare = p.replace(/^(?:[وبلفك]?ال|يا|لل)/u, ''); return bad(p) || (bare != p && bad(bare)); };

function stars(text: string): string {
  const words = [...text.matchAll(/[\p{L}\p{M}\p{N}@$ـ]+/gu)].map(m => ({ t: m[0], a: m.index, b: m.index + m[0].length })), out = [...Array(words.length)].map(() => false);
  const cover = (i: number, n: number) => { for (let k = i; k < i + n; k++) out[k] = true; };
  words.forEach((w, i) => {
    if (insult(w.t)) cover(i, 1);
    for (const n of [2, 3]) if (i + n <= words.length && several.has(plain(words.slice(i, i + n).map(w => w.t).join('')))) cover(i, n);
    // l i k e  t h i s
    if ([...w.t].length == 1 && [...(words[i - 1]?.t ?? '')].length != 1) {
      let n = 1;
      while (words[i + n] && [...words[i + n].t].length == 1) n++;
      if (n > 2 && insult(words.slice(i, i + n).map(w => w.t).join(''))) cover(i, n);
    }
  });
  let r = '', at = 0;
  words.forEach((w, i) => { if (out[i]) { r += text.slice(at, w.a) + '*'.repeat([...w.t].length); at = w.b; } });
  return r + text.slice(at);
}

export const mask = (text: string) => stars(LINK.reduce((t, r) => t.replace(r, '[link hidden]'), text).replace(PHONE, n => DATE.test(n) ? n : '[number hidden]'));
