import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Alert, Image, Pressable, ScrollView, Switch, Text, useWindowDimensions, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Ikon } from "@/components/Ikon";
import { SatisOnayi, satisOnayiGovde, satisOnayiTamam } from "@/components/SatisOnayi";
import { Baslik, Dugme, Ekran, Kart, SABIT_KAYDIRMA, T } from "@/components/Ui";
import { altinYaz } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { enCokAltin, fonksiyon, indirimYuzde, supabase, type MistikUrun } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

/** Cadı Mağazası ürünü (fiziksel): kartla Shopier'de ödenir, Altın yalnızca sınırlı indirim olarak kullanılır. */
export default function UrunDetay() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profil, ayarlar } = useOturum();
  const [m, setM] = useState<MistikUrun | null | undefined>(undefined);
  const [altinKullan, setAltinKullan] = useState(true);
  const [bekle, setBekle] = useState(false);
  const [foto, setFoto] = useState(0);
  const [onay, setOnay] = useState({ onBilgi: false, anlikIfa: false });
  const { width } = useWindowDimensions();
  const galeriGenislik = width - 32; // Ekran yatay boşluğu (16 + 16)
  const yuzde = ayarlar?.mistik?.altin_max_yuzde ?? 20;

  useEffect(() => {
    supabase.from("mistik_urunler").select("*").eq("id", Number(id)).eq("aktif", true).maybeSingle()
      .then(({ data }) => setM((data as MistikUrun | null) ?? null));
  }, [id]);

  if (m === undefined) return <Ekran><Baslik ust="CADI MAĞAZASI" baslik="Ürün" /><T tur="soluk">Yükleniyor…</T></Ekran>;
  if (m === null) return <Ekran><Baslik ust="CADI MAĞAZASI" baslik="Ürün" /><T tur="soluk">Bu ürün artık satışta değil.</T></Ekran>;

  const fiyat = Number(m.fiyat);
  const bakiye = profil?.altin ?? 0;
  const enCok = enCokAltin(fiyat, yuzde);
  const indirim = altinKullan ? Math.min(enCok, bakiye) : 0;
  const odenecek = Math.round((fiyat - indirim) * 100) / 100;
  const tukendi = m.stok !== null && m.stok <= 0;
  const fotolar = [m.gorsel, ...(m.gorseller ?? [])].filter((g): g is string => !!g && g.startsWith("https://"));
  const yuzdeIndirim = indirimYuzde(m);

  const ode = async () => {
    setBekle(true);
    try {
      const { adres, siparis_no } = await fonksiyon<{ adres: string; siparis_no: string }>("odeme-baslat", { mistik: m.id, altin: indirim, onay: satisOnayiGovde(onay, false) });
      // Shopier sayfasında kart ve teslimat adresi alınır; onay sunucuya bildirimle gelir.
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
      <Baslik ust={m.kategori ? `CADI MAĞAZASI · ${m.kategori.toLocaleUpperCase("tr")}` : "CADI MAĞAZASI"} baslik={m.ad} />
      {fotolar.length > 0 ? (
        <View>
          <ScrollView horizontal pagingEnabled {...SABIT_KAYDIRMA} style={{ borderRadius: 18 }}
            onMomentumScrollEnd={(e) => setFoto(Math.round(e.nativeEvent.contentOffset.x / galeriGenislik))}>
            {fotolar.map((g) => <Image key={g} source={{ uri: g }} style={{ width: galeriGenislik, aspectRatio: 1 }} resizeMode="cover" />)}
          </ScrollView>
          {fotolar.length > 1 && (
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 5, marginTop: 8 }}>
              {fotolar.map((g, i) => <View key={g} style={{ width: i === foto ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === foto ? renk.altin : "rgba(255,255,255,0.25)" }} />)}
            </View>
          )}
        </View>
      ) : <View style={{ width: "100%", aspectRatio: 1.4, borderRadius: 18, backgroundColor: "#2e1260", alignItems: "center", justifyContent: "center" }}><Ikon ad="isilti" boyut={64} renk={renk.altin} /></View>}

      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 24 }}>{fiyat.toLocaleString("tr-TR")} ₺</Text>
          {yuzdeIndirim > 0 && <Text style={{ color: renk.soluk, fontFamily: yazi.normal, fontSize: 14, textDecorationLine: "line-through" }}>{Number(m.eski_fiyat).toLocaleString("tr-TR")} ₺</Text>}
          {yuzdeIndirim > 0 && <Text style={{ color: renk.pembe, fontFamily: yazi.cokKalin, fontSize: 12 }}>%{yuzdeIndirim}</Text>}
        </View>
        <T tur="soluk" style={{ fontSize: 11 }}>Kargo bedava{m.stok !== null && m.stok > 0 && m.stok <= 5 ? ` · son ${m.stok} adet` : ""}</T>
      </View>
      {m.aciklama && <T style={{ marginTop: 8, lineHeight: 21 }}>{m.aciklama}</T>}

      <Kart altin style={{ marginTop: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <AltinPara boyut={30} />
          <View style={{ flex: 1 }}>
            <T tur="kalin">Altınımla indirim al</T>
            <T tur="soluk" style={{ fontSize: 11 }}>Fiyatın %{yuzde}'sine kadar · 1 Altın = 1 ₺ · bakiyen {altinYaz(bakiye)}</T>
          </View>
          <Switch value={altinKullan && bakiye > 0} disabled={bakiye <= 0} onValueChange={setAltinKullan}
            trackColor={{ true: renk.altin, false: "#4b3570" }} thumbColor="#fff" />
        </View>
        {bakiye <= 0 && (
          <Pressable onPress={() => router.push("/kazan")}><T tur="altin" style={{ fontSize: 11.5, marginTop: 8 }}>Altının yok. Reklam, anket ve görevlerle kazan ›</T></Pressable>
        )}
      </Kart>

      <Kart style={{ marginTop: 10 }}>
        <Satir sol="Ürün fiyatı" sag={`${fiyat.toLocaleString("tr-TR")} ₺`} />
        {indirim > 0 && <Satir sol={`Altın indirimi (${indirim} Altın)`} sag={`−${indirim.toLocaleString("tr-TR")} ₺`} yesil />}
        <Satir sol="Kargo" sag="Ücretsiz" />
        <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.08)", marginVertical: 6 }} />
        <Satir sol="Kartla ödenecek" sag={`${odenecek.toLocaleString("tr-TR")} ₺`} kalin />
      </Kart>

      {!tukendi && <SatisOnayi dijital={false} deger={onay} degis={setOnay} />}
      <Dugme yazi={tukendi ? "Tükendi" : `Siparişi onayla ve öde · ${odenecek.toLocaleString("tr-TR")} ₺`} ikon="kilit" style={{ marginTop: 12 }}
        onPress={ode} yukleniyor={bekle} devreDisi={tukendi || !satisOnayiTamam(onay, false)} />
      <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 8 }}>
        Fiyata KDV ve kargo dâhildir; ek ücret yoktur. Siparişi onayladığında ödeme yükümlülüğü altına girersin.{"\n"}
        Teslimat adresin ve kart bilgin Shopier güvenli ödeme sayfasında alınır. En geç 30 gün içinde teslim edilir.{"\n"}
        Ödeme tamamlanmazsa kullandığın Altın hesabına geri döner.{"\n"}
        Teslimden itibaren 14 gün içinde cayma hakkın vardır (ambalajı açılmış hijyen ürünleri hariç). Altın nakde çevrilmez.
      </T>
    </Ekran>
  );
}

function Satir({ sol, sag, yesil, kalin }: { sol: string; sag: string; yesil?: boolean; kalin?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
      <T tur={kalin ? "kalin" : "soluk"} style={{ fontSize: kalin ? 14 : 12.5 }}>{sol}</T>
      <Text style={{ color: yesil ? renk.yesil : kalin ? renk.altin : "#fff", fontFamily: kalin ? yazi.siyah : yazi.kalin, fontSize: kalin ? 16 : 13 }}>{sag}</Text>
    </View>
  );
}
