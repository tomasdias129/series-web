// Guarda a «casca» da app para abrir depressa (e sem rede mostra a última versão); os dados vêm sempre do Supabase.
const VERSAO = 'series-web-1795912035';
const FICHEIROS = ['./', './index.html', './estilo.css', './app.js', './ecras.js', './anilist.js', './mais.js', './manifest.webmanifest', './icones/180.png', './icones/192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(FICHEIROS))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;   // Supabase, imagens: sempre da rede
  // primeiro a rede (para apanhar versões novas), sem rede a guardada
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); return r;
  }).catch(() => caches.match(e.request)));
});

// ── Notificações (episódios novos, estreias, amigos, esquecidas) ──
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (er) { d = { titulo: 'Séries', texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Séries', {
    body: d.texto || '', icon: 'icones/192.png', badge: 'icones/192.png', tag: d.tag, renotify: !!d.tag, data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
