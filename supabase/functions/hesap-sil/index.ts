// Kullanıcının hesabını ve tüm verilerini (fotoğraflar, sesler, fallar) siler. KVKK ve mağaza kuralları gereği.
// Gövdede { uid } gelirse: tam yetkili yönetici başka bir kullanıcının hesabını siler (yönetim paneli).
import { cors, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const db = yonetici();
  const { uid, sebep } = (await req.json().catch(() => ({}))) as { uid?: string; sebep?: string };

  let hedef = k.id;
  if (uid && uid !== k.id) {
    const { data: y } = await db.from("yoneticiler").select("rol").eq("user_id", k.id).maybeSingle();
    if (y?.rol !== "tam") return hata("Yetkin yok", 403);
    const { data: hedefYonetici } = await db.from("yoneticiler").select("user_id").eq("user_id", uid).maybeSingle();
    if (hedefYonetici) return hata("Önce yöneticilikten çıkar", 400);
    hedef = uid;
  }

  for (const kova of ["fotograflar", "sesler"]) {
    const { data: dosyalar } = await db.storage.from(kova).list(hedef, { limit: 1000 });
    if (dosyalar?.length) await db.storage.from(kova).remove(dosyalar.map((d) => `${hedef}/${d.name}`));
  }
  const { error } = await db.auth.admin.deleteUser(hedef); // profiller ve bağlı tablolar cascade ile silinir
  if (error) return hata("Hesap silinemedi", 500);
  if (hedef !== k.id) {
    await db.from("yonetici_islemleri").insert({ yonetici: k.id, islem: "hesap_sil", hedef, detay: { sebep: sebep ?? "" } });
  }
  return json({ silindi: true });
});
