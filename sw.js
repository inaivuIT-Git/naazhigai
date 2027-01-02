// Network first so updates show up straight away; cache only as the offline fallback.
const CACHE = 'nazhigai-v9';
const FILES = ['./', 'style.css', 'app.js', 'nazhigai.js', 'faces.js', 'settings.js', 'places.js', 'extras.js',
  'panchang.js', 'vendor/astronomy.min.js', 'about.html', 'privacy.html', 'birth.html', 'birth.js', 'birth-page.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png',
  'sounds/mani.m4a', 'sounds/sangu.m4a', 'sounds/parai.m4a',
  'fonts/google-sans-tamil.woff2', 'fonts/lora-latin.woff2'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
