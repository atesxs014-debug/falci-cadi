import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Alert, Image, Pressable, Switch, Text, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Ikon } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Kart, T } from "@/components/Ui";
import { altinYaz } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { enCokAltin, fonksiyon, supabase, type MistikUrun } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

/** Fiziksel mistik ürün: kartla Shopier'de ödenir, Altın yalnızca sınırlı indirim olarak kullanılır. */
export default function UrunDetay() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profil, ayarlar } = useOturum();
  const [m, setM] = useState<MistikUrun | null | undefined>(undefined);
  const [altinKullan, setAltinKullan] = useState(true);
  const [bekle, setBekle] = useState(false);
  const yuzde = ayarlar?.mistik?.altin_max_yuzde ?? 20;

  useEffect(() => {
    supabase.from("mistik_urunler").select("id, ad, aciklama, fiyat, gorsel, stok, sira").eq("id", Number(id)).eq("aktif", true).maybeSingle()
      .then(({ data }) => setM((data as MistikUrun | null) ?? null));
  }, [id]);

  if (m === undefined) return <Ekran><Baslik baslik="Ürün" /><T tur="soluk">Yükleniyor…</T></Ekran>;
  if (m === null) return <Ekran><Baslik baslik="Ürün" /><T tur="soluk">Bu ürün artık satışta değil.</T></Ekran>;

  const fiyat = Number(m.fiyat);
  const bakiye = profil?.altin ?? 0;
  const enCok = enCokAltin(fiyat, yuzde);
  const indirim = altinKullan ? Math.min(enCok, bakiye) : 0;
  const odenecek = Math.round((fiyat - indirim) * 100) / 100;
  const tukendi = m.stok !== null && m.stok <= 0;

  const ode = async () => {
    setBekle(true);
    try {
      const { adres, siparis_no } = await fonksiyon<{ adres: string; siparis_no: string }>("odeme-baslat", { mistik: m.id, altin: indirim });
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
      <Baslik ust="MİSTİK ÜRÜN" baslik={m.ad} />
      {m.gorsel ? <Image source={{ uri: m.gorsel }} style={{ width: "100%", aspectRatio: 1, borderRadius: 18 }} resizeMode="cover" />
        : <View style={{ width: "100%", aspectRatio: 1.4, borderRadius: 18, backgroundColor: "#2e1260", alignItems: "center", justifyContent: "center" }}><Ikon ad="isilti" boyut={64} renk={renk.altin} /></View>}

      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 14 }}>
        <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 24 }}>{fiyat.toLocaleString("tr-TR")} ₺</Text>
        <T tur="soluk" style={{ fontSize: 11 }}>Kargo dahil{m.stok !== null && m.stok > 0 && m.stok <= 5 ? ` · son ${m.stok} adet` : ""}</T>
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

      <Dugme yazi={tukendi ? "Tükendi" : `Shopier ile Öde · ${odenecek.toLocaleString("tr-TR")} ₺`} ikon="kilit" style={{ marginTop: 14 }}
        onPress={ode} yukleniyor={bekle} devreDisi={tukendi} />
      <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 8 }}>
        Teslimat adresin ve kart bilgin Shopier güvenli ödeme sayfasında alınır.{"\n"}
        Ödeme tamamlanmazsa kullandığın Altın hesabına geri döner.{"\n"}
        Ambalajı açılmamış ürünlerde 14 gün içinde cayma hakkın vardır. Altın nakde çevrilmez.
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
