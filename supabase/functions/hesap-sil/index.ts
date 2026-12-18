// Kullanıcının hesabını ve tüm verilerini (fotoğraflar, sesler, fallar) siler. KVKK ve mağaza kuralları gereği.
import { cors, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const k = await kullanici(req);
  if (!k) return hata("Giriş yapmalısın", 401);
  const db = yonetici();
  for (const kova of ["fotograflar", "sesler"]) {
    const { data: dosyalar } = await db.storage.from(kova).list(k.id, { limit: 1000 });
    if (dosyalar?.length) await db.storage.from(kova).remove(dosyalar.map((d) => `${k.id}/${d.name}`));
  }
  const { error } = await db.auth.admin.deleteUser(k.id); // profiller ve bağlı tablolar cascade ile silinir
  if (error) return hata("Hesap silinemedi", 500);
  return json({ silindi: true });
});
