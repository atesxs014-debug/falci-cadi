import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text, TextInput } from "react-native";
import { Secim } from "@/components/Secim";
import { Baslik, Dugme, Ekran, s } from "@/components/Ui";
import { ayBurcu, gunesBurcu, SEHIRLER, tarihCoz, yukselen } from "@/lib/burc";
import { useOturum } from "@/lib/oturum";
import { supabase } from "@/lib/supabase";
import { renk } from "@/lib/tema";

export default function ProfilDuzenle() {
  const { profil, yenile } = useOturum();
  const ilkTarih = profil?.dogum_tarihi ? new Date(profil.dogum_tarihi).toLocaleDateString("tr-TR") : "";
  const [ad, setAd] = useState(profil?.ad ?? "");
  const [tarih, setTarih] = useState(ilkTarih);
  const [saat, setSaat] = useState(profil?.dogum_saati ?? "");
  const [sehir, setSehir] = useState<string | null>(profil?.dogum_yeri ?? "İstanbul");
  const [iliski, setIliski] = useState<string | null>(profil?.iliski ?? null);

  const [bekle, setBekle] = useState(false);

  const kaydet = async () => {
    const t = tarihCoz(tarih);
    if (!profil || !t) return Alert.alert("Profil", "Doğum tarihini GG.AA.YYYY biçiminde yaz.");
    const sa = /^\d{1,2}:\d{2}$/.test(saat) ? saat : null;
    setBekle(true);
    const { error } = await supabase.from("profiller").update({
      ad: ad.trim(), dogum_tarihi: t.toLocaleDateString("en-CA"), dogum_saati: sa, dogum_yeri: sehir, iliski,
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
      <Text style={s.etiket}>Doğum tarihin (GG.AA.YYYY)</Text>
      <TextInput style={[s.girdi, { marginBottom: 10 }]} value={tarih} onChangeText={setTarih} keyboardType="numbers-and-punctuation" />
      <Text style={s.etiket}>Doğum saatin (SS:DD)</Text>
      <TextInput style={[s.girdi, { marginBottom: 10 }]} value={saat} onChangeText={setSaat} keyboardType="numbers-and-punctuation" placeholderTextColor={renk.cokSoluk} placeholder="09:30" />
      <Secim etiket="Doğum yerin" deger={sehir} secenekler={Object.keys(SEHIRLER)} onSec={setSehir} ikon="dunya" />
      <Secim etiket="İlişki durumun" deger={iliski} secenekler={["Bekar", "Sevgilim var", "Nişanlı", "Evli", "Boşanmış", "Karışık"]} onSec={setIliski} ikon="kalp" ikonRenk={renk.pembe} />
      <Dugme yazi="Kaydet" style={{ marginTop: 10 }} onPress={kaydet} yukleniyor={bekle} devreDisi={!ad.trim()} />
    </Ekran>
  );
}
