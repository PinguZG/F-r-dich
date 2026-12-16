// Nur die statische Oberfläche offline speichern.
const VERSION = 'BUILD_ID';
const CACHE = 'wir-dashboard-' + VERSION;
const files = ['/', '/gym/', '/finanzen/', '/index.html', '/manifest.webmanifest', '/tag/', '/tag.js', '/pocketbase.umd.js',
  '/style.css', '/fonts/quicksand-latin-wght-normal.woff2',
  '/icons/icon-192.png', '/icons/icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(files.map(path => new Request(path, {cache:'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('wir-dashboard-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !files.includes(url.pathname)) return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname))
    .then(response => response || fetch(event.request)));
});
