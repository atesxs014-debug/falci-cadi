import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { Dugme, Ekran, Kart, s, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { fonksiyon, sirdasMi } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

const OZELLIK: [IkonAdi, string, string][] = [
  ["kapat", "Reklamsız kullanım", "Hiç reklam görmeden fal baktır"],
  ["kalp", "Sınırsız sohbet", "Cadı Falı ile istediğin kadar konuş"],
  ["hediye", "Her hafta 1 bedava fal", "Kahve, tarot, rüya, istediğin türde"],
  ["ses", "Sesli yorumlar", "Tüm fallarını Cadı Falı’nın sesinden dinle"],
  ["simsek", "Öncelikli yorum", "Fincanına herkesten önce bakılır"],
];

export default function Premium() {
  const { profil, ayarlar } = useOturum();
  const [secili, setSecili] = useState<"sirdas_ay" | "sirdas_yil">("sirdas_yil");
  const [bekle, setBekle] = useState(false);
  const ay = ayarlar?.urunler.sirdas_ay, yil = ayarlar?.urunler.sirdas_yil;
  const kazanc = ay && yil ? Math.round(100 - (100 * yil.fiyat) / (ay.fiyat * 12)) : 0;

  const al = async () => {
    setBekle(true);
    try {
      const { adres, siparis_no } = await fonksiyon<{ adres: string; siparis_no: string }>("odeme-baslat", { urun: secili });
      await WebBrowser.openBrowserAsync(adres);
      router.replace(`/odeme-sonuc?siparis=${siparis_no}`);
    } catch (e) { Alert.alert("Ödeme", (e as Error).message); } finally { setBekle(false); }
  };

  const Plan = ({ k, baslik, alt }: { k: "sirdas_ay" | "sirdas_yil"; baslik: string; alt: string }) => {
    const u = ayarlar?.urunler[k]; const sec = secili === k;
    return (
      <Pressable style={{ flex: 1 }} onPress={() => setSecili(k)}>
        <Kart style={{ alignItems: "center", borderWidth: sec ? 1.5 : 1, borderColor: sec ? renk.altin : renk.kenar }}>
          {k === "sirdas_yil" && kazanc > 0 && (
            <View style={{ position: "absolute", top: -11, backgroundColor: renk.pembe, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2 }}>
              <Text style={{ color: "#fff", fontSize: 10.5, fontFamily: yazi.cokKalin }}>%{kazanc} KAZANÇ</Text>
            </View>
          )}
          <T tur="soluk" style={{ fontSize: 11 }}>{baslik}</T>
          <Text style={{ color: sec ? renk.altin : "#fff", fontFamily: yazi.siyah, fontSize: 22 }}>{u?.fiyat.toLocaleString("tr-TR")} ₺</Text>
          <T tur="soluk" style={{ fontSize: 10.5 }}>{alt}</T>
        </Kart>
      </Pressable>
    );
  };

  return (
    <Ekran>
      <Pressable onPress={() => router.back()} style={s.ikonKutu}><Ikon ad="kapat" boyut={18} renk="#fff" /></Pressable>
      <View style={{ alignItems: "center" }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: renk.altin, backgroundColor: "#3a2410", alignItems: "center", justifyContent: "center" }}>
          <Ikon ad="tac" boyut={44} renk={renk.altin} />
        </View>
        <Text style={{ fontFamily: yazi.baslik, fontSize: 24, color: renk.altin, marginTop: 10 }}>Cadının Sırdaşı</Text>
        <T tur="soluk">Cadı Falı’nın en yakın sırdaşı ol</T>
        {sirdasMi(profil) && <T tur="altin" style={{ marginTop: 6 }}>Üyeliğin {new Date(profil!.sirdas_bitis!).toLocaleDateString("tr-TR")} tarihine kadar geçerli ✦</T>}
      </View>
      <Kart altin style={{ marginTop: 14, paddingVertical: 4 }}>
        {OZELLIK.map(([i, b, a], k) => (
          <View key={b} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 9, borderBottomWidth: k < OZELLIK.length - 1 ? 1 : 0, borderBottomColor: "rgba(255,255,255,0.06)" }}>
            <Ikon ad={i} boyut={22} renk={renk.altin} />
            <View><T tur="kalin" style={{ fontSize: 13 }}>{b}</T><T tur="soluk" style={{ fontSize: 11 }}>{a}</T></View>
          </View>
        ))}
      </Kart>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
        <Plan k="sirdas_ay" baslik="Aylık" alt="30 gün" />
        <Plan k="sirdas_yil" baslik="Yıllık" alt={yil ? `ayda ${Math.round(yil.fiyat / 12)} ₺` : ""} />
      </View>
      <Dugme yazi={sirdasMi(profil) ? "Üyeliğimi Uzat" : "Sırdaş Ol"} ikon="tac" style={{ marginTop: 14 }} onPress={al} yukleniyor={bekle} />
      <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 8 }}>Tek seferlik ödemedir, otomatik yenilenmez. Süre bitince istersen tekrar uzatırsın. Dijital hizmet anında başladığı için cayma hakkı bulunmaz.</T>
    </Ekran>
  );
}
