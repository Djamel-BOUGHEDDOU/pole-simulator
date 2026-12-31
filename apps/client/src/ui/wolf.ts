import { ROLE_INFO, WOLF_CLOSE, WOLF_LINES, WOLF_TALK } from '@pole/content';
import { POSTURE, SPECIALS, WOLF_MAX, WOLF_MIN, mostWolves, seatAt, suggest, type WolfMsg, type WolfSetup, type WolfState, type WolfView } from '@pole/shared';
import './wolf.css';

interface Actor { x: number; z: number; ry: number; act?: number }
export interface WolfHooks {
  send(m: WolfMsg): void;
  /** The body on screen of somebody in the circle. */
  actor(id: number): Actor | undefined;
  /** Close enough to sit down, and free to do it? */
  near(): boolean;
  /** Also when the circle changes its size: my place turns. */
  seated(seat: number | null, seats: number): void;
  say(c: Actor, t: string): void;
  /** The number above somebody the computer moves. Empty: none. */
  label(c: Actor, t: string): void;
  beep(up: boolean): void;
}

const VOICE = 'polelife-voice';
const el = (h: string) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild as HTMLElement; };
type Line = keyof typeof WOLF_LINES;

function lineOf(v: WolfView): Line {
  switch (v.phase) {
    case 'lobby': return v.humans ? 'waiting' : 'lobby';
    case 'dawn': return v.news.kind == 'killed' ? 'killed' : 'quiet';
    case 'verdict': return v.news.kind == 'voted' ? 'voted' : 'tie';
    case 'shot': return v.news.kind == 'shot' ? 'shot' : 'spared';
    case 'end': return v.news.kind == 'village' ? 'village' : v.news.kind == 'lovers' ? 'loversWin' : 'wolvesWin';
    default: return v.phase;
  }
}

export function createWolfUi(h: WolfHooks) {
  const join = el('<button id="wolfjoin" hidden><b>🐺 Play Loup-Garou</b><span></span></button>');
  const root = el(`<div id="wolf" hidden><div class="dark"></div>
   <div class="head"><p class="line" role="status"></p><div class="time"><i></i></div></div>
   <div class="card" hidden></div>
   <div class="foot"><div class="setup" hidden></div><p class="ask"></p><div class="who"></div><div class="row"><button class="mine">My card</button><button class="now">Start now</button><button class="voice"></button><button class="out">Leave</button></div></div></div>`);
  document.body.append(join, root);
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  let state: WolfState | null = null, left = 0, seat = -1, seats = 0, spoken = '', peek = false, loud = true;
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
    const who = v.news.who.map(i => { const s = v.seats[i]; return i == v.you?.seat ? 'you' : s.name + (s.role ? ` (${ROLE_INFO[s.role].name})` : ''); });
    return WOLF_LINES[l].text.replace('{who}', () => who.join(' and '));
  }

  /** Before a match: how many people and which cards. The first player who sat down chooses, the others see it. */
  function drawSetup(v: WolfView) {
    const box = q('.setup'), s = v.setup, mine = !!v.you?.host;
    box.hidden = v.phase != 'lobby' && v.phase != 'deal';
    if (box.hidden) return;
    const key = JSON.stringify([s, mine, v.phase, v.humans]);
    if (box.dataset.key == key) return; // the same buttons stay under the finger
    box.dataset.key = key;
    if (!mine || v.phase == 'deal') {
      const plain = s.size - s.wolves - s.roles.length;
      box.replaceChildren(Object.assign(document.createElement('p'), { textContent: [`${s.size} people`, `${s.wolves} ${ROLE_INFO.wolf.icon}`, ...s.roles.map(r => ROLE_INFO[r].icon), ...(plain ? [`${plain} ${ROLE_INFO.villager.icon}`] : [])].join('  ') }));
      return;
    }
    const send = (n: Partial<WolfSetup>) => {
      const size = n.size ?? s.size, wolves = Math.min(n.wolves ?? s.wolves, mostWolves(size));
      h.beep(true);
      h.send(['setup', { size, wolves, roles: (n.roles ?? s.roles).slice(0, size - wolves) }]);
    };
    const button = (t: string, label: string, on: () => void, off = false) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-label', label); b.disabled = off; b.onclick = on; return b; };
    const stepper = (name: string, n: number, min: number, max: number, to: (n: number) => void) => {
      const d = document.createElement('div');
      d.className = 'step';
      d.append(button('−', `Fewer: ${name}`, () => to(n - 1), n <= min), Object.assign(document.createElement('b'), { textContent: `${n} ${name}` }), button('+', `More: ${name}`, () => to(n + 1), n >= max));
      return d;
    };
    const top = document.createElement('div'), chips = document.createElement('div'), usual = JSON.stringify(suggest(s.size)) == JSON.stringify(s);
    top.className = 'steps'; chips.className = 'chips';
    // while the cards are the usual ones, they follow the number of people
    top.append(stepper('people', s.size, Math.max(WOLF_MIN, v.humans), WOLF_MAX, size => (usual ? send(suggest(size)) : send({ size }))), stepper(s.wolves > 1 ? 'wolves' : 'wolf', s.wolves, 1, Math.min(mostWolves(s.size), s.size - s.roles.length), wolves => send({ wolves })));
    for (const r of SPECIALS) {
      const on = s.roles.includes(r), b = button(`${ROLE_INFO[r].icon} ${ROLE_INFO[r].name}`, ROLE_INFO[r].name, () => send({ roles: on ? s.roles.filter(x => x != r) : [...s.roles, r] }), !on && s.wolves + s.roles.length >= s.size);
      b.setAttribute('aria-pressed', String(on));
      b.title = ROLE_INFO[r].text;
      chips.append(b);
    }
    box.replaceChildren(top, chips);
  }

  function draw() {
    const v = state!.view, y = v.you;
    join.querySelector('span')!.textContent = v.phase != 'lobby' ? 'A match is on. Wait for the next one.' : v.humans ? `${v.humans} waiting for you` : `Sit down, ${WOLF_MIN} to ${WOLF_MAX} people`;
    (join as HTMLButtonElement).disabled = v.phase != 'lobby';
    if (!y) return;
    const l = lineOf(v), alive = v.seats[y.seat].alive, asleep = !y.open;
    root.classList.toggle('asleep', asleep);
    q('.line').textContent = text(v, l);
    drawSetup(v);
    const card = q('.card'), seen = v.phase == 'voyante' && y.pick >= 0 ? v.seats[y.pick] : null, show = y.role && (v.phase == 'deal' || peek || seen);
    card.hidden = !show;
    if (show) {
      const r = ROLE_INFO[(!peek && seen?.role) || y.role!], mates = y.role == 'wolf' ? v.seats.filter((s, i) => i != y.seat && s.role == 'wolf').map(s => s.name) : [], love = v.seats.filter((s, i) => i != y.seat && s.love).map(s => s.name);
      card.innerHTML = `<i>${r.icon}</i><b>${r.name}</b><p>${r.text}</p><p class="mate"></p>`;
      card.querySelector('.mate')!.textContent = !peek && seen ? `The card of ${seen.name}.` : [mates.length ? `Wolves with you: ${mates.join(', ')}.` : '', love.length ? (v.seats[y.seat].love ? `In love with ${love[0]}.` : `Lovers: ${love.join(' and ')}.`) : ''].filter(Boolean).join(' ');
    }
    const who = q('.who'), ask = q('.ask');
    const heal = y.potions, buttons = (asleep ? [] : y.can).map(i => {
      const b = document.createElement('button'), votes = v.seats.filter(s => s.pick == i).length;
      b.textContent = (heal ? (i == heal.victim ? '💚 Save ' : '☠️ ') : '') + (i == y.seat ? (heal ? 'me' : 'Me') : v.seats[i].name);
      if (heal && i == heal.victim) b.className = 'save';
      if (votes) b.append(Object.assign(document.createElement('em'), { textContent: String(votes) }));
      b.setAttribute('aria-pressed', String(y.pick == i));
      b.onclick = () => { h.beep(true); h.send(['pick', i]); };
      return b;
    });
    if (heal && y.can.length) { const b = document.createElement('button'); b.className = 'done'; b.textContent = y.pick >= 0 || heal.saved ? 'Done' : 'No potion'; b.onclick = () => { h.beep(true); h.send(['pick', -1]); }; buttons.push(b); }
    who.classList.toggle('many', buttons.length > 6);
    who.replaceChildren(...buttons);
    ask.textContent = !alive && v.phase != 'end' && v.phase != 'lobby' && !y.can.length ? 'You are out. Watch, and say nothing!'
      : asleep ? '' : y.can.length ? { cupidon: y.first == null ? 'The first lover:' : `In love with ${y.first == y.seat ? 'me' : v.seats[y.first].name}:`, voyante: 'Look at the card of:', salvateur: 'Protect:', wolves: 'Eat:', hunter: 'Take with you:', sorciere: heal?.saved ? 'Saved. Kill somebody too?' : heal && heal.victim >= 0 ? `The wolves chose ${heal.victim == y.seat ? 'you' : v.seats[heal.victim].name}.` : 'Kill somebody?' }[v.phase as string] ?? 'I vote for:'
      : v.phase == 'lovers' ? `You are in love with ${v.seats.find((s, i) => s.love && i != y.seat)?.name ?? ''}. If one dies, the other dies too.` : '';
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
      const now = v.you?.seat ?? -1, before = seat;
      if (now != seat) { seat = now; root.hidden = now < 0; document.body.classList.toggle('seated', now >= 0); spoken = ''; peek = false; if (now < 0 && 'speechSynthesis' in window) speechSynthesis.cancel(); }
      if (now != before || (now >= 0 && seats != v.seats.length)) h.seated(now < 0 ? null : now, v.seats.length);
      seats = v.seats.length;
      const l = lineOf(v), key = v.phase + v.night + l;
      if (seat >= 0 && key != spoken) { spoken = key; speak([was && was.phase != v.phase ? WOLF_CLOSE[was.phase] : '', WOLF_LINES[l].say].filter(Boolean).join(' ')); h.beep(v.phase != 'sleep'); }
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
        if (!s.human) h.label(c, seat >= 0 ? String(i + 1) : '');
        const at = seatAt(i, v.seats.length);
        if (s.act == POSTURE.point && s.pick != null) { const t = seatAt(s.pick, v.seats.length); c.ry = Math.atan2(t.x - at.x, t.z - at.z); } else if (s.human) c.ry = at.ry;
      });
    },
    /** Connection lost, or another world. */
    reset() { state = null; if (seat >= 0) { seat = -1; root.hidden = true; document.body.classList.remove('seated'); h.seated(null, 0); } },
  };
}
