import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { DogumGirdisi } from "@/components/DogumGirdisi";
import { Secim } from "@/components/Secim";
import { Baslik, Dugme, Ekran, s } from "@/components/Ui";
import { ayBurcu, gunesBurcu, SEHIRLER, yukselen } from "@/lib/burc";
import { SAAT_HATASI, saatCoz, TARIH_HATASI, tarihCoz, tarihIso, tarihYaz } from "@/lib/girdi";
import { useOturum } from "@/lib/oturum";
import { supabase } from "@/lib/supabase";
import { renk } from "@/lib/tema";

export default function ProfilDuzenle() {
  const { profil, yenile } = useOturum();
  const ilkTarih = profil?.dogum_tarihi ? tarihYaz(profil.dogum_tarihi.split("-").reverse().join(".")) : "";
  const [ad, setAd] = useState(profil?.ad ?? "");
  const [tarih, setTarih] = useState(ilkTarih);
  const [saat, setSaat] = useState(profil?.dogum_saati ?? "");
  const [sehir, setSehir] = useState<string | null>(profil?.dogum_yeri ?? "İstanbul");
  const [iliski, setIliski] = useState<string | null>(profil?.iliski ?? null);

  const [denendi, setDenendi] = useState(false);
  const [bekle, setBekle] = useState(false);

  const kaydet = async () => {
    setDenendi(true);
    const t = tarihCoz(tarih), sa = saatCoz(saat);
    if (!profil || !t) return Alert.alert("Profil", TARIH_HATASI);
    if (saat && !sa) return Alert.alert("Profil", SAAT_HATASI);
    setBekle(true);
    const { error } = await supabase.from("profiller").update({
      ad: ad.trim(), dogum_tarihi: tarihIso(t), dogum_saati: sa, dogum_yeri: sehir, iliski,
      gunes_burcu: gunesBurcu(t), ay_burcu: ayBurcu(t, sa), yukselen: yukselen(t, sa, sehir),
    }).eq("id", profil.id);
    setBekle(false);
    if (error) return Alert.alert("Profil", "Kaydedilemedi, tekrar dener misin?");
    await yenile();
    router.back();
  };

  return (
    <Ekran>
      <Baslik ust="PROFİL" baslik="Doğum Bilgilerim" />
      <Text style={s.etiket}>Adın</Text>
      <TextInput style={[s.girdi, { marginBottom: 10 }]} value={ad} onChangeText={setAd} />
      <DogumGirdisi tarih={tarih} setTarih={setTarih} saat={saat} setSaat={setSaat} goster={denendi} />
      <View style={{ height: 10 }} />
      <Secim etiket="Doğum yerin" deger={sehir} secenekler={Object.keys(SEHIRLER)} onSec={setSehir} ikon="dunya" />
      <Secim etiket="İlişki durumun" deger={iliski} secenekler={["Bekar", "Sevgilim var", "Nişanlı", "Evli", "Boşanmış", "Karışık"]} onSec={setIliski} ikon="kalp" ikonRenk={renk.pembe} />
      <Dugme yazi="Kaydet" style={{ marginTop: 10 }} onPress={kaydet} yukleniyor={bekle} devreDisi={!ad.trim()} />
    </Ekran>
  );
}
