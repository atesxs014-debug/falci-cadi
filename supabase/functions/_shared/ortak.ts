import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function json(veri: unknown, status = 200): Response {
  return new Response(JSON.stringify(veri), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
}

export function hata(mesaj: string, status = 400): Response {
  return json({ hata: mesaj }, status);
}

export function gerekli(ad: string): string {
  const v = Deno.env.get(ad);
  if (!v) throw new Error(`${ad} ortam değişkeni eksik`);
  return v;
}

/** Servis anahtarıyla (RLS'yi aşan) sunucu istemcisi. Yalnızca edge function içinde kullanılır. */
export function yonetici(): SupabaseClient {
  return createClient(gerekli("SUPABASE_URL"), gerekli("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
}

/** İsteği yapan kullanıcıyı Authorization başlığından doğrular. */
export async function kullanici(req: Request): Promise<{ id: string } | null> {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data, error } = await yonetici().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}

export async function ayar<T = Record<string, unknown>>(db: SupabaseClient, anahtar: string): Promise<T> {
  const { data, error } = await db.from("ayarlar").select("deger").eq("anahtar", anahtar).single();
  if (error) throw error;
  return data.deger as T;
}

/** Yapay zekâ çağrısının giderini kaydeder (panel › Reklam ve Davet). Kayıt hatası kullanıcıyı etkilemez. */
export function giderKaydi(db: SupabaseClient, user_id: string, kaynak: "reklam" | "hak" | "sirdas" | "sohbet", kaliteli: boolean) {
  return async (g: { model: string; girdi_token: number; cikti_token: number; usd: number }) => {
    const { error } = await db.from("yapay_zeka_giderleri").insert({ user_id, kaynak, kaliteli, ...g });
    if (error) console.error("gider kaydı", error);
  };
}

export function sirdasMi(p: { sirdas_bitis: string | null }): boolean {
  return !!p.sirdas_bitis && new Date(p.sirdas_bitis) > new Date();
}

export async function hmacBase64(anahtar: string, veri: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(anahtar), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const imza = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(veri));
  return btoa(String.fromCharCode(...new Uint8Array(imza)));
}

/** Zamanlamaya dayalı saldırılara karşı sabit süreli karşılaştırma. */
export function esit(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let fark = 0;
  for (let i = 0; i < a.length; i++) fark |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return fark === 0;
}
