import { Image, Text, View } from "react-native";
import { tarotKartBul } from "@/lib/tarot";
import { renk, yazi } from "@/lib/tema";

/** Kart arkası: mor kadife üstüne altın varaklı ay, güneş ve yıldızlar. Destede 78 kez çizildiği için hazır görsel. */
export function KartArkasi({ genislik }: { genislik: number }) {
  return <Image source={require("../../assets/tarot/arka.png")} style={{ width: genislik, height: (genislik * 150) / 90 }} resizeMode="stretch" fadeDuration={0} />;
}

/**
 * Kapalı ya da açık tarot kartı. Açık kartta gerçek kart görseli (1909 Rider-Waite-Smith)
 * altın çerçeve içinde, altında Türkçe adı yazar. Ters kartta yalnız görsel döner.
 */
export function TarotKart({ genislik = 90, ad, id, ters }: { genislik?: number; ad?: string; id?: string; ters?: boolean }) {
  if (!ad && !id) return <KartArkasi genislik={genislik} />;
  const kart = tarotKartBul(id, ad);
  const isim = kart?.ad ?? ad ?? "";
  const pay = Math.max(2, genislik * 0.045);
  const gorselG = genislik - pay * 2;
  const gorselY = gorselG * 1.62;
  const yaziBoy = Math.max(7, genislik * 0.085);
  return (
    <View style={{ width: genislik, borderRadius: genislik * 0.07, padding: pay, backgroundColor: renk.kutu, borderWidth: 1.5, borderColor: renk.altin, shadowColor: renk.altin, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 8 }}>
      <View style={{ width: gorselG, height: gorselY, borderRadius: genislik * 0.035, overflow: "hidden", backgroundColor: renk.kutu }}>
        {kart ? (
          <Image source={kart.gorsel} style={{ width: "100%", height: "100%", transform: ters ? [{ rotate: "180deg" }] : undefined }} resizeMode="cover" />
        ) : (
          <KartArkasi genislik={gorselG} />
        )}
      </View>
      <View style={{ marginTop: pay, paddingVertical: pay * 0.8, borderRadius: genislik * 0.03, backgroundColor: renk.kutu, borderWidth: 0.6, borderColor: "rgba(243,200,104,0.6)" }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: renk.altinAcik, fontFamily: yazi.baslik, fontSize: yaziBoy, textAlign: "center", letterSpacing: 0.4 }}>
          {isim.toLocaleUpperCase("tr")}
        </Text>
      </View>
    </View>
  );
}
