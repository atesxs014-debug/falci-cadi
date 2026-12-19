import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { FalOdeme } from "@/components/FalOdeme";
import { TarotKart } from "@/components/TarotKart";
import { Baslik, Ekran, Hap, s, T } from "@/components/Ui";
import { useFalGonder } from "@/lib/fal";
import { renk, yazi } from "@/lib/tema";

const ACILIMLAR = ["Genel", "Aşk", "Kariyer"];
const DESTE = 78;
const KART = 64;
const ADIM = 26;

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
      <T tur="soluk" style={{ textAlign: "center", fontSize: 11.5, marginTop: 4 }}>78 kartlık deste · kaydırarak gez</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 6 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 30, paddingBottom: 14, flexDirection: "row" }}>
        {Array.from({ length: DESTE }, (_, i) => {
          const sira = secilen.indexOf(i);
          const egim = Math.sin((i / DESTE) * Math.PI * 8) * 3;
          return (
            <Pressable key={i} onPress={() => dokun(i)}
              style={{ width: ADIM, zIndex: sira >= 0 ? 100 : i, overflow: "visible",
                transform: [{ translateY: sira >= 0 ? -24 : Math.abs(egim) * 2 }, { rotate: `${egim}deg` }],
                opacity: secilen.length === 3 && sira < 0 ? 0.45 : 1 }}>
              <View style={{ width: KART, borderRadius: 6, shadowColor: sira >= 0 ? renk.altin : "#000", shadowOpacity: sira >= 0 ? 0.9 : 0.5, shadowRadius: sira >= 0 ? 12 : 4, shadowOffset: { width: 2, height: 2 }, elevation: sira >= 0 ? 12 : 4 }}>
                <TarotKart genislik={KART} />
              </View>
              {sira >= 0 && (
                <View style={{ position: "absolute", top: -10, left: KART / 2 - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: renk.altin, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#fff4cf" }}>
                  <Text style={{ color: renk.yazi, fontFamily: yazi.siyah, fontSize: 11 }}>{sira + 1}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
        <View style={{ width: KART - ADIM }} />
      </ScrollView>
      <View style={{ flexDirection: "row", justifyContent: "space-around", marginTop: 6 }}>
        {["Geçmiş", "Şimdi", "Gelecek"].map((k, i) => (
          <View key={k} style={{ alignItems: "center", gap: 6 }}>
            <View style={{ width: 62, height: 103, borderRadius: 7, borderWidth: 1, borderStyle: "dashed", borderColor: secilen[i] !== undefined ? "transparent" : renk.cokSoluk, alignItems: "center", justifyContent: "center" }}>
              {secilen[i] !== undefined ? <TarotKart genislik={62} /> : <Text style={{ color: renk.cokSoluk, fontFamily: yazi.baslik, fontSize: 18 }}>{i + 1}</Text>}
            </View>
            <T tur="soluk" style={{ color: secilen[i] !== undefined ? renk.altin : renk.cokSoluk }}>{k}</T>
          </View>
        ))}
      </View>
      <FalOdeme etiket="Kartlarımı Aç" hazir={secilen.length === 3} gonderiliyor={gonderiliyor}
        onGonder={(odeme) => gonder("tarot", { acilim, niyet: niyet.trim() || null, secilen_sira: secilen }, [], odeme)} />
    </Ekran>
  );
}
