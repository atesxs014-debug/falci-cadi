// Günün fısıltısı: her burç için günde bir kez üretilir ve herkes aynı metni görür.
import { cors, hata, json, yonetici } from "../_shared/ortak.ts";
import { gununFisiltisi } from "../_shared/cadi.ts";

const BURCLAR = ["Koç", "Boğa", "İkizler", "Yengeç", "Aslan", "Başak", "Terazi", "Akrep", "Yay", "Oğlak", "Kova", "Balık"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const burc = new URL(req.url).searchParams.get("burc") ?? "";
  if (!BURCLAR.includes(burc)) return hata("Geçersiz burç");
  const tarih = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const db = yonetici();
  const { data } = await db.from("gunluk_fisilti").select("metin").eq("tarih", tarih).eq("burc", burc).maybeSingle();
  if (data) return json({ metin: data.metin });
  const metin = await gununFisiltisi(burc, tarih);
  await db.from("gunluk_fisilti").upsert({ tarih, burc, metin });
  return json({ metin });
});
