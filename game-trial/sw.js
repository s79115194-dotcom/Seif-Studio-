/* service worker: network-first لصفحة اللعبة، والكاش باسم البيلد.
   كل بيلد جديد بياخد كاش جديد، وأول تفعيل بيمسح كل الكاش القديم. */
const CACHE = 'sweet-game-8bfc99e0';

/* ملفات التطبيق (manifest + الأيقونات): بنخزّنها مع التثبيت عشان
   «إضافة إلى الشاشة الرئيسية» تشتغل والأيقونة تظهر من غير نت. */
const SHELL = [
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    try {
      const c = await caches.open(CACHE);
      await Promise.all(SHELL.map(async function (u) {
        /* كل ملف لوحده: لو واحد ناقص مايفشّلش تثبيت الـsw كله */
        try { await c.add(new Request(u, { cache: 'reload' })); } catch (err) { }
      }));
    } catch (err) { }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  /* version.json: شبكة على الطول ومن غير أي كاش. الكاش (بتاع المتصفح) كان
     بيرجّع بيلد قديم بعد الرفع، فاللعبة تفتكر إنها على أحدث نسخة. */
  let path = '';
  try { path = new URL(req.url).pathname; } catch (err) { }
  if (/\/version\.json$/.test(path)) {
    e.respondWith((async function () {
      try {
        return await fetch(req.url, { cache: 'no-store' });
      } catch (err) {
        const hit = await caches.match(req);
        return hit || Response.error();
      }
    })());
    return;
  }
  /* manifest والأيقونات: كاش الأول (اسم الكاش بيتغيّر مع كل بيلد، فمفيش خطر قديم). */
  if (/\/(manifest\.json|icon-(192|512|maskable-192|maskable-512)\.png)$/.test(path)) {
    e.respondWith((async function () {
      const hit = await caches.match(req);
      if (hit) return hit;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          const c = await caches.open(CACHE);
          try { c.put(req, fresh.clone()); } catch (err) { }
        }
        return fresh;
      } catch (err) {
        return Response.error();
      }
    })());
    return;
  }
  const isDoc = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0;
  if (isDoc) {
    e.respondWith((async function () {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        const c = await caches.open(CACHE);
        try { c.put(req, fresh.clone()); } catch (err) { }
        return fresh;
      } catch (err) {
        const cached = await caches.match(req);
        return cached || Response.error();
      }
    })());
    return;
  }
  e.respondWith(fetch(req));
});
