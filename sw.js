// Service worker: l'app funziona anche offline (ripassi, note). Gemini passa sempre dalla rete.
const CACHE = 'ec-v1';
const SHELL = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'js/main.js', 'js/store.js', 'js/srs.js', 'js/grade.js', 'js/gemini.js', 'js/prompts.js', 'js/syllabus.js',
  'js/obsidian.js', 'js/speech.js', 'js/ui.js', 'js/learn.js',
  'js/views/welcome.js', 'js/views/today.js', 'js/views/session.js', 'js/views/grammar.js', 'js/views/topic.js',
  'js/views/errors.js', 'js/views/vocab.js', 'js/views/practice.js', 'js/views/talk.js', 'js/views/progress.js', 'js/views/settings.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.endsWith('googleapis.com') && url.hostname.startsWith('generativelanguage')) return;
  const sameOrigin = url.origin === self.location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;
  // Rete prima (così gli aggiornamenti arrivano subito), copia locale se offline.
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
