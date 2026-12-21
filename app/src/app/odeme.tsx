import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Ikon } from "@/components/Ikon";
import { SatisOnayi, satisOnayiGovde, satisOnayiTamam } from "@/components/SatisOnayi";
import { Baslik, Dugme, Ekran, Kart, s, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { altinYaz, tl } from "@/lib/magaza";
import { fonksiyon, supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

const ETIKET: Record<string, string> = { fal_3: "%17", fal_5: "EN AVANTAJLI", mesaj_100: "EN AVANTAJLI", altin_1000: "EN AVANTAJLI" };

export default function Odeme() {
  const { urun: ilk, kod: ilkKod } = useLocalSearchParams<{ urun?: string; kod?: string }>();
  const { ayarlar, yenile } = useOturum();
  const [kod, setKod] = useState(ilkKod ?? "");
  const [indirim, setIndirim] = useState<{ kod: string; yuzde: number } | null>(null);
  const [kodBekle, setKodBekle] = useState(false);
  // Mesaj paketleri ve fal paketleri ayrı listelenir; hangisinin açılacağını gelen ürün belirler.
  // Uygulama artık kartla yalnızca Altın yükler; eski fal/mesaj bağlantıları da Altın yüklemeye düşer.
  const mesajMi = false;
  const onek = "altin_";
  const [secili, setSecili] = useState(ilk && ilk.startsWith(onek) ? ilk : "altin_100");
  const [bekle, setBekle] = useState(false);
  const [onay, setOnay] = useState({ onBilgi: false, anlikIfa: false });
  const urunler = Object.entries(ayarlar?.urunler ?? {}).filter(([k]) => k.startsWith(onek));
  const u = ayarlar?.urunler[secili];
  const fiyat = u ? (indirim ? Math.max(1, Math.round(u.fiyat * (100 - indirim.yuzde)) / 100) : u.fiyat) : undefined;

  const kodUygula = async () => {
    setKodBekle(true);
    const { data, error } = await supabase.rpc("kod_kullan", { p_kod: kod.trim() });
    setKodBekle(false);
    const r = data as { gecerli: boolean; tur?: string; yuzde?: number; kod?: string; mesaj: string } | null;
    if (error || !r) return Alert.alert("Kod", "Kod kontrol edilemedi, tekrar dene.");
    if (!r.gecerli) return Alert.alert("Kod", r.mesaj);
    if (r.tur === "indirim") setIndirim({ kod: r.kod!, yuzde: r.yuzde! });
    else { Alert.alert("Hediye 🎁", r.mesaj); setKod(""); yenile(); }
  };

  const ode = async () => {
    setBekle(true);
    try {
      const { adres, siparis_no } = await fonksiyon<{ adres: string; siparis_no: string }>("odeme-baslat", { urun: secili, kod: indirim?.kod, onay: satisOnayiGovde(onay, true) });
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
      <Baslik ust="ÖDEME" baslik="Altın Yükle" sag={
        <View style={{ flexDirection: "row", gap: 5, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ikon ad="kalkan" boyut={12} renk={renk.yesil} /><T style={{ fontSize: 12 }}>Güvenli</T>
        </View>} />
      <Kart altin style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center" }}><AltinPara boyut={44} /></View>
        <View style={{ flex: 1 }}>
          <T tur="soluk" style={{ fontSize: 12 }}>Seçilen paket</T>
          <T tur="kalin" style={{ fontSize: 15 }}>{u?.altin ? altinYaz(u.altin) : u?.ad ?? "—"}</T>
          <T tur="soluk" style={{ fontSize: 12 }}>Fal, sohbet ve Sırdaş için Mağazada harcanır</T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          {indirim && <Text style={{ color: renk.cokSoluk, textDecorationLine: "line-through", fontSize: 13 }}>{tl(u?.fiyat)}</Text>}
          <Text style={{ color: renk.altin, fontFamily: yazi.siyah, fontSize: 22 }}>{fiyat === undefined ? "—" : tl(fiyat)}</Text>
        </View>
      </Kart>
      {indirim ? (
        <Kart style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
          <Ikon ad="yildiz" boyut={18} renk={renk.yesil} />
          <T style={{ flex: 1 }}><T tur="kalin">{indirim.kod}</T> · %{indirim.yuzde} indirim uygulandı</T>
          <Pressable onPress={() => setIndirim(null)}><T tur="soluk">Kaldır</T></Pressable>
        </Kart>
      ) : (
        <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          <TextInput value={kod} onChangeText={setKod} autoCapitalize="characters" autoCorrect={false} placeholder="İndirim veya hediye kodu" placeholderTextColor={renk.cokSoluk} style={[s.girdi, { flex: 1, paddingVertical: 9 }]} />
          <Dugme yazi="Uygula" tur="cizgi" onPress={kodUygula} yukleniyor={kodBekle} devreDisi={kod.trim().length < 3} />
        </View>
      )}
      <T tur="kalin" style={{ marginTop: 16, marginBottom: 8 }}>Paketler</T>
      {urunler.length === 0 && <T tur="soluk" style={{ marginBottom: 8 }}>Paketler yükleniyor… Uzun sürerse internet bağlantını kontrol et.</T>}
      {urunler.map(([k, v]) => {
        const sec = k === secili;
        return (
          <Pressable key={k} onPress={() => setSecili(k)} accessibilityRole="radio" accessibilityState={{ checked: sec }}>
            <Kart style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 12, borderWidth: sec ? 1.5 : 1, borderColor: sec ? renk.altin : renk.kenar }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: sec ? renk.altin : renk.cokSoluk, alignItems: "center", justifyContent: "center" }}>
                {sec && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: renk.altin }} />}
              </View>
              <View style={{ flex: 1 }}>
                <T tur="kalin">{v.altin ? altinYaz(v.altin) : v.ad}</T>
                <T tur="soluk" style={{ fontSize: 12 }}>{v.altin ? (v.altin > v.fiyat ? `${tl(v.fiyat)} + ${v.altin - v.fiyat} hediye Altın` : "Bonussuz, ne yüklersen o") : v.mesaj ? `Mesaj başı ${(v.fiyat / v.mesaj).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺` : v.fal && v.fal > 1 ? `Fal başı ${Math.round(v.fiyat / v.fal)} ₺` : "Tek seferlik detaylı yorum"}</T>
              </View>
              {ETIKET[k] && <View style={{ borderWidth: 1, borderColor: renk.pembe, backgroundColor: "rgba(244,114,182,0.2)", borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, marginRight: 4 }}><Text style={{ color: renk.pembeAcik, fontSize: 12, fontFamily: yazi.cokKalin }}>{ETIKET[k]}</Text></View>}
              <Text style={{ color: sec ? renk.altin : "#fff", fontFamily: yazi.siyah, fontSize: 16 }}>{tl(indirim ? Math.max(1, Math.round(v.fiyat * (100 - indirim.yuzde)) / 100) : v.fiyat)}</Text>
            </Kart>
          </Pressable>
        );
      })}
      <Kart style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Ikon ad="kart" boyut={24} renk={renk.lila} />
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ fontSize: 14 }}>Kredi / Banka Kartı</T>
          <T tur="soluk" style={{ fontSize: 12 }}>Ödeme Shopier güvenli ödeme sayfasında alınır</T>
        </View>
        <Ikon ad="kilit" boyut={18} renk={renk.yesil} />
      </Kart>
      <SatisOnayi dijital deger={onay} degis={setOnay} />
      <Dugme yazi={`Siparişi onayla ve öde ${fiyat === undefined ? "" : `· ${tl(fiyat)}`}`} ikon="kilit" style={{ marginTop: 12 }} onPress={ode} yukleniyor={bekle} devreDisi={!u || !satisOnayiTamam(onay, true)} />
      <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 8 }}>Fiyatlara KDV dâhildir; ek ücret yoktur. Siparişi onayladığında ödeme yükümlülüğü altına girersin.{"\n"}Ödeme onaylanınca Altının hemen hesabına yüklenir. Kart bilgilerin uygulamada saklanmaz.</T>
    </Ekran>
  );
}
