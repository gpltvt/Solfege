// Service worker : permet d'utiliser le site sans connexion et de l'installer comme une application.
// Stratégie : « réseau d'abord » (on a toujours la dernière version quand on est en ligne),
// avec la copie gardée en mémoire quand il n'y a pas de réseau.
//
// Quand tu ajoutes un fichier au projet, ajoute-le à la liste ASSETS ci-dessous
// et change CACHE_VERSION pour que les anciennes copies soient supprimées.

const CACHE_VERSION = 'solfege-v3';

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'fonts/literata-latin-wght-normal.woff2',
  'fonts/figtree-latin-wght-normal.woff2',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'js/main.js',
  'js/models.js',
  'js/music.js',
  'js/audio.js',
  'js/storage/db.js',
  'js/storage/scores.js',
  'js/storage/progress.js',
  'js/storage/backup.js',
  'js/editor/editor.js',
  'js/editor/render.js',
  'js/editor/piano.js',
  'js/editor/floating.js',
  'js/learn/learn.js',
  'js/learn/lessons.js',
  'js/learn/exercises.js',
  'js/learn/staff.js',
  'js/ocarina/fingerings.js',
  'js/ocarina/diagram.js',
  'js/ocarina/pitch.js',
  'js/vendor/vexflow.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_VERSION).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached ?? caches.match('index.html')))
  );
});
