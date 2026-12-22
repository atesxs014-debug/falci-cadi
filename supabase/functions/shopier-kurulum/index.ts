// Tek seferlik kurulum: Shopier'e "order.created" webhook'unu kaydeder ve imza anahtarını veritabanında saklar.
// Anahtar yalnızca bir kez verildiği için zaten kayıtlıysa hiçbir şey yapmaz. ?yenile=1 ile yeniden kaydeder.
// ?kontrol=1: bağlantıyı sınar (mağaza adı, kayıtlı bildirim, son siparişin alan adları; kişisel veri döndürmez).
// Yalnızca gizli_ayarlar.temizlik_anahtari ile çağrılabilir (x-temizlik-anahtari başlığı).
import { esit, gerekli, json, yonetici } from "../_shared/ortak.ts";
import { ic, magazaAdi, shopier } from "../_shared/shopier.ts";
import { siparisUrunleri } from "../_shared/siparis.ts";

Deno.serve(async (req) => {
  const db = yonetici();
  const { data: gizli } = await db.from("gizli_ayarlar").select("deger").eq("anahtar", "temizlik_anahtari").maybeSingle();
  if (!gizli?.deger || !esit(req.headers.get("x-temizlik-anahtari") ?? "", gizli.deger)) return json({ hata: "yetkisiz" }, 401);
  const sorgu = new URL(req.url).searchParams;
  const yenile = sorgu.get("yenile") === "1";
  if (sorgu.get("kontrol") === "1") {
    const dene = async (is: () => Promise<unknown>) => { try { return await is(); } catch (e) { return { hata: String((e as Error).message).slice(0, 300) }; } };
    const { data: son } = await db.from("odemeler").select("shopier_odeme_no, shopier_urun_id, olusturuldu").eq("durum", "odendi")
      .not("shopier_odeme_no", "is", null).order("odendi", { ascending: false }).limit(1).maybeSingle();
    return json({
      magaza: await dene(() => magazaAdi(db)),
      bildirimler: await dene(async () => {
        const l = await shopier<unknown>("/webhooks");
        return ((Array.isArray(l) ? l : (l as { data?: unknown[] }).data ?? []) as Record<string, unknown>[]).map((w) => ({ olay: w.event, adres: w.url }));
      }),
      son_siparis: son && await dene(async () => {
        const o = ic<Record<string, unknown>>(await shopier(`/orders/${encodeURIComponent(son.shopier_odeme_no)}`));
        const satir = Array.isArray(o.lineItems) ? o.lineItems[0] as Record<string, unknown> : null;
        return { alanlar: Object.keys(o), satir_alanlari: satir && Object.keys(satir), odeme_durumu: o.paymentStatus, urun_eslesti: siparisUrunleri(o).includes(String(son.shopier_urun_id)) };
      }),
      arama: son && await dene(async () => {
        const z = (ms: number) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");
        const t = new Date(son.olusturuldu).getTime();
        const y = await shopier<unknown>(`/orders?${new URLSearchParams({ productId: String(son.shopier_urun_id), dateStart: z(t - 3600_000), dateEnd: z(t + 24 * 3600_000) })}`);
        const l = (Array.isArray(y) ? y : (y as { data?: unknown[] }).data ?? []) as Record<string, unknown>[];
        return { adet: l.length, bulundu: l.some((o) => String(o.id) === String(son.shopier_odeme_no)) };
      }),
    });
  }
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
