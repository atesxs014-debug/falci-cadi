import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, TextInput, View } from "react-native";
import { Ikon } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Kart, s, T, Yukleniyor } from "@/components/Ui";
import type { KazancSonuc } from "@/lib/kazan";
import { useOturum } from "@/lib/oturum";
import { supabase, type Fal } from "@/lib/supabase";
import { renk } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

const PUAN_AD = ["", "Hiç beğenmedim", "Beğenmedim", "Fena değil", "Beğendim", "Çok beğendim"];

export default function Degerlendir() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ayarlar, yenile } = useOturum();
  const [fal, setFal] = useState<Fal | null | undefined>(undefined);
  const [onceki, setOnceki] = useState<{ puan: number; yorum: string } | null>(null);
  const [puan, setPuan] = useState(0);
  const [yorum, setYorum] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const minHarf = ayarlar?.kazan?.degerlendirme_min_harf ?? 30;
  const odul = ayarlar?.kazan?.degerlendirme_altin ?? 10;

  useEffect(() => {
    supabase.from("fallar").select("*").eq("id", id).maybeSingle().then(({ data }) => setFal((data as Fal | null) ?? null));
    supabase.from("degerlendirmeler").select("puan, yorum").eq("fal_id", id).maybeSingle().then(({ data }) => setOnceki(data));
  }, [id]);

  if (fal === undefined) return <Ekran><Baslik ust="DEĞERLENDİR" baslik="Falını Değerlendir" /><Yukleniyor /></Ekran>;
  if (fal === null) return <Ekran><Baslik ust="DEĞERLENDİR" baslik="Falını Değerlendir" /><Kart><T tur="soluk">Fal bulunamadı.</T></Kart></Ekran>;
  const b = TUR_BILGI[fal.tur];

  const gonder = async () => {
    setGonderiliyor(true);
    const { data, error } = await supabase.rpc("degerlendirme_gonder", { p_fal: fal.id, p_puan: puan, p_yorum: yorum });
    setGonderiliyor(false);
    const r = data as KazancSonuc | null;
    if (error || !r) return Alert.alert("Değerlendirme", "Gönderilemedi, tekrar dener misin?");
    if (!r.basarili) return Alert.alert("Değerlendirme", r.mesaj);
    await yenile();
    Alert.alert("Teşekkürler ✦", r.mesaj, [{ text: "Tamam", onPress: () => router.back() }]);
  };

  return (
    <Ekran>
      <Baslik ust="DEĞERLENDİR" baslik={b.ad} />
      {onceki ? (
        <Kart>
          <View style={{ flexDirection: "row", gap: 4 }}>{[1, 2, 3, 4, 5].map((n) => <Ikon key={n} ad="yildiz" boyut={22} renk={onceki.puan >= n ? renk.altin : "rgba(255,255,255,0.18)"} />)}</View>
          <T style={{ marginTop: 8 }}>{onceki.yorum}</T>
          <T tur="soluk" style={{ fontSize: 12, marginTop: 8 }}>Bu falı değerlendirdin, teşekkürler.</T>
        </Kart>
      ) : (
        <>
          <Kart>
            <T tur="soluk" style={{ fontSize: 12 }}>
              Bu fal sana nasıl geldi? Tuttu mu, yorum anlaşılır mıydı, eksik bulduğun bir şey var mı? Dürüst ol: puanın ödülü etkilemez, her değerlendirme {odul} Altın kazandırır (günlük sınır var).
            </T>
          </Kart>
          <Kart style={{ marginTop: 12, alignItems: "center" }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setPuan(n)} accessibilityRole="button" accessibilityLabel={`${n} yıldız`} hitSlop={6}>
                  <Ikon ad="yildiz" boyut={38} renk={puan >= n ? renk.altin : "rgba(255,255,255,0.18)"} />
                </Pressable>
              ))}
            </View>
            <T tur="soluk" style={{ marginTop: 6, fontSize: 12 }}>{puan ? PUAN_AD[puan] : "Puan ver"}</T>
          </Kart>
          <TextInput value={yorum} onChangeText={setYorum} multiline maxLength={1000} placeholder="Ne düşündüğünü birkaç cümleyle yaz…"
            placeholderTextColor={renk.cokSoluk} style={[s.girdi, { minHeight: 120, textAlignVertical: "top", marginTop: 12 }]} />
          <T tur="soluk" style={{ fontSize: 12, marginTop: 4, textAlign: "right" }}>{yorum.trim().length}/{minHarf}+ harf</T>
          <Dugme style={{ marginTop: 12 }} yazi="Gönder" onPress={gonder} yukleniyor={gonderiliyor} devreDisi={!puan || yorum.trim().length < minHarf} />
        </>
      )}
    </Ekran>
  );
}
