/* Guarda as duas páginas (só o desenho, nunca as dívidas) para abrir sem internet. Com internet, usa sempre a versão nova.
   Os apps do mesmo endereço (github.io) dividem o cache, e outro app pode apagar o deste.
   Por isso há uma reserva num banco só do carnê (IndexedDB): se o cache sumir, o carnê abre pela reserva e se refaz. */
const C = 'carne-v3.7', ITENS = ['./', 'adm.html', 'config.js'], ESPERA = 4000;
function banco(modo, f) {
  return new Promise((ok, erro) => {
    const q = indexedDB.open('carne-paginas', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('p');
    q.onerror = () => erro(q.error);
    q.onsuccess = () => { const db = q.result, t = db.transaction('p', modo), r = f(t.objectStore('p')); t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = t.onabort = () => { db.close(); erro(t.error); }; };
  });
}
async function guardar(chave, r) { // nas duas cópias; uma falhar não atrapalha a outra
  const corpo = await r.clone().text(), tipo = r.headers.get('content-type') || 'text/html; charset=utf-8';
  await Promise.all([caches.open(C).then(c => c.put(chave, r)).catch(() => {}), banco('readwrite', s => s.put({ corpo, tipo }, chave)).catch(() => {})]);
}
async function copia(chave) {
  const r = await caches.open(C).then(c => c.match(chave)).catch(() => null); if (r) return r;
  const g = await banco('readonly', s => s.get(chave)).catch(() => null); if (!g) return null;
  const n = new Response(g.corpo, { headers: { 'Content-Type': g.tipo } });
  await caches.open(C).then(c => c.put(chave, n.clone())).catch(() => {});
  return n;
}
const serve = r => r.ok && !r.redirected && r.type === 'basic'; // página de login de Wi-Fi não entra na cópia
const baixar = async i => { const r = await fetch(new Request(i, { cache: 'reload' })); if (!serve(r)) throw Error(i); await guardar(i, r); };
self.addEventListener('install', e => { e.waitUntil(Promise.all([baixar('./'), baixar('config.js'), baixar('adm.html').catch(() => {})])); self.skipWaiting(); }); // sinal ruim: a versão anterior continua inteira
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k.startsWith('carne-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const chave = /\/adm(\.html)?$/.test(u.pathname) ? 'adm.html' : /\/config\.js$/.test(u.pathname) ? 'config.js' : e.request.mode === 'navigate' ? './' : '';
  if (!chave) return;
  const rede = fetch(e.request).then(r => { if (serve(r)) e.waitUntil(guardar(chave, r.clone())); else if (r.status >= 500) throw Error('fora do ar'); return r; });
  e.waitUntil(rede.catch(() => {}));
  e.respondWith((async () => {
    const lenta = new Promise(ok => setTimeout(ok, ESPERA)).then(() => copia(chave)).then(r => r || rede); lenta.catch(() => {}); // sinal fraco: não fica esperando
    try { return await Promise.race([rede, lenta]); } catch (x) { return (await copia(chave)) || Response.error(); }
  })());
});
