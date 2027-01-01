/* The installed app. vite.config.ts writes this file into every build as /sw.js, with the names of its files.
 *
 * - The page always comes from the server. The kept copy is only for when there is no connection, so nobody stays on an old version.
 * - Files in /assets/ change their name with their content: what is kept is never old.
 * - Everything else (the campus online, accounts, the inspector) never passes through here.
 *
 * To remove it from all phones, publish a /sw.js that only calls self.registration.unregister(). */
const BUILD = '__BUILD__', FILES = __FILES__, CACHE = 'pole-app', PAGE = '/';

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE), has = new Set((await c.keys()).map(r => new URL(r.url).pathname));
  await c.addAll(FILES.filter(f => /\.(js|css)$/.test(f) && !has.has(f))); // pictures and sounds are kept when they are first used
  await c.add(new Request(PAGE, { cache: 'no-cache' }));
  await self.skipWaiting(); // pages that are open ask the server for what is not kept any more: it keeps the files of older versions
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE), mine = new Set([PAGE, ...FILES]);
  for (const r of await c.keys()) if (!mine.has(new URL(r.url).pathname)) await c.delete(r);
  await self.registration.navigationPreload?.enable();
  await self.clients.claim();
})()));

async function page(e) {
  const c = await caches.open(CACHE);
  try {
    const r = (await e.preloadResponse) || await fetch(e.request);
    if (r.status < 500) { if (r.ok && !r.redirected) e.waitUntil(c.put(PAGE, r.clone())); return r; }
    return (await c.match(PAGE)) || r; // the server is starting
  } catch (x) {
    const r = await c.match(PAGE);
    if (r) return r;
    throw x;
  }
}
async function file(e) {
  const c = await caches.open(CACHE), kept = await c.match(e.request, { ignoreVary: true });
  if (kept) return kept;
  const r = await fetch(e.request);
  if (r.status == 200) e.waitUntil(c.put(e.request, r.clone()));
  return r;
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method != 'GET' || u.origin != location.origin || e.request.headers.has('range')) return;
  if (e.request.mode == 'navigate' && u.pathname == PAGE) e.respondWith(page(e));
  else if (u.pathname.startsWith('/assets/')) e.respondWith(file(e));
});
self.addEventListener('message', e => { if (e.data == 'build') e.ports[0]?.postMessage(BUILD); });
