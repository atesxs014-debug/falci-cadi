import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { FalOdeme } from "@/components/FalOdeme";
import { Ikon } from "@/components/Ikon";
import { Baslik, Ekran, Kart, s, T } from "@/components/Ui";
import { useFalGonder } from "@/lib/fal";
import { useOturum } from "@/lib/oturum";
import { renk } from "@/lib/tema";

export default function Yildizname() {
  const { profil } = useOturum();
  const [ad, setAd] = useState(profil?.ad ?? "");
  const [anne, setAnne] = useState("");
  const { gonder, gonderiliyor } = useFalGonder();
  return (
    <Ekran>
      <Baslik ust="YILDIZNAME" baslik="Yıldızını Öğren" />
      <Kart style={{ flexDirection: "row", gap: 14, alignItems: "center", backgroundColor: "#3a2a10", borderColor: "rgba(253,230,138,0.4)" }}>
        <Ikon ad="yildiz" boyut={50} renk="#fde68a" />
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ color: "#fde68a" }}>Ebced hesabıyla yıldızın</T>
          <T tur="soluk" style={{ fontSize: 11.5 }}>Adın ve annenin adıyla hangi yıldızın altında doğduğunu bulalım.</T>
        </View>
      </Kart>
      <View style={{ height: 14 }} />
      <Text style={s.etiket}>Adın</Text>
      <TextInput value={ad} onChangeText={setAd} style={[s.girdi, { marginBottom: 10 }]} placeholderTextColor={renk.cokSoluk} />
      <Text style={s.etiket}>Annenin adı</Text>
      <TextInput value={anne} onChangeText={setAnne} style={[s.girdi, { marginBottom: 10 }]} placeholder="Annenin adı" placeholderTextColor={renk.cokSoluk} />
      <T tur="soluk" style={{ fontSize: 11.5 }}>Doğum tarihin profilinden alınır: {profil?.dogum_tarihi ? new Date(profil.dogum_tarihi).toLocaleDateString("tr-TR") : "—"}</T>
      <FalOdeme etiket="Yıldıznamemi Aç" hazir={ad.trim().length > 1 && anne.trim().length > 1} gonderiliyor={gonderiliyor}
        onGonder={(odeme) => gonder("yildizname", { ad: ad.trim(), anne_adi: anne.trim(), dogum_tarihi: profil?.dogum_tarihi }, [], odeme)} />
    </Ekran>
  );
}
