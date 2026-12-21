import { useCallback, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { FalOdeme } from "@/components/FalOdeme";
import { TarotDeste, type DesteKolu } from "@/components/TarotDeste";
import { TarotKart } from "@/components/TarotKart";
import { Baslik, Dugme, Ekran, Hap, s, T } from "@/components/Ui";
import { useFalGonder } from "@/lib/fal";
import { renk, yazi } from "@/lib/tema";

const ACILIMLAR = ["Genel", "Aşk", "Kariyer"];

export default function Tarot() {
  const [secilen, setSecilen] = useState<number[]>([]);
  const [acilim, setAcilim] = useState("Genel");
  const [niyet, setNiyet] = useState("");
  const { gonder, gonderiliyor } = useFalGonder();

  const deste = useRef<DesteKolu>(null);
  const [karisiyor, setKarisiyor] = useState(false);

  const dokun = useCallback((i: number) => setSecilen((l) => (l.includes(i) ? l.filter((x) => x !== i) : l.length < 3 ? [...l, i] : l)), []);
  const karistir = () => { setSecilen([]); deste.current?.karistir(); };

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
      <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 4 }}>{secilen.length ? "Baştan seçmek istersen kartları yeniden karıştır" : "Kartlar karışıyor · kaydırarak gez, hissettiğine dokun"}</T>
      <TarotDeste ref={deste} secilen={secilen} dokun={dokun} karisiyor={setKarisiyor} />
      <Dugme yazi={karisiyor ? "Karışıyor…" : "Kartları Karıştır"} tur="cizgi" ikon="karistir" style={{ alignSelf: "center", marginBottom: 12 }} devreDisi={karisiyor} onPress={karistir} />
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
      <FalOdeme etiket="Kartlarımı Aç" hazir={secilen.length === 3 && !karisiyor} gonderiliyor={gonderiliyor}
        onGonder={(odeme) => gonder("tarot", { acilim, niyet: niyet.trim() || null, secilen_sira: secilen }, [], odeme)} />
    </Ekran>
  );
}
