/* 建築法規 一問一答 — Service Worker（オフライン対応）
   アプリを更新したら CACHE の番号を上げると、利用者の端末でも新しい版に入れ替わる。 */
const CACHE = "houki-quiz-v15";
const CORE = ["./houki-quiz.html", "./manifest.json", "./icons/icon.svg"];
const OPTIONAL = ["./", "./index.html", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
  ...[5,6,7,9,10,20,21].flatMap(n => [`./img/f${n}.jpg`, `./img/p${n}.jpg`])];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    await Promise.all(OPTIONAL.map(u => c.add(u).catch(() => {})));  // 無いファイルは無視
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  // ページ本体：ネット優先（更新を反映）→ 圏外ならキャッシュ
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
        return res;
      } catch (_) {
        return (await caches.match(req)) || (await caches.match("./houki-quiz.html"));
      }
    })());
    return;
  }

  // その他（アイコン等）：キャッシュ優先、裏で更新
  e.respondWith((async () => {
    const hit = await caches.match(req);
    const net = fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  })());
});
