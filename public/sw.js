// scripts/web.mjs fills in the names and the list, so each release gets a fresh cache.
const APP = 'rep-and-bowl-app-BUILD'; const POSE = 'rep-and-bowl-pose-POSE';
const FIRST = FILES;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(APP).then((c) => c.addAll(FIRST)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('rep-and-bowl-') && x !== APP && x !== POSE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // The page itself: newest version when online, saved version when not.
  const home = u.pathname === new URL(self.registration.scope).pathname || u.pathname.endsWith('/index.html');
  if (e.request.mode === 'navigate' && home) { e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(APP).then((c) => c.put('./', copy))); } return r; }).catch(() => caches.match('./'))); return; }
  // The form checker is large, so it is saved the first time it is used.
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(u.pathname.includes('/pose/') ? POSE : APP).then((c) => c.put(e.request, copy))); } return r; })));
});
