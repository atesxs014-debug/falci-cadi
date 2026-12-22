import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Fincan } from "@/components/Cadi";
import { Ikon } from "@/components/Ikon";
import { Dugme, Kart, T } from "@/components/Ui";
import { altinYaz, tl } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { supabase, type MistikUrun } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

const ADET = 2;
// Kargolu ürün ADET'ten azsa kalan satırları Altınla alınan bu paketler doldurur.
const PAKETLER = ["fal_1", "mesaj_10"];

type Satir = { anahtar: string; ad: string; fiyat: string; yol: string; gorsel: React.ReactNode };

const DILIM = 8;
/** Dükkân tentesi: kartın mağaza olduğu ilk bakışta anlaşılsın. */
function Tente() {
  return (
    <View style={{ flexDirection: "row", height: 16 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {Array.from({ length: DILIM }, (_, k) => (
        <View key={k} style={{ flex: 1, backgroundColor: k % 2 ? renk.metin : renk.morKoyu, borderBottomLeftRadius: 9, borderBottomRightRadius: 9 }} />
      ))}
    </View>
  );
}

/** Ana sayfadaki mağaza kartı: ürünler görseli, adı ve fiyatıyla görünür, dokununca açılır. */
export function MagazaVitrini() {
  const { ayarlar } = useOturum();
  const acik = ayarlar?.mistik?.acik !== false;
  const [mistik, setMistik] = useState<MistikUrun[]>([]);

  // Her dönüşte yenilenir ki panelden eklenen ya da tükenen ürün hemen yansısın.
  useFocusEffect(useCallback(() => {
    if (!acik) { setMistik([]); return; }
    let iptal = false;
    supabase.from("mistik_urunler").select("*").eq("aktif", true).or("stok.is.null,stok.gt.0")
      .order("sira").order("id").limit(ADET)
      .then(({ data }) => { if (!iptal && data) setMistik(data as MistikUrun[]); });
    return () => { iptal = true; };
  }, [acik]));

  const satirlar: Satir[] = mistik.map((m) => ({
    anahtar: `m${m.id}`, ad: m.ad, fiyat: tl(m.fiyat), yol: `/urun/${m.id}`,
    gorsel: m.gorsel ? <Image source={{ uri: m.gorsel }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : <Ikon ad="isilti" boyut={18} renk={renk.altin} />,
  }));
  for (const k of PAKETLER) {
    const u = ayarlar?.urunler[k];
    if (!u || satirlar.length >= ADET) continue;
    satirlar.push({
      anahtar: k, ad: u.ad, fiyat: altinYaz(u.fiyat), yol: `/magaza?bolum=${u.mesaj ? "mesaj" : "fal"}`,
      gorsel: u.mesaj ? <Ikon ad="sohbet" boyut={18} renk={renk.pembe} /> : <Fincan genislik={26} />,
    });
  }

  return (
    <Kart altin dis={{ flex: 1, flexBasis: 0, minWidth: 0 }} style={{ padding: 0, overflow: "hidden", backgroundColor: renk.zeminPremium }}>
      <Tente />
      <View style={{ flex: 1, padding: 10, paddingTop: 6 }}>
        <View style={st.baslikSatir}>
          <Ikon ad="dukkan" boyut={17} renk={renk.altin} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={st.baslik}>CADI MAĞAZASI</Text>
        </View>
        <View style={{ gap: 5, marginTop: 6, marginBottom: 8 }}>
          {satirlar.map((u) => (
            <Pressable key={u.anahtar} onPress={() => router.push(u.yol as never)} accessibilityRole="button" accessibilityLabel={`${u.ad}, ${u.fiyat}`} style={st.satir}>
              <View style={st.gorsel}>{u.gorsel}</View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={st.ad}>{u.ad}</Text>
                <T tur="altin" style={{ fontSize: 12, lineHeight: 17 }}>{u.fiyat}</T>
              </View>
            </Pressable>
          ))}
        </View>
        {/* Raf boşken "Ürünler" sekmesi boş açılmasın diye paketlere gider. */}
        <Dugme style={{ marginTop: "auto" }} yazi="MAĞAZAYA GİR" kucuk onPress={() => router.push(mistik.length ? "/magaza?bolum=urun" : "/magaza?bolum=fal")} />
      </View>
    </Kart>
  );
}

const st = StyleSheet.create({
  baslikSatir: { flexDirection: "row", alignItems: "center", gap: 6 },
  baslik: { flexShrink: 1, color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 12, lineHeight: 20, letterSpacing: 0.3 },
  satir: { flexDirection: "row", alignItems: "center", gap: 8, padding: 4, borderRadius: 12, backgroundColor: "rgba(13,6,24,0.45)" },
  gorsel: { width: 34, height: 34, borderRadius: 10, overflow: "hidden", backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center" },
  ad: { color: renk.metin, fontFamily: yazi.kalin, fontSize: 12, lineHeight: 17 },
});
