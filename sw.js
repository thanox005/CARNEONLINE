/* Guarda as duas páginas (só o desenho, nunca as dívidas) para abrir sem internet. Com internet, sempre usa a versão nova. */
const C = 'carne-v3', ITENS = ['./', 'adm.html', 'config.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => Promise.all(ITENS.map(i => c.add(new Request(i, { cache: 'reload' })).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k.startsWith('carne-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const chave = /\/adm(\.html)?$/.test(u.pathname) ? 'adm.html' : /\/config\.js$/.test(u.pathname) ? 'config.js' : e.request.mode === 'navigate' ? './' : '';
  if (!chave) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(chave, k))); }
    return r;
  }).catch(() => caches.match(chave).then(r => r || Response.error())));
});
