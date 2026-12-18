/* ESA Submittal Portal ??? service worker
   - Pages (index.html, 3D model): network first, so updates show right away;
     the last copy is used when there is no signal.
   - Libraries, fonts and icons from the CDNs: cache first (they never change at a pinned version).
   - Never caches Firebase, Supabase, EmailJS or Microsoft traffic (live data and private files). */
const VERSION = 'esa-portal-v3';
const SHELL = ['./', './index.html', './pronghorn-3d-model.html', './manifest.webmanifest',
               './icons/icon-192.png', './icons/icon-512.png'];
const CDN_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const NEVER = ['firebaseio.com', 'firebasedatabase.app', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com',
               'supabase.co', 'emailjs.com', 'microsoftonline.com', 'graph.microsoft.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (NEVER.some(h => req.url.includes(h))) return;
  /* Firebase's own JS files live on www.gstatic.com/firebasejs and are safe to cache */

  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
