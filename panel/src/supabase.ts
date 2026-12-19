import { createClient } from "@supabase/supabase-js";
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

export const tl = (n: number | string | null | undefined) =>
  `${Number(n ?? 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺`;
export const sayi = (n: number | string | null | undefined) => Number(n ?? 0).toLocaleString("tr-TR");
export const tarih = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" }) : "—";
export const gunAy = (s: string) => new Date(s).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
export const once = (s: string | null | undefined) => {
  if (!s) return "hiç";
  const dk = (Date.now() - new Date(s).getTime()) / 60000;
  if (dk < 1) return "az önce";
  if (dk < 60) return `${Math.round(dk)} dk önce`;
  if (dk < 1440) return `${Math.round(dk / 60)} sa önce`;
  return `${Math.round(dk / 1440)} gün önce`;
};

export const TUR_AD: Record<string, string> = {
  kahve: "Kahve", tarot: "Tarot", ruya: "Rüya", el: "El", ask: "Aşk uyumu", yildizname: "Yıldızname",
};
export const ODEME_TURU_AD: Record<string, string> = { hak: "Fal hakkı", reklam: "Reklam", sirdas: "Sırdaş" };
export const DURUM_AD: Record<string, string> = {
  odendi: "Ödendi", bekliyor: "Bekliyor", basarisiz: "Başarısız", iptal: "İptal",
  hazir: "Hazır", hazirlaniyor: "Hazırlanıyor", hata: "Hata",
  acik: "Açık", yanitlandi: "Yanıtlandı", kapandi: "Kapandı",
};

/** RPC çağırır; hata olursa Türkçe mesajla fırlatır. */
export async function rpc<T>(ad: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(ad, args);
  if (error) throw new Error(hataMetni(error.message));
  return data as T;
}

export function hataMetni(m: string) {
  const s: Record<string, string> = {
    yetkisiz: "Bu işlem için yetkin yok.",
    "hak eksiye dusemez": "Fal hakkı sıfırın altına düşemez.",
    "bu fal zaten iade edildi": "Bu fal için hak zaten iade edilmiş.",
    "bu e-postayla kayitli hesap yok": "Bu e-postayla kayıtlı hesap bulunamadı. Kişi önce uygulamada hesap açmalı.",
    "kendini cikaramazsin": "Kendini yöneticilikten çıkaramazsın.",
    "gecersiz adet": "Geçersiz adet.",
  };
  for (const k of Object.keys(s)) if (m.includes(k)) return s[k];
  if (m.includes("Could not find the function")) return "Veritabanı güncellemesi henüz uygulanmamış.";
  return m;
}

/** Satırları CSV (Excel uyumlu, ; ayraçlı) olarak indirir. */
export function csvIndir(ad: string, satirlar: Record<string, unknown>[]) {
  if (!satirlar.length) return;
  const basliklar = Object.keys(satirlar[0]);
  const kacis = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const metin = [basliklar.join(";"), ...satirlar.map((r) => basliklar.map((b) => kacis(r[b])).join(";"))].join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + metin], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = ad; a.click();
  URL.revokeObjectURL(url);
}

/** Basit adres tabanlı gezinme: #sayfa/parametre */
export function git(yol: string) { location.hash = yol; }
