import type { Problem } from '@pole/shared';

/** Tells the server when the game breaks on this phone, at most 5 times and never twice the same. */
const MOST = 5, told = new Set<string>();
export function problem(message: string, stack = '') {
  if (told.has(message) || told.size >= MOST || import.meta.env.DEV) return;
  told.add(message);
  const p: Problem = { message, stack: stack.slice(0, 900), device: navigator.userAgent.slice(0, 160), screen: innerWidth + 'x' + innerHeight, build: import.meta.url.split('/').pop() ?? '', mode: (window as any).game?.mode ?? 'opening', seconds: performance.now() / 1000 }; // any: set by the game itself
  fetch('/problem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p), keepalive: true }).catch(() => {});
}
addEventListener('error', e => { if (e.message && e.message != 'Script error.') problem(e.message, e.error?.stack ?? `${e.filename}:${e.lineno}:${e.colno}`); });
addEventListener('unhandledrejection', e => problem('Promise: ' + String(e.reason?.message ?? e.reason).slice(0, 250), e.reason?.stack));
addEventListener('webglcontextlost', () => problem('The phone took the 3D view away'), true);
