import { router } from "expo-router";
import { Fragment } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Fincan } from "@/components/Cadi";
import { Ikon } from "@/components/Ikon";
import { Dugme, Kart, T } from "@/components/Ui";
import { useReklamDurumu } from "@/lib/fal";
import { renk, yazi } from "@/lib/tema";

/** Ana sayfadaki reklam kartı: ödül üstte, izlenecek reklamlar adım adım altta. */
export function ReklamKarti() {
  const { izlenen, gereken, hazir, beklemede } = useReklamDurumu();
  const kalan = gereken - izlenen;
  return (
    <Kart dis={{ flex: 1, flexBasis: 0, minWidth: 0 }} style={{ padding: 10, borderColor: "rgba(183,124,255,0.4)", backgroundColor: renk.zeminFal }}>
      <View style={st.odul}>
        <View style={st.fincan}><Fincan genislik={36} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={st.baslik}>1 FAL</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={st.bedava}>BEDAVA</Text>
        </View>
      </View>
      <View style={st.adimlar}>
        {Array.from({ length: gereken }, (_, k) => {
          const tamam = k < izlenen, sirada = k === izlenen;
          return (
            <Fragment key={k}>
              {k > 0 && <View style={[st.cizgi, k <= izlenen && { backgroundColor: renk.altin }]} />}
              <View style={[st.adim, tamam ? { backgroundColor: renk.altin, borderColor: renk.altin } : sirada && { borderColor: renk.mor, backgroundColor: renk.morKoyu }]}>
                <Ikon ad={tamam ? "tik" : "oynat"} boyut={14} renk={tamam ? renk.yazi : sirada ? "#fff" : renk.cokSoluk} />
              </View>
            </Fragment>
          );
        })}
      </View>
      <T tur="soluk" style={st.aciklama}>{beklemede ? "Yeni hakkın yakında açılacak" : hazir ? "Bedava falın hazır!" : `${kalan} reklam izle, falın bizden`}</T>
      <Dugme kucuk style={{ marginTop: "auto" }} yazi={beklemede ? "YAKINDA" : `İZLE (${izlenen}/${gereken})`} ikon={beklemede ? undefined : "oynat"} tur="mor" onPress={() => router.push("/reklam")} />
    </Kart>
  );
}

const st = StyleSheet.create({
  odul: { flexDirection: "row", alignItems: "center", gap: 8 },
  fincan: { width: 46, height: 46, borderRadius: 14, backgroundColor: renk.kutu, borderWidth: 1, borderColor: "rgba(183,124,255,0.35)", alignItems: "center", justifyContent: "center" },
  baslik: { color: renk.metin, fontFamily: yazi.cokKalin, fontSize: 13, lineHeight: 18 },
  bedava: { color: renk.altin, fontFamily: yazi.siyah, fontSize: 17, lineHeight: 23 },
  adimlar: { flex: 1, flexDirection: "row", alignItems: "center", marginVertical: 6, paddingHorizontal: 4 },
  adim: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.16)", backgroundColor: "rgba(13,6,24,0.45)", alignItems: "center", justifyContent: "center" },
  cizgi: { flex: 1, height: 3, backgroundColor: "rgba(255,255,255,0.16)" },
  aciklama: { fontSize: 11, lineHeight: 15, textAlign: "center", marginBottom: 7 },
});
