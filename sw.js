// 앱을 열 때는 새 HTML을 요청한다. 연결이 끊기면 이 게임의 저장본만 사용한다.
const VERSION = 'tl-115-adventure-route';
const home = self.registration.scope;
const index = new URL('index.html', home).href;
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  await cache.addAll(['./', './index.html', './manifest.json', './icon-192.png']
    .map(path => new Request(new URL(path, home), { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(k => /^tl-\d+-/.test(k) && k !== VERSION).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const local = url.href.startsWith(home);
  if (!local && !['font', 'style', 'script', 'image', 'audio'].includes(req.destination)) return;
  if (url.href.split('?')[0] === home + 'sw.js') return;
  const page = req.mode === 'navigate';
  const key = page && [home, index].includes(url.href.split('?')[0]) ? home : req;
  let write;
  const response = (async () => {
    try {
      const result = await fetch(req, page ? { cache: 'no-store' } : {});
      if (result.ok || result.type === 'opaque') {
        const copy = result.clone();
        write = caches.open(VERSION).then(c => c.put(key, copy)).catch(() => {});
      }
      return result;
    } catch (err) {
      const saved = await caches.match(key, { cacheName: VERSION });
      if (saved) return saved;
      throw err;
    }
  })();
  event.respondWith(response);
  event.waitUntil(response.then(() => write, () => {}));
});
