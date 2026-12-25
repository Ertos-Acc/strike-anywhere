// Keeps a copy of the game on the device. The connection goes first, so a new version shows at once;
// with none, or a slow one, the copy opens instead.
const COPY = 'strike-anywhere';
const PATIENCE = 4000;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(COPY).then((c) => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png'])));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function online(request) {
  const res = await fetch(request, { cache: 'no-cache' });
  if (!res.ok) throw res;
  try {
    const c = await caches.open(COPY);
    await c.put(request.url.split(/[?#]/)[0], res.clone());
  } catch { /* no room for a copy: play on without */ }
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const fresh = online(request);
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const kept = await caches.match(request, { ignoreSearch: true }).catch(() => undefined);
    const instead = (why) => {
      if (kept) return kept;
      if (why instanceof Response) return why;
      throw why;
    };
    const answer = fresh.catch(instead);
    return kept ? Promise.race([answer, new Promise((done) => setTimeout(done, PATIENCE, kept))]) : answer;
  })());
});
