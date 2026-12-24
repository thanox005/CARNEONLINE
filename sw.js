/* Guarda a página para abrir sem internet. Com internet, sempre usa a versão nova. */
const C = 'carne-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.add('./')).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k.startsWith('carne-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put('./', k)); }
    return r;
  }).catch(() => caches.match('./').then(r => r || Response.error())));
});
