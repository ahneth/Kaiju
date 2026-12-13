/* Kaiju Rampage service worker: always fetch the newest release when
   online, fall back to the cached copy offline. Bump VERSION with
   every release (it must match the ?v= strings in index.html). */
var VERSION = '1.0.1';
var CACHE = 'kaiju-rampage-v' + VERSION;
var SHELL = [
  './',
  'index.html',
  'style.css?v=1.0.1',
  'three.min.js?v=1.0.1',
  'utils.js?v=1.0.1',
  'audio.js?v=1.0.1',
  'data.js?v=1.0.1',
  'scene-setup.js?v=1.0.1',
  'city.js?v=1.0.1',
  'landmarks.js?v=1.0.1',
  'world.js?v=1.0.1',
  'kaiju.js?v=1.0.1',
  'army.js?v=1.0.1',
  'effects.js?v=1.0.1',
  'game.js?v=1.0.1',
  'input.js?v=1.0.1',
  'update.js?v=1.0.1',
  'main.js?v=1.0.1',
  'manifest.webmanifest?v=1.0.1',
  'favicon.ico',
  'favicon.svg',
  'favicon-32.png',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL.map(function (u) {
        return new Request(u, { cache: 'no-cache' });
      })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req, { cache: 'no-cache' }).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: false }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      });
    })
  );
});
