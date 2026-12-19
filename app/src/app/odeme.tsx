import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Fincan } from "@/components/Cadi";
import { Ikon } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Kart, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { fonksiyon } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

const ETIKET: Record<string, string> = { fal_3: "%17", fal_5: "EN AVANTAJLI", mesaj_100: "EN AVANTAJLI" };

export default function Odeme() {
  const { urun: ilk } = useLocalSearchParams<{ urun?: string }>();
  const { ayarlar } = useOturum();
  // Mesaj paketleri ve fal paketleri ayrı listelenir; hangisinin açılacağını gelen ürün belirler.
  const mesajMi = !!ilk?.startsWith("mesaj_");
  const onek = mesajMi ? "mesaj_" : "fal_";
  const [secili, setSecili] = useState(ilk && ilk.startsWith(onek) ? ilk : `${onek}${mesajMi ? 10 : 1}`);
  const [bekle, setBekle] = useState(false);
  const urunler = Object.entries(ayarlar?.urunler ?? {}).filter(([k]) => k.startsWith(onek));
  const u = ayarlar?.urunler[secili];

  const ode = async () => {
    setBekle(true);
    try {
      const { adres, siparis_no } = await fonksiyon<{ adres: string; siparis_no: string }>("odeme-baslat", { urun: secili });
      // Shopier ödeme sayfası açılır; onay sunucuya bildirimle gelir, sonuç ekranı siparişi takip eder.
      await WebBrowser.openBrowserAsync(adres);
      router.replace(`/odeme-sonuc?siparis=${siparis_no}`);
    } catch (e) {
      Alert.alert("Ödeme", (e as Error).message);
    } finally {
      setBekle(false);
    }
  };

  return (
    <Ekran>
      <Baslik ust="ÖDEME" baslik={mesajMi ? "Mesaj Satın Al" : "Fal Satın Al"} sag={
        <View style={{ flexDirection: "row", gap: 5, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ikon ad="kalkan" boyut={12} renk={renk.yesil} /><T style={{ fontSize: 11 }}>Güvenli</T>
        </View>} />
      <Kart altin style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: "#2e1260", alignItems: "center", justifyContent: "center" }}>{mesajMi ? <Ikon ad="kalp" boyut={30} renk={renk.pembe} /> : <Fincan genislik={48} />}</View>
        <View style={{ flex: 1 }}>
          <T tur="soluk" style={{ fontSize: 11 }}>Seçilen paket</T>
          <T tur="kalin" style={{ fontSize: 15 }}>{u?.ad ?? "—"}</T>
          <T tur="soluk" style={{ fontSize: 11 }}>{mesajMi ? "Cadı Falı ile sohbette kullanılır" : "Kahve, tarot, rüya, el falı… hepsinde geçerli"}</T>
        </View>
        <Text style={{ color: renk.altin, fontFamily: yazi.siyah, fontSize: 22 }}>{u?.fiyat} ₺</Text>
      </Kart>
      <T tur="kalin" style={{ marginTop: 16, marginBottom: 8 }}>Paketler</T>
      {urunler.map(([k, v]) => {
        const sec = k === secili;
        return (
          <Pressable key={k} onPress={() => setSecili(k)}>
            <Kart style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 12, borderWidth: sec ? 1.5 : 1, borderColor: sec ? renk.altin : renk.kenar }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: sec ? renk.altin : "#6b5a88", alignItems: "center", justifyContent: "center" }}>
                {sec && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: renk.altin }} />}
              </View>
              <View style={{ flex: 1 }}>
                <T tur="kalin">{v.ad}</T>
                <T tur="soluk" style={{ fontSize: 11 }}>{v.mesaj ? `Mesaj başı ${(v.fiyat / v.mesaj).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺` : v.fal && v.fal > 1 ? `Fal başı ${Math.round(v.fiyat / v.fal)} ₺` : "Tek seferlik detaylı yorum"}</T>
              </View>
              {ETIKET[k] && <View style={{ borderWidth: 1, borderColor: renk.pembe, backgroundColor: "rgba(244,114,182,0.2)", borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginRight: 4 }}><Text style={{ color: "#f9a8d4", fontSize: 10.5, fontFamily: yazi.cokKalin }}>{ETIKET[k]}</Text></View>}
              <Text style={{ color: sec ? renk.altin : "#fff", fontFamily: yazi.siyah, fontSize: 16 }}>{v.fiyat} ₺</Text>
            </Kart>
          </Pressable>
        );
      })}
      <Kart style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Ikon ad="kart" boyut={24} renk={renk.lila} />
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ fontSize: 13.5 }}>Kredi / Banka Kartı</T>
          <T tur="soluk" style={{ fontSize: 11 }}>Ödeme Shopier güvenli ödeme sayfasında alınır</T>
        </View>
        <Ikon ad="kilit" boyut={18} renk={renk.yesil} />
      </Kart>
      <Dugme yazi={`Shopier ile Öde · ${u?.fiyat ?? ""} ₺`} ikon="kilit" style={{ marginTop: 14 }} onPress={ode} yukleniyor={bekle} />
      <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 8 }}>Ödeme onaylanınca {mesajMi ? "mesajların" : "fal hakkın"} hemen hesabına tanımlanır.{"\n"}Kart bilgilerin uygulamada saklanmaz. Dijital hizmet anında ifa edildiği için cayma hakkı bulunmaz (kullanılmamış haklar 14 gün içinde iade edilir).</T>
    </Ekran>
  );
}
