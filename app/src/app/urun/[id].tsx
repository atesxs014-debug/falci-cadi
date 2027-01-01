import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Image, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Ikon } from "@/components/Ikon";
import { OneriKarti } from "@/components/OneriKarti";
import { SatisOnayi, satisOnayiGovde, satisOnayiTamam } from "@/components/SatisOnayi";
import { Anahtar, Baslik, Dugme, Ekran, Kart, s as ui, SABIT_KAYDIRMA, T } from "@/components/Ui";
import { altinYaz, tl } from "@/lib/magaza";
import { odemeyeGit } from "@/lib/odeme";
import { oneriDurumu, type OneriDurumu } from "@/lib/oneri";
import { sadakatDurumu, sadakatHakki, type SadakatDurumu } from "@/lib/sadakat";
import { useOturum } from "@/lib/oturum";
import { enCokAltin, indirimYuzde, supabase, type MistikUrun } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

/** Cadı Mağazası ürünü (fiziksel): kartla Shopier'de ödenir, Altın yalnızca sınırlı indirim olarak kullanılır. */
export default function UrunDetay() {
  const { id, kod } = useLocalSearchParams<{ id: string; /** ürün linkinden gelen öneri kodu */ kod?: string }>();
  const { profil, ayarlar } = useOturum();
  const [m, setM] = useState<MistikUrun | null | undefined>(undefined);
  const [altinKullan, setAltinKullan] = useState(true);
  const [bekle, setBekle] = useState(false);
  const [foto, setFoto] = useState(0);
  const [onay, setOnay] = useState({ onBilgi: false, anlikIfa: false });
  const [oneri, setOneri] = useState<OneriDurumu | null>(null);
  const [oneriKodu, setOneriKodu] = useState("");
  const [hakKullan, setHakKullan] = useState(true);
  const [sadakat, setSadakat] = useState<SadakatDurumu | null>(null);
  const [sadakatKullan, setSadakatKullan] = useState(true);
  useEffect(() => { oneriDurumu().then(setOneri); sadakatDurumu().then(setSadakat); }, []);
  // Linkteki kod kutuya yazılır; kullanıcı görür, isterse siler. Kendi linkiyse boş kalır.
  useEffect(() => { if (kod && oneri && kod.toUpperCase() !== oneri.kod) setOneriKodu(kod.toUpperCase().slice(0, 16)); }, [kod, oneri]);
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
  const sadakatYuzde = sadakatHakki(sadakat);
  const sadakatIndirim = sadakatKullan ? Math.round(fiyat * sadakatYuzde) / 100 : 0;
  // İki indirim birleşmez: müşteri indirimi kullanılıyorsa öneri hakkı sonraya kalır.
  const oneriIndirim = !sadakatIndirim && oneri && oneri.hak > 0 && hakKullan ? Math.round(fiyat * oneri.yuzde) / 100 : 0;
  const enCok = Math.min(enCokAltin(fiyat, yuzde), Math.max(0, Math.floor(fiyat - oneriIndirim - sadakatIndirim) - 1));
  const indirim = altinKullan ? Math.min(enCok, bakiye) : 0;
  const odenecek = Math.round((fiyat - indirim - oneriIndirim - sadakatIndirim) * 100) / 100;
  const tukendi = m.stok !== null && m.stok <= 0;
  const fotolar = [m.gorsel, ...(m.gorseller ?? [])].filter((g): g is string => !!g && g.startsWith("https://"));
  const yuzdeIndirim = indirimYuzde(m);

  const ode = async () => {
    setBekle(true);
    try {
      await odemeyeGit({ mistik: m.id, altin: indirim, oneri: oneri?.acik ? oneriKodu.trim() : "", oneri_hakki: oneriIndirim > 0, sadakat: sadakatIndirim > 0, onay: satisOnayiGovde(onay, false) });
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
          <ScrollView horizontal pagingEnabled {...SABIT_KAYDIRMA} style={{ borderRadius: 20 }}
            onMomentumScrollEnd={(e) => setFoto(Math.round(e.nativeEvent.contentOffset.x / galeriGenislik))}>
            {fotolar.map((g) => <Image key={g} source={{ uri: g }} style={{ width: galeriGenislik, aspectRatio: 1 }} resizeMode="cover" />)}
          </ScrollView>
          {fotolar.length > 1 && (
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 5, marginTop: 8 }}>
              {fotolar.map((g, i) => <View key={g} style={{ width: i === foto ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === foto ? renk.altin : "rgba(255,255,255,0.25)" }} />)}
            </View>
          )}
        </View>
      ) : <View style={{ width: "100%", aspectRatio: 1.4, borderRadius: 20, backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center" }}><Ikon ad="isilti" boyut={64} renk={renk.altin} /></View>}

      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 24 }}>{tl(fiyat)}</Text>
          {yuzdeIndirim > 0 && <Text style={{ color: renk.soluk, fontFamily: yazi.normal, fontSize: 14, textDecorationLine: "line-through" }}>{tl(Number(m.eski_fiyat))}</Text>}
          {yuzdeIndirim > 0 && <Text style={{ color: renk.pembe, fontFamily: yazi.cokKalin, fontSize: 12 }}>%{yuzdeIndirim}</Text>}
        </View>
        <T tur="soluk" style={{ fontSize: 12 }}>Kargo bedava{m.stok !== null && m.stok > 0 && m.stok <= 5 ? ` · son ${m.stok} adet` : ""}</T>
      </View>
      {m.aciklama && <T style={{ marginTop: 8, lineHeight: 21 }}>{m.aciklama}</T>}

      <Kart altin style={{ marginTop: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <AltinPara boyut={30} />
          <View style={{ flex: 1 }}>
            <T tur="kalin">Altınımla indirim al</T>
            <T tur="soluk" style={{ fontSize: 12 }}>Fiyatın %{yuzde}'sine kadar · 1 Altın = 1 ₺ · bakiyen {altinYaz(bakiye)}</T>
          </View>
          <Anahtar etiket="Altınımla indirim al" deger={altinKullan && bakiye > 0} devreDisi={bakiye <= 0} degis={setAltinKullan} />
        </View>
        {bakiye <= 0 && (
          <Pressable onPress={() => router.push("/kazan")}><T tur="altin" style={{ fontSize: 12, marginTop: 8 }}>Altının yok. Reklam, anket ve görevlerle kazan ›</T></Pressable>
        )}
      </Kart>

      {sadakatYuzde > 0 && (
        <Kart altin style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Ikon ad="hediye" boyut={24} renk={renk.altin} />
          <View style={{ flex: 1 }}>
            <T tur="kalin">%{sadakatYuzde} müşteri indirimimi kullan</T>
            <T tur="soluk" style={{ fontSize: 12 }}>{sadakat?.alinan} ürün aldığın için kazandın · bir üründe geçer</T>
          </View>
          <Anahtar etiket="Müşteri indirimimi kullan" deger={sadakatKullan} degis={setSadakatKullan} />
        </Kart>
      )}

      {!!oneri && oneri.hak > 0 && !sadakatIndirim && (
        <Kart style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Ikon ad="hediye" boyut={24} renk={renk.altin} />
          <View style={{ flex: 1 }}>
            <T tur="kalin">Öneri indirimimi kullan (%{oneri.yuzde})</T>
            <T tur="soluk" style={{ fontSize: 12 }}>{oneri.hak} hakkın var · her hak bir üründe geçer</T>
          </View>
          <Anahtar etiket="Öneri indirimimi kullan" deger={hakKullan} degis={setHakKullan} />
        </Kart>
      )}

      {oneri?.acik && !tukendi && (
        <Kart style={{ marginTop: 10 }}>
          <T tur="kalin" style={{ fontSize: 13 }}>Öneri kodu (isteğe bağlı)</T>
          <T tur="soluk" style={{ fontSize: 12, marginTop: 2, marginBottom: 8 }}>Bu ürünü sana biri önerdiyse kodunu yaz. Ödeyeceğin tutar değişmez, satış ona yazılır.</T>
          <TextInput value={oneriKodu} onChangeText={setOneriKodu} autoCapitalize="characters" autoCorrect={false} maxLength={16}
            accessibilityLabel="Öneri kodu" placeholder="CADI-XXXX" placeholderTextColor={renk.cokSoluk} style={ui.girdi} />
        </Kart>
      )}

      <Kart style={{ marginTop: 10 }}>
        <Satir sol="Ürün fiyatı" sag={`${tl(fiyat)}`} />
        {indirim > 0 && <Satir sol={`Altın indirimi (${indirim} Altın)`} sag={`−${tl(indirim)}`} yesil />}
        {sadakatIndirim > 0 && <Satir sol={`Müşteri indirimi (%${sadakatYuzde})`} sag={`−${tl(sadakatIndirim)}`} yesil />}
        {oneriIndirim > 0 && <Satir sol={`Öneri indirimi (%${oneri?.yuzde})`} sag={`−${tl(oneriIndirim)}`} yesil />}
        <Satir sol="Kargo" sag="Ücretsiz" />
        <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.08)", marginVertical: 6 }} />
        <Satir sol="Kartla ödenecek" sag={`${tl(odenecek)}`} kalin />
      </Kart>

      {!tukendi && <SatisOnayi dijital={false} deger={onay} degis={setOnay} />}
      <Dugme yazi={tukendi ? "Tükendi" : `Siparişi onayla ve öde · ${tl(odenecek)}`} ikon="kilit" style={{ marginTop: 12 }}
        onPress={ode} yukleniyor={bekle} devreDisi={tukendi || !satisOnayiTamam(onay, false)} />
      <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 8 }}>
        Fiyata KDV ve kargo dâhildir; ek ücret yoktur. Siparişi onayladığında ödeme yükümlülüğü altına girersin.{"\n"}
        Teslimat adresin ve kart bilgin Shopier güvenli ödeme sayfasında alınır. En geç 30 gün içinde teslim edilir.{"\n"}
        Ödeme tamamlanmazsa kullandığın Altın ve indirim hakkı hesabına geri döner.{"\n"}
        Teslimden itibaren 14 gün içinde cayma hakkın vardır (ambalajı açılmış hijyen ürünleri hariç). Altın nakde çevrilmez.
      </T>
      {oneri?.acik && <OneriKarti d={oneri} urun={{ id: m.id, ad: m.ad }} />}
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
