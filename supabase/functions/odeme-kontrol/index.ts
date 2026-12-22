// Uygulama ödeme ekranından dönünce siparişin durumunu sorar. Shopier bildirimi henüz gelmediyse
// Shopier'e doğrudan bakılır; ödeme oradaysa hemen tamamlanır.
import { cors, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";
import { shopierdeAra } from "../_shared/siparis.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const { siparis } = (await req.json().catch(() => ({}))) as { siparis?: string };
  if (!siparis) return hata("Sipariş numarası eksik");

  const db = yonetici();
  const oku = () => db.from("odemeler").select("siparis_no, durum, shopier_urun_id, olusturuldu").eq("siparis_no", siparis).eq("user_id", k.id).maybeSingle();
  const { data: p } = await oku();
  if (!p) return hata("Sipariş bulunamadı", 404);
  // Eski siparişler için Shopier'e sorulmaz (gereksiz istek); onlar bildirimle ya da destekle çözülür.
  const yeni = Date.now() - new Date(p.olusturuldu).getTime() < 24 * 3600_000;
  if ((p.durum !== "bekliyor" && p.durum !== "iptal") || !p.shopier_urun_id || !yeni) return json({ durum: p.durum });
  try { await shopierdeAra(db, p); }
  catch (e) { console.error("Shopier'de sipariş aranamadı", siparis, e); }
  const { data: son } = await oku();
  return json({ durum: son?.durum ?? p.durum });
});
