import { router } from "expo-router";
import { View } from "react-native";
import { useReklamDurumu, type OdemeTuru } from "@/lib/fal";
import { useOturum } from "@/lib/oturum";
import { sirdasMi } from "@/lib/supabase";
import { Dugme, s } from "./Ui";

/** Fal ekranlarının altındaki ödeme seçenekleri. */
export function FalOdeme({ etiket, onGonder, gonderiliyor, hazir }: {
  etiket: string; onGonder: (odeme: OdemeTuru) => void; gonderiliyor: boolean; hazir: boolean;
}) {
  const { profil, ayarlar } = useOturum();
  const reklam = useReklamDurumu();
  const fiyat = ayarlar?.urunler.fal_1?.fiyat ?? 100;
  const sirdasBedava = sirdasMi(profil) && (!profil?.sirdas_son_bedava || Date.now() - new Date(profil.sirdas_son_bedava).getTime() > 7 * 864e5);

  if ((profil?.fal_hakki ?? 0) > 0) {
    return <Dugme yazi={`${etiket} · 1 Fal Hakkı`} onPress={() => onGonder("hak")} yukleniyor={gonderiliyor} devreDisi={!hazir} style={{ marginTop: 14 }} />;
  }
  return (
    <View style={{ marginTop: 14, gap: 9 }}>
      {sirdasBedava && <Dugme yazi={`${etiket} · Haftalık Bedava`} ikon="tac" onPress={() => onGonder("sirdas")} yukleniyor={gonderiliyor} devreDisi={!hazir} />}
      {reklam.hazir && !reklam.beklemede ? (
        <Dugme yazi={`${etiket} · Reklamla Ücretsiz`} tur="mor" ikon="oynat" onPress={() => onGonder("reklam")} yukleniyor={gonderiliyor} devreDisi={!hazir} />
      ) : null}
      <View style={s.satir}>
        {!(reklam.hazir && !reklam.beklemede) && (
          <Dugme style={{ flex: 1 }} yazi={`${reklam.gereken} Reklamla Ücretsiz`} tur="mor" ikon="oynat" onPress={() => router.push("/reklam")} />
        )}
        <Dugme style={{ flex: 1 }} yazi={`${fiyat} ₺ Öde`} tur="cizgi" ikon="kart" onPress={() => router.push("/odeme?urun=fal_1")} />
      </View>
    </View>
  );
}
