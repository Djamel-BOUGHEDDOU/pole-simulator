import { ROLE_INFO, WOLF_LINES, WOLF_TALK } from '@pole/content';
import { POSTURE, seatAt, type WolfMsg, type WolfState, type WolfView } from '@pole/shared';
import './wolf.css';

interface Actor { x: number; z: number; ry: number; act?: number }
export interface WolfHooks {
  send(m: WolfMsg): void;
  /** The body on screen of somebody in the circle. */
  actor(id: number): Actor | undefined;
  /** Close enough to sit down, and free to do it? */
  near(): boolean;
  seated(seat: number | null): void;
  say(c: Actor, t: string): void;
  beep(up: boolean): void;
}

const VOICE = 'polelife-voice';
const el = (h: string) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild as HTMLElement; };
type Line = keyof typeof WOLF_LINES;

function lineOf(v: WolfView): Line {
  switch (v.phase) {
    case 'lobby': return v.humans ? 'waiting' : 'lobby';
    case 'wolves': return v.seats.some(s => !s.alive && s.role == 'salvateur') ? 'wolvesAlone' : 'wolves';
    case 'dawn': return v.news.kind == 'killed' ? 'killed' : 'quiet';
    case 'verdict': return v.news.kind == 'voted' ? 'voted' : 'tie';
    case 'shot': return v.news.kind == 'shot' ? 'shot' : 'spared';
    case 'end': return v.news.kind == 'village' ? 'village' : 'wolvesWin';
    default: return v.phase;
  }
}

export function createWolfUi(h: WolfHooks) {
  const join = el('<button id="wolfjoin" hidden><b>🐺 Play Loup-Garou</b><span></span></button>');
  const root = el(`<div id="wolf" hidden><div class="dark"></div>
   <div class="head"><p class="line" role="status"></p><div class="time"><i></i></div></div>
   <div class="card" hidden></div>
   <div class="foot"><p class="ask"></p><div class="who"></div><div class="row"><button class="mine">My card</button><button class="now">Start now</button><button class="voice"></button><button class="out">Leave</button></div></div></div>`);
  document.body.append(join, root);
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  let state: WolfState | null = null, left = 0, seat = -1, spoken = '', peek = false, loud = true;
  try { loud = localStorage.getItem(VOICE) != '0'; } catch { /* no storage: voice stays on */ }

  function speak(t: string) {
    if (!t || !loud || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(t), all = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('fr'));
    u.lang = 'fr-FR';
    u.voice = all.find(v => v.localService) ?? all[0] ?? null;
    u.rate = 1.05;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
  const voiceButton = () => { q('.voice').textContent = loud ? '🔊' : '🔇'; q('.voice').setAttribute('aria-label', loud ? 'Animator voice: on' : 'Animator voice: off'); };
  voiceButton();

  function text(v: WolfView, l: Line) {
    const s = v.seats[v.news.seat], me = v.you?.seat == v.news.seat;
    return WOLF_LINES[l].text.replace('{name}', s ? (me ? 'you' : s.name) : '').replace('{was}', s?.role && !me ? ` (${ROLE_INFO[s.role].name})` : '');
  }

  function draw() {
    const v = state!.view, y = v.you;
    join.querySelector('span')!.textContent = v.phase != 'lobby' ? 'A match is on. Wait for the next one.' : v.humans ? `${v.humans} waiting for you` : 'Sit down with the students';
    (join as HTMLButtonElement).disabled = v.phase != 'lobby';
    if (!y) return;
    const l = lineOf(v), alive = v.seats[y.seat].alive, asleep = !y.open;
    root.classList.toggle('asleep', asleep);
    q('.line').textContent = text(v, l);
    const card = q('.card'), show = y.role && (v.phase == 'deal' || peek);
    card.hidden = !show;
    if (show) {
      const r = ROLE_INFO[y.role!], mates = y.role == 'wolf' ? v.seats.filter((s, i) => i != y.seat && s.role == 'wolf').map(s => s.name) : [];
      card.innerHTML = `<i>${r.icon}</i><b>${r.name}</b><p>${r.text}</p><p class="mate"></p>`;
      card.querySelector('.mate')!.textContent = mates.length ? `The other wolf is ${mates.join(', ')}.` : '';
    }
    const who = q('.who'), ask = q('.ask');
    who.replaceChildren(...(asleep ? [] : y.can).map(i => {
      const b = document.createElement('button'), votes = v.seats.filter(s => s.pick == i).length;
      b.textContent = i == y.seat ? 'Me' : v.seats[i].name;
      if (votes) b.append(Object.assign(document.createElement('em'), { textContent: String(votes) }));
      b.setAttribute('aria-pressed', String(y.pick == i));
      b.onclick = () => { h.beep(true); h.send(['pick', i]); };
      return b;
    }));
    ask.textContent = !alive && v.phase != 'end' && v.phase != 'lobby' && !y.can.length ? 'You are out. Watch, and say nothing!'
      : asleep ? '' : y.can.length ? { salvateur: 'Protect:', wolves: 'Eat:', hunter: 'Take with you:' }[v.phase as string] ?? 'I vote for:' : '';
    q('.mine').hidden = !y.role || v.phase == 'deal' || asleep;
    q('.now').hidden = v.phase != 'lobby';
    q('.foot').classList.toggle('quiet', asleep);
  }

  const hold = (on: boolean) => { peek = on; if (state?.view.you) draw(); };
  q('.mine').addEventListener('pointerdown', () => hold(true));
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) q('.mine').addEventListener(e, () => hold(false));
  q('.mine').addEventListener('keydown', e => { if (e.key == 'Enter') hold(!peek); });
  q('.now').onclick = () => h.send(['start']);
  q('.out').onclick = () => h.send(['leave']);
  q('.voice').onclick = () => { loud = !loud; try { localStorage.setItem(VOICE, loud ? '1' : '0'); } catch { /* not kept */ } if (!loud && 'speechSynthesis' in window) speechSynthesis.cancel(); voiceButton(); };
  join.onclick = () => { h.beep(true); h.send(['join']); };

  return {
    get state() { return state; },
    get seat() { return seat; },
    update(s: WolfState) {
      const was = state?.view, v = s.view;
      state = s; left = s.left;
      const now = v.you?.seat ?? -1;
      if (now != seat) { seat = now; root.hidden = now < 0; document.body.classList.toggle('seated', now >= 0); spoken = ''; peek = false; if (now < 0 && 'speechSynthesis' in window) speechSynthesis.cancel(); h.seated(now < 0 ? null : now); }
      const l = lineOf(v), key = v.phase + v.night + l;
      if (seat >= 0 && key != spoken) { spoken = key; speak(WOLF_LINES[l].say); h.beep(v.phase != 'sleep'); }
      const animator = h.actor(s.animator);
      if (animator && (!was || lineOf(was) != l) && seat < 0 && h.near()) // players already read it at the top
        h.say(animator, l == 'killed' || l == 'voted' || l == 'shot' ? 'Listen, everybody!' : WOLF_LINES[l].text);
      if (v.phase == 'day' && was?.phase == 'day') v.seats.forEach((p, i) => {
        const c = h.actor(s.ids[i]);
        if (c && p.pick != null && p.pick != was.seats[i].pick) h.say(c, WOLF_TALK[(i + p.pick + v.night) % WOLF_TALK.length].replace('{name}', v.seats[p.pick].name));
      });
      draw();
    },
    /** Every frame, after everybody was moved and before the poses. */
    frame(dt: number, busy: boolean) {
      left = Math.max(0, left - dt);
      join.hidden = seat >= 0 || busy || !state || !h.near();
      if (!state) return;
      const v = state.view;
      if (seat >= 0) q('.time i').style.width = (100 * left) / v.len + '%';
      v.seats.forEach((s, i) => {
        const c = h.actor(state!.ids[i]);
        if (!c) return;
        c.act = s.act;
        const at = seatAt(i);
        if (s.act == POSTURE.point && s.pick != null) { const t = seatAt(s.pick); c.ry = Math.atan2(t.x - at.x, t.z - at.z); } else if (s.human) c.ry = at.ry;
      });
    },
    /** Connection lost, or another world. */
    reset() { state = null; if (seat >= 0) { seat = -1; root.hidden = true; document.body.classList.remove('seated'); h.seated(null); } },
  };
}
