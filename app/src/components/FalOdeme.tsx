import { router } from "expo-router";
import { View } from "react-native";
import { useState } from "react";
import { useReklamDurumu, type OdemeTuru } from "@/lib/fal";
import { magazaAl } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { KARTLA_ALTIN } from "@/lib/sabit";
import { sirdasMi } from "@/lib/supabase";
import { Dugme, s } from "./Ui";

/** Fal ekranlarının altındaki ödeme seçenekleri. */
export function FalOdeme({ etiket, onGonder, gonderiliyor, hazir }: {
  etiket: string; onGonder: (odeme: OdemeTuru) => void; gonderiliyor: boolean; hazir: boolean;
}) {
  const { profil, ayarlar, yenile } = useOturum();
  const [aliniyor, setAliniyor] = useState(false);
  const reklam = useReklamDurumu();
  const fiyat = ayarlar?.urunler.fal_1?.fiyat ?? 100;
  const sirdasBedava = sirdasMi(profil) && (!profil?.sirdas_son_bedava || Date.now() - new Date(profil.sirdas_son_bedava).getTime() > 7 * 864e5);

  if ((profil?.fal_hakki ?? 0) > 0) {
    // Haftalık bedava fal ve reklamla kazanılan ücretsiz fal hazırsa önce o sunulur; yoksa izlenen reklamlar boşa gider ve sayaç 3/3'te kalır.
    return (
      <View style={{ marginTop: 14, gap: 9 }}>
        {sirdasBedava && <Dugme yazi={`${etiket} · Haftalık Bedava`} ikon="tac" onPress={() => onGonder("sirdas")} yukleniyor={gonderiliyor} devreDisi={!hazir} />}
        {reklam.hazir && !reklam.beklemede && (
          <Dugme yazi={`${etiket} · Reklamla Ücretsiz`} tur="mor" ikon="oynat" onPress={() => onGonder("reklam")} yukleniyor={gonderiliyor} devreDisi={!hazir} />
        )}
        <Dugme yazi={`${etiket} · 1 Fal Hakkı`} tur={sirdasBedava || (reklam.hazir && !reklam.beklemede) ? "cizgi" : undefined} onPress={() => onGonder("hak")} yukleniyor={gonderiliyor} devreDisi={!hazir} />
      </View>
    );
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
        {(profil?.altin ?? 0) >= fiyat ? (
          // Altın yetiyorsa tek dokunuşla 1 fal hakkı alınır ve fal hemen gönderilir.
          <Dugme style={{ flex: 1 }} yazi={`${fiyat} Altınla Bak`} tur="cizgi" ikon="simsek" yukleniyor={aliniyor || gonderiliyor} devreDisi={!hazir} onPress={async () => {
            setAliniyor(true);
            const tamam = await magazaAl("fal_1", yenile);
            setAliniyor(false);
            if (tamam) onGonder("hak");
          }} />
        ) : !KARTLA_ALTIN ? (
          <Dugme style={{ flex: 1 }} yazi="Altın Kazan" tur="cizgi" ikon="hediye" onPress={() => router.push("/kazan")} />
        ) : (
          <Dugme style={{ flex: 1 }} yazi="Altın Yükle" tur="cizgi" ikon="kart" onPress={() => router.push("/magaza?bolum=yukle")} />
        )}
      </View>
    </View>
  );
}
