import Constants from "expo-constants";

const ek = (Constants.expoConfig?.extra ?? {}) as { paylasimAdresi?: string };

/** Yasal metinlerin yayınlanacağı site (docs klasöründeki metinler buraya konur). */
export const BELGE_ADRESI = "https://falcicadi.app";
export const DESTEK_EPOSTA = "destek@falcicadi.app";

/** Paylaşım sitesi (web/ klasörü). Fal linki: {adres}/f/{kod}, indirme sayfası: {adres}/?davet={kod} */
export const PAYLASIM_ADRESI = (ek.paylasimAdresi || "https://falcicadi.app").replace(/\/$/, "");
export const falLinki = (kod: string) => `${PAYLASIM_ADRESI}/f/${kod}`;
export const uygulamaLinki = (davetKodu?: string) => `${PAYLASIM_ADRESI}/${davetKodu ? `?davet=${davetKodu}` : ""}`;
