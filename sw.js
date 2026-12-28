const CACHE = 'spareshop-v2';
const FILES = ['./', 'index.html', 'app.js', 'menu.js', 'ui.js', 'dexie.min.js', 'manifest.json',
  'motorcycle.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e =>
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));

// Use the newest copy when online, the saved copy when offline
self.addEventListener('fetch', e =>
  e.respondWith(fetch(e.request)
    .then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true }))));
