import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { Cadi } from "@/components/Cadi";
import { Secim } from "@/components/Secim";
import { Baslik, Dugme, Ekran, Kart, s, T } from "@/components/Ui";
import { ayBurcu, BURC_SEMBOL, gunesBurcu, SEHIRLER, tarihCoz, yukselen } from "@/lib/burc";
import { useOturum } from "@/lib/oturum";
import { BEKLEYEN_DAVET } from "@/lib/paylasim";
import { supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

export default function Tanisma() {
  const { profil, yenile } = useOturum();
  const [ad, setAd] = useState(profil?.ad ?? "");
  const [tarih, setTarih] = useState("");
  const [saat, setSaat] = useState("");
  const [sehir, setSehir] = useState<string | null>("İstanbul");
  const [cinsiyet, setCinsiyet] = useState<string | null>(null);
  const [iliski, setIliski] = useState<string | null>(null);
  const [davetKodu, setDavetKodu] = useState("");
  const [bekle, setBekle] = useState(false);
  // Paylaşılan bir fal linkinden geldiyse arkadaşının kodu hazır gelir.
  useEffect(() => { AsyncStorage.getItem(BEKLEYEN_DAVET).then((k) => k && setDavetKodu((d) => d || k)); }, []);

  const t = tarihCoz(tarih);
  const saatGecerli = /^\d{1,2}:\d{2}$/.test(saat) ? saat : null;
  const burclar = useMemo(() => t ? {
    gunes: gunesBurcu(t), ay: ayBurcu(t, saatGecerli), yukselen: yukselen(t, saatGecerli, sehir),
  } : null, [t?.getTime(), saatGecerli, sehir]);

  const kaydet = async () => {
    if (!profil || !t || !ad.trim() || !burclar) return;
    setBekle(true);
    const { error } = await supabase.from("profiller").update({
      ad: ad.trim(), dogum_tarihi: t.toLocaleDateString("en-CA"), dogum_saati: saatGecerli, dogum_yeri: sehir, cinsiyet, iliski,
      gunes_burcu: burclar.gunes, ay_burcu: burclar.ay, yukselen: burclar.yukselen,
    }).eq("id", profil.id);
    if (error) { setBekle(false); Alert.alert("Cadı Falı", "Bilgilerin kaydedilemedi, tekrar dener misin?"); return; }
    // Arkadaşının davet kodu: ilk falına baktırınca ikinize de 1 fal hakkı.
    if (davetKodu.trim()) {
      const { data } = await supabase.rpc("davet_kodu_kullan", { kod: davetKodu.trim() });
      if (data) await AsyncStorage.removeItem(BEKLEYEN_DAVET);
      else Alert.alert("Davet kodu", "Bu kod geçersiz görünüyor. Profil sayfasından sonra tekrar girebilirsin.");
    }
    setBekle(false);
    yenile();
  };

  const Bilgi = ({ b, d, r }: { b: string; d: string | null; r: string }) => (
    <View style={{ alignItems: "center", flex: 1 }}>
      <T tur="soluk" style={{ fontSize: 10.5 }}>{b}</T>
      <Text style={{ color: r, fontFamily: yazi.cokKalin, fontSize: 15 }}>{d ? `${d} ${BURC_SEMBOL[d] ?? ""}` : "—"}</Text>
    </View>
  );

  return (
    <Ekran>
      <Baslik ust="TANIŞALIM" baslik="Seni Tanıyayım" geri={false} />
      <Kart altin style={{ flexDirection: "row", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, overflow: "hidden", borderWidth: 1.5, borderColor: renk.altin, backgroundColor: "#2a1050" }}>
          <Cadi genislik={42} yuz />
        </View>
        <T style={{ flex: 1, fontSize: 12.5, lineHeight: 18 }}>Yıldızların seni doğru anlatsın diye doğduğun anı bilmem lazım güzel ruh…</T>
      </Kart>
      <Text style={s.etiket}>Adın</Text>
      <TextInput style={[s.girdi, { marginBottom: 10 }]} value={ad} onChangeText={setAd} placeholder="Adın" placeholderTextColor={renk.cokSoluk} />
      <Text style={s.etiket}>Doğum tarihin (GG.AA.YYYY)</Text>
      <TextInput style={[s.girdi, { marginBottom: 10 }]} value={tarih} onChangeText={setTarih} placeholder="14.10.2000" keyboardType="numbers-and-punctuation" placeholderTextColor={renk.cokSoluk} />
      <Text style={s.etiket}>Doğum saatin (biliyorsan, SS:DD)</Text>
      <TextInput style={[s.girdi, { marginBottom: 10 }]} value={saat} onChangeText={setSaat} placeholder="09:30" keyboardType="numbers-and-punctuation" placeholderTextColor={renk.cokSoluk} />
      <Secim etiket="Doğum yerin" deger={sehir} secenekler={Object.keys(SEHIRLER)} onSec={setSehir} ikon="dunya" />
      <Secim etiket="Cinsiyetin" deger={cinsiyet} secenekler={["Kadın", "Erkek", "Belirtmek istemiyorum"]} onSec={setCinsiyet} ikon="kisi" />
      <Secim etiket="İlişki durumun" deger={iliski} secenekler={["Bekar", "Sevgilim var", "Nişanlı", "Evli", "Boşanmış", "Karışık"]} onSec={setIliski} ikon="kalp" ikonRenk={renk.pembe} />
      {burclar && (
        <Kart style={{ flexDirection: "row", marginTop: 4, borderColor: "rgba(243,200,104,0.35)" }}>
          <Bilgi b="Güneş burcun" d={burclar.gunes} r={renk.altin} />
          <Bilgi b="Yükselenin" d={burclar.yukselen} r={renk.lila} />
          <Bilgi b="Ay burcun" d={burclar.ay} r="#a5b4fc" />
        </Kart>
      )}
      <Text style={[s.etiket, { marginTop: 10 }]}>Arkadaşının davet kodu (varsa)</Text>
      <TextInput style={s.girdi} value={davetKodu} onChangeText={setDavetKodu} autoCapitalize="characters" placeholder="CADI-XXXX" placeholderTextColor={renk.cokSoluk} />
      <T tur="soluk" style={{ fontSize: 11, marginTop: 4 }}>İlk falına baktırınca ikinize de 1 fal hediye 🎁</T>
      <Dugme yazi="Devam Et" style={{ marginTop: 14 }} onPress={kaydet} yukleniyor={bekle} devreDisi={!t || !ad.trim()} />
    </Ekran>
  );
}
