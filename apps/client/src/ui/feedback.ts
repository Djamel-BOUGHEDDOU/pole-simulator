import { TEXT_MAX, TEXT_MIN, type Context, type Kind } from '@pole/shared';
import './feedback.css';

const ASK: Record<Kind, [button: string, hint: string]> = {
  bug: ['Bug', 'What went wrong, and what were you doing?'],
  feature: ['New feature', 'What would you like to be able to do?'],
  mode: ['New mode', 'Which game or mode, and how is it played?'],
  feedback: ['Opinion', 'What do you like, what do you not like?'],
};
interface Setup { name(): string; context(): Context; toast(t: string): void }

/** "Ideas and bugs": the player writes, the server keeps it. What is typed stays when it could not be sent. */
export function createFeedback({ name, context, toast }: Setup) {
  const root = document.createElement('div');
  root.id = 'feedback';
  root.hidden = true;
  root.innerHTML = `<form class="in" role="dialog" aria-label="Ideas and bugs"><h2>Ideas and bugs</h2><p>The game is built from what players ask for. Everything is read.</p><div class="seg">${Object.entries(ASK).map(([k, [t]]) => `<button type="button" data-k="${k}">${t}</button>`).join('')}</div><label for="fbtext"></label><textarea id="fbtext" rows="5" maxlength="${TEXT_MAX}"></textarea><p class="small">Sent with your username, your place on campus, and your phone's graphics chip and speed. Do not write your real name or phone number.</p><p class="wrong" role="alert"></p><button class="go">Send</button><button type="button" class="alt">Close</button></form>`;
  document.body.append(root);
  const q = <E extends HTMLElement>(s: string) => root.querySelector<E>(s)!, text = q<HTMLTextAreaElement>('textarea'), send = q<HTMLButtonElement>('.go'), wrong = q('.wrong');
  let kind: Kind = 'feature', closed = () => {};

  function show() {
    for (const b of root.querySelectorAll<HTMLElement>('[data-k]')) b.setAttribute('aria-pressed', String(b.dataset.k == kind));
    q('label').textContent = ASK[kind][1];
    send.disabled = text.value.trim().length < TEXT_MIN;
  }
  function close() { root.hidden = true; text.blur(); closed(); }
  for (const b of root.querySelectorAll<HTMLElement>('[data-k]')) b.onclick = () => { kind = b.dataset.k as Kind; show(); };
  for (const t of ['keydown', 'keyup'] as const) root.addEventListener(t, e => { e.stopPropagation(); if (e.key == 'Escape') close(); }); // letters are text here, not moves
  text.oninput = show;
  q('.alt').onclick = close;
  q<HTMLFormElement>('form').onsubmit = async e => {
    e.preventDefault();
    send.disabled = true;
    send.textContent = 'Sending…';
    wrong.textContent = '';
    try {
      const r = await fetch('/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, text: text.value, name: name(), context: context() }), signal: AbortSignal.timeout(10000) });
      if (r.ok) { text.value = ''; close(); toast('Sent. Thank you!'); } else wrong.textContent = r.status == 400 || r.status == 429 ? (await r.json()).error : 'The server does not take messages right now. Your text is still here.';
    } catch { wrong.textContent = 'Could not reach the server. Your text is still here.'; }
    send.textContent = 'Send';
    show();
  };
  return { open(then: () => void) { closed = then; wrong.textContent = ''; root.hidden = false; show(); } };
}
