import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { FalOdeme } from "@/components/FalOdeme";
import { Ikon } from "@/components/Ikon";
import { Baslik, Ekran, Hap, Kart, s, T } from "@/components/Ui";
import { useFalGonder } from "@/lib/fal";
import { renk } from "@/lib/tema";

const SEMBOLLER = ["Deniz", "Su", "Kuş", "Yılan", "Altın", "Bebek", "Düğün", "Diş", "Uçmak", "Ev", "Ölmüş biri", "Anne", "Kapı", "Para", "Ateş", "Köpek", "Kedi", "Araba"];
const ZAMAN = ["Bu gece", "Dün gece", "Birkaç gün önce", "Sık görüyorum"];

export default function Ruya() {
  const [ruya, setRuya] = useState("");
  const [semboller, setSemboller] = useState<string[]>([]);
  const [zaman, setZaman] = useState("Bu gece");
  const { gonder, gonderiliyor } = useFalGonder();
  const degistir = (x: string) => setSemboller((l) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]));

  return (
    <Ekran>
      <Baslik ust="RÜYA YORUMU" baslik="Rüyanı Anlat" />
      <Kart style={{ flexDirection: "row", gap: 14, alignItems: "center", backgroundColor: renk.zeminRuya }}>
        <Ikon ad="ay" boyut={50} renk={renk.mavi} />
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ color: renk.mavi }}>Rüyalar ruhun mektubudur</T>
          <T tur="soluk" style={{ fontSize: 12 }}>Ne kadar ayrıntılı anlatırsan, Cadı Falı o kadar derin okur.</T>
        </View>
      </Kart>
      <T tur="kalin" style={{ marginTop: 14, marginBottom: 8 }}>Rüyanda ne gördün?</T>
      <TextInput value={ruya} onChangeText={setRuya} multiline maxLength={1500} placeholder="Bir denizin kenarındaydım…" placeholderTextColor={renk.cokSoluk} style={[s.girdi, { height: 150, textAlignVertical: "top", lineHeight: 20 }]} />
      <T tur="soluk" style={{ textAlign: "right", fontSize: 12, marginTop: 4 }}>{ruya.length} / 1500</T>
      <T tur="kalin" style={{ marginTop: 6, marginBottom: 8 }}>Rüyandaki semboller <Text style={{ color: renk.soluk }}>(dokunarak ekle)</Text></T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {SEMBOLLER.map((x) => <Hap key={x} yazi={x} renk={renk.mavi} secili={semboller.includes(x)} onPress={() => degistir(x)} />)}
      </View>
      <T tur="kalin" style={{ marginTop: 14, marginBottom: 8 }}>Rüyayı ne zaman gördün?</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {ZAMAN.map((z) => <Hap key={z} yazi={z} secili={zaman === z} onPress={() => setZaman(z)} />)}
      </View>
      <FalOdeme etiket="Rüyamı Yorumla" hazir={ruya.trim().length >= 15} gonderiliyor={gonderiliyor}
        onGonder={(odeme) => gonder("ruya", { ruya: ruya.trim(), semboller, zaman }, [], odeme)} />
    </Ekran>
  );
}
