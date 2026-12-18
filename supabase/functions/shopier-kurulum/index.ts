// Tek seferlik kurulum: Shopier'e "order.created" webhook'unu kaydeder ve imza anahtarını veritabanında saklar.
// Anahtar yalnızca bir kez verildiği için zaten kayıtlıysa hiçbir şey yapmaz. ?yenile=1 ile yeniden kaydeder.
import { gerekli, json, yonetici } from "../_shared/ortak.ts";
import { ic, shopier } from "../_shared/shopier.ts";

Deno.serve(async (req) => {
  const db = yonetici();
  const yenile = new URL(req.url).searchParams.get("yenile") === "1";
  const { data: var_ } = await db.from("gizli_ayarlar").select("anahtar").eq("anahtar", "shopier_webhook_token").maybeSingle();
  if (var_ && !yenile) return json({ durum: "zaten kayıtlı" });

  const adres = `${gerekli("SUPABASE_URL")}/functions/v1/shopier-webhook`;
  try {
    const liste = await shopier<unknown>("/webhooks");
    const kayitlar = (Array.isArray(liste) ? liste : (liste as { data?: unknown[] }).data ?? []) as Record<string, unknown>[];
    for (const w of kayitlar) {
      if (w.event === "order.created") await shopier(`/webhooks/${encodeURIComponent(String(w.id))}`, { method: "DELETE" });
    }
    const yeni = ic<{ token?: string; secret?: string }>(await shopier("/webhooks", { method: "POST", body: { event: "order.created", url: adres } }));
    const anahtar = yeni.token ?? yeni.secret;
    if (!anahtar) return json({ durum: "hata", mesaj: "Shopier imza anahtarı dönmedi", alanlar: Object.keys(yeni) }, 502);
    await db.from("gizli_ayarlar").upsert({ anahtar: "shopier_webhook_token", deger: anahtar });
    return json({ durum: "kaydedildi", adres, silinen_eski: kayitlar.filter((w) => w.event === "order.created").length });
  } catch (e) {
    console.error(e);
    return json({ durum: "hata", mesaj: String((e as Error).message) }, 502);
  }
});
