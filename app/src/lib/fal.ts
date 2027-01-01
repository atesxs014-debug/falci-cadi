import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import { falHazirBildirimi } from "./bildirim";
import { useOturum } from "./oturum";
import { fonksiyon, supabase, type FalTuru } from "./supabase";

export type OdemeTuru = "hak" | "reklam" | "sirdas";

export function useFalGonder() {
  const { profil, yenile } = useOturum();
  const falBildirimi = profil?.bildirim_fal ?? true;
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const gonder = useCallback(async (tur: FalTuru, girdi: Record<string, unknown>, fotograflar: string[], odeme: OdemeTuru) => {
    setGonderiliyor(true);
    try {
      const f = await fonksiyon<{ id: string; hazir_olma_zamani: string }>("fal-olustur", { tur, girdi, fotograflar, odeme });
      // Fal sunucuda oluştu; bildirim kurulamasa bile fal ekranına geçilmeli.
      await falHazirBildirimi(f.id, f.hazir_olma_zamani, tur, falBildirimi).catch(() => {});
      await yenile();
      router.replace(`/fal/${f.id}`);
      return f;
    } catch (e) {
      Alert.alert("Cadı Falı", (e as Error).message);
      return null;
    } finally {
      setGonderiliyor(false);
    }
  }, [yenile, falBildirimi]);
  return { gonder, gonderiliyor };
}

/**
 * Reklamla ücretsiz fal durumu: kaç geçerli reklam var, bekleme süresi doldu mu.
 * Kullanılmayan reklamlar bekleme süresi (varsayılan 8 saat) sonunda geçersiz olur, sayaç sıfırlanır.
 */
export function useReklamDurumu() {
  const { profil, ayarlar } = useOturum();
  const [izlenen, setIzlenen] = useState(0);
  const [ilkReklam, setIlkReklam] = useState(0);
  const gereken = ayarlar?.reklam.gereken_reklam ?? 3;
  const beklemeSaat = ayarlar?.reklam.bekleme_saat ?? 8;
  const yenile = useCallback(async () => {
    if (!profil) return 0;
    let q = supabase.from("reklam_izlemeleri").select("olusturuldu")
      .eq("user_id", profil.id).eq("kullanildi", false).eq("amac", "fal");
    if (beklemeSaat > 0) q = q.gte("olusturuldu", new Date(Date.now() - beklemeSaat * 3600_000).toISOString());
    const { data } = await q.order("olusturuldu").limit(gereken);
    const sayi = Math.min(data?.length ?? 0, gereken);
    setIzlenen(sayi);
    setIlkReklam(data?.[0]?.olusturuldu ? new Date(data[0].olusturuldu).getTime() : 0);
    return sayi;
  }, [profil, gereken, beklemeSaat]);
  // Reklam ekranından geri dönünce sayaç hemen güncellensin.
  useFocusEffect(useCallback(() => { yenile(); }, [yenile]));
  // Ekran açık kalırsa süresi dolan reklamlar düşsün diye dakikada bir tazele.
  useEffect(() => { const t = setInterval(yenile, 60_000); return () => clearInterval(t); }, [yenile]);
  const acilis = profil?.son_reklam_fali ? new Date(profil.son_reklam_fali).getTime() + beklemeSaat * 3600_000 : 0;
  /** İzlenen reklamların geçersiz olacağı an (0: reklam yok ya da süre sınırı yok). */
  const sifirlanma = ilkReklam && beklemeSaat > 0 ? ilkReklam + beklemeSaat * 3600_000 : 0;
  return { izlenen, gereken, hazir: izlenen >= gereken, acilis, beklemede: acilis > Date.now(), sifirlanma, yenile };
}
