// Yönetim panelinden toplu bildirim (kampanya, duyuru) gönderir. Yalnızca yöneticiler kullanabilir.
// Ticari ileti sayıldığından yalnızca kampanya bildirimine onay verenlere gider (6563 sayılı Kanun).
import { cors, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const db = yonetici();
  const { data: y } = await db.from("yoneticiler").select("user_id").eq("user_id", k.id).maybeSingle();
  if (!y) return hata("Yetkin yok", 403);

  const { baslik, metin } = (await req.json().catch(() => ({}))) as { baslik?: string; metin?: string };
  if (!baslik || !metin) return hata("Başlık ve metin gerekli");
  const { data: kisiler } = await db.from("profiller").select("bildirim_token")
    .eq("bildirim_kampanya", true).eq("engelli", false).not("bildirim_token", "is", null);
  const tokenlar = (kisiler ?? []).map((k) => k.bildirim_token as string);

  let gonderilen = 0;
  for (let i = 0; i < tokenlar.length; i += 100) {
    const parca = tokenlar.slice(i, i + 100).map((to) => ({ to, title: baslik, body: `${metin}\n(Kapatmak için: Profil › Bildirimler)`, sound: "default" }));
    const r = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(parca),
    });
    if (r.ok) gonderilen += parca.length;
  }
  return json({ gonderilen });
});
