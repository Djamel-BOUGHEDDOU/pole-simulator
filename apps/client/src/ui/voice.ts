import { HEARD_FOR } from '@pole/shared';
import type { createVoice, Mic } from '../net/voice.ts';
import { askReason, thanks } from './respect.ts';
import './voice.css';

const KEY = 'polelife-hear';
const MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="2.500" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7"/><path class="no" d="M4 4l16 16"/></svg>';
export interface Near { id: number; name: string; distance: number }
interface Setup { voice: ReturnType<typeof createVoice>; muted: Set<number>; near(): Near[]; report(id: number, why: string): void; toast(t: string): void }

/** The microphone button, the sheet with every choice, and the names of who is speaking. */
export function createVoiceUi({ voice, muted, near, report, toast }: Setup) {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, id: string, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; return e; };
  const open = el('button', 'micb', MIC), say = el('button', 'say', MIC + '<b></b>'), who = el('div', 'speaking'), sheet = el('div', 'voice');
  open.setAttribute('aria-label', 'Voice chat');
  who.setAttribute('role', 'status');
  sheet.hidden = true;
  sheet.innerHTML = '<div class="in" role="dialog" aria-label="Voice chat"><h2>Voice chat</h2><p>Players within about 100 m hear each other, the 8 nearest at most. Closer is louder.</p><h3>My microphone</h3><div class="seg" id="vmic"><button data-m="off">Off</button><button data-m="hold">Hold to talk</button><button data-m="open">Always on</button></div><h3>I hear</h3><div class="seg" id="vhear"><button data-h="1">Players nearby</button><button data-h="0">Nobody</button></div><h3>Players around me</h3><div id="vlist"></div><div class="seg" id="vall"><button data-a="1">Mute all of them</button><button data-a="0">Unmute everybody</button></div><button class="go">Back to campus</button></div>';
  document.getElementById('hud')!.append(open, say, who);
  document.body.append(sheet);
  const q = (s: string) => [...sheet.querySelectorAll<HTMLButtonElement>(s)], list = sheet.querySelector<HTMLElement>('#vlist')!;
  const reported = new Set<number>();
  /** Whose voice I heard, and when: they can be reported for a while, also after they walked away. */
  const voices = new Map<number, { name: string; at: number }>();
  let rows = '', busy = false;
  function around(): Near[] {
    const l = near();
    for (const [id, h] of voices) if (performance.now() - h.at > HEARD_FOR * 1000) voices.delete(id); else if (!l.some(p => p.id == id)) l.push({ id, name: h.name, distance: -1 });
    return l;
  }

  function show() {
    const m = voice.mic, live = voice.live;
    open.className = m == 'off' ? 'off' : live ? 'live' : '';
    say.hidden = m == 'off';
    say.className = live ? 'live' : '';
    say.lastElementChild!.textContent = m == 'open' ? 'Mic on' : live ? 'Talking' : 'Hold';
    say.setAttribute('aria-label', m == 'open' ? 'Microphone is on. Tap to turn it off' : 'Hold to talk');
    for (const b of q('#vmic button')) { b.setAttribute('aria-pressed', String(b.dataset.m == m)); b.disabled = busy || voice.banned; }
    for (const b of q('#vhear button')) b.setAttribute('aria-pressed', String((b.dataset.h == '1') == voice.hear));
  }
  function draw() {
    const l = around(), key = JSON.stringify([l.map(p => [p.id, p.name, Math.round(p.distance), muted.has(p.id), voice.speaks(p.id), reported.has(p.id), voices.has(p.id)]), muted.size]);
    if (key == rows) return;
    rows = key;
    const keep = new Map([...list.children].map(d => [(d as HTMLElement).dataset?.id, d as HTMLElement])); // the same buttons stay, or a tap could be lost
    list.replaceChildren(...l.map(p => {
      let d = keep.get(String(p.id));
      if (!d) {
        d = document.createElement('div');
        d.dataset.id = String(p.id);
        d.innerHTML = '<span><b></b><i></i></span><button></button><button></button>';
        const [m, r] = d.querySelectorAll('button');
        m.onclick = () => { if (!muted.delete(p.id)) muted.add(p.id); voice.update(); draw(); };
        r.onclick = async () => { const why = await askReason(p.name); if (!why) return; reported.add(p.id); muted.add(p.id); report(p.id, why); voice.update(); toast(thanks(p.name)); draw(); };
      }
      const [m, r] = d.querySelectorAll('button'), off = muted.has(p.id);
      d.querySelector('b')!.textContent = p.name;
      d.querySelector('i')!.textContent = off ? 'muted' : voice.speaks(p.id) ? 'speaking' : p.distance < 0 ? 'a moment ago' : `${Math.round(p.distance)} m`;
      m.textContent = off ? 'Unmute' : 'Mute';
      m.setAttribute('aria-pressed', String(off));
      r.textContent = reported.has(p.id) ? 'Reported' : 'Report';
      r.disabled = reported.has(p.id);
      r.hidden = !voices.has(p.id) && !reported.has(p.id); // what somebody said, only after they said something
      return d;
    }));
    if (!l.length) list.textContent = 'Nobody around you.';
    for (const b of q('#vall button')) b.disabled = b.dataset.a == '1' ? !l.some(p => !muted.has(p.id)) : !muted.size;
  }
  async function mic(m: Mic) { busy = true; show(); await voice.setMic(m); busy = false; show(); }

  for (const b of q('#vmic button')) b.onclick = () => void mic(b.dataset.m as Mic);
  for (const b of q('#vhear button')) b.onclick = () => { voice.hear = b.dataset.h == '1'; try { localStorage.setItem(KEY, b.dataset.h!); } catch { /* not kept */ } show(); };
  for (const b of q('#vall button')) b.onclick = () => { if (b.dataset.a == '1') for (const p of near()) muted.add(p.id); else muted.clear(); voice.update(); draw(); };
  const close = () => { sheet.hidden = true; };
  open.onclick = () => { sheet.hidden = false; rows = ''; draw(); show(); };
  sheet.querySelector<HTMLElement>('.go')!.onclick = close;
  sheet.onclick = e => { if (e.target == sheet) close(); };

  const press = (v: boolean) => { if (voice.mic == 'hold') voice.hold(v); };
  say.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (voice.mic == 'open') return; say.setPointerCapture(e.pointerId); press(true); };
  say.onpointerup = say.onpointercancel = say.onlostpointercapture = () => press(false);
  say.onclick = () => { if (voice.mic == 'open') void mic('off'); };
  say.oncontextmenu = e => e.preventDefault(); // a long press must not open the menu of the browser
  addEventListener('keydown', e => { if (e.key == 'Escape') close(); });
  addEventListener('blur', () => press(false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) press(false); });

  let heard = true;
  try { heard = localStorage.getItem(KEY) != '0'; } catch { /* default */ }
  voice.hear = heard;
  show();
  return {
    show, press,
    get isOpen() { return !sheet.hidden; },
    /** A few times a second. */
    update() {
      const talking = near().filter(p => voice.speaks(p.id)), n = talking.map(p => p.name), t = (voice.speaks(0) ? ['You', ...n] : n).join(', ');
      for (const p of talking) voices.set(p.id, { name: p.name, at: performance.now() });
      if (who.textContent != t) who.textContent = t;
      who.hidden = !t;
      if (!sheet.hidden) draw();
    },
  };
}
