// Paylaşım sitesi (web/) önündeki küçük Worker.
// Dosyası olan her yol (/, /gizlilik, /panel …) doğrudan web/ klasöründen sunulur; bu kod yalnızca
// eşleşen dosya yoksa çalışır. Kısa fal linkleri ({site}/kod) ve eski uzun biçim ({site}/f/kod)
// fal sayfasını açar; geri kalan her şey 404 olur.
const FAL_YOLU = /^\/(?:f\/)?[a-z0-9]{4,16}\/?$/i;

export default {
  async fetch(istek, env) {
    const url = new URL(istek.url);
    if (FAL_YOLU.test(url.pathname)) return env.ASSETS.fetch(new Request(new URL("/fal", url), istek));
    return env.ASSETS.fetch(istek);
  },
};
