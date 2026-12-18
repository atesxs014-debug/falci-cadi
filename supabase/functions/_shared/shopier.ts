// Shopier REST API (yeni panel, Kişisel Erişim Anahtarı / PAT ile).
// Panelde: Hesap Yönetimi → Kişisel Erişim Anahtarı. Supabase secret adı: SHOPIER_PAT
import { esit, gerekli } from "./ortak.ts";

const TABAN = "https://api.shopier.com/v1";

export async function shopier<T = Record<string, unknown>>(yol: string, secenek: { method?: string; body?: unknown } = {}): Promise<T> {
  const yontem = secenek.method ?? "GET";
  const govdeVar = secenek.body !== undefined;
  const r = await fetch(TABAN + yol, {
    method: yontem,
    headers: {
      Authorization: `Bearer ${gerekli("SHOPIER_PAT")}`,
      Accept: "application/json",
      ...(govdeVar ? { "Content-Type": "application/json" } : {}),
    },
    body: govdeVar ? JSON.stringify(secenek.body) : undefined,
  });
  const metin = await r.text();
  if (!r.ok) throw new Error(`Shopier ${yontem} ${yol} → ${r.status}: ${metin.slice(0, 500)}`);
  return (metin ? JSON.parse(metin) : {}) as T;
}

/** Yanıt doğrudan nesne ya da { data: ... } içinde gelebilir. */
export function ic<T = Record<string, unknown>>(v: unknown): T {
  const o = v as Record<string, unknown>;
  return (o && typeof o.data === "object" && o.data !== null && !Array.isArray(o.data) ? o.data : o) as T;
}

function b64(bayt: Uint8Array): string {
  return btoa(String.fromCharCode(...bayt));
}

/** Shopier-Signature: ham gövdenin webhook anahtarıyla HMAC-SHA256'sı. Belgede biçim net olmadığı için hex/base64/base64url kabul edilir. */
export async function webhookImzasiGecerli(anahtar: string, govde: string, baslik: string | null): Promise<boolean> {
  if (!anahtar || !baslik) return false;
  const imza = baslik.trim().replace(/^(sha256|hmac-sha256)=/i, "");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(anahtar), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const ham = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(govde)));
  const hex = [...ham].map((b) => b.toString(16).padStart(2, "0")).join("");
  const base = b64(ham);
  const url = base.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return esit(imza.toLowerCase(), hex) || esit(imza, base) || esit(imza, url);
}
