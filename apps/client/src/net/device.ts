const KEY = 'polelife-device';
let mine = '';
/** A random number this phone made for itself: it says "the same phone as before", and nothing else. */
export function device(): string {
  if (mine) return mine;
  try { mine = localStorage.getItem(KEY) ?? ''; } catch { /* no storage: a new one for each page */ }
  if (!/^[\w-]{16,40}$/.test(mine)) {
    mine = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(KEY, mine); } catch { /* not kept */ }
  }
  return mine;
}
