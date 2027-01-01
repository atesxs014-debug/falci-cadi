// Ödeme başlatır: sipariş kaydı açar, Shopier'de bu siparişe özel tek kullanımlık dijital ürün oluşturur
// ve ürünün ödeme sayfası adresini döner. Ödeme onayı shopier-webhook fonksiyonuna gelir.
// Cadı Mağazası fiziksel ürünlerinde ({ mistik: id, altin: n }) Shopier'de kargolu ürün açılır; kullanıcı Altınını
// fiyatın en fazla ayarlar.mistik.altin_max_yuzde'si kadar indirim olarak kullanabilir (1 Altın = 1 ₺).
// { oneri: "CADI-XXXX" } ürünü öneren kişinin kodudur (satış ona yazılır, fiyat değişmez);
// { sadakat: true } müşterinin kendi aldığı ürün sayısıyla kazandığı indirimi kullanır (ayarlar.sadakat); öneri indirimiyle birleşmez.
// { oneri_hakki: true } alıcının kendi önerileriyle kazandığı indirim hakkını kullanır (ayarlar.oneri).
import { ayar, cors, gerekli, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";
import { ic, magazaAdi, shopier } from "../_shared/shopier.ts";

type Urun = { ad: string; fiyat: number; fal?: number; gun?: number; mesaj?: number; altin?: number };
type Mistik = { id: number; ad: string; aciklama: string | null; fiyat: number; gorsel: string | null; stok: number | null; aktif: boolean };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const govde = (await req.json().catch(() => ({}))) as { urun?: string; kod?: string; mistik?: number; altin?: number; oneri?: string; oneri_hakki?: boolean; sadakat?: boolean;
    onay?: { on_bilgi?: boolean; anlik_ifa?: boolean | null; surum?: string } };
  // Mesafeli Sözleşmeler Yönetmeliği: ön bilgilendirme ve sözleşme onayı ödemeden önce alınır, siparişe kaydedilir.
  // Eski uygulama sürümleri onay göndermez (kayıt boş kalır); yeni sürümde onaysız ödeme başlatılmaz.
  const onay = govde.onay;
  if (onay && onay.on_bilgi !== true) return hata("Ödemeden önce Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi onaylanmalı");
  if (onay && govde.mistik === undefined && onay.anlik_ifa !== true) return hata("Dijital ürün için anında ifa onayı gerekli");
  const { kod: hamKod } = govde;
  const db = yonetici();

  // Fiziksel ürün mü, dijital paket mi?
  let urun = govde.urun;
  let u: Urun | undefined;
  let m: Mistik | null = null;
  let altinIndirim = 0;
  let oneriIndirim = 0;
  let sadakatIndirim = 0;
  let sadakatKademe: 1 | 2 | null = null;
  let onerenId: string | null = null;
  if (govde.mistik !== undefined) {
    const ayarM = await ayar<{ altin_max_yuzde?: number; acik?: boolean }>(db, "mistik").catch(() => ({} as { altin_max_yuzde?: number; acik?: boolean }));
    if (ayarM.acik === false) return hata("Ürün satışı şu an kapalı");
    const { data } = await db.from("mistik_urunler").select("*").eq("id", Number(govde.mistik)).eq("aktif", true).maybeSingle();
    m = data as Mistik | null;
    if (!m) return hata("Ürün bulunamadı");
    if (m.stok !== null && m.stok <= 0) return hata("Bu ürün şu an tükendi");
    const fiyat = Number(m.fiyat);
    const ayarO = await ayar<{ acik?: boolean; yuzde?: number }>(db, "oneri").catch(() => ({} as { acik?: boolean; yuzde?: number }));
    const oneriKodu = String(govde.oneri ?? "").trim().toUpperCase();
    if (oneriKodu && ayarO.acik === true) {
      const { data: o } = await db.from("profiller").select("id, engelli").eq("davet_kodu", oneriKodu).maybeSingle();
      if (!o || o.engelli) return hata("Öneri kodu geçerli değil. Kodu düzelt ya da boş bırak");
      if (o.id === k.id) return hata("Kendi öneri kodunu kullanamazsın");
      onerenId = o.id;
    }
    // Hak kontrolünü sipariş kaydını açan veritabanı tetikleyicisi yapar. Kazanılmış hak, sistem kapatılsa da kullanılabilir.
    if (govde.sadakat === true) {
      const s = await ayar<{ yuzde1?: number; yuzde2?: number }>(db, "sadakat").catch(() => ({} as { yuzde1?: number; yuzde2?: number }));
      const { data: h } = await db.rpc("sadakat_hesap", { uid: k.id }).maybeSingle<{ hak1: number; hak2: number }>();
      sadakatKademe = (h?.hak2 ?? 0) > 0 ? 2 : (h?.hak1 ?? 0) > 0 ? 1 : null;
      if (!sadakatKademe) return hata("İndirim hakkın yok, sayfayı yenileyip tekrar dene");
      const y = Number(sadakatKademe === 2 ? s.yuzde2 ?? 20 : s.yuzde1 ?? 10);
      sadakatIndirim = Math.round(fiyat * Math.min(50, Math.max(0, y))) / 100;
    } else if (govde.oneri_hakki === true) oneriIndirim = Math.round(fiyat * Math.min(50, Math.max(0, Number(ayarO.yuzde ?? 10)))) / 100;
    const enCok = Math.floor((fiyat * Math.min(90, Math.max(0, Number(ayarM.altin_max_yuzde ?? 20)))) / 100);
    // Bakiye yeterliliğini sipariş kaydını açan veritabanı tetikleyicisi kontrol eder (yarım kalan eski
    // siparişin Altını aşağıda iade edildikten sonra).
    altinIndirim = Math.max(0, Math.min(Math.floor(Number(govde.altin) || 0), enCok, Math.floor(fiyat - oneriIndirim - sadakatIndirim) - 1));
    urun = `mistik_${m.id}`;
    u = { ad: m.ad, fiyat };
  } else {
    const urunler = await ayar<Record<string, Urun>>(db, "urunler");
    u = urun ? urunler[urun] : undefined;
  }
  if (!u || !urun) return hata("Ürün bulunamadı");

  // İndirim kodu (yönetim panelinden üretilir). Kullanım, ödeme onaylanınca odeme_tamamla'da sayılır.
  let tutar = Math.round((Number(u.fiyat) - altinIndirim - oneriIndirim - sadakatIndirim) * 100) / 100;
  let kod: string | null = null;
  if (hamKod?.trim() && !m) {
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
    ...(kod ? { kod, liste_fiyati: u.fiyat } : {}),
    ...(m ? { mistik_urun_id: m.id, altin_indirim: altinIndirim, liste_fiyati: u.fiyat } : {}),
    ...(onerenId ? { oneren_id: onerenId } : {}),
    ...(sadakatKademe ? { sadakat_kademe: sadakatKademe, sadakat_indirim: sadakatIndirim } : {}),
    ...(oneriIndirim > 0 ? { oneri_indirim: oneriIndirim } : {}),
    ...(onay ? { on_bilgi_onay_at: new Date().toISOString(), sozlesme_surumu: String(onay.surum ?? "").slice(0, 20) || null, anlik_ifa_onay: m ? null : true } : {}) });
  if (error) {
    if (String(error.message).includes("altin yetersiz")) return hata("Altının yetmiyor, sayfayı yenileyip tekrar dene");
    if (String(error.message).includes("oneri hakki yok")) return hata("Öneri indirimi hakkın yok, sayfayı yenileyip tekrar dene");
    if (String(error.message).includes("sadakat hakki yok")) return hata("İndirim hakkın yok, sayfayı yenileyip tekrar dene");
    return hata("Sipariş açılamadı", 500);
  }

  try {
    const baslik = `${u.ad} · ${siparis}`;
    // Shopier ürün için görsel istiyor ("media is required"); kendi gorsel fonksiyonumuzu veriyoruz.
    const varsayilanGorsel = Deno.env.get("SHOPIER_URUN_GORSELI") ?? `${gerekli("SUPABASE_URL")}/functions/v1/gorsel/falci-cadi.png`;
    const gorsel = m?.gorsel?.startsWith("https://") ? m.gorsel : varsayilanGorsel;
    const ham = ic<Record<string, unknown>>(await shopier("/products", {
      method: "POST",
      body: {
        title: baslik,
        description: m
          ? `${m.aciklama ?? m.ad}\n\nCadı Mağazası ürünü. Kargo dahil. ${altinIndirim > 0 ? `${altinIndirim} Altın indirimi uygulandı. ` : ""}${sadakatIndirim > 0 ? "Müşteri indirimi uygulandı. " : ""}${oneriIndirim > 0 ? "Öneri indirimi uygulandı. " : ""}Sipariş no: ${siparis}`
          : `Cadının Fısıltısı dijital hizmet. Sipariş no: ${siparis}`,
        // Fiziksel üründe Shopier ödeme sayfası teslimat adresini kendisi ister. Kargo fiyata dahil.
        type: m ? "physical" : "digital",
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
    // form: uygulama içindeki ödeme ekranı ürün sayfasını atlayıp bu adrese gönderir (kart ve alıcı bilgisi Shopier'de girilir).
    // Eski uygulama sürümleri yalnızca adres alanını kullanır.
    const magaza = await magazaAdi(db);
    const form = magaza ? { adres: `https://www.shopier.com/s/shipping/${encodeURIComponent(magaza)}`, govde: new URLSearchParams({ product_id: urunNo, quantity: "1" }).toString() } : null;
    return json({ siparis_no: siparis, adres, form });
  } catch (e) {
    console.error("Shopier ürünü oluşturulamadı", siparis, e);
    await db.from("odemeler").update({ durum: "basarisiz" }).eq("siparis_no", siparis);
    return hata("Ödeme sayfası şu an açılamadı, biraz sonra tekrar dene", 502);
  }
});
