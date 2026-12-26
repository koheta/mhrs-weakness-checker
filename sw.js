// アイコンやこのファイルを変えたら VER を上げる。index.html だけの修正なら不要
const PRE = 'mhrs-weakness-', VER = PRE + 'v1', FONT = PRE + 'fonts';
const ROOT = new URL('./', self.registration.scope).href;
const ASSETS = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-180.png'].map(p => ROOT + p);

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(VER).then(c => c.addAll([ROOT, ...ASSETS].map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  // 同じドメインの別サイトのキャッシュには触らない
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== VER && k !== FONT) await caches.delete(k);
  await self.clients.claim();
})()));

// 通信を優先し、圏外か3秒応答なしなら保存済みの版を返す
function page(e) {
  const net = fetch(ROOT, { cache: 'no-store' }).then(async r => {
    if (r.ok) await (await caches.open(VER)).put(ROOT, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = () => caches.match(ROOT, { cacheName: VER });
  const late = new Promise(r => setTimeout(r, 3000)).then(saved).then(r => r || net);
  return Promise.race([net.then(async r => r.ok ? r : await saved() || r), late]).catch(async () => await saved() || Response.error());
}
async function stored(req, name) {
  const c = await caches.open(name), hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) await c.put(req, r.clone());
  return r;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), here = u.origin + u.pathname;
  if (e.request.mode === 'navigate' && (here === ROOT || here === ROOT + 'index.html')) e.respondWith(page(e));
  else if (ASSETS.includes(here)) e.respondWith(stored(e.request, VER));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(stored(e.request, FONT));
});
