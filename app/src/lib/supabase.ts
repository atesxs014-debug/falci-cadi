import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import Constants from "expo-constants";
import { AppState } from "react-native";

const ek = (Constants.expoConfig?.extra ?? {}) as { supabaseUrl: string; supabaseAnonKey: string };

export const supabase = createClient(ek.supabaseUrl, ek.supabaseAnonKey, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: "pkce" },
});

AppState.addEventListener("change", (durum) => {
  if (durum === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

export type Profil = {
  id: string;
  ad: string | null;
  dogum_tarihi: string | null;
  dogum_saati: string | null;
  dogum_yeri: string | null;
  cinsiyet: string | null;
  iliski: string | null;
  gunes_burcu: string | null;
  yukselen: string | null;
  ay_burcu: string | null;
  fal_hakki: number;
  mesaj_hakki: number;
  altin: number;
  /** Bakiyenin kartla yüklenen kısmı; Sırdaş yalnızca bununla alınır. */
  altin_kart?: number;
  sirdas_bitis: string | null;
  sirdas_son_bedava: string | null;
  davet_kodu: string;
  davet_eden: string | null;
  seri_gun: number;
  son_reklam_fali: string | null;
  /** Günün fısıltısı (her sabah 09:00) */
  bildirim_izni: boolean;
  /** "Falın hazır" bildirimi */
  bildirim_fal: boolean;
  /** Kampanya ve duyurular (ticari ileti onayı) */
  bildirim_kampanya: boolean;
  kampanya_onay_at?: string | null;
  bildirim_token?: string | null;
  /** Kişiselleştirilmiş reklam için ayrı, isteğe bağlı izin (yoksa kişiselleştirilmemiş reklam) */
  kisisel_reklam_izni?: boolean;
  yas_onay: boolean;
  kvkk_onay_at: string | null;
};

export type FalTuru = "kahve" | "tarot" | "ruya" | "el" | "ask" | "yildizname";

export type Fal = {
  id: string;
  tur: FalTuru;
  girdi: Record<string, any>;
  durum: "hazirlaniyor" | "hazir" | "hata";
  yorum: string | null;
  ozet: string | null;
  puanlar: { ask: number; kariyer: number; saglik: number; kismet: number } | null;
  semboller: string[] | null;
  hazir_olma_zamani: string;
  cikti: boolean | null;
  olusturuldu: string;
};

export type Urun = { ad: string; fiyat: number; fal?: number; gun?: number; mesaj?: number; altin?: number };

/** Cadı Mağazası'nda kargoyla gönderilen ürün (tütsü, tarot destesi, taş…). Fiyat ₺, kargo dahil.
 *  kategori / eski_fiyat / gorseller 20261223000000_cadi_magazasi migration'ı ile gelir; yoksa boş kalır. */
export type MistikUrun = { id: number; ad: string; aciklama: string | null; fiyat: number; gorsel: string | null; stok: number | null; sira: number;
  kategori?: string | null; eski_fiyat?: number | null; gorseller?: string[] | null; olusturuldu?: string };

/** Üstü çizili eski fiyata göre indirim yüzdesi (yoksa 0). */
export const indirimYuzde = (m: Pick<MistikUrun, "fiyat" | "eski_fiyat">) =>
  m.eski_fiyat && Number(m.eski_fiyat) > Number(m.fiyat) ? Math.round((1 - Number(m.fiyat) / Number(m.eski_fiyat)) * 100) : 0;

/** Ürün fiyatından Altınla düşülebilecek en fazla tutar (1 Altın = 1 ₺). */
export const enCokAltin = (fiyat: number, yuzde = 20) => Math.max(0, Math.min(Math.floor((Number(fiyat) * yuzde) / 100), Math.floor(Number(fiyat)) - 1));

export const sirdasMi = (p?: Profil | null) => !!p?.sirdas_bitis && new Date(p.sirdas_bitis) > new Date();

/** Edge function çağrısı; hata durumunda Türkçe mesajla Error fırlatır. */
export async function fonksiyon<T>(ad: string, govde?: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke(ad, { body: govde as Record<string, unknown> });
  if (error) {
    let mesaj = "Bir şeyler ters gitti, tekrar dener misin?";
    try {
      const ic = await (error as { context?: Response }).context?.json();
      if (ic?.hata) mesaj = ic.hata;
    } catch {}
    throw new Error(mesaj);
  }
  return data as T;
}
