// Cadı Falı ile sohbet. Mesajlar satın alınan ya da reklamla kazanılan mesaj hakkından düşer
// (yönetim panelinden günlük ücretsiz mesaj da açılabilir). Sırdaş üyeler sınırsız.
// İstekte fal_id varsa cevap o fala göre verilir ("Sohbete Sor").
import { ayar, cors, giderKaydi, hata, json, kullanici, sirdasMi, yonetici } from "../_shared/ortak.ts";
import { sohbetYanit, type SohbetFali } from "../_shared/cadi.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const { mesaj, fal_id } = (await req.json().catch(() => ({}))) as { mesaj?: string; fal_id?: string };
  const metin = String(mesaj ?? "").trim().slice(0, 1000);
  if (!metin) return hata("Mesaj boş");

  const db = yonetici();
  const { data: p } = await db.from("profiller").select("*").eq("id", k.id).single();
  if (!p) return hata("Profil bulunamadı", 404);

  let fal: SohbetFali | null = null;
  if (fal_id && /^[0-9a-f-]{36}$/i.test(fal_id)) {
    const { data } = await db.from("fallar").select("tur, girdi, yorum, olusturuldu, durum")
      .eq("id", fal_id).eq("user_id", k.id).maybeSingle();
    if (data?.durum === "hazir") fal = data as SohbetFali;
  }

  const kural = await ayar<{ gunluk_ucretsiz_mesaj?: number; sirdas_gunluk_sinir?: number }>(db, "sohbet");
  const limit = kural.gunluk_ucretsiz_mesaj ?? 0;
  const { count } = await db.from("sohbet_mesajlari").select("id", { count: "exact", head: true })
    .eq("user_id", k.id).eq("rol", "user").gte("olusturuldu", new Date(Date.now() - 24 * 3600_000).toISOString());
  const kullanilan = count ?? 0;
  const sirdas = sirdasMi(p);
  let ucretsizKalan = Math.max(0, limit - kullanilan);
  let mesajHakki: number = p.mesaj_hakki ?? 0;

  if (sirdas) {
    if (kullanilan >= (kural.sirdas_gunluk_sinir ?? 200)) return hata("Cadı Falı bugün çok yoruldu, yarın yine konuşalım ✨", 429);
  } else if (ucretsizKalan > 0) {
    ucretsizKalan--;
  } else {
    const { data: kalan, error } = await db.rpc("mesaj_harca", { uid: k.id });
    if (error) { console.error(error); return hata("Bir şeyler ters gitti", 500); }
    if (kalan === null || kalan === undefined) return json({ hata: "Mesaj hakkın bitti", sinir: true }, 402);
    mesajHakki = kalan as number;
  }

  await db.from("sohbet_mesajlari").insert({ user_id: k.id, rol: "user", icerik: metin });
  const { data: gecmis } = await db.from("sohbet_mesajlari").select("rol, icerik")
    .eq("user_id", k.id).order("olusturuldu", { ascending: false }).limit(20);
  const sirali = (gecmis ?? []).reverse();
  while (sirali.length && sirali[0].rol !== "user") sirali.shift();

  let cevap: string;
  try {
    cevap = await sohbetYanit(sirali as { rol: "user" | "assistant"; icerik: string }[], p, fal, giderKaydi(db, k.id, "sohbet", false));
  } catch (e) {
    console.error("sohbet yanıtı alınamadı", e);
    // Cevap gelmediyse harcanan mesaj hakkını geri ver.
    if (!sirdas && mesajHakki !== (p.mesaj_hakki ?? 0)) await db.rpc("mesaj_iade", { uid: k.id });
    return hata("Kristal küre biraz bulandı, tekrar sorar mısın?", 502);
  }
  await db.from("sohbet_mesajlari").insert({ user_id: k.id, rol: "assistant", icerik: cevap });
  return json({ cevap, kalan: sirdas ? null : ucretsizKalan + mesajHakki, mesaj_hakki: mesajHakki });
});
