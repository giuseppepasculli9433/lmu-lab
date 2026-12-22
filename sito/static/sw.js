// LMU Lab come app: la pagina arriva sempre dalla rete, così si vede subito l'ultima versione.
// La copia salvata serve solo quando la rete non c'è. Dati, diretta e download non passano di qui.
const C = 'lmulab-1';
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/icon-192.png'])).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== C) await caches.delete(k);
    try { if (self.registration.navigationPreload) await self.registration.navigationPreload.enable(); } catch (x) {}
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.mode !== 'navigate') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/ws/') || u.pathname.startsWith('/download/')) return;
  e.respondWith((async () => {
    try {
      const res = (await e.preloadResponse) || await fetch(r);
      if (res.ok && u.pathname === '/'){ const cp = res.clone(); caches.open(C).then(c => c.put('/', cp)).catch(() => {}); }
      return res;
    } catch (x) {
      return (await caches.match('/')) || Response.error();
    }
  })());
});
