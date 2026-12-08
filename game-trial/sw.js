/* service worker بسيط: مفيش كاش خالص، كل طلب بيروح للشبكة زي ما هو.
   وجوده هو اللي بيخلي كروم يسمح بتثبيت التطبيق من غير ما نعرض اللعبة
   لنسخة قديمة محفوظة. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request));
});
