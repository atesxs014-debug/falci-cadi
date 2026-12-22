// Shopier siparişini bizim bekleyen ödememizle eşleştirip tamamlar.
// shopier-webhook (anlık bildirim), odeme-kontrol (uygulama sorar) ve shopier-temizlik (son kontrol) ortak kullanır.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { ic, shopier } from "./shopier.ts";

type Nesne = Record<string, unknown>;
const SERBEST_ALAN = /ship|address|adres|buyer|customer|billing|alici|teslim|phone|telefon|email|note|not|name|message|mesaj/i;

/** Shopier siparişinden alıcı ve teslimat bilgisini ayıklar (alan adları belgeden doğrulanmadı, geniş tutuldu). */
function teslimatBilgisi(o: Nesne): Nesne {
  const sonuc: Nesne = {};
  for (const [a, v] of Object.entries(o)) {
    if (/ship|address|adres|buyer|customer|billing|alici|teslim|phone|telefon|email|note|not/i.test(a)) sonuc[a] = v;
  }
  return sonuc;
}

/** Siparişteki ürün numaraları. Alıcının kendisinin yazabildiği not/adres alanları asla eşleşmede kullanılmaz (başka siparişin numarasını yazıp onu da açtıramasın). */
export function siparisUrunleri(o: Nesne): string[] {
  const kume = new Set<string>();
  if (Array.isArray(o.lineItems)) {
    for (const s of o.lineItems as Nesne[]) if (s?.productId !== undefined && s.productId !== null && s.productId !== "") kume.add(String(s.productId));
    if (kume.size) return [...kume];
  }
  // Satır biçimi beklenenden farklıysa: serbest metin olabilecek alanlar dışındaki değerlere bak.
  const gez = (v: unknown): void => {
    if (typeof v === "string" || typeof v === "number") { if (/^\d{4,20}$/.test(String(v))) kume.add(String(v)); }
    else if (Array.isArray(v)) v.forEach(gez);
    else if (v && typeof v === "object") for (const [a, x] of Object.entries(v)) if (!SERBEST_ALAN.test(a)) gez(x);
  };
  gez(o);
  return [...kume];
}

/** Shopier siparişini okur, içindeki ürünle eşleşen ödemeleri tamamlar. Tamamlanan sipariş numaralarını döner. Tekrar çağrılması zararsızdır. */
export async function shopierSiparisiniIsle(db: SupabaseClient, shopierNo: string): Promise<string[]> {
  // Bildirimin gövdesine değil, Shopier'in kendi kaydına güven.
  const o = ic<Nesne>(await shopier(`/orders/${encodeURIComponent(shopierNo)}`));
  if (o.paymentStatus === "unpaid") { console.warn("Shopier siparişi henüz ödenmemiş", shopierNo); return []; }
  const urunNolar = siparisUrunleri(o);
  if (!urunNolar.length) { console.error("Shopier siparişinde ürün satırı yok", shopierNo, "alanlar:", Object.keys(o).join(",")); return []; }

  const { data: odemeler, error: okuma } = await db.from("odemeler").select("siparis_no, shopier_urun_id, mistik_urun_id")
    .in("shopier_urun_id", urunNolar).in("durum", ["bekliyor", "iptal"]);
  if (okuma) throw okuma;
  const biten: string[] = [];
  for (const p of odemeler ?? []) {
    const { data: yeni, error } = await db.rpc("odeme_tamamla", { siparis: p.siparis_no, odeme_no: shopierNo });
    if (error) throw error;
    if (yeni === false) continue; // aynı anda başka bir kontrol tamamlamış
    console.log("ödeme tamamlandı", p.siparis_no);
    biten.push(p.siparis_no);
    if (p.mistik_urun_id) {
      // Fiziksel ürün: kargo için alıcı bilgisini sakla (panelde Siparişler sayfasında görünür).
      const t = teslimatBilgisi(o);
      console.log("teslimat alanları", p.siparis_no, Object.keys(t).join(","));
      await db.from("odemeler").update({ teslimat: t }).eq("siparis_no", p.siparis_no);
    }
    // Tek kullanımlık ürünü kaldır (hata önemli değil)
    await shopier(`/products/${encodeURIComponent(p.shopier_urun_id)}`, { method: "DELETE" }).catch(() => {});
  }
  return biten;
}

/** Bildirim gecikir ya da kaybolursa: bu ürün için Shopier'de ödenmiş sipariş var mı diye bakar, varsa ödemeyi tamamlar. */
export async function shopierdeAra(db: SupabaseClient, p: { shopier_urun_id: string; olusturuldu: string }): Promise<boolean> {
  const zaman = (ms: number) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");
  const sorgu = new URLSearchParams({
    productId: p.shopier_urun_id,
    dateStart: zaman(new Date(p.olusturuldu).getTime() - 3600_000),
    dateEnd: zaman(Date.now() + 3600_000),
  });
  const yanit = await shopier<unknown>(`/orders?${sorgu}`);
  const liste = (Array.isArray(yanit) ? yanit : (yanit as { data?: unknown }).data ?? []) as Nesne[];
  let bitti = false;
  for (const o of Array.isArray(liste) ? liste : []) {
    if (o.id === undefined || o.paymentStatus !== "paid" || !siparisUrunleri(o).includes(p.shopier_urun_id)) continue;
    if ((await shopierSiparisiniIsle(db, String(o.id))).length) bitti = true;
  }
  return bitti;
}
