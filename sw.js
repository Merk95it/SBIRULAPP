// Service worker: mette in cache l'app così funziona anche senza rete.
const CACHE = 'sbirulapp-v29';
const FILES = [
  './', 'index.html', 'styles.css', 'theme.js', 'db.js', 'cheddy.js', 'app.js', 'recipes.js', 'calendar.js', 'waste.js', 'wasteguide.js', 'expenses.js', 'home.js', 'notes.js', 'scenes.js', 'chat.js', 'receipts.js', 'docs.js', 'todo.js', 'config.js', 'sync.js', 'qrcode.js', 'cards.js', 'auth.js', 'tour.js', 'alexa.js', 'manifest.webmanifest',
  'img/peanut.webp', 'img/tortiglioni.webp', 'img/venere.webp', 'img/hero.webp', 'img/mutti.webp', 'img/mccain.webp', 'img/biraghi.webp',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Prima la rete (per avere sempre l'ultima versione), poi la cache se offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const fonts = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (u.origin !== location.origin && !fonts) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
