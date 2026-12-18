// Cadı Falı ile sohbet. Günlük ücretsiz mesaj hakkı var, Sırdaş üyeler sınırsız.
import { ayar, cors, hata, json, kullanici, sirdasMi, yonetici } from "../_shared/ortak.ts";
import { sohbetYanit } from "../_shared/cadi.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const { mesaj } = (await req.json().catch(() => ({}))) as { mesaj?: string };
  const metin = String(mesaj ?? "").trim().slice(0, 1000);
  if (!metin) return hata("Mesaj boş");

  const db = yonetici();
  const { data: p } = await db.from("profiller").select("*").eq("id", k.id).single();
  if (!p) return hata("Profil bulunamadı", 404);

  const kural = await ayar<{ gunluk_ucretsiz_mesaj: number; sirdas_gunluk_sinir?: number }>(db, "sohbet");
  const limit = kural.gunluk_ucretsiz_mesaj;
  const { count } = await db.from("sohbet_mesajlari").select("id", { count: "exact", head: true })
    .eq("user_id", k.id).eq("rol", "user").gte("olusturuldu", new Date(Date.now() - 24 * 3600_000).toISOString());
  const kullanilan = count ?? 0;
  if (!sirdasMi(p) && kullanilan >= limit) {
    return json({ hata: "Bugünkü ücretsiz mesajların bitti", sinir: true }, 402);
  }
  if (sirdasMi(p) && kullanilan >= (kural.sirdas_gunluk_sinir ?? 200)) {
    return hata("Cadı Falı bugün çok yoruldu, yarın yine konuşalım ✨", 429);
  }

  await db.from("sohbet_mesajlari").insert({ user_id: k.id, rol: "user", icerik: metin });
  const { data: gecmis } = await db.from("sohbet_mesajlari").select("rol, icerik")
    .eq("user_id", k.id).order("olusturuldu", { ascending: false }).limit(20);
  const sirali = (gecmis ?? []).reverse();
  while (sirali.length && sirali[0].rol !== "user") sirali.shift();

  const cevap = await sohbetYanit(sirali as { rol: "user" | "assistant"; icerik: string }[], p);
  await db.from("sohbet_mesajlari").insert({ user_id: k.id, rol: "assistant", icerik: cevap });
  return json({ cevap, kalan: sirdasMi(p) ? null : Math.max(0, limit - kullanilan - 1) });
});
