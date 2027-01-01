import './offer.css';

/** What the game offers on the screen while walking, the most important first. */
const OFFERS = ['#duel button', '#boutopen', '#racejoin', '#wolfjoin'];

/** On a computer the mouse turns the camera and cannot reach a button: Enter presses the one that is offered. free: walking, nothing open. */
export function enterTakesOffer(free: () => boolean) {
  addEventListener('keydown', e => {
    if (e.code != 'Enter' && e.code != 'NumpadEnter' || e.repeat || !free() || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const b = OFFERS.map(s => document.querySelector<HTMLElement>(s)).find(b => b?.offsetParent || b?.getClientRects().length);
    if (!b) return;
    e.preventDefault();
    b.click();
  });
}
