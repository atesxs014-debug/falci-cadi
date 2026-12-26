import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Cadi } from "@/components/Cadi";
import { Baslik, Dugme, Ekran, Kart, T, Yukleniyor } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { BEKLEYEN_DAVET } from "@/lib/paylasim";
import { supabase, type FalTuru } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

type PaylasilanFal = {
  tur: FalTuru; ozet: string | null; alinti: string; ad: string | null; davet_kodu: string;
  puanlar: { ask: number; kariyer: number; saglik: number; kismet: number } | null;
  kartlar: { konum: string; kart: string; ters: boolean }[] | null;
};

/** Paylaşılan fal linki (falcicadi://f/{kod}) uygulamada bu ekranı açar. Giriş gerekmez. */
export default function PaylasilanFalEkrani() {
  const { kod } = useLocalSearchParams<{ kod: string }>();
  const { oturum, profil, ayarlar } = useOturum();
  const [fal, setFal] = useState<PaylasilanFal | null | undefined>(undefined);

  useEffect(() => {
    supabase.rpc("paylasilan_fal", { p_kod: kod }).then(({ data }) => {
      const f = (data as PaylasilanFal | null) ?? null;
      setFal(f);
      // Arkadaşının davet kodunu sakla: kayıtta kendiliğinden dolar, ilk falda ikisine Altın hediye.
      if (f?.davet_kodu && f.davet_kodu !== profil?.davet_kodu) AsyncStorage.setItem(BEKLEYEN_DAVET, f.davet_kodu);
    });
  }, [kod]);

  const davetliOlabilir = !!fal?.davet_kodu && (!oturum || (!!profil && !profil.davet_eden && fal.davet_kodu !== profil.davet_kodu));
  const davetKullan = async () => {
    if (!fal) return;
    const { data } = await supabase.rpc("davet_kodu_kullan", { kod: fal.davet_kodu });
    if (data) await AsyncStorage.removeItem(BEKLEYEN_DAVET);
    router.replace("/");
  };

  if (fal === undefined) return <Yukleniyor />;
  return (
    <Ekran>
      <Baslik ust="CADININ FISILTISI" baslik={fal ? `${fal.ad ? fal.ad + "'in" : "Arkadaşının"} ${TUR_BILGI[fal.tur].ad}` : "Fal bulunamadı"} />
      {!fal ? (
        <Kart><T tur="soluk">Bu fal kaldırılmış ya da link eksik olabilir. Ama senin falın seni bekliyor!</T></Kart>
      ) : (
        <Kart altin style={{ alignItems: "center", backgroundColor: renk.zeminFal }}>
          <Cadi genislik={110} />
          {!!fal.ozet && <Text style={{ fontFamily: yazi.baslik, color: "#fff", fontSize: 20, textAlign: "center", marginTop: 8 }}>“{fal.ozet}”</Text>}
          {!!fal.kartlar?.length && (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              {fal.kartlar.map((k) => (
                <View key={k.konum} style={{ flex: 1, alignItems: "center", borderWidth: 1, borderColor: renk.altin, borderRadius: 12, padding: 6 }}>
                  <T tur="soluk" style={{ fontSize: 11 }}>{k.konum.toLocaleUpperCase("tr")}{k.ters ? " · TERS" : ""}</T>
                  <T tur="altin" style={{ fontSize: 12, textAlign: "center" }}>{k.kart}</T>
                </View>
              ))}
            </View>
          )}
          {!!fal.alinti && <T style={{ marginTop: 10, lineHeight: 21, textAlign: "center" }}>{fal.alinti}</T>}
          {fal.puanlar && (
            <View style={{ flexDirection: "row", gap: 18, marginTop: 12 }}>
              {([["Aşk", fal.puanlar.ask, renk.pembe], ["Kariyer", fal.puanlar.kariyer, renk.altin], ["Kısmet", fal.puanlar.kismet, renk.lila]] as const).map(([a, v, r]) => (
                <View key={a} style={{ alignItems: "center" }}>
                  <Text style={{ color: r, fontFamily: yazi.siyah, fontSize: 16 }}>%{v}</Text>
                  <T tur="soluk" style={{ fontSize: 12 }}>{a}</T>
                </View>
              ))}
            </View>
          )}
          <T tur="soluk" style={{ fontSize: 12, marginTop: 10 }}>🔒 Falın devamı yalnızca sahibine açık.</T>
        </Kart>
      )}
      <Kart style={{ marginTop: 12 }}>
        <T tur="altin">Sıra sende ✦</T>
        <T tur="soluk" style={{ fontSize: 12, marginTop: 4 }}>
          {davetliOlabilir ? `Arkadaşının davetiyle gel, ilk falında sana ${ayarlar?.davet?.davetli_altin ?? 100} Altın hediye 🎁 (kod: ${fal?.davet_kodu})` : "Cadı Falı senin için ne fısıldayacak?"}
        </T>
        <Dugme style={{ marginTop: 10 }} yazi="Falıma Baktır" onPress={oturum && davetliOlabilir ? davetKullan : () => router.replace("/")} />
      </Kart>
    </Ekran>
  );
}
