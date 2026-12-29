// Keeps a copy of the app on the device, so Clock In opens with no internet.
// The network is always tried first, so an update shows as soon as there is internet.
const CACHE = 'amicare-v1';
const FACE = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15';
const FILES = ['./', 'index.html', 'style.css', 'theme.js', 'punch.js', 'boot.js', 'data.js', 'customer.js', 'history.js', 'docform.js', 'demo.js', 'attendance.js', 'app.js', 'login.js', 'logo.webp',
  FACE + '/dist/face-api.js',
  ...['tiny_face_detector_model', 'face_landmark_68_model', 'face_recognition_model'].flatMap(m => [`${FACE}/model/${m}-weights_manifest.json`, `${FACE}/model/${m}.bin`])];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => { })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // only the app's own files and libraries are kept: never the database or the server functions
  const own = url.origin === location.origin && (!url.pathname.startsWith('/api/') || url.pathname === '/api/config');
  const lib = ['cdn.jsdelivr.net', 'cdn.sheetjs.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname);
  if (req.method !== 'GET' || !(own || lib)) return;
  const fresh = () => fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) } return res });
  e.respondWith(lib ? caches.match(req).then(hit => hit || fresh()) : fresh().catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || Response.error())));
});

// clock in reminders (sent by api/remind.js)
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('Ami Care CRM', { body: 'Office time. Please clock in.', icon: 'logo.webp', tag: 'clock-in', renotify: true })));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => list.length ? list[0].focus().then(w => w.navigate('./#/attendance')) : self.clients.openWindow('./#/attendance')));
});
