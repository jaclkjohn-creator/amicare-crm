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

// phone reminders (sent by api/remind.js). A push has no text, so ask what it was about.
self.addEventListener('push', e => e.waitUntil((async () => {
  let items = [];
  try {
    const sub = await self.registration.pushManager.getSubscription();
    items = await (await fetch('api/remind', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })).json();
  } catch { }
  if (!Array.isArray(items) || !items.length) items = [{ id: 'reminder', title: 'Ami Care CRM', body: 'You have a reminder. Open the CRM.', href: './#/reminders' }];
  await Promise.all(items.map(n => self.registration.showNotification(n.title, { body: n.body, icon: 'logo.webp', tag: n.id, data: n.href })));
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const href = e.notification.data || './#/reminders';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => list.length ? list[0].focus().then(w => w.navigate(href)) : self.clients.openWindow(href)));
});
