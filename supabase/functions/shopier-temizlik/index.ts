// Ödenmeyen siparişlerin Shopier'deki tek kullanımlık ürünlerini siler, böylece mağazada ürün birikmez.
// pg_cron her 10 dakikada bir çağırır. Gizli anahtar gizli_ayarlar tablosundaki "temizlik_anahtari" ile eşleşmeli.
import { esit, json, yonetici } from "../_shared/ortak.ts";
import { shopier } from "../_shared/shopier.ts";
import { shopierdeAra } from "../_shared/siparis.ts";

const BEKLEME_DK = 30;

Deno.serve(async (req) => {
  const db = yonetici();
  const { data: k } = await db.from("gizli_ayarlar").select("deger").eq("anahtar", "temizlik_anahtari").maybeSingle();
  const gelen = req.headers.get("x-temizlik-anahtari") ?? "";
  if (!k?.deger || !esit(gelen, k.deger)) return new Response("yetkisiz", { status: 401 });

  const sinir = new Date(Date.now() - BEKLEME_DK * 60_000).toISOString();
  const { data: eskiler } = await db.from("odemeler").select("siparis_no, shopier_urun_id, olusturuldu")
    .eq("durum", "bekliyor").not("shopier_urun_id", "is", null).lt("olusturuldu", sinir).limit(50);
  let silinen = 0;
  for (const e of eskiler ?? []) {
    // Bildirimi kaybolmuş bir ödeme olabilir: silmeden önce Shopier'e son kez sor.
    const odendi = await shopierdeAra(db, e).catch((h) => { console.warn("sipariş aranamadı", e.siparis_no, String(h)); return false; });
    if (odendi) continue;
    try {
      await shopier(`/products/${encodeURIComponent(e.shopier_urun_id!)}`, { method: "DELETE" });
      silinen++;
    } catch (h) {
      // 404: ürün zaten yok (elle silinmiş). Diğer hatalarda bir sonraki turda tekrar denenir.
      if (!String(h).includes("→ 404")) { console.warn("ürün silinemedi", e.siparis_no, String(h)); continue; }
    }
    await db.from("odemeler").update({ durum: "iptal" }).eq("siparis_no", e.siparis_no).eq("durum", "bekliyor");
  }
  return json({ bakilan: eskiler?.length ?? 0, silinen });
});
