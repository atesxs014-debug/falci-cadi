import Constants from "expo-constants";

const ek = (Constants.expoConfig?.extra ?? {}) as { paylasimAdresi?: string };

/** Paylaşım sitesi (web/ klasörü). Fal linki: {adres}/{kod} (eski {adres}/f/{kod} de çalışır), indirme sayfası: {adres}/?davet={kod} */
export const PAYLASIM_ADRESI = (ek.paylasimAdresi || "https://falcicadi.app").replace(/\/$/, "");
/** Yasal metinler (yasal/*.md → web/*.html): {adres}/gizlilik, /kosullar, /kvkk, /acik-riza, /mesafeli-satis */
export const BELGE_ADRESI = PAYLASIM_ADRESI;
export const DESTEK_EPOSTA = "destek@falcicadi.app";
export const falLinki = (kod: string) => `${PAYLASIM_ADRESI}/${kod}`;
export const uygulamaLinki = (davetKodu?: string) => `${PAYLASIM_ADRESI}/${davetKodu ? `?davet=${davetKodu}` : ""}`;
