// Trein live service worker: offline openen + pushmeldingen (ook bij vergrendeld scherm)
const CACHE = 'treinlive-3.14.11';   // gelijk houden met APP_VER in index.html
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'brug-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.pathname.endsWith('api.php') || u.searchParams.has('_v')) return;   // live data en versiecheck nooit uit cache                      // live data: de app bewaart zelf de laatste stand
  if (r.mode === 'navigate') {                                       // pagina: eerst netwerk, anders uit cache
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res =>   // altijd bij de server navragen: updates direct zichtbaar
      { const c = res.clone(); caches.open(CACHE).then(x => x.put('index.html', c)); return res; })
      .catch(() => caches.match('index.html')));
    return;
  }
  if (u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(u.host)) {
    e.respondWith(caches.match(r).then(hit => {                      // bestanden en lettertypes: cache, op de achtergrond bijwerken
      const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});

self.addEventListener('push', e => e.waitUntil((async () => {
  let msgs = [];
  try {
    const sub = await self.registration.pushManager.getSubscription();
    const r = await fetch('api.php?a=latest&ep=' + encodeURIComponent(sub.endpoint), { cache: 'no-store' });
    msgs = (await r.json()).msgs || [];
  } catch (_) {}
  if (!msgs.length) msgs = [{ title: 'Trein live', body: 'Nieuwe update voor je trein' }];
  for (const m of msgs) {
    await self.registration.showNotification(m.title, { body: m.body, tag: m.tag || (m.title + m.body), renotify: m.tag !== 'status' && m.tag !== 'dienst', silent: m.tag === 'status' || m.tag === 'dienst', icon: m.icon || 'icon-192.png', badge: 'icon-192.png' });
  }
})()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./')));
});
