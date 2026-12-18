import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { Cadi } from "@/components/Cadi";
import { Baslik, Dugme, Ekran, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { supabase, type Fal } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

/** Instagram hikâyesine uygun fal kartı üretir ve paylaşım menüsünü açar. */
export default function Paylas() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profil } = useOturum();
  const [fal, setFal] = useState<Fal | null>(null);
  const kart = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => { supabase.from("fallar").select("*").eq("id", id).single().then(({ data }) => setFal(data as Fal)); }, [id]);

  const paylas = async () => {
    try {
      const uri = await captureRef(kart, { format: "png", quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Falını paylaş" });
    } catch { Alert.alert("Paylaşım", "Görsel hazırlanamadı."); }
  };

  return (
    <Ekran>
      <Baslik ust="PAYLAŞ" baslik="Fal Kartın" />
      <View ref={kart} collapsable={false} style={{ borderRadius: 22, overflow: "hidden", borderWidth: 2, borderColor: renk.altin, aspectRatio: 9 / 14 }}>
        <LinearGradient colors={["#5b21b6", "#1a0b2e", "#0d0618"]} style={{ flex: 1, alignItems: "center", padding: 18 }}>
          <Text style={{ fontFamily: yazi.baslik, color: renk.altin, fontSize: 18 }}>Falcı Cadı</Text>
          <Cadi genislik={150} />
          <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, letterSpacing: 2.5, fontSize: 10.5, marginTop: 6 }}>BUGÜN FALIMDA</Text>
          <Text style={{ fontFamily: yazi.baslik, color: "#fff", fontSize: 19, textAlign: "center", marginTop: 6 }}>“{fal?.ozet ?? "…"}”</Text>
          {fal?.puanlar && (
            <View style={{ flexDirection: "row", gap: 18, marginTop: 14 }}>
              {[["Aşk", fal.puanlar.ask, renk.pembe], ["Kariyer", fal.puanlar.kariyer, renk.altin], ["Kısmet", fal.puanlar.kismet, renk.lila]].map(([a, v, r]) => (
                <View key={String(a)} style={{ alignItems: "center" }}>
                  <Text style={{ color: String(r), fontFamily: yazi.siyah, fontSize: 16 }}>%{v}</Text>
                  <T tur="soluk" style={{ fontSize: 10 }}>{a}</T>
                </View>
              ))}
            </View>
          )}
          <T tur="soluk" style={{ fontSize: 10.5, marginTop: "auto" }}>Sen de falına baktır · kod: {profil?.davet_kodu}</T>
        </LinearGradient>
      </View>
      <Dugme yazi="Paylaş" ikon="paylas" style={{ marginTop: 16 }} onPress={paylas} devreDisi={!fal} />
    </Ekran>
  );
}
