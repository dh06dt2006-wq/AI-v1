// Có mạng thì lấy bản mới, mất mạng thì dùng bản đã lưu.
const C = 'kinh-tung-1';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'index.html', 'style.css', 'app.js', 'lunar.js', 'data.json', 'icon.svg', 'manifest.webmanifest'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, copy)).catch(() => {}));
    return r;
  }).catch(() => caches.match(e.request).then(r => r || Response.error())));
});
