// Shopier "order.created" bildirimi buraya gelir (shopier-kurulum fonksiyonu kaydeder).
// İmza doğrulanır, sipariş Shopier'den tekrar okunur, içindeki ürün bizim bekleyen siparişimizle eşleşirse
// fal hakkı / Sırdaş üyeliği tek veritabanı işleminde tanımlanır.
import { yonetici } from "../_shared/ortak.ts";
import { ic, shopier, webhookImzasiGecerli } from "../_shared/shopier.ts";

/** Shopier siparişinden alıcı ve teslimat bilgisini ayıklar (alan adları belgeden doğrulanmadı, geniş tutuldu). */
function teslimatBilgisi(siparis: unknown): Record<string, unknown> {
  const o = ic<Record<string, unknown>>(siparis);
  const sonuc: Record<string, unknown> = {};
  for (const [a, v] of Object.entries(o ?? {})) {
    if (/ship|address|adres|buyer|customer|billing|alici|teslim|phone|telefon|email|note|not/i.test(a)) sonuc[a] = v;
  }
  return sonuc;
}

function degerler(v: unknown, kume = new Set<string>()): Set<string> {
  if (v === null || v === undefined) return kume;
  if (typeof v === "string" || typeof v === "number") kume.add(String(v));
  else if (Array.isArray(v)) v.forEach((x) => degerler(x, kume));
  else if (typeof v === "object") Object.values(v as Record<string, unknown>).forEach((x) => degerler(x, kume));
  return kume;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Yöntem desteklenmiyor", { status: 405 });
  const govde = await req.text();
  const db = yonetici();

  const { data: kayit } = await db.from("gizli_ayarlar").select("deger").eq("anahtar", "shopier_webhook_token").maybeSingle();
  const anahtar = kayit?.deger ?? Deno.env.get("SHOPIER_WEBHOOK_TOKEN") ?? "";
  if (!(await webhookImzasiGecerli(anahtar, govde, req.headers.get("Shopier-Signature")))) {
    console.error("Shopier webhook imzası geçersiz");
    return new Response("Geçersiz imza", { status: 401 });
  }

  let veri: Record<string, unknown>;
  try { veri = JSON.parse(govde); } catch { return new Response("Geçersiz gövde", { status: 400 }); }
  const olay = ic<Record<string, unknown>>(veri);
  const siparisNo = String(olay.id ?? olay.orderId ?? (olay.order as Record<string, unknown> | undefined)?.id ?? "");
  console.log("Shopier webhook", { alanlar: Object.keys(veri), siparisNo });
  if (!siparisNo) return new Response("ok"); // sipariş dışı olay

  // Gövdeye değil, Shopier'in kendi kaydına güven.
  let siparis: unknown;
  try { siparis = await shopier(`/orders/${encodeURIComponent(siparisNo)}`); }
  catch (e) { console.error("sipariş okunamadı", siparisNo, e); return new Response("Hata", { status: 500 }); }

  const adaylar = [...degerler(siparis)].filter((d) => d.length < 100);
  const { data: odemeler } = await db.from("odemeler").select("siparis_no, shopier_urun_id, mistik_urun_id")
    .in("shopier_urun_id", adaylar).in("durum", ["bekliyor", "iptal"]);
  for (const o of odemeler ?? []) {
    const { error } = await db.rpc("odeme_tamamla", { siparis: o.siparis_no, odeme_no: siparisNo });
    if (error) { console.error("ödeme tamamlanamadı", o.siparis_no, error); return new Response("Hata", { status: 500 }); }
    console.log("ödeme tamamlandı", o.siparis_no);
    if (o.mistik_urun_id) {
      // Fiziksel ürün: kargo için alıcı bilgisini sakla (panelde Siparişler sayfasında görünür).
      const t = teslimatBilgisi(siparis);
      console.log("teslimat alanları", o.siparis_no, Object.keys(t).join(","));
      await db.from("odemeler").update({ teslimat: t }).eq("siparis_no", o.siparis_no);
    }
    // Tek kullanımlık ürünü kaldır (hata önemli değil)
    await shopier(`/products/${encodeURIComponent(o.shopier_urun_id)}`, { method: "DELETE" }).catch(() => {});
  }
  return new Response("ok");
});
