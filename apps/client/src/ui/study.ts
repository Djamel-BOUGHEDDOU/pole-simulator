/** The Simulator on this phone: energy, money and the next class on the screen, the class itself, and "My studies". The server decides everything. */
import { STUDY_WORDS as W } from '@pole/content';
import { LIFE, type ClassView, type Deed, type Field, type StudyMsg, type StudyNews, type StudyView } from '@pole/shared';
import './study.css';

interface Setup {
  send(m: StudyMsg): void;
  /** Gets up from the seat. */
  up(): void;
  /** The orange line to the school, null when already inside. */
  way: { inside(): boolean; go(): void; /** Metres to the seat, by the arrows. null: no arrows. */ left(): number | null; /** A closed door on the way, just ahead. */ shut(): boolean; /** Nothing else is being followed. */ free(): boolean };
  /** Walking around, nothing else open. */
  idle(): boolean;
  /** Only when this phone is not linked and this server can link. */
  link: { can(): Promise<boolean>; open(): void };
  /** Opens "Ideas and bugs". */
  ideas(): void;
  toast(t: string): void; tone(f: number, d: number): void; win(): void;
}
const fill = (s: string, o: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(o[k] ?? ''));
const node = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const button = (text: string, f: () => void, cls = '') => { const b = node('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.onclick = f; return b; };
const hour = (m: number) => `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60 | 0).padStart(2, '0')}`;
const SEEN = 'polelife-study-intro', ASKED = 'polelife-study-link';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return '1'; } }, write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* asked again next time */ } };

export function createStudyUi({ send, up, way, idle, link, ideas, toast, tone, win }: Setup) {
  const bar = node('div'), values = button('', () => studies()), next = button('', () => { if (way.inside()) studies(); else { way.go(); toast(W.way); } }), deeds = node('div', 'deeds'), room = node('div'), sheet = node('div');
  bar.id = 'studybar'; room.id = 'classroom'; sheet.id = 'studies';
  values.className = 'values'; next.className = 'next'; values.setAttribute('aria-label', W.title);
  bar.append(values, next, deeds);
  room.setAttribute('role', 'dialog'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', W.title);
  for (const e of [bar, room, sheet]) { e.hidden = true; document.body.append(e); }
  for (const t of ['keydown', 'keyup'] as const) sheet.addEventListener(t, e => { e.stopPropagation(); if (e.key == 'Escape') sheet.hidden = true; });
  let did = '', free = 0, heard = '', me: StudyView | null = null, cls: ClassView | null = null, ends = 0, all = 1, called = '', drawn = '', waiting: (() => void) | null = null;
  const open = (...parts: (Node | string)[]) => { sheet.replaceChildren(...parts); sheet.hidden = false; sheet.scrollTop = 0; };
  const close = (text = W.close) => button(text, () => { sheet.hidden = true; }, 'soft');

  /** What everybody is asked: this is a first version. */
  const asks = () => button(W.ideas, () => { sheet.hidden = true; ideas(); }, 'ideas');
  function intro() {
    const l = node('ul'); for (const t of W.intro) l.append(node('li', '', t));
    open(node('h2', '', W.welcome), l, button(W.start, () => { write(SEEN, '1'); sheet.hidden = true; if (!way.inside()) way.go(); }));
  }
  function studies() {
    if (!me) return;
    const m = me, parts: Node[] = [node('h2', '', W.title), node('p', '', fill(W.year, { y: m.year, s: m.semester }))], row = (a: string, b: string) => { const r = node('div', 'row'); r.append(node('span', '', a), node('b', '', b)); return r; };
    if (m.next) parts.push(row(`${W.next}: ${W.kinds[m.next.kind]}`, m.next.name), row(m.next.room, m.next.hours.map(h => hour(h).replace(/^0/, '').replace(':00', 'h')).join('  ')));
    else if (!m.more) parts.push(node('p', 'good', W.between));
    parts.push(row(W.absences, m.absences ? `${m.absences} / ${LIFE.absences}` : W.noAbsence));
    const known = (Object.keys(m.knowledge) as Field[]).filter(f => m.knowledge[f] > 0);
    if (known.length) { parts.push(node('h3', '', W.knowledge)); for (const f of known) { const r = row(W.fields[f], String(m.knowledge[f])), i = node('i'); i.style.width = m.knowledge[f] + '%'; r.append(i); parts.push(r); } }
    if (m.passed.length) { parts.push(node('h3', '', W.marks)); for (const p of m.passed) { parts.push(row(fill(W.year, { y: p.year, s: p.semester }), p.average + ' / 20')); for (const [id, v] of Object.entries(p.marks)) parts.push(node('small', '', `${m.names[id] ?? id}: ${v}`)); } }
    if (m.excuse) parts.push(button(W.excuse, () => send(['excuse']), 'soft'));
    if (!m.next && m.more) parts.push(button(W.enroll, () => { send(['enroll']); sheet.hidden = true; }));
    parts.push(node('small', 'first', W.first), asks(), close());
    open(...parts);
  }
  /** Once after the first day, and again after each semester. */
  async function offer(mark: string) {
    if (read(ASKED) == mark || !await link.can().catch(() => false)) return;
    write(ASKED, mark);
    waiting = () => open(node('h2', '', W.keep), node('p', '', W.keepWhy), button(W.link, () => { sheet.hidden = true; link.open(); }), close(W.later));
  }
  function ended(e: NonNullable<StudyNews['end']>) {
    const parts: Node[] = [node('h2', '', e.passed ? W.passed : e.kind == 'class' ? W.done : W.examDone), node('p', 'big', fill(W.score, { r: e.score[0], n: e.score[1] }))];
    if (e.passed) parts.push(node('p', 'good', fill(W.average, { a: e.passed.average })));
    if (e.retake) parts.push(node('p', '', fill(W.retake, { m: e.retake.join(', ') })));
    if (e.again) parts.push(node('p', '', W.again));
    if (e.passed || e.again) parts.push(asks());
    parts.push(close());
    open(...parts);
    if (e.passed) win(); else tone(e.again ? 220 : 520, 0.25);
    if (e.passed || me && me.slot == 1) void offer(e.passed ? e.passed.course : 'day');
  }

  function drawClass() {
    const c = cls!;
    room.replaceChildren();
    const head = node('div', 'head'), what = c.step == 'wait' ? W.kinds[c.kind] : fill(c.step == 'idea' ? W.idea : W.ask, { i: c.i, n: c.n });
    head.append(node('b', '', c.name || W.kinds[c.kind]), node('span', '', what));
    room.append(head, node('div', 'time'));
    (room.lastChild as HTMLElement).append(node('i'));
    if (c.step == 'wait') room.append(node('p', 'idea wait', ''));
    else room.append(node('p', c.step == 'idea' ? 'idea' : 'ask', c.text));
    if (c.answers) {
      const l = node('div', 'answers');
      c.answers.forEach((a, i) => { const b = button(a, () => { if (c.step == 'ask') send(['answer', i]); }); b.disabled = c.step != 'ask' || !!c.gone?.includes(i); if (c.gone?.includes(i)) b.className = 'gone'; if (c.said) b.className = i == c.said.right ? 'right' : i == c.said.mine ? 'wrong' : 'gone'; l.append(b); });
      room.append(l);
    }
    if (c.said) { const ok = c.said.mine == c.said.right, p = node('p', 'said', c.said.why); p.prepend(node('b', '', (ok ? W.right : c.said.mine < 0 ? W.late : W.wrong) + ' ')); room.append(p); if (heard != c.text) tone(ok ? 720 : 240, 0.14); heard = c.text; }
    if (c.step == 'ask' && c.hints && (c.gone?.length ?? 0) < 2) room.append(button(fill(W.hint, { n: c.hints }), () => send(['hint']), 'soft'));
    const foot = node('div', 'foot');
    foot.append(node('small', '', c.here > 1 ? fill(W.here, { n: c.here }) : W.alone1), button(W.leave, up, 'quit'));
    room.append(foot);
  }

  return {
    news(n: StudyNews) {
      if (n.off) { me = cls = null; room.hidden = bar.hidden = sheet.hidden = true; toast(n.off == 'none' ? W.none : W[n.off]); return; }
      if (n.me) { const first = !me; if (n.me.busy && n.me.busy.deed != me?.busy?.deed) tone(560, 0.08); else if (me?.busy && !n.me.busy) tone(760, 0.12); me = n.me; free = performance.now() + (me.busy?.left ?? 0) * 1000; if (!sheet.hidden && sheet.querySelector('.row')) studies(); if (first && !read(SEEN)) waiting = intro; }
      if (n.class !== undefined) {
        const was = cls && cls.step + cls.i + cls.kind;
        cls = n.class;
        if (cls) { sheet.hidden = true; ends = performance.now() + cls.left * 1000; if (cls.step + cls.i + cls.kind != was) all = Math.max(1, cls.left); drawClass(); }
        room.hidden = !cls;
      }
      if (n.end) ended(n.end);
      if (n.missed) toast(fill(W.missed, { n: n.missed }));
      if (n.no) toast(n.no);
    },
    /** With the rest of the screen. clock: minutes after midnight. */
    step(clock: number) {
      if (!me) return;
      const calm = idle();
      bar.hidden = !calm || !!cls;
      if (waiting && calm && !cls && sheet.hidden) { const f = waiting; waiting = null; f(); }
      if (cls) {
        const left = Math.max(0, (ends - performance.now()) / 1000), i = room.querySelector<HTMLElement>('.time i'), w = room.querySelector('.wait');
        if (i) i.style.width = Math.min(100, left / all * 100) + '%';
        if (w) { const t = `${fill(W.soon, { t: Math.ceil(left) + ' s' })}`; if (w.textContent != t) w.textContent = t; }
      }
      const wait = me.busy ? Math.max(0, Math.ceil((free - performance.now()) / 1000)) : 0, now2 = JSON.stringify([me.deeds, me.busy?.deed, wait, me.fields]);
      if (now2 != did) {
        did = now2;
        const m = me;
        deeds.replaceChildren(...(m.busy ? [(() => { const b = node('div', 'busy'); b.append(node('b', '', `${W.doing[m.busy.deed] ?? ''} ${wait} s`), node('span', '', W.stay)); return b; })()]
          : m.deeds.flatMap(d => d == 'study' ? m.fields.map(f => button(fill(W.deeds.study, { f: W.fields[f] }), () => send(['do', 'study', f]))) : [button(W.deeds[d] ?? d, () => send(['do', d as Deed]))])));
      }
      const n = me.next, at = n && (n.hours.find(h => clock <= h + LIFE.late) ?? n.hours[0]), now = n && at != null && clock >= at - LIFE.early && clock <= at + LIFE.late;
      const left = way.left(), lesson = `${me.semester}/${me.slot}/${at}`;
      // once for each class: inside, where the arrows lead. Outside, when it opens, the way to the school
      if (n && calm && sheet.hidden && !cls && called != lesson && (left != null && left > 3 || now && !way.inside() && way.free())) {
        called = lesson;
        if (left == null) way.go();
        toast(fill(W.arrows, { room: n.room }));
      }
      const t = JSON.stringify([me.energy, me.money, n?.kind, n?.name, at, now, left, way.shut(), way.inside()]);
      if (t == drawn) return;
      drawn = t;
      values.textContent = `⚡ ${me.energy}   💵 ${me.money} DA`;
      values.classList.toggle('low', me.energy < 20);
      next.hidden = false;
      next.classList.toggle('open', !!now);
      next.replaceChildren(...(n ? [node('b', '', `${hour(at!)} ${n.name || W.kinds[n.kind]}`), node('span', '', `${n.name && n.kind != 'class' ? W.kinds[n.kind] + ', ' : ''}${n.room}${left != null ? ', ' + fill(W.left, { m: left }) : ''}${way.shut() ? '. ' + W.door : now ? '. ' + (way.inside() ? W.open : W.far) : ''}`)] : [node('b', '', me.more ? W.enroll : W.passed), node('span', '', W.title)]));
    },
    studies,
    get on() { return !!me; },
    get inClass() { return !!cls; },
    get isOpen() { return !sheet.hidden; },
    get view() { return { me, cls }; },
  };
}
