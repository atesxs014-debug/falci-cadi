import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import { falHazirBildirimi } from "./bildirim";
import { useOturum } from "./oturum";
import { fonksiyon, supabase, type FalTuru } from "./supabase";

export type OdemeTuru = "hak" | "reklam" | "sirdas";

export function useFalGonder() {
  const { yenile } = useOturum();
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const gonder = useCallback(async (tur: FalTuru, girdi: Record<string, unknown>, fotograflar: string[], odeme: OdemeTuru) => {
    setGonderiliyor(true);
    try {
      const f = await fonksiyon<{ id: string; hazir_olma_zamani: string }>("fal-olustur", { tur, girdi, fotograflar, odeme });
      await falHazirBildirimi(f.id, f.hazir_olma_zamani, tur);
      await yenile();
      router.replace(`/fal/${f.id}`);
      return f;
    } catch (e) {
      Alert.alert("Cadı Falı", (e as Error).message);
      return null;
    } finally {
      setGonderiliyor(false);
    }
  }, [yenile]);
  return { gonder, gonderiliyor };
}

/** Reklamla ücretsiz fal durumu: kaç doğrulanmış reklam var, bekleme süresi doldu mu. */
export function useReklamDurumu() {
  const { profil, ayarlar } = useOturum();
  const [izlenen, setIzlenen] = useState(0);
  const gereken = ayarlar?.reklam.gereken_reklam ?? 3;
  const beklemeSaat = ayarlar?.reklam.bekleme_saat ?? 8;
  const yenile = useCallback(async () => {
    if (!profil) return;
    const { count } = await supabase.from("reklam_izlemeleri").select("id", { count: "exact", head: true })
      .eq("user_id", profil.id).eq("kullanildi", false);
    setIzlenen(Math.min(count ?? 0, gereken));
  }, [profil, gereken]);
  useEffect(() => { yenile(); }, [yenile]);
  const acilis = profil?.son_reklam_fali ? new Date(profil.son_reklam_fali).getTime() + beklemeSaat * 3600_000 : 0;
  return { izlenen, gereken, hazir: izlenen >= gereken, acilis, beklemede: acilis > Date.now(), yenile };
}
