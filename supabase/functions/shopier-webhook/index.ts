// Shopier "order.created" bildirimi buraya gelir (shopier-kurulum fonksiyonu kaydeder).
// İmza doğrulanır, sipariş Shopier'den tekrar okunur, içindeki ürün bizim bekleyen siparişimizle eşleşirse
// Altın / fal hakkı / Sırdaş üyeliği tek veritabanı işleminde tanımlanır.
import { yonetici } from "../_shared/ortak.ts";
import { ic, webhookImzasiGecerli } from "../_shared/shopier.ts";
import { shopierSiparisiniIsle } from "../_shared/siparis.ts";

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

  try { await shopierSiparisiniIsle(db, siparisNo); }
  catch (e) { console.error("sipariş işlenemedi", siparisNo, e); return new Response("Hata", { status: 500 }); }
  return new Response("ok");
});
