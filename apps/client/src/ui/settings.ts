import { APP_WORDS, SETTINGS_WORDS as W } from '@pole/content';
import { account, accountKey } from '../net/account.ts';
import './settings.css';

interface Choice { /** -1 automatic is not used: see level */ names: string[]; on(): number; pick(i: number): void }
interface Setup {
  /** kept: what the player chose, -1 for automatic. now: the level in use. pick: restarts the game. */
  graphics: { names: string[]; kept(): number; now: number; pick(i: number): void };
  sounds: Choice; fps: Choice;
  toast(t: string): void;
  /** The game on the home screen: the button is there only when this browser can do it. */
  install: { can(): boolean; open(): void };
  /** Everybody else online, null outside the shared world. */
  people(): { id: number; name: string }[] | null;
  reportName(id: number): void;
  /** The phone was linked, or not any more. */
  linked(): void;
}
/** Google's own button: loaded only when somebody opens the settings, never for everybody. */
const GOOGLE = 'https://accounts.google.com/gsi/client';
let loading: Promise<any> | null = null; // any: a library from Google
const google = () => (loading ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = GOOGLE; s.async = true; s.onload = () => { const g = (window as any).google?.accounts?.id; g ? ok(g) : no(new Error('blocked')); }; s.onerror = () => no(new Error('blocked'));
  document.head.append(s);
}).catch(e => { loading = null; throw e; }));
const node = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text: string, f: (b: HTMLButtonElement) => void, cls = '') => { const b = node('button', text, cls) as HTMLButtonElement; b.type = 'button'; b.onclick = () => f(b); return b; };

export function createSettings({ graphics, sounds, fps, toast, linked, install, people, reportName }: Setup) {
  const root = node('div'), box = node('div', '', 'in'), mine = node('section');
  root.id = 'settings'; root.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', W.title);
  root.append(box); document.body.append(root);
  let closed = () => {}, turn = 0;
  const close = () => { root.hidden = true; closed(); };
  root.onclick = e => { if (e.target == root) close(); };
  for (const t of ['keydown', 'keyup'] as const) root.addEventListener(t, e => { e.stopPropagation(); if (e.key == 'Escape') close(); });

  const row = (names: string[], on: number, pick: (i: number) => void, kind: string) => {
    const r = node('div', '', 'pick');
    r.dataset.set = kind;
    names.forEach((n, i) => { const b = button(n, () => { if (b.getAttribute('aria-pressed') == 'true') return; for (const o of r.children) o.setAttribute('aria-pressed', String(o == b)); pick(i); }); b.setAttribute('aria-pressed', String(i == on)); r.append(b); });
    return r;
  };
  const told = new Set<number>();
  /** Somebody found a way around the list of bad words: everybody online can be chosen here. */
  function names(): HTMLElement[] {
    const all = people();
    if (!all) return [];
    const part = node('section', '', 'names'), list = all.filter(p => !told.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
    part.append(node('h3', W.name), node('p', W.nameWhy));
    if (!list.length) { part.append(node('p', W.nobody)); return [part]; }
    const pick = document.createElement('select');
    pick.setAttribute('aria-label', W.who);
    pick.append(new Option(W.who, ''), ...list.map(p => new Option(p.name, String(p.id))));
    const send = button(W.report, () => {
      const p = list.find(p => String(p.id) == pick.value);
      if (!p) return;
      told.add(p.id); reportName(p.id);
      const next = names()[0];
      next.append(node('p', W.reported.replace('{name}', () => p.name), 'say'));
      part.replaceWith(next);
    }, 'danger');
    send.disabled = true;
    pick.onchange = () => { send.disabled = !pick.value; };
    part.append(pick, send);
    return [part];
  }
  /** The part about the account. It stays away when this server cannot link. */
  async function drawAccount(say = '') {
    const n = ++turn;
    const info = await account.info().catch(() => null);
    if (n != turn || root.hidden) return;
    mine.replaceChildren();
    if (!info?.google) return;
    mine.append(node('h3', W.account));
    if (say) mine.append(node('p', say, 'say'));
    if (info.linked && accountKey()) {
      if (!say) mine.append(node('p', W.linked));
      mine.append(button(W.out, async () => { await account.signOut(); linked(); void drawAccount(W.signedOut); }), button(W.erase, async b => {
        if (b.textContent != W.sure) { b.textContent = W.sure; setTimeout(() => { b.textContent = W.erase; }, 4000); return; }
        try { await account.erase(); linked(); void drawAccount(W.erased); } catch { void drawAccount(W.failed); }
      }, 'danger'), node('small', W.kept));
      return;
    }
    const place = node('div', '', 'google');
    mine.append(node('p', W.why), place, node('small', W.kept));
    try {
      const g = await google();
      if (n != turn) return;
      g.initialize({ client_id: info.google, nonce: info.nonce, auto_select: false, callback: async ({ credential }: { credential: string }) => {
        try { await account.link(credential); toast(W.welcome); linked(); void drawAccount(); } catch { void drawAccount(W.failed); }
      } });
      g.renderButton(place, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'continue_with', width: 280 });
    } catch { place.append(node('p', W.blocked, 'say')); }
  }
  return {
    open(then = () => {}) {
      closed = then;
      box.replaceChildren(node('h2', W.title), ...(install.can() ? [button('📲 ' + APP_WORDS.title, () => { close(); install.open(); }, 'install')] : []), node('h3', W.graphics), node('p', W.restarts), row([W.auto, ...graphics.names], graphics.kept() + 1, i => graphics.pick(i - 1), 'graphics'), node('small', W.now.replace('{level}', graphics.names[graphics.now])),
        node('h3', W.sounds), row(sounds.names, sounds.on(), sounds.pick, 'sounds'), node('h3', W.fps), row(fps.names, fps.on(), fps.pick, 'fps'), ...names(), mine, button(W.close, close, 'done'));
      mine.replaceChildren();
      root.hidden = false; box.scrollTop = 0;
      void drawAccount();
    },
    get isOpen() { return !root.hidden; },
    /** Two copies of the story: true to keep the one of this phone. */
    ask(mineText: string, otherText: string): Promise<boolean> {
      return new Promise(ok => {
        const choose = (v: boolean) => { root.hidden = true; root.classList.remove('must'); ok(v); };
        root.classList.add('must');
        box.replaceChildren(node('h2', W.which), node('p', W.whichText), button(`${W.phone}: ${mineText}`, () => choose(true)), button(`${W.other}: ${otherText}`, () => choose(false)));
        turn++; root.hidden = false;
      });
    },
  };
}
