// Yeni fal isteği: ödemeyi (fal hakkı / reklam / sırdaş bedava hakkı) düşer, falı kaydeder,
// yorumu arka planda üretir. Yorum, hazir_olma_zamani gelince uygulamada görünür.
import { ayar, cors, giderKaydi, hata, json, kullanici, sirdasMi, yonetici } from "../_shared/ortak.ts";
import { falYorumla } from "../_shared/cadi.ts";
import { TAROT_KARTLARI } from "../_shared/tarot.ts";

const TURLER = ["kahve", "tarot", "ruya", "el", "ask", "yildizname"] as const;
type Tur = typeof TURLER[number];
const FOTOLU: Tur[] = ["kahve", "el"];

function rastgele(n: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] % n;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);

  const govde = await req.json().catch(() => null) as
    | { tur: Tur; girdi?: Record<string, unknown>; fotograflar?: string[]; odeme: "hak" | "reklam" | "sirdas" }
    | null;
  if (!govde || !TURLER.includes(govde.tur)) return hata("Geçersiz fal türü");
  const girdi = { ...(govde.girdi ?? {}) };
  if (JSON.stringify(girdi).length > 4000) return hata("Yazdıkların çok uzun, biraz kısaltır mısın?");
  const fotograflar = (govde.fotograflar ?? []).slice(0, 4);
  if (fotograflar.some((y) => !y.startsWith(`${k.id}/`))) return hata("Geçersiz fotoğraf");
  if (FOTOLU.includes(govde.tur) && fotograflar.length === 0) return hata("Fotoğraf yüklemelisin");
  if (govde.tur === "ruya" && String(girdi.ruya ?? "").trim().length < 15) return hata("Rüyanı biraz daha anlat");

  const db = yonetici();
  const { data: p, error } = await db.from("profiller").select("*").eq("id", k.id).single();
  if (error || !p) return hata("Profil bulunamadı", 404);
  if (!p.yas_onay) return hata("Önce 18 yaş ve KVKK onayını vermelisin", 403);

  // ---- Ödeme ----
  let kullanilanReklamlar: number[] = [];
  if (govde.odeme === "hak") {
    const { data: kalan } = await db.rpc("hak_ekle", { uid: k.id, adet: -1 });
    if (kalan === null) return hata("Fal hakkın kalmadı", 402);
  } else if (govde.odeme === "reklam") {
    const kural = await ayar<{ gereken_reklam: number; bekleme_saat: number }>(db, "reklam");
    const sinir = new Date(Date.now() - kural.bekleme_saat * 3600_000).toISOString();
    // Kullanılmayan reklamlar bekleme süresi kadar geçerli; sonra sayaç sıfırlanır.
    let rq = db.from("reklam_izlemeleri").select("id").eq("user_id", k.id).eq("kullanildi", false).eq("amac", "fal");
    if (kural.bekleme_saat > 0) rq = rq.gte("olusturuldu", sinir);
    const { data: reklamlar } = await rq.order("olusturuldu").limit(kural.gereken_reklam);
    if (!reklamlar || reklamlar.length < kural.gereken_reklam) return hata("Önce reklamları izlemelisin", 402);
    // Bekleme süresini koşullu güncelleyerek "kilitle": aynı anda gelen iki istekten yalnızca biri geçer.
    const { data: kilit } = await db.from("profiller").update({ son_reklam_fali: new Date().toISOString() })
      .eq("id", k.id).or(`son_reklam_fali.is.null,son_reklam_fali.lt.${sinir}`).select("id");
    if (!kilit?.length) return hata("Reklamla ücretsiz fal hakkın henüz yenilenmedi", 429);
    const { data: isaretlenen } = await db.from("reklam_izlemeleri").update({ kullanildi: true })
      .in("id", reklamlar.map((r) => r.id)).eq("kullanildi", false).select("id");
    if ((isaretlenen?.length ?? 0) < kural.gereken_reklam) {
      await db.from("profiller").update({ son_reklam_fali: p.son_reklam_fali }).eq("id", k.id);
      if (isaretlenen?.length) await db.from("reklam_izlemeleri").update({ kullanildi: false }).in("id", isaretlenen.map((r) => r.id));
      return hata("Tekrar dene", 409);
    }
    kullanilanReklamlar = isaretlenen!.map((r) => r.id);
  } else if (govde.odeme === "sirdas") {
    if (!sirdasMi(p)) return hata("Sırdaş üyeliğin yok", 402);
    const sinir = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
    const { data: kilit } = await db.from("profiller").update({ sirdas_son_bedava: new Date().toISOString() })
      .eq("id", k.id).or(`sirdas_son_bedava.is.null,sirdas_son_bedava.lt.${sinir}`).select("id");
    if (!kilit?.length) return hata("Bu haftaki bedava falını kullandın", 429);
  } else {
    return hata("Geçersiz ödeme türü");
  }

  // Hata olursa ödenen şeyi geri verir: hak ise hakkı, reklam ise izlenen reklamları ve bekleme süresini, sırdaş ise haftalık hakkı.
  const iadeEt = async () => {
    if (govde.odeme === "hak") await db.rpc("hak_ekle", { uid: k.id, adet: 1 });
    else if (govde.odeme === "reklam") {
      await db.from("profiller").update({ son_reklam_fali: p.son_reklam_fali }).eq("id", k.id);
      // Süreleri de tazelenir; yoksa 8 saati dolmak üzere olan reklamlar geri verilir verilmez silinirdi.
      await db.from("reklam_izlemeleri").update({ kullanildi: false, olusturuldu: new Date().toISOString() }).in("id", kullanilanReklamlar);
    } else await db.from("profiller").update({ sirdas_son_bedava: p.sirdas_son_bedava }).eq("id", k.id);
  };

  // ---- Tarot kartlarını sunucu çeker (hile yapılamasın diye) ----
  if (govde.tur === "tarot") {
    const deste = [...TAROT_KARTLARI];
    const kartlar = ["Geçmiş", "Şimdi", "Gelecek"].map((konum) => {
      const k = deste.splice(rastgele(deste.length), 1)[0];
      const ters = rastgele(4) === 0;
      return { konum, kart: k.ad, id: k.id, ters, anlam: ters ? k.ters : k.duz };
    });
    girdi.kartlar = kartlar;
  }

  // ---- Bekleme süresi (fotoğraflı fallarda Cadı Falı "bakıyor") ----
  const bekleme = await ayar<{ min_dk: number; max_dk: number; sirdas_dk: number }>(db, "bekleme");
  let dk = 0;
  if (FOTOLU.includes(govde.tur)) {
    dk = sirdasMi(p) ? bekleme.sirdas_dk : bekleme.min_dk + Math.random() * (bekleme.max_dk - bekleme.min_dk);
  }
  const hazir = new Date(Date.now() + dk * 60_000).toISOString();

  const { data: fal, error: e2 } = await db.from("fallar").insert({
    user_id: k.id, tur: govde.tur, girdi, fotograflar, odeme_turu: govde.odeme, hazir_olma_zamani: hazir,
  }).select("id, hazir_olma_zamani, girdi").single();
  if (e2 || !fal) {
    await iadeEt();
    return hata("Fal kaydedilemedi", 500);
  }

  // ---- Davet ödülü: davet edilen kişinin ilk falı → ikisine de Altın (davet_odulu_ver bir kez verir) ----
  if (p.davet_eden && !p.davet_odulu_verildi) {
    const { error: eDavet } = await db.rpc("davet_odulu_ver", { uid: k.id });
    if (eDavet) console.error("davet ödülü", eDavet);
  }

  // ---- Yorumu arka planda üret ----
  const uret = async () => {
    try {
      const resimler = [];
      for (const yol of fotograflar) {
        const { data: dosya } = await db.storage.from("fotograflar").download(yol);
        if (!dosya) continue;
        const bayt = new Uint8Array(await dosya.arrayBuffer());
        let ikili = "";
        for (let i = 0; i < bayt.length; i += 0x8000) ikili += String.fromCharCode(...bayt.subarray(i, i + 0x8000));
        const tip = dosya.type === "image/png" ? "image/png" : dosya.type === "image/webp" ? "image/webp" : "image/jpeg";
        resimler.push({ media_type: tip as "image/jpeg" | "image/png" | "image/webp", data: btoa(ikili) });
      }
      // Reklamlı fal hep ucuz modelle; hak ve Sırdaş falı, kullanıcının ödediği para karşılıyorsa kaliteli modelle yazılır.
      let kaliteli = false;
      if (govde.odeme !== "reklam") {
        const { data, error: eKalite } = await db.rpc("fal_kaliteli_mi", { uid: k.id });
        if (eKalite) console.error("fal kalitesi", eKalite);
        kaliteli = data === true;
      }
      const sonuc = await falYorumla(govde.tur, girdi, p, resimler, kaliteli, giderKaydi(db, k.id, govde.odeme, kaliteli));
      await db.from("fallar").update({
        durum: "hazir", yorum: sonuc.yorum, ozet: sonuc.ozet, puanlar: sonuc.puanlar, semboller: sonuc.semboller,
      }).eq("id", fal.id);
    } catch (err) {
      console.error("fal üretilemedi", fal.id, err);
      await db.from("fallar").update({ durum: "hata" }).eq("id", fal.id);
      await iadeEt();
    }
  };
  EdgeRuntime.waitUntil(uret());

  return json({ id: fal.id, hazir_olma_zamani: fal.hazir_olma_zamani, girdi: fal.girdi });
});
