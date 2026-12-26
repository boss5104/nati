/* Service Worker ของสรุปเนติบัณฑิต
 * - หน้าเว็บ: ดึงจากเครือข่ายก่อนเสมอ (ได้เวอร์ชันล่าสุดทันที) ถ้าออฟไลน์จึงใช้สำเนาล่าสุด
 * - ไลบรารี/ฟอนต์จาก CDN: ใช้สำเนาในเครื่องก่อน (URL มีเลขเวอร์ชันอยู่แล้ว) → เปิดเร็วขึ้นมาก
 *   ยกเว้นตอนเปลี่ยนเป็นเวอร์ชันใหม่ (?_u=) ใช้หน้าที่โหลดเตรียมไว้แล้วใน nati-next จึงเปลี่ยนได้ทันที
 * - config.js: เครือข่ายก่อน ออฟไลน์จึงใช้สำเนา (release.json ไม่เก็บสำเนา)
 * - คำขอไปยัง Apps Script (Google Sheet) ไม่ผ่านแคช
 * - เปลี่ยนชื่อลิงก์เป็น /natibyboss/ แล้ว: เครื่องที่ติดตั้งหรือเคยเปิดลิงก์เดิมจะได้ไฟล์จากที่ใหม่แทนหน้า 404 จึงใช้ต่อได้เหมือนเดิม */
const CACHE = 'nati-v19', NEXT = 'nati-next';
const HERE = new URL('./', location).pathname, MOVED = '/natibyboss/';
const get = async req => {
  const res = await fetch(req); if (res.status !== 404 || HERE === MOVED) return res;
  const u = new URL(req.url), to = await fetch(MOVED + u.pathname.slice(HERE.length) + u.search, { cache: 'no-cache' }).catch(() => null);
  return to && to.ok ? to : res;
};
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', e => {
  // cache: 'reload' = ไม่เอาของเก่าจากแคชเบราว์เซอร์ ไอคอนที่เปลี่ยนใหม่จึงไม่ค้างเป็นรูปเดิม · ไฟล์ไหนโหลดไม่ได้ไม่ทำให้ไฟล์อื่นหาย
  const files = ['./', 'config.js', 'manifest.webmanifest', 'icons/tab-48.png?v=3', 'icons/icon-192.png?v=3', 'icons/logo.webp?v=3', 'icons/logo-256.webp?v=3',
    // ภาพ 3 มิติของฉากและหัวหน้าแต่ละหน้า (รวมราว 300 KB) เก็บไว้ตั้งแต่ครั้งแรก เปลี่ยนหน้าแล้วภาพขึ้นทันทีและใช้ออฟไลน์ได้ · เปลี่ยนรูปเมื่อไรให้เพิ่มเลข CACHE
    ...'ball beam bolt bookf bulb calendar cards chart chat check cuffs doc gavel gear horn house lock openf pan pen phones ring shield stack stand target trophy upload user w-blue w-green w-red w-violet'.split(' ').map(n => `icons/3d/${n}.webp`)];
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(files.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('nati-') && k !== CACHE && k !== NEXT).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === location.origin) {
    const net = () => get(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); }
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match('./')).then(r => r || Response.error()));
    const want = url.searchParams.get('_u');
    e.respondWith(!want ? net() : caches.open(NEXT).then(c => c.match('./')).then(hit => {
      if (!hit || decodeURIComponent(hit.headers.get('X-Nati') || '') !== want) return net();
      const copy = hit.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return hit;
    }).catch(net));
    return;
  }
  if (url.origin === location.origin && /\/config\.js$/.test(url.pathname)) {
    e.respondWith(get(req).then(res => {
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
    e.respondWith(caches.match(req).then(hit => hit || get(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  if (url.origin === location.origin && url.pathname.startsWith(HERE)) e.respondWith(get(req));
});
