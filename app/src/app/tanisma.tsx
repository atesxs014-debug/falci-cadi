import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Cadi } from "@/components/Cadi";
import { DogumGirdisi, Hata } from "@/components/DogumGirdisi";
import { Secim } from "@/components/Secim";
import { Baslik, Dugme, Ekran, Kart, s, T } from "@/components/Ui";
import { ayBurcu, BURC_SEMBOL, gunesBurcu, SEHIRLER, yukselen } from "@/lib/burc";
import { SAAT_HATASI, saatCoz, TARIH_HATASI, tarihCoz, tarihIso } from "@/lib/girdi";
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
  const [davetAcik, setDavetAcik] = useState(false);
  const [denendi, setDenendi] = useState(false);
  const [bekle, setBekle] = useState(false);
  // Paylaşılan bir fal linkinden geldiyse arkadaşının kodu hazır gelir.
  useEffect(() => { AsyncStorage.getItem(BEKLEYEN_DAVET).then((k) => { if (k) { setDavetKodu((d) => d || k); setDavetAcik(true); } }); }, []);

  const t = tarihCoz(tarih);
  const saatGecerli = saatCoz(saat);
  const burclar = useMemo(() => t ? {
    gunes: gunesBurcu(t), ay: ayBurcu(t, saatGecerli), yukselen: yukselen(t, saatGecerli, sehir),
  } : null, [t?.getTime(), saatGecerli, sehir]);

  // Düğme hep basılabilir; eksik varsa sessizce kilitlenmek yerine ne eksik olduğunu söyler.
  const eksik = !ad.trim() ? "Adını yazar mısın?" : !t ? TARIH_HATASI : saat && !saatGecerli ? SAAT_HATASI : null;

  const kaydet = async () => {
    setDenendi(true);
    if (eksik || !profil || !t || !burclar) return;
    setBekle(true);
    const { error } = await supabase.from("profiller").update({
      ad: ad.trim(), dogum_tarihi: tarihIso(t), dogum_saati: saatGecerli, dogum_yeri: sehir, cinsiyet, iliski,
      gunes_burcu: burclar.gunes, ay_burcu: burclar.ay, yukselen: burclar.yukselen,
    }).eq("id", profil.id);
    if (error) { setBekle(false); Alert.alert("Cadı Falı", "Bilgilerin kaydedilemedi, tekrar dener misin?"); return; }
    // Arkadaşının davet kodu: ilk falına baktırınca ikinize de Altın.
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
      <T tur="soluk" style={{ fontSize: 12 }}>{b}</T>
      <Text style={{ color: r, fontFamily: yazi.cokKalin, fontSize: 15 }}>{d ? `${d} ${BURC_SEMBOL[d] ?? ""}` : "—"}</Text>
    </View>
  );

  return (
    <Ekran>
      <Baslik ust="TANIŞALIM" baslik="Seni Tanıyayım" geri={false} />
      <Kart altin style={{ flexDirection: "row", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, overflow: "hidden", borderWidth: 1.5, borderColor: renk.altin, backgroundColor: renk.kutu }}>
          <Cadi genislik={42} yuz />
        </View>
        <T style={{ flex: 1, fontSize: 13, lineHeight: 18 }}>Yıldızların seni doğru anlatsın diye doğduğun anı bilmem lazım güzel ruh…</T>
      </Kart>
      <Text style={s.etiket}>Adın</Text>
      <TextInput style={[s.girdi, { marginBottom: 10 }, denendi && !ad.trim() && { borderColor: renk.kirmizi }]} value={ad} onChangeText={setAd} placeholder="Adın" placeholderTextColor={renk.cokSoluk} />
      <DogumGirdisi tarih={tarih} setTarih={setTarih} saat={saat} setSaat={setSaat} goster={denendi} />
      <View style={{ height: 10 }} />
      <Secim etiket="Doğum yerin" deger={sehir} secenekler={Object.keys(SEHIRLER)} onSec={setSehir} ikon="dunya" />
      <Secim etiket="Cinsiyetin" deger={cinsiyet} secenekler={["Kadın", "Erkek", "Belirtmek istemiyorum"]} onSec={setCinsiyet} ikon="kisi" />
      <Secim etiket="İlişki durumun" deger={iliski} secenekler={["Bekar", "Sevgilim var", "Nişanlı", "Evli", "Boşanmış", "Karışık"]} onSec={setIliski} ikon="kalp" ikonRenk={renk.pembe} />
      {burclar && (
        <Kart style={{ flexDirection: "row", marginTop: 4, borderColor: "rgba(243,200,104,0.35)" }}>
          <Bilgi b="Güneş burcun" d={burclar.gunes} r={renk.altin} />
          <Bilgi b="Yükselenin" d={burclar.yukselen} r={renk.lila} />
          <Bilgi b="Ay burcun" d={burclar.ay} r={renk.mavi} />
        </Kart>
      )}
      {davetAcik ? (
        <>
          <Text style={[s.etiket, { marginTop: 10 }]}>Arkadaşının davet kodu (isteğe bağlı)</Text>
          <TextInput style={s.girdi} value={davetKodu} onChangeText={setDavetKodu} autoCapitalize="characters" autoCorrect={false} placeholder="CADI-XXXX" placeholderTextColor={renk.cokSoluk} />
          <T tur="soluk" style={{ fontSize: 12, marginTop: 4 }}>Kodun yoksa boş bırak. Varsa ilk falına baktırınca ikinize de Altın hediye 🎁</T>
        </>
      ) : (
        <Pressable onPress={() => setDavetAcik(true)} accessibilityRole="button" hitSlop={6} style={{ alignSelf: "center", paddingVertical: 10 }}>
          <Text style={{ color: renk.lila, fontFamily: yazi.kalin, fontSize: 13 }}>Davet kodum var</Text>
        </Pressable>
      )}
      <Dugme yazi="Devam Et" style={{ marginTop: 14 }} onPress={kaydet} yukleniyor={bekle} />
      {denendi && eksik && <Hata>{eksik}</Hata>}
    </Ekran>
  );
}
