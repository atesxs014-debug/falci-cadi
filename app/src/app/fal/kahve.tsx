import { useState } from "react";
import { Alert, Image, Pressable, Text, TextInput, View } from "react-native";
import { Fincan } from "@/components/Cadi";
import { FalOdeme } from "@/components/FalOdeme";
import { Ikon } from "@/components/Ikon";
import { Baslik, Ekran, Kart, s, T } from "@/components/Ui";
import { useFalGonder, type OdemeTuru } from "@/lib/fal";
import { fotoSec, fotoYukle } from "@/lib/foto";
import { useOturum } from "@/lib/oturum";
import { renk, yazi } from "@/lib/tema";

const YERLER = ["1. Fincan", "2. Fincan", "3. Fincan", "Tabak"];

export default function KahveFali() {
  const { profil } = useOturum();
  const [fotolar, setFotolar] = useState<(string | null)[]>([null, null, null, null]);
  const [niyet, setNiyet] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const { gonder, gonderiliyor } = useFalGonder();

  const sec = (i: number) => Alert.alert(YERLER[i], "Fotoğrafı nereden ekleyelim?", [
    { text: "Kamera", onPress: async () => { const u = await fotoSec("kamera"); if (u) setFotolar((f) => f.map((x, k) => (k === i ? u : x))); } },
    { text: "Galeri", onPress: async () => { const u = await fotoSec("galeri"); if (u) setFotolar((f) => f.map((x, k) => (k === i ? u : x))); } },
    { text: "Vazgeç", style: "cancel" },
  ]);

  const dolu = fotolar.filter(Boolean) as string[];
  const falGonder = async (odeme: OdemeTuru) => {
    if (!profil) return;
    setYukleniyor(true);
    try {
      const yollar = await Promise.all(dolu.map((u) => fotoYukle(profil.id, u)));
      await gonder("kahve", { niyet: niyet.trim() || null, fotograf_sirasi: YERLER.filter((_, i) => fotolar[i]) }, yollar, odeme);
    } catch (e) {
      Alert.alert("Cadı Falı", (e as Error).message);
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Ekran>
      <Baslik ust="KAHVE FALI" baslik="Fincanıma Bak" sag={
        <View style={{ flexDirection: "row", gap: 5, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ikon ad="kilit" boyut={12} renk={renk.yesil} /><T style={{ fontSize: 12 }}>Gizli</T>
        </View>} />
      <Kart altin style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Fincan genislik={84} />
        <View style={{ flex: 1 }}>
          <T tur="altin">Fincanını kapat, soğusun</T>
          <T tur="soluk">Sonra 3 fincan + 1 tabak fotoğrafı çek. Cadı Falı telveni okusun.</T>
        </View>
      </Kart>
      <T tur="kalin" style={{ marginTop: 14, marginBottom: 8 }}>Fotoğraflar <Text style={{ color: renk.soluk }}>({dolu.length}/4)</Text></T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {YERLER.map((y, i) => (
          <Pressable key={y} onPress={() => sec(i)} accessibilityRole="button" accessibilityLabel={`${y} fotoğrafı ekle`} style={{ flex: 1, height: 88, borderRadius: 16, overflow: "hidden", borderWidth: 1.5, borderStyle: fotolar[i] ? "solid" : "dashed", borderColor: fotolar[i] ? renk.altin : renk.mor, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(42,20,70,0.5)" }}>
            {fotolar[i] ? <Image source={{ uri: fotolar[i]! }} style={{ position: "absolute", width: "100%", height: "100%" }} /> : <Ikon ad="kamera" boyut={24} renk={renk.lila} />}
            <Text style={{ position: "absolute", bottom: 4, fontSize: 11, color: fotolar[i] ? renk.altin : renk.lila, fontFamily: yazi.kalin }}>{y}</Text>
          </Pressable>
        ))}
      </View>
      <T tur="kalin" style={{ marginTop: 14, marginBottom: 8 }}>Niyetin / sorun <Text style={{ color: renk.soluk }}>(isteğe bağlı)</Text></T>
      <TextInput value={niyet} onChangeText={setNiyet} multiline maxLength={300} placeholder="Bu ay işimle ilgili güzel bir haber alacak mıyım?" placeholderTextColor={renk.cokSoluk} style={[s.girdi, { height: 70, textAlignVertical: "top" }]} />
      <Kart style={{ marginTop: 10, flexDirection: "row", gap: 8, alignItems: "center", paddingVertical: 10 }}>
        <Ikon ad="simsek" boyut={18} renk={renk.altin} />
        <T style={{ fontSize: 12, flex: 1 }}>Cadı Falı fincanına bakıyor, yorumun ortalama <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>5 dk</Text> içinde hazır.</T>
      </Kart>
      <FalOdeme etiket="Falımı Gönder" onGonder={falGonder} gonderiliyor={gonderiliyor || yukleniyor} hazir={dolu.length >= 1} />
      {dolu.length === 0 && <T tur="soluk" style={{ textAlign: "center", marginTop: 8, fontSize: 12 }}>En az 1 fincan fotoğrafı eklemelisin</T>}
    </Ekran>
  );
}
