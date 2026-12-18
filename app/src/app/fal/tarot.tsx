import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { FalOdeme } from "@/components/FalOdeme";
import { TarotKart } from "@/components/TarotKart";
import { Baslik, Ekran, Hap, s, T } from "@/components/Ui";
import { useFalGonder } from "@/lib/fal";
import { renk, yazi } from "@/lib/tema";

const ACILIMLAR = ["Genel", "Aşk", "Kariyer"];

export default function Tarot() {
  const [secilen, setSecilen] = useState<number[]>([]);
  const [acilim, setAcilim] = useState("Genel");
  const [niyet, setNiyet] = useState("");
  const { gonder, gonderiliyor } = useFalGonder();

  const dokun = (i: number) => setSecilen((l) => (l.includes(i) ? l.filter((x) => x !== i) : l.length < 3 ? [...l, i] : l));

  return (
    <Ekran>
      <Baslik ust="TAROT" baslik="Kartını Seç" />
      <View style={{ flexDirection: "row", gap: 6, marginBottom: 12 }}>
        {ACILIMLAR.map((a) => <Hap key={a} yazi={a} secili={acilim === a} onPress={() => setAcilim(a)} />)}
      </View>
      <Text style={s.etiket}>Niyetin (içinden tutabilir ya da yazabilirsin)</Text>
      <TextInput value={niyet} onChangeText={setNiyet} placeholder="Aklımdaki kişi beni düşünüyor mu?" placeholderTextColor={renk.cokSoluk} style={s.girdi} maxLength={200} />
      <T tur="soluk" style={{ textAlign: "center", marginTop: 14 }}>
        Niyetine odaklan ve kalbinin seçtiği <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>3 kartı</Text> seç ({secilen.length}/3)
      </T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 12 }}>
        {Array.from({ length: 21 }, (_, i) => {
          const sira = secilen.indexOf(i);
          return (
            <Pressable key={i} onPress={() => dokun(i)} style={{ transform: [{ translateY: sira >= 0 ? -10 : 0 }], opacity: secilen.length === 3 && sira < 0 ? 0.4 : 1 }}>
              <TarotKart genislik={46} />
              {sira >= 0 && (
                <View style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: renk.altin, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: renk.yazi, fontFamily: yazi.siyah, fontSize: 11 }}>{sira + 1}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-around", marginTop: 14 }}>
        {["Geçmiş", "Şimdi", "Gelecek"].map((k, i) => (
          <T key={k} tur="soluk" style={{ color: secilen[i] !== undefined ? renk.altin : renk.cokSoluk }}>{i + 1}. {k}</T>
        ))}
      </View>
      <FalOdeme etiket="Kartlarımı Aç" hazir={secilen.length === 3} gonderiliyor={gonderiliyor}
        onGonder={(odeme) => gonder("tarot", { acilim, niyet: niyet.trim() || null, secilen_sira: secilen }, [], odeme)} />
    </Ekran>
  );
}
