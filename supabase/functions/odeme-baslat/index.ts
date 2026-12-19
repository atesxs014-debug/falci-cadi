// Ödeme başlatır: sipariş kaydı açar, Shopier'de bu siparişe özel tek kullanımlık dijital ürün oluşturur
// ve ürünün ödeme sayfası adresini döner. Ödeme onayı shopier-webhook fonksiyonuna gelir.
import { ayar, cors, gerekli, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";
import { ic, shopier } from "../_shared/shopier.ts";

type Urun = { ad: string; fiyat: number; fal?: number; gun?: number; mesaj?: number; altin?: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const { urun, kod: hamKod } = (await req.json().catch(() => ({}))) as { urun?: string; kod?: string };
  const db = yonetici();
  const urunler = await ayar<Record<string, Urun>>(db, "urunler");
  const u = urun ? urunler[urun] : undefined;
  if (!u) return hata("Ürün bulunamadı");

  // İndirim kodu (yönetim panelinden üretilir). Kullanım, ödeme onaylanınca odeme_tamamla'da sayılır.
  let tutar = Math.round(Number(u.fiyat) * 100) / 100;
  let kod: string | null = null;
  if (hamKod?.trim()) {
    kod = hamKod.trim().toUpperCase();
    const { data: kk } = await db.from("kodlar").select("*").eq("kod", kod).maybeSingle();
    const { count: kullandi } = await db.from("kod_kullanimlari").select("id", { count: "exact", head: true }).eq("kod", kod).eq("user_id", k.id);
    if (!kk || kk.tur !== "indirim" || !kk.aktif || (kk.bitis && new Date(kk.bitis) < new Date())
      || (kk.max_kullanim && kk.kullanim >= kk.max_kullanim) || (kullandi ?? 0) > 0) return hata("İndirim kodu geçerli değil");
    tutar = Math.max(1, Math.round(Number(u.fiyat) * (100 - kk.yuzde)) / 100);
  }

  // Kötüye kullanım sınırı: bir saatte en fazla 10 bekleyen sipariş
  const { count } = await db.from("odemeler").select("id", { count: "exact", head: true })
    .eq("user_id", k.id).eq("durum", "bekliyor").gte("olusturuldu", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 10) return hata("Çok fazla ödeme denemesi, biraz sonra tekrar dene", 429);

  // Aynı kullanıcının yarım kalan eski ödemesinin Shopier ürününü hemen kaldır (mağazada birikmesin).
  // Diğer kullanıcılarınkini her 10 dakikada bir shopier-temizlik siler.
  const { data: eskiler } = await db.from("odemeler").select("siparis_no, shopier_urun_id")
    .eq("user_id", k.id).eq("durum", "bekliyor").not("shopier_urun_id", "is", null).limit(10);
  for (const e of eskiler ?? []) {
    await shopier(`/products/${encodeURIComponent(e.shopier_urun_id!)}`, { method: "DELETE" }).catch((h) => console.warn("eski ürün silinemedi", e.siparis_no, String(h)));
    await db.from("odemeler").update({ durum: "iptal" }).eq("siparis_no", e.siparis_no).eq("durum", "bekliyor");
  }

  const siparis = `CF-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
  const { error } = await db.from("odemeler").insert({ siparis_no: siparis, user_id: k.id, urun, tutar, fal: u.fal ?? 0, gun: u.gun ?? 0, mesaj: u.mesaj ?? 0, altin: u.altin ?? 0,
    ...(kod ? { kod, liste_fiyati: u.fiyat } : {}) });
  if (error) return hata("Sipariş açılamadı", 500);

  try {
    const baslik = `${u.ad} · ${siparis}`;
    // Shopier ürün için görsel istiyor ("media is required"); kendi gorsel fonksiyonumuzu veriyoruz.
    const gorsel = Deno.env.get("SHOPIER_URUN_GORSELI") ?? `${gerekli("SUPABASE_URL")}/functions/v1/gorsel/falci-cadi.png`;
    const ham = ic<Record<string, unknown>>(await shopier("/products", {
      method: "POST",
      body: {
        title: baslik,
        description: `Falcı Cadı dijital hizmet. Sipariş no: ${siparis}`,
        type: "digital",
        priceData: { currency: "TRY", price: tutar },
        stockStatus: "inStock",
        stockQuantity: 1,
        shippingPayer: "sellerPays",
        media: [{ url: gorsel, type: "image", placement: 1 }],
      },
    }));
    const urunNesne = (typeof ham.product === "object" && ham.product ? ham.product : {}) as Record<string, unknown>;
    const al = (...anahtarlar: string[]) => {
      for (const a of anahtarlar) for (const o of [ham, urunNesne]) if (o[a] !== undefined && o[a] !== null && o[a] !== "") return String(o[a]);
      return undefined;
    };
    const urunNo = al("id", "productId");
    if (!urunNo) throw new Error(`Beklenmeyen Shopier yanıtı: ${JSON.stringify(ham).slice(0, 300)}`);
    const adres = al("paymentUrl", "checkoutUrl", "url", "link", "buy_url") ?? `https://shopier.com/product/${urunNo}`;
    console.log("Shopier ürünü açıldı", siparis, urunNo, adres, "alanlar:", Object.keys(ham).join(","));
    await db.from("odemeler").update({ shopier_urun_id: urunNo }).eq("siparis_no", siparis);
    return json({ siparis_no: siparis, adres });
  } catch (e) {
    console.error("Shopier ürünü oluşturulamadı", siparis, e);
    await db.from("odemeler").update({ durum: "basarisiz" }).eq("siparis_no", siparis);
    return hata("Ödeme sayfası şu an açılamadı, biraz sonra tekrar dene", 502);
  }
});
