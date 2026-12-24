import Constants from "expo-constants";

const ek = (Constants.expoConfig?.extra ?? {}) as { paylasimAdresi?: string; playSurumu?: boolean };

/** Kartla Altın satışı. Google Play derlemesinde (app.config.js, PLAY_SURUMU=1) kapalıdır; Altın yalnızca kazanılır. */
export const KARTLA_ALTIN = !ek.playSurumu;

/** Paylaşım sitesi (web/ klasörü). Fal linki: {adres}/{kod} (eski {adres}/f/{kod} de çalışır), davetli indirme sayfası: {adres}/{davet kodu} (eski {adres}/?davet={kod} de çalışır) */
export const PAYLASIM_ADRESI = (ek.paylasimAdresi || "https://falcicadi.app").replace(/\/$/, "");
/** Yasal metinler (yasal/*.md → web/*.html): {adres}/gizlilik, /kosullar, /kvkk, /acik-riza, /mesafeli-satis */
export const BELGE_ADRESI = PAYLASIM_ADRESI;
export const DESTEK_EPOSTA = "aydinstudio46@gmail.com";
export const falLinki = (kod: string) => `${PAYLASIM_ADRESI}/${kod}`;
export const uygulamaLinki = (davetKodu?: string) => `${PAYLASIM_ADRESI}/${davetKodu ?? ""}`;
/** Mesaj içinde daha kısa görünsün diye "https://" kısmını atar. */
export const kisaLink = (link: string) => link.replace(/^https?:\/\//, "").replace(/\/$/, "");
/** Ön bilgilendirme formu ve mesafeli satış sözleşmesinin sürümü; ödemede onayla birlikte siparişe kaydedilir. Metin değişince güncelle. */
export const SOZLESME_SURUMU = "2026-12-20";
