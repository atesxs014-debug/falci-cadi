// Fal yorumunu Cadı Falı'nın sesiyle seslendirir (ElevenLabs). Ses bir kez üretilir, sonra saklanır.
import { cors, gerekli, hata, json, kullanici, sirdasMi, yonetici } from "../_shared/ortak.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const { fal_id } = (await req.json().catch(() => ({}))) as { fal_id?: string };
  const db = yonetici();
  const { data: f } = await db.from("fallar").select("id, user_id, yorum, ses_yolu, durum, hazir_olma_zamani")
    .eq("id", fal_id ?? "").single();
  if (!f || f.user_id !== k.id) return hata("Fal bulunamadı", 404);
  if (f.durum !== "hazir" || new Date(f.hazir_olma_zamani) > new Date()) return hata("Falın henüz hazır değil", 409);

  let yol = f.ses_yolu as string | null;
  if (!yol) { // sesli yorum Sırdaş ayrıcalığı
    const { data: p } = await db.from("profiller").select("sirdas_bitis").eq("id", k.id).single();
    if (!p || !sirdasMi(p)) return hata("Sesli yorum Sırdaş üyelerine özel", 402);
  }
  if (!yol) {
    // ElevenLabs anahtarları girilmediyse anlaşılır bir mesaj ver (yoksa genel "sunucu hatası" görünürdü).
    if (!Deno.env.get("ELEVENLABS_API_KEY") || !Deno.env.get("ELEVENLABS_SES_ID")) {
      return hata("Cadı Falı'nın sesi çok yakında burada olacak ✨", 503);
    }
    const metin = String(f.yorum).replace(/^##\s*/gm, "").slice(0, 4500);
    const yanit = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${gerekli("ELEVENLABS_SES_ID")}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": gerekli("ELEVENLABS_API_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({ text: metin, model_id: Deno.env.get("ELEVENLABS_MODEL") ?? "eleven_multilingual_v2" }),
    });
    if (!yanit.ok) {
      console.error("ses üretilemedi", yanit.status, await yanit.text());
      return hata("Ses şu an hazırlanamadı", 502);
    }
    yol = `${k.id}/${f.id}.mp3`;
    await db.storage.from("sesler").upload(yol, await yanit.arrayBuffer(), { contentType: "audio/mpeg", upsert: true });
    await db.from("fallar").update({ ses_yolu: yol }).eq("id", f.id);
  }
  const { data: imzali } = await db.storage.from("sesler").createSignedUrl(yol, 3600);
  return json({ adres: imzali?.signedUrl });
});
