import { INSULT_LISTS, ORDINARY } from '@pole/content';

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

const LEET: Record<string, string> = { '@': 'a', '4': 'a', $: 's', '0': 'o', '1': 'i', ß: 'ss', ı: 'i', ی: 'ي', ک: 'ك', گ: 'ق', ڨ: 'ق', ڤ: 'ف', پ: 'ب', چ: 'ج' };
/** Letters that look the same: a Russian "а" in a Latin word is there to get past us. */
const ALIKE: Record<string, string> = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', і: 'i', т: 't', м: 'm', н: 'h', в: 'b' };
const SOUND: Record<string, string> = { '7': 'h', '8': 'h', '9': 'k', q: 'k', '3': 'a', '5': 'kh', y: 'i' };

/** The same word, however it is written. Letters that come twice stay. */
function exact(t: string) {
  let s = t.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu, '').replace(/[@4$01ßıیکگڨڤپچ]/g, c => LEET[c]).replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  if (/[a-z]/.test(s)) s = s.replace(/[а-яі]/g, c => ALIKE[c] ?? c);
  return s.replace(/(.)\1{2,}/gu, '$1$1');
}
const once = (s: string) => s.replace(/(.)\1+/gu, '$1');
/** Darija in Latin letters has no spelling: k7ba, 9ahba and qahba are one word. */
const sound = (s: string) => once(s.replace(/[789q35y]/g, c => SOUND[c]).replace(/ou/g, 'u').replace(/sh/g, 'ch'));

interface List { whole: Set<string>; starts: Set<string>; phrases: Set<string>; phraseStarts: Set<string> }
const list = (): List => ({ whole: new Set(), starts: new Set(), phrases: new Set(), phraseStarts: new Set() });
/** Repeated letters count; do not count; compared by sound. */
const strict = list(), loose = list(), heard = list();
const LISTS: [List, (s: string) => string][] = [[strict, s => s], [loose, once], [heard, sound]];

/** (a|b|) written out: every combination. */
function spell(w: string): string[] {
  const m = /\(([^()]*)\)/.exec(w);
  return m ? m[1].split('|').flatMap(o => spell(w.slice(0, m.index) + o + w.slice(m.index + m[0].length))) : [w.replace(/\s+/g, ' ').trim()];
}
const entries = (t: string) => t.split(',').map(e => e.trim()).filter(Boolean);
let longest = 2;
/** Every spelling that is looked for, for the tests. */
export const SPELLINGS: Record<string, string[]> = {};
for (const [name, text] of Object.entries(INSULT_LISTS)) SPELLINGS[name] = [...new Set(entries(text).flatMap(e => {
  const [, word, flags] = /^(.*?)([*!]*)$/su.exec(e)!, [l, f] = LISTS[flags.includes('!') ? 0 : name == 'darija' ? 2 : 1], more = flags.includes('*');
  return spell(word).map(w => {
    const p = f(exact(w.replaceAll(' ', ''))), n = w.split(' ').length;
    (more ? l.starts : l.whole).add(p);
    if (n > 1) { (more ? l.phraseStarts : l.phrases).add(p); longest = Math.max(longest, n); }
    return w + flags;
  });
}))];
const fine = new Set(entries(ORDINARY).map(w => exact(w.replaceAll(' ', ''))));

const begins = (starts: Set<string>, p: string) => { for (let n = 2; n <= p.length; n++) if (starts.has(p.slice(0, n))) return true; return false; };
const inLists = (x: string) => LISTS.some(([l, f]) => { const p = f(x); return l.whole.has(p) || begins(l.starts, p); });
const inPhrases = (x: string) => LISTS.some(([l, f]) => { const p = f(x); return l.phrases.has(p) || begins(l.phraseStarts, p); });
/** Arabic writes "the", "and", "with" together with the word. */
function insult(t: string) {
  const x = exact(t);
  if (fine.has(x)) return false;
  const bare = x.replace(/^(?:[وبلفك]?ال|يا|لل)/u, '');
  return inLists(x) || (bare != x && bare.length > 1 && inLists(bare));
}

/** What is left to read, and whether anything was an insult. */
function stars(text: string): { text: string; rude: boolean } {
  const words = [...text.matchAll(/[\p{L}\p{M}\p{N}@$ـ]+/gu)].map(m => ({ t: m[0], a: m.index, b: m.index + m[0].length })), out = [...Array(words.length)].map(() => false);
  const single = (i: number) => [...(words[i]?.t ?? '')].length == 1, join = (i: number, n: number) => words.slice(i, i + n).map(w => w.t).join('');
  const cover = (i: number, n: number) => { for (let k = i; k < i + n; k++) out[k] = true; };
  words.forEach((w, i) => {
    if (insult(w.t)) cover(i, 1);
    for (let n = 2; n <= longest && i + n <= words.length; n++) if (inPhrases(exact(join(i, n)))) cover(i, n);
    // l i k e  t h i s
    if (single(i) && !single(i - 1)) {
      let n = 1;
      while (single(i + n)) n++;
      if (n > 2 && insult(join(i, n))) cover(i, n);
    }
    // li-ke, th.is
    for (let n = 2; n <= 4 && i + n <= words.length && /^[*.\-_|/+~]{1,3}$/.test(text.slice(words[i + n - 2].b, words[i + n - 1].a)); n++) if (insult(join(i, n))) cover(i, n);
  });
  for (let i = 0; i < words.length - 1; i++) if (fine.has(exact(join(i, 2)))) out[i] = out[i + 1] = false;
  let r = '', at = 0;
  words.forEach((w, i) => { if (out[i]) { r += text.slice(at, w.a) + '*'.repeat([...w.t].length); at = w.b; } });
  r += text.slice(at);
  const hand = r.replace(/\u{1F595}[\u{1F3FB}-\u{1F3FF}]?/gu, '*');
  return { text: hand, rude: hand != text };
}

export const check = (text: string) => stars(LINK.reduce((t, r) => t.replace(r, '[link hidden]'), text).replace(PHONE, n => DATE.test(n) ? n : '[number hidden]'));
export const mask = (text: string) => check(text).text;
