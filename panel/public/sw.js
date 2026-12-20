// Panel servis çalışanı: ana ekrandan uygulama gibi açılabilmesi ve hızlı yüklenmesi için.
// Veriler (Supabase) hiç önbelleğe alınmaz; yalnızca panelin kendi dosyaları.
const ONBELLEK = "cadi-panel-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ad) => Promise.all(ad.filter((a) => a !== ONBELLEK).map((a) => caches.delete(a))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const istek = e.request;
  const url = new URL(istek.url);
  if (istek.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith("/panel/")) return;

  // Sayfa: önce ağ (yeni sürüm hemen gelsin), ağ yoksa son kaydedilen.
  if (istek.mode === "navigate") {
    e.respondWith(fetch(istek).then((c) => {
      const kopya = c.clone();
      caches.open(ONBELLEK).then((o) => o.put("/panel/", kopya));
      return c;
    }).catch(() => caches.match("/panel/")));
    return;
  }
  // Adı içeriğe göre değişen dosyalar (assets/) ve ikonlar: önce önbellek.
  e.respondWith(caches.match(istek).then((v) => v || fetch(istek).then((c) => {
    if (c.ok) { const kopya = c.clone(); caches.open(ONBELLEK).then((o) => o.put(istek, kopya)); }
    return c;
  })));
});
