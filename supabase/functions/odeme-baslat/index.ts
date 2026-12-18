// Ödeme başlatır: sipariş kaydı açar, Shopier'de bu siparişe özel tek kullanımlık dijital ürün oluşturur
// ve ürünün ödeme sayfası adresini döner. Ödeme onayı shopier-webhook fonksiyonuna gelir.
import { ayar, cors, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";
import { ic, shopier } from "../_shared/shopier.ts";

type Urun = { ad: string; fiyat: number; fal?: number; gun?: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const { urun } = (await req.json().catch(() => ({}))) as { urun?: string };
  const db = yonetici();
  const urunler = await ayar<Record<string, Urun>>(db, "urunler");
  const u = urun ? urunler[urun] : undefined;
  if (!u) return hata("Ürün bulunamadı");

  // Kötüye kullanım sınırı: bir saatte en fazla 10 bekleyen sipariş
  const { count } = await db.from("odemeler").select("id", { count: "exact", head: true })
    .eq("user_id", k.id).eq("durum", "bekliyor").gte("olusturuldu", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 10) return hata("Çok fazla ödeme denemesi, biraz sonra tekrar dene", 429);

  const siparis = `CF-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
  const { error } = await db.from("odemeler").insert({ siparis_no: siparis, user_id: k.id, urun, tutar: u.fiyat, fal: u.fal ?? 0, gun: u.gun ?? 0 });
  if (error) return hata("Sipariş açılamadı", 500);

  try {
    const baslik = `${u.ad} · ${siparis}`;
    const yanit = ic<{ id?: string | number; url?: string; link?: string }>(await shopier("/products", {
      method: "POST",
      body: {
        title: baslik,
        description: `Falcı Cadı dijital hizmet. Sipariş no: ${siparis}`,
        type: "digital",
        priceData: { currency: "TRY", price: Math.round(Number(u.fiyat) * 100) / 100 },
        stockStatus: "inStock",
        stockQuantity: 1,
      },
    }));
    const adres = yanit.url ?? yanit.link;
    if (!yanit.id || !adres) throw new Error(`Beklenmeyen Shopier yanıtı: ${JSON.stringify(yanit).slice(0, 300)}`);
    await db.from("odemeler").update({ shopier_urun_id: String(yanit.id) }).eq("siparis_no", siparis);
    return json({ siparis_no: siparis, adres });
  } catch (e) {
    console.error("Shopier ürünü oluşturulamadı", siparis, e);
    await db.from("odemeler").update({ durum: "basarisiz" }).eq("siparis_no", siparis);
    return hata("Ödeme sayfası şu an açılamadı, biraz sonra tekrar dene", 502);
  }
});
