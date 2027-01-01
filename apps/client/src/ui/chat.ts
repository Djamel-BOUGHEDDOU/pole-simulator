import { CHAT_PHRASES, MEET_AT } from '@pole/content';
import { CHAT_KEPT, CHAT_MAX, cleanChat, type ChatLine, type ChatMsg, type ChatNews, type ChatNo, type ChatState, type RespectNews } from '@pole/shared';
import { askReason, warning } from './respect.ts';
import './chat.css';

export interface ChatPlace { key: string; name: string; x: number; z: number }
interface Setup {
  /** False: there is no connection now, or somebody plays alone. */
  send(m: ChatMsg): boolean;
  /** Players online, 0 when somebody plays alone. */
  online(): number;
  me(): number;
  /** The colour of a player, the same as on the map. */
  tint(id: number): string;
  places: ChatPlace[];
  /** Draws the way to this place. */
  go(p: ChatPlace): void;
  /** Back to the first screen, where Play online is. */
  again(): void;
  toast(t: string): void;
  beep(up: boolean): void;
  phone: { open(): void; close(): void };
}
type Kid = Node | string | null | false;

/** What players write only ever goes in as text. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k): k is Node | string => k !== null && k !== false));
  return e;
}
const button = (cls: string, label: string, f: () => void, ...kids: Kid[]) => { const b = el('button', cls, ...kids); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = f; return b; };
/** Only for our own drawings. */
const pic = (d: string) => { const e = el('i', 'pic'); e.innerHTML = `<svg viewBox="0 0 24 24">${d}</svg>`; return e; };
const words = (tag: 'span' | 'p' | 'b', cls: string, t: string) => { const e = el(tag, cls, t); e.dir = 'auto'; return e; };

const TALK = '<path d="M4 5.500h16v10.500h-8.500L7 20v-4H4z"/><path d="M8.500 9.500h7M8.500 12.500h4"/>', PIN = '<path d="M12 21s6.500-6.200 6.500-11a6.500 6.500 0 0 0-13 0c0 4.800 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>', SEND = '<path d="M4 12 20 4.500 14.500 20l-3-6.500z"/><path d="M11.500 13.500 20 4.500"/>', GEAR = '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', DOWN = '<path d="M12 5v13M6.500 12.500 12 18l5.500-5.500"/>', CLOSE = '<path d="M6 6l12 12M18 6 6 18"/>';
const NO: Record<ChatNo, string> = { fast: 'One message at a time.', many: 'That is a lot at once.', same: 'You have just sent this.', match: 'Not during the match.', muted: 'You cannot write now.', bad: 'This cannot be sent.' };
const KEEP = 'polelife-chat', SHOWN = 7000, MOST = 3, TOGETHER = 3 * 6e4;
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Chat: an app on the phone, and a few lines at the edge of the screen while you play. */
export function createChat(h: Setup) {
  let lines: ChatLine[] = [], state: ChatState = 0, read = 0, first = true, shown = false, since = 0, calm = 0, note = 0, loud = true;
  /** On its way: it comes back into the box when the server says no. */
  let sent: { text: string; typed: boolean } | null = null;
  const hidden = new Map<number, string>(), reported = new Set<number>();
  try { loud = localStorage.getItem(KEEP) != '0'; } catch { /* no storage: on */ }

  /* ---------- while playing ---------- */
  const edge = el('div'), badge = el('em'), seat = button('', 'Chat', () => open(), pic(TALK), el('em'));
  edge.id = 'chatline'; edge.setAttribute('role', 'log'); edge.setAttribute('aria-label', 'New messages');
  seat.id = 'chatb'; seat.hidden = true;
  document.getElementById('hud')!.append(edge);
  document.getElementById('phoneb')!.append(badge);
  document.body.append(seat);

  const ours = (l: ChatLine) => l[1] == h.me(), place = (l: ChatLine) => h.places.find(p => p.key == l[4]);
  const unread = () => lines.filter(l => l[0] > read && !ours(l) && !hidden.has(l[1])).length;
  function count() {
    const n = unread(), t = n > 9 ? '9+' : String(n || '');
    for (const e of [badge, seat.lastElementChild!]) if (e.textContent != t) e.textContent = t;
  }
  function flash(l: ChatLine) {
    if (!loud) return;
    const d = el('div', '', words('b', '', l[2]), words('span', '', l[3]));
    d.style.setProperty('--tint', h.tint(l[1]));
    d.dataset.by = String(l[1]); d.dataset.id = String(l[0]);
    edge.append(d);
    while (edge.childElementCount > MOST) edge.firstElementChild!.remove();
    setTimeout(() => d.remove(), SHOWN);
    if (performance.now() > calm) { calm = performance.now() + 3000; h.beep(false); }
  }
  const forget = (test: (d: HTMLElement) => boolean) => { for (const d of [...edge.children] as HTMLElement[]) if (test(d)) d.remove(); };

  /* ---------- the app ---------- */
  const root = el('div', 'ch'), here = el('span'), wall = el('div', 'wall'), low = button('low', 'To the newest message', () => bottom(), pic(DOWN)), chips = el('div', 'chips'), status = el('p', 'status'), form = el('form'), box = el('textarea'), left = el('span', 'left'), go = el('button', 'send', pic(SEND)), sheet = el('div', 'sheet');
  status.setAttribute('role', 'status');
  wall.setAttribute('role', 'log'); wall.setAttribute('aria-label', 'Messages');
  Object.assign(box, { rows: 1, maxLength: CHAT_MAX, placeholder: 'Message', dir: 'auto', autocomplete: 'off', enterKeyHint: 'send' });
  box.setAttribute('aria-label', 'Message to everybody online');
  go.setAttribute('aria-label', 'Send');
  const pin = button('pin', 'Send with a place', () => pick(), pic(PIN));
  form.append(pin, el('div', 'box', box, left), go);
  chips.append(button('meet', '', () => pick(), pic(PIN), 'Meet me at…'), ...CHAT_PHRASES.map(p => button('', '', () => say(p.text, p.place, false), `${p.icon} `, words('span', '', p.text))));
  const top = el('div', 'top', pic(TALK), el('div', '', el('b', '', 'Chat'), here), button('gear', 'Settings', () => settings(), pic(GEAR)));
  root.append(top, el('div', 'mid', wall, low, sheet), chips, status, form);
  // letters are text here, not moves. Keys that go up are for the game: it must know that they are not held any more
  root.addEventListener('keydown', e => { if (e.key == 'Escape' && !sheet.hidden) { e.stopPropagation(); sheet.hidden = true; } else if (e.key != 'Escape') e.stopPropagation(); });

  const atEnd = () => wall.scrollHeight - wall.scrollTop - wall.clientHeight < 60, bottom = () => { wall.scrollTop = wall.scrollHeight; low.hidden = true; };
  wall.addEventListener('scroll', () => { if (atEnd()) low.hidden = true; });
  function tell(t: string, ms = 4000) { clearTimeout(note); status.textContent = t; if (t && ms) note = window.setTimeout(() => { status.textContent = ''; }, ms); }

  function grow() {
    const end = atEnd();
    box.style.height = 'auto';
    box.style.height = Math.min(box.scrollHeight + 4, 90) + 'px';
    if (end) bottom();
    const n = CHAT_MAX - box.value.length;
    left.textContent = n <= 40 ? String(n) : '';
    go.disabled = !cleanChat(box.value);
  }
  function say(text: string, key?: string, typed = true) {
    if (state) return;
    if (!h.send(key ? ['say', text, key] : ['say', text])) return tell('No connection now. Your text is still here.');
    sent = { text, typed };
    if (typed) { box.value = ''; grow(); }
    tell('');
    bottom();
  }
  const write = () => { if (cleanChat(box.value)) say(box.value); };
  form.onsubmit = e => { e.preventDefault(); write(); };
  box.oninput = () => { grow(); if (status.textContent) tell(''); };
  box.addEventListener('keydown', e => { if (e.key == 'Enter' && !e.isComposing) { e.preventDefault(); if (!e.repeat) write(); } });
  box.addEventListener('beforeinput', e => { if (e.inputType == 'insertLineBreak' || e.inputType == 'insertParagraph') { e.preventDefault(); write(); } }); // keyboards of phones that do not say which key it was
  go.onpointerdown = pin.onpointerdown = e => e.preventDefault(); // the keyboard stays

  function bubble(l: ChatLine, before?: ChatLine): HTMLElement {
    const mine = ours(l), more = !!before && before[1] == l[1] && l[0] - before[0] < TOGETHER, p = place(l), t = el('time', '', clock(l[0]));
    const b = el('div', 'bub', !mine && !more && words('b', 'by', l[2]), words('p', '', l[3]), p ? button('to', '', () => h.go(p), pic(PIN), `Show the way: ${p.name}`) : null, t);
    const d = el('div', (mine ? 'one mine' : 'one') + (more ? ' more' : ''));
    d.dataset.id = String(l[0]); d.dataset.by = String(l[1]);
    if (!mine) { const a = el('span', 'face', more ? '' : [...l[2]][0]?.toUpperCase() ?? ''); a.style.setProperty('--tint', h.tint(l[1])); d.append(a); }
    d.append(b);
    if (!mine) d.append(button('dots', `Report or hide ${l[2]}`, () => choices(d, l), '⋯'));
    return d;
  }
  function choices(d: HTMLElement, l: ChatLine) {
    const old = wall.querySelector('.acts'), same = old?.previousElementSibling == d;
    old?.remove();
    if (same) return;
    const r = button('', '', async () => { const why = await askReason(l[2]); if (why && h.send(['report', l[0], why])) { reported.add(l[0]); r.textContent = 'Reported'; r.disabled = true; tell('Thank you. Nobody is told that it was you.'); } }, reported.has(l[0]) ? 'Reported' : 'Report');
    r.disabled = reported.has(l[0]);
    const a = el('div', 'acts', r, button('', '', () => { hidden.set(l[1], l[2]); forget(e => e.dataset.by == String(l[1])); draw(); tell(`${l[2]} is hidden. Change it with the button at the top.`); }, 'Hide ', words('span', '', l[2])));
    d.after(a);
    if (d == wall.lastElementChild?.previousElementSibling) bottom(); else a.scrollIntoView({ block: 'nearest' });
  }
  function draw() {
    const list = lines.filter(l => !hidden.has(l[1])), news = list.filter(l => l[0] > since && !ours(l));
    wall.replaceChildren(...list.flatMap((l, i) => [...(l == news[0] && i ? [el('div', 'since', news.length == 1 ? '1 new message' : `${news.length} new messages`)] : []), bubble(l, l == news[0] ? undefined : list[i - 1])]));
    if (!list.length) wall.append(el('div', 'empty', pic(TALK), el('b', '', 'Nobody has written yet'), el('p', '', 'Say where you are, or ask who wants to play. Everybody online reads it at once.')));
    bottom();
  }
  function lock() {
    form.hidden = chips.hidden = !!state;
    if (state) { sheet.hidden = true; box.blur(); }
    tell(state == 1 ? 'The chat is closed while you play this match. When it ends, you read what you missed.' : state == 2 ? 'You cannot write for now, because of what was sent before. You can still read.' : '', 0);
    root.classList.toggle('shut', !!state);
  }

  function panel(title: string, ...kids: Node[]) {
    sheet.replaceChildren(el('div', 'cap', el('b', '', title), button('', 'Close', () => { sheet.hidden = true; }, pic(CLOSE))), ...kids);
    sheet.hidden = false;
    sheet.scrollTop = 0;
  }
  function pick() {
    const text = box.value.trim(), list = el('div', 'spots');
    for (const p of h.places) list.append(button('', '', () => { sheet.hidden = true; say(text || MEET_AT.replace('{place}', p.name), p.key, !!text); }, p.name[0].toUpperCase() + p.name.slice(1)));
    panel('Meet where?', el('p', '', text ? 'Your text is sent with the place you choose.' : 'Tap a place: the message is sent, with the way to it.'), list);
  }
  function settings() {
    const on = el('input'); on.type = 'checkbox'; on.checked = loud; on.id = 'chatshow';
    on.onchange = () => { loud = on.checked; try { localStorage.setItem(KEEP, loud ? '1' : '0'); } catch { /* not kept */ } if (!loud) edge.replaceChildren(); };
    const label = el('label', '', on, 'Show new messages while I play'), who = el('div', 'who');
    for (const [id, name] of hidden) { const row = el('div', '', words('span', '', name), button('', `Show ${name} again`, () => { hidden.delete(id); draw(); settings(); }, 'Show again')); who.append(row); }
    panel('Settings', label, el('p', '', 'The number on the phone stays in any case.'), el('b', '', 'People I hide'), hidden.size ? who : el('p', '', 'Nobody. Tap ⋯ next to a message to hide or report somebody.'), el('b', '', 'Good to know'), el('p', '', 'Everybody online reads this. Links, phone numbers and bad words are taken out. Three messages with bad words, and you take a break of ten minutes. Messages are gone after a day.'));
  }

  /* The keyboard of a phone lies over the page. The phone in the game moves up and gets smaller, the world behind it stays as it is. */
  const eye = window.visualViewport;
  function fit() {
    const frame = root.closest<HTMLElement>('#phone');
    if (!frame || !eye) return;
    const small = document.activeElement == box && (eye.height < innerHeight - 100 || eye.height < 480);
    frame.classList.toggle('typing', small);
    frame.style.setProperty('--top', eye.offsetTop + 'px');
    frame.style.setProperty('--high', eye.height + 'px');
    if (small) bottom();
  }
  box.onfocus = box.onblur = () => setTimeout(fit, 60);

  const app = {
    name: 'Chat', cls: 'chat',
    get icon() { const n = unread(); return `<svg viewBox="0 0 24 24">${TALK}</svg>${n ? `<em>${n > 9 ? '9+' : n}</em>` : ''}`; },
    mount(scr: HTMLElement) {
      if (!h.online()) {
        scr.append(el('div', 'ch', el('div', 'top', pic(TALK), el('div', '', el('b', '', 'Chat'), el('span', '', 'You play alone'))), el('div', 'empty alone', pic(TALK), el('b', '', 'Chat needs Play online'), el('p', '', 'There, everybody on the campus reads what you write, at once. Your progress here is saved.'), button('main', '', h.again, 'Back to the first screen'))));
        return;
      }
      shown = true;
      since = read;
      scr.append(root);
      sheet.hidden = true;
      edge.replaceChildren();
      lock(); draw(); grow(); seen(); update();
      eye?.addEventListener('resize', fit); eye?.addEventListener('scroll', fit);
      if (!state && matchMedia('(hover:hover) and (pointer:fine)').matches) box.focus(); // on a phone the keyboard would cover what others wrote
    },
    leave() {
      if (!shown) return;
      seen();
      shown = false;
      box.blur();
      eye?.removeEventListener('resize', fit); eye?.removeEventListener('scroll', fit);
      document.getElementById('phone')?.classList.remove('typing');
      root.remove();
      scrollTo(0, 0); // Safari moves the page up for its keyboard
    },
  };
  function seen() { read = Math.max(read, lines.at(-1)?.[0] ?? 0); count(); }
  function open() {
    if (state == 1) return h.toast('The chat is closed during the match');
    h.phone.open();
  }

  function update() {
    const n = h.online(), t = n == 1 ? 'Only you are online now' : `${n} online, everybody reads this`;
    if (shown && here.textContent != t) here.textContent = t;
    seat.hidden = !document.body.classList.contains('seated') || !n || state == 1 || shown;
  }

  return {
    app,
    get isOpen() { return shown; },
    toggle() { if (shown) h.phone.close(); else open(); },
    news(m: ChatNews) {
      if (m[0] == 'all') {
        lines = m[1]; state = m[2];
        if (first) read = lines.at(-1)?.[0] ?? 0; // what was said before I came is there to read, but not new to count
        first = false;
        if (sent) { const s = sent; sent = null; if (s.typed && !box.value && !lines.some(l => ours(l) && Date.now() - l[0] < 6e4)) box.value = s.text; } // written while the server changed
        if (shown) { since = read; lock(); draw(); grow(); seen(); } else count();
      } else if (m[0] == 'new') {
        const l = m[1], end = atEnd(), before = lines.filter(o => !hidden.has(o[1])).at(-1);
        if (lines.some(o => o[0] == l[0])) return;
        lines.push(l);
        if (lines.length > CHAT_KEPT) lines.shift();
        if (ours(l)) sent = null;
        if (hidden.has(l[1])) return;
        if (!shown) { if (!ours(l)) flash(l); return count(); }
        wall.querySelector('.empty')?.remove();
        wall.append(bubble(l, before));
        if (end || ours(l)) bottom(); else low.hidden = false;
        seen();
      } else if (m[0] == 'gone') {
        lines = lines.filter(l => l[0] != m[1]);
        forget(d => d.dataset.id == String(m[1]));
        if (shown) draw(); else count();
      } else if (m[0] == 'state') {
        const was = state;
        state = m[1];
        if (shown && was != state) { lock(); if (state == 1 && document.body.classList.contains('seated')) h.phone.close(); }
        if (state == 1) edge.replaceChildren();
        update();
      } else {
        const s = sent;
        sent = null;
        if (s?.typed && !box.value) { box.value = s.text; grow(); }
        if (shown) tell(NO[m[1]] + (m[2] ? ` Wait ${m[2]} s.` : ''), m[2] ? Math.min(m[2] * 1000, 8000) : 4000);
      }
    },
    /** A word of mine was covered. */
    warned(m: Extract<RespectNews, ['warn', ...unknown[]]>) { const t = warning(m); if (shown) tell(t, 12000); else h.toast(t); },
    /** Once per HUD refresh. */
    update,
    /** For the tests. */
    get info() { return { lines, state, unread: unread(), hidden: [...hidden.keys()], loud }; },
  };
}
