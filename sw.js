/* 온새미로 — 홈 화면 앱용 저장본 관리.
   화면 파일은 저장본을 먼저 쓰고(주소의 ?v= 가 바뀌면 새로 받음), 시세·계획 자료와 첫 화면은 통신을 먼저 쓴다. */
const CACHE = 'hd-bkk-v33';
const SHELL = ['./', './index.html', './assets/style.css?v=33', './assets/app.js?v=33', './assets/icon.png?v=33', './assets/icon-192.png?v=33', './manifest.webmanifest?v=33', './assets/kostolany-egg.png?v=33'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // 차트·실시간 시세는 건드리지 않는다
  if (url.pathname.endsWith('.apk')) return;
  const isData = url.pathname.indexOf('/data/') >= 0;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isData || isPage) {
    // 통신 먼저, 안 되면 마지막 저장본 (자료 주소의 ?t= 는 빼고 저장)
    const key = isData ? url.origin + url.pathname : req;
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
        return res;
      }).catch(() => caches.match(key).then((hit) => hit || Response.error()))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
