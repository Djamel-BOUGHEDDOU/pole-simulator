/** New versions. The page comes from the server every time, but an installed app can stay open for days: it asks by itself. */
import { APP_WORDS as W } from '@pole/content';
import './app.css';

const EVERY = 5 * 60000, AWAY = 60000, TRIED = 'polelife-build';
/** build: written into the page by vite.config.ts. Nothing while developing. */
const mine = document.querySelector<HTMLMetaElement>('meta[name=build]')?.content ?? '';

interface Setup {
  /** On the title, with nothing open and nothing half typed. */
  idle(): boolean;
  /** Playing in a way that must not be cut: a fight, a race, a game at a table. */
  busy(): boolean;
  /** Loads the page again in the same place. */
  again(): void;
  online(): boolean;
}

export function keepFresh({ idle, busy, again, online }: Setup) {
  if (!mine) return;
  let next = '', left = 0, asking = false;
  const bar = document.createElement('button');
  bar.id = 'newer'; bar.type = 'button'; bar.hidden = true;
  bar.textContent = W.newer;
  bar.onclick = () => go(true);
  document.body.append(bar);
  const go = (asked = false) => {
    // once for each version: when the server still gives the old page, the player is not caught in a loop
    try { if (!asked && sessionStorage.getItem(TRIED) == next) return; sessionStorage.setItem(TRIED, next); } catch { if (!asked) return; }
    if (idle()) location.reload(); else again();
  };
  async function look(back = false) {
    if (!next && !asking && navigator.onLine) {
      asking = true;
      try { const r = await fetch('/version.json', { cache: 'no-store' }), b = r.ok && (await r.json()).build; if (typeof b == 'string' && b != mine) next = b; } catch { /* no connection: later */ }
      asking = false;
    }
    if (!next) return;
    if (idle() || back && online() && !busy()) go();
    bar.hidden = false;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else void look(Date.now() - left > AWAY); });
  setInterval(() => { bar.classList.toggle('wait', busy()); if (!document.hidden) void look(); }, EVERY);
  setInterval(() => { if (next) { bar.classList.toggle('wait', busy()); if (idle()) go(); } }, 2000);
  setTimeout(look, 20000);
  if ('serviceWorker' in navigator && isSecureContext) {
    const start = () => setTimeout(() => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => { /* a private window, or a test certificate */ }), 3000);
    if (document.readyState == 'complete') start(); else addEventListener('load', start, { once: true });
  }
  return { look };
}
