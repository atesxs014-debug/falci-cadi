import { useState } from "react";
import { Alert, Image, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { FalOdeme } from "@/components/FalOdeme";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { Baslik, Ekran, Hap, Kart, T } from "@/components/Ui";
import { useFalGonder, type OdemeTuru } from "@/lib/fal";
import { fotoSec, fotoYukle } from "@/lib/foto";
import { useOturum } from "@/lib/oturum";
import { renk } from "@/lib/tema";

export default function ElFali() {
  const { profil } = useOturum();
  const [foto, setFoto] = useState<string | null>(null);
  const [el, setEl] = useState<"Sol" | "Sağ">("Sol");
  const [bekle, setBekle] = useState(false);
  const { gonder, gonderiliyor } = useFalGonder();

  const falGonder = async (odeme: OdemeTuru) => {
    if (!profil || !foto) return;
    setBekle(true);
    try {
      const yol = await fotoYukle(profil.id, foto);
      await gonder("el", { el }, [yol], odeme);
    } catch (e) { Alert.alert("Cadı Falı", (e as Error).message); } finally { setBekle(false); }
  };

  return (
    <Ekran>
      <Baslik ust="EL FALI" baslik="Avucunu Göster" />
      <Pressable onPress={async () => { const u = await fotoSec("kamera"); if (u) setFoto(u); }}
        accessibilityRole="button" accessibilityLabel="Avuç fotoğrafı çek" style={{ height: 340, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: "rgba(243,200,104,0.35)", backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center" }}>
        {foto ? <Image source={{ uri: foto }} style={{ width: "100%", height: "100%" }} /> : (
          <>
            <Svg width={190} height={247} viewBox="0 0 200 260">
              <Path d="M60 250 L60 150 L40 110 C34 98 48 90 56 100 L72 125 L72 50 C72 38 90 38 90 50 L90 115 L92 30 C92 18 110 18 110 30 L110 115 L114 40 C114 28 132 28 132 40 L130 120 L136 65 C136 54 153 54 152 66 L148 160 C146 200 130 230 130 250" fill="none" stroke={renk.altin} strokeWidth={3} strokeDasharray="8 6" />
            </Svg>
            <View style={{ position: "absolute", top: 12, backgroundColor: "rgba(0,0,0,0.5)", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 }}>
              <T style={{ fontSize: 12 }}>{el} elini çizginin içine yerleştir, dokun</T>
            </View>
          </>
        )}
      </Pressable>
      <View style={{ flexDirection: "row", gap: 6, marginTop: 10, justifyContent: "center" }}>
        <Hap yazi="Sol el" secili={el === "Sol"} onPress={() => setEl("Sol")} />
        <Hap yazi="Sağ el" secili={el === "Sağ"} onPress={() => setEl("Sağ")} />
        <Hap yazi="Galeriden seç" onPress={async () => { const u = await fotoSec("galeri"); if (u) setFoto(u); }} />
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
        {([["isilti", "Aydınlık ortam"], ["el", "Avuç açık, düz"], ["goz", "Net, yakından"]] as [IkonAdi, string][]).map(([i, t]) => (
          <Kart key={t} style={{ flex: 1, alignItems: "center", padding: 10 }}>
            <Ikon ad={i} boyut={20} renk={renk.altin} />
            <T style={{ fontSize: 12, marginTop: 4, color: renk.metin }}>{t}</T>
          </Kart>
        ))}
      </View>
      <FalOdeme etiket="Avucumu Okut" onGonder={falGonder} gonderiliyor={gonderiliyor || bekle} hazir={!!foto} />
    </Ekran>
  );
}
