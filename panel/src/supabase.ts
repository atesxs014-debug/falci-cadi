import { createClient } from "@supabase/supabase-js";
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
export const tl = (n: number) => `${Number(n).toLocaleString("tr-TR")} ₺`;
export const tarih = (s: string) => new Date(s).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
export const TUR_AD: Record<string, string> = { kahve: "Kahve", tarot: "Tarot", ruya: "Rüya", el: "El", ask: "Aşk uyumu", yildizname: "Yıldızname" };
