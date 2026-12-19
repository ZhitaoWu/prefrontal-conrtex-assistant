// 专注阶梯 Service Worker：极简离线缓存（零依赖手写，无第三方库）
// 策略：导航请求网络优先（失败回退缓存 index.html）；同源静态资源缓存优先。
// 仅在生产构建下注册（见 src/main.ts）。
const CACHE = 'focusladder-v10';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const indexUrl = new URL('./index.html', self.registration.scope);
      const scopeUrl = new URL('./', self.registration.scope);
      const response = await fetch(indexUrl, { cache: 'reload' });
      if (!response.ok) throw new Error(`index precache failed: ${response.status}`);
      const html = await response.clone().text();
      await cache.put(indexUrl, response.clone());
      await cache.put(scopeUrl, response.clone());
      const assets = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)]
        .map(match => new URL(match[1], self.registration.scope))
        .filter(url => url.origin === scopeUrl.origin && url.pathname.startsWith(scopeUrl.pathname))
        .filter(url => /\.(?:js|css|webmanifest|png|ico)$/i.test(url.pathname));
      assets.push(new URL('./icon-512.png', self.registration.scope));
      await Promise.all([...new Map(assets.map(url => [url.href, url])).values()].map(async url => {
        const asset = await fetch(url, { cache: 'reload' });
        if (!asset.ok) throw new Error(`asset precache failed: ${url.pathname} (${asset.status})`);
        await cache.put(url, asset);
      }));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('focusladder-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;

  // 页面导航：网络优先，离线回退到缓存的 index.html
  if (req.mode === 'navigate') {
    const fallback = new URL('./index.html', self.registration.scope);
    event.respondWith(fetch(req).catch(async () => (await caches.open(CACHE)).match(fallback, { ignoreVary: true })));
    return;
  }

  // 静态资源（hash 文件名）：缓存优先
  if (!/\.(?:js|css|webmanifest|png|ico)$/i.test(url.pathname)) return;
  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(req, { ignoreVary: true });
      if (hit != null) return hit;
      return fetch(req).then(res => {
        if (res.ok) {
          event.waitUntil(cache.put(req, res.clone()));
        }
        return res;
      });
    }),
  );
});
