// Uygulama ödüllü reklam bitince bunu çağırır. AdMob'un sunucu doğrulaması (reklam-dogrula) gecikir
// ya da hiç gelmezse (test reklamları, yeni birim) sayaç yine ilerlesin diye.
// Aynı reklam için iki yoldan gelen kayıt "n:<nonce>" işlem numarasıyla tekilleşir.
import { ayar, cors, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const govde = await req.json().catch(() => null) as { nonce?: string; platform?: string } | null;
  const platform = govde?.platform === "ios" ? "ios" : "android";
  const nonce = String(govde?.nonce ?? "");
  if (!/^[a-z0-9-]{12,64}$/i.test(nonce)) return hata("Geçersiz istek");

  const db = yonetici();
  const kural = await ayar<{ gereken_reklam: number; bekleme_saat?: number; istemci_onay?: boolean }>(db, "reklam");
  if (kural.istemci_onay === false) return json({ durum: "sunucu_dogrulamasi_bekleniyor" });
  // Google'ın doğrulaması çalıştığı halde doğrulanmayan bildirimleri biriken kullanıcıda uygulamanın sözü yetmez;
  // ödül reklam-dogrula'dan gelir. AdMob doğrulaması önce geldiyse reklam zaten sayılmıştır.
  const islem_no = `n:${nonce}`;
  const { data: guvenilir, error: eGuven } = await db.rpc("reklam_guvenilir", { uid: k.id, p_platform: platform });
  if (eGuven) console.error("reklam güveni", eGuven);
  if (guvenilir === false) {
    const { data: kayitli } = await db.from("reklam_izlemeleri").select("id").eq("islem_no", islem_no).eq("user_id", k.id).limit(1);
    if (!kayitli?.length) return json({ durum: "sunucu_dogrulamasi_bekleniyor" });
  }
  const platformYaz = () => db.from("reklam_izlemeleri").update({ platform }).eq("islem_no", islem_no).eq("user_id", k.id).is("platform", null);

  // "a-" ile başlayan nonce: Altın kazanmak için izlenen reklam.
  if (nonce.startsWith("a-")) {
    // AdMob doğrulaması önce geldiyse bu reklam zaten sayılmıştır.
    const { data: var_ } = await db.from("reklam_izlemeleri").select("id").eq("islem_no", islem_no).limit(1);
    if (var_?.length) {
      const { data: p } = await db.from("profiller").select("altin").eq("id", k.id).single();
      return json({ durum: "tamam", altin: p?.altin ?? 0 });
    }
    const { data: sonAltin } = await db.from("reklam_izlemeleri").select("olusturuldu")
      .eq("user_id", k.id).eq("amac", "altin").order("olusturuldu", { ascending: false }).limit(1);
    const sonA = sonAltin?.[0]?.olusturuldu ? new Date(sonAltin[0].olusturuldu).getTime() : 0;
    if (Date.now() - sonA < 15_000) return hata("Çok hızlı", 429);
    const { data: yeni, error } = await db.rpc("altin_reklam_odulu", { uid: k.id, islem: islem_no });
    if (error) { console.error(error); return hata("Kaydedilemedi", 500); }
    if (yeni === -1) return hata("Bugünlük reklam sınırına ulaştın, yarın yine gel ✨", 429);
    await platformYaz();
    const { data: p } = await db.from("profiller").select("altin").eq("id", k.id).single();
    return json({ durum: "tamam", altin: p?.altin ?? 0 });
  }

  // "s-" ile başlayan nonce: sohbet için izlenen reklam, doğrudan mesaj hakkı verir.
  if (nonce.startsWith("s-")) {
    const { data: sonSohbet } = await db.from("reklam_izlemeleri").select("olusturuldu")
      .eq("user_id", k.id).eq("amac", "sohbet").order("olusturuldu", { ascending: false }).limit(1);
    const sonZaman = sonSohbet?.[0]?.olusturuldu ? new Date(sonSohbet[0].olusturuldu).getTime() : 0;
    if (Date.now() - sonZaman < 15_000) return hata("Çok hızlı", 429);
    const { data: yeni, error } = await db.rpc("sohbet_reklam_odulu", { uid: k.id, islem: islem_no });
    if (error) { console.error(error); return hata("Kaydedilemedi", 500); }
    if (yeni === -1) return hata("Bugünlük reklam sınırına ulaştın, yarın yine gel ✨", 429);
    await platformYaz();
    const { data: p } = await db.from("profiller").select("mesaj_hakki").eq("id", k.id).single();
    return json({ durum: "tamam", mesaj_hakki: p?.mesaj_hakki ?? 0 });
  }

  // Yalnızca süresi dolmamış (bekleme_saat içinde izlenmiş) kullanılmamış fal reklamları sayılır.
  let bq = db.from("reklam_izlemeleri").select("olusturuldu").eq("user_id", k.id).eq("kullanildi", false).eq("amac", "fal");
  if ((kural.bekleme_saat ?? 8) > 0) bq = bq.gte("olusturuldu", new Date(Date.now() - (kural.bekleme_saat ?? 8) * 3600_000).toISOString());
  const { data: bekleyen } = await bq.order("olusturuldu", { ascending: false });
  if ((bekleyen?.length ?? 0) >= kural.gereken_reklam) return json({ durum: "tamam", izlenen: bekleyen!.length });
  // Bir ödüllü reklam en az ~15 sn sürer; daha sık gelen istekler sayılmaz.
  const son = bekleyen?.[0]?.olusturuldu ? new Date(bekleyen[0].olusturuldu).getTime() : 0;
  if (Date.now() - son < 15_000) return hata("Çok hızlı", 429);

  const { error } = await db.from("reklam_izlemeleri").insert({ user_id: k.id, islem_no, platform });
  if (error && error.code !== "23505") { console.error(error); return hata("Kaydedilemedi", 500); }
  return json({ durum: "tamam", izlenen: (bekleyen?.length ?? 0) + 1 });
});
