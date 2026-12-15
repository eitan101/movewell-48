const CACHE_NAME = 'movewell-48-v4.0.0';
const APP_SHELL = [
  './',
  './index.html',
  './index.css',
  './vendor/three.min.js',
  './vendor/GLTFLoader.js',
  './engines/trainer-engine.js?v=4',
  './engines/music-engine.js?v=4',
  './engines/voice-engine.js?v=4',
  './engines/visual-tests-engine.js?v=4',
  './data.js?v=4',
  './app.js?v=4',
  './manifest.webmanifest',
  './images/coach-headshot.jpg?v=2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response &&
          response.status === 200 &&
          (response.type === 'basic' || response.type === 'cors')
        ) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
