// Lưu sẵn trang trên máy: lần sau mở trang lấy ngay bản đã lưu, đồng thời hỏi máy chủ bản mới ở nền.
// Bản mới khác bản đang chạy (index/app.js) thì báo trang hiện nút "Tải lại".
// Chỉ đăng ký trên trang thật (github.io), xem app.js.
const CACHE = 'party-games';
const CORE = ['./', 'app.js', 'manifest.json', 'icon.svg'];
const version = res => res?.headers.get('etag') || res?.headers.get('last-modified') || '';

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function notifyUpdate() {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ t: 'update' });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key, { ignoreSearch: true });
    // luôn hỏi lại máy chủ (no-cache: chỉ tốn một lượt 304 khi không có gì mới)
    // yêu cầu mở trang (navigate) không được kèm tuỳ chọn, phải gọi bằng URL
    const fresh = fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(async res => {
      // phản hồi sau chuyển hướng không được dùng làm trang chính (trình duyệt từ chối), nên không lưu
      if (!res.ok || res.redirected) return res;
      if (hit && version(hit) !== version(res)) notifyUpdate();
      await cache.put(key, res.clone());
      return res;
    });
    if (!hit) return fresh;
    e.waitUntil(fresh.catch(() => {})); // mất mạng thì cứ dùng bản đã lưu
    return hit;
  })());
});
