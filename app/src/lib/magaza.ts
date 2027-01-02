import { router } from "expo-router";
import { Alert } from "react-native";
import { KARTLA_ALTIN } from "./sabit";
import { supabase } from "./supabase";

export type MagazaSonuc = { basarili: boolean; yetersiz?: boolean; /** Sırdaş: kartla yüklenen Altın yetmiyor */ kart_gerek?: boolean; kart_altin?: number; mesaj: string; altin?: number; bedel?: number };

/** Altınla mağazadan ürün alır (fal, mesaj, Sırdaş). Altın yetmezse yükleme ekranını önerir. */
export async function magazaAl(urun: string, yenile: () => Promise<void>): Promise<boolean> {
  const { data, error } = await supabase.rpc("magaza_al", { p_urun: urun });
  const r = data as MagazaSonuc | null;
  if (error || !r) { Alert.alert("Mağaza", "Şu an satın alınamadı, tekrar dener misin?"); return false; }
  await yenile();
  if (r.basarili) return true;
  if (r.kart_gerek && KARTLA_ALTIN) {
    Alert.alert("Kartla yüklenen Altın gerekli", `Sırdaş üyeliği yalnızca kartla yüklenen Altınla alınır. ${r.bedel} Altın gerekiyor, sende kartla yüklenmiş ${r.kart_altin ?? 0} Altın var.`, [
      { text: "Vazgeç", style: "cancel" },
      { text: "Altın Yükle", onPress: () => router.push("/magaza?bolum=yukle") },
    ]);
  } else if (r.yetersiz) {
    Alert.alert("Altının yetmiyor", `Bunun için ${r.bedel} Altın gerekiyor, sende ${r.altin ?? 0} var.`, [
      { text: "Vazgeç", style: "cancel" },
      KARTLA_ALTIN ? { text: "Altın Yükle", onPress: () => router.push("/magaza?bolum=yukle") } : { text: "Altın Kazan", onPress: () => router.push("/kazan") },
    ]);
  } else Alert.alert("Mağaza", r.mesaj);
  return false;
}

/** Tutarı Türkçe biçimde yazar: 1.000 ₺, 12,50 ₺. */
export const tl = (n?: number | string | null) => {
  const s = Number(n ?? 0);
  return `${s.toLocaleString("tr-TR", { minimumFractionDigits: Number.isInteger(s) ? 0 : 2, maximumFractionDigits: 2 })} ₺`;
};

/** Altın sayısını Türkçe biçimde yazar. */
export const altinYaz = (n?: number | null) => `${(n ?? 0).toLocaleString("tr-TR")} Altın`;
