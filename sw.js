/* Service Worker ของสรุปเนติบัณฑิต
 * - หน้าเว็บ: ดึงจากเครือข่ายก่อนเสมอ (ได้เวอร์ชันล่าสุดทันที) ถ้าออฟไลน์จึงใช้สำเนาล่าสุด
 * - ไลบรารี/ฟอนต์จาก CDN: ใช้สำเนาในเครื่องก่อน (URL มีเลขเวอร์ชันอยู่แล้ว) → เปิดเร็วขึ้นมาก
 * - config.js: เครือข่ายก่อน ออฟไลน์จึงใช้สำเนา (version.json ไม่เก็บสำเนา)
 * - คำขอไปยัง Apps Script (Google Sheet) ไม่ผ่านแคช */
const CACHE = 'nati-v14';
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'config.js', 'manifest.webmanifest', 'icons/favicon-48.png', 'icons/icon-192.png', 'icons/logo-256.webp'])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('nati-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); }
      return res;
    }).catch(() => caches.match('./').then(r => r || Response.error())));
    return;
  }
  if (url.origin === location.origin && /\/config\.js$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('config.js', copy)); }
      return res;
    }).catch(() => caches.match('config.js').then(r => r || Response.error())));
    return;
  }
  if (CDN.test(req.url)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (url.origin === location.origin && /\/icons\//.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
  }
});
