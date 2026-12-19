import { Image, Text, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { tarotKartBul } from "@/lib/tarot";
import { renk, yazi } from "@/lib/tema";

const ALTIN = "#e9c46a";

/** Kart arkası: mor kadife üstüne altın varaklı ay, güneş ve yıldızlar. */
function KartArkasi({ genislik }: { genislik: number }) {
  const y = (genislik * 150) / 90;
  const kose = (x: number, yy: number, r: number) => (
    <G transform={`translate(${x} ${yy}) rotate(${r})`}>
      <Path d="M0 0 Q7 1 9 9 Q1 7 0 0Z" fill={ALTIN} fillOpacity={0.9} />
      <Circle cx="11" cy="11" r="1.2" fill={ALTIN} />
    </G>
  );
  const yildizlar = [[20, 30], [70, 32], [16, 62], [74, 88], [22, 118], [68, 120], [45, 22], [45, 128], [30, 46], [60, 104]];
  return (
    <Svg width={genislik} height={y} viewBox="0 0 90 150">
      <Defs>
        <RadialGradient id="ka" cx="50%" cy="50%" r="65%">
          <Stop offset="0" stopColor="#5b21b6" />
          <Stop offset="0.6" stopColor="#2e1065" />
          <Stop offset="1" stopColor="#140726" />
        </RadialGradient>
        <LinearGradient id="kc" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff1c1" />
          <Stop offset="0.5" stopColor={ALTIN} />
          <Stop offset="1" stopColor="#b7832a" />
        </LinearGradient>
      </Defs>
      <Rect x="1" y="1" width="88" height="148" rx="7" fill="url(#ka)" stroke="url(#kc)" strokeWidth={2} />
      <Rect x="5.5" y="5.5" width="79" height="139" rx="4.5" fill="none" stroke={ALTIN} strokeOpacity={0.75} strokeWidth={0.8} />
      <Rect x="8" y="8" width="74" height="134" rx="3" fill="none" stroke={ALTIN} strokeOpacity={0.35} strokeWidth={0.5} strokeDasharray="1.5 1.5" />
      {kose(8, 8, 0)}
      {kose(82, 8, 90)}
      {kose(82, 142, 180)}
      {kose(8, 142, 270)}
      {yildizlar.map(([x, yy], i) => (
        <Path key={i} d={`M${x} ${yy - 2.2}L${x + 0.6} ${yy - 0.6}L${x + 2.2} ${yy}L${x + 0.6} ${yy + 0.6}L${x} ${yy + 2.2}L${x - 0.6} ${yy + 0.6}L${x - 2.2} ${yy}L${x - 0.6} ${yy - 0.6}Z`} fill="#fff4cf" fillOpacity={0.85} />
      ))}
      {/* güneş ışınları */}
      <G transform="translate(45 75)">
        {Array.from({ length: 16 }, (_, i) => (
          <Path key={i} d="M0 -27 L1.6 -19 L-1.6 -19Z" fill="url(#kc)" transform={`rotate(${i * 22.5})`} fillOpacity={i % 2 ? 0.55 : 1} />
        ))}
      </G>
      <Circle cx="45" cy="75" r="17" fill="#1e0b3a" stroke="url(#kc)" strokeWidth={1.4} />
      <Circle cx="45" cy="75" r="13.5" fill="none" stroke={ALTIN} strokeOpacity={0.5} strokeWidth={0.5} />
      {/* hilal */}
      <Path d="M50 64a11 11 0 1 0 0 22 13 13 0 0 1 0-22z" fill="url(#kc)" />
      {/* üstte ve altta ay evreleri */}
      <Circle cx="45" cy="40" r="3.2" fill="url(#kc)" />
      <Path d="M34 37a3 3 0 1 0 0 6 3.8 3.8 0 0 1 0-6z" fill={ALTIN} />
      <Path d="M56 37a3 3 0 1 1 0 6 3.8 3.8 0 0 0 0-6z" fill={ALTIN} />
      <Circle cx="45" cy="110" r="3.2" fill="url(#kc)" />
      <Path d="M34 107a3 3 0 1 0 0 6 3.8 3.8 0 0 1 0-6z" fill={ALTIN} />
      <Path d="M56 107a3 3 0 1 1 0 6 3.8 3.8 0 0 0 0-6z" fill={ALTIN} />
    </Svg>
  );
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
    <View style={{ width: genislik, borderRadius: genislik * 0.07, padding: pay, backgroundColor: "#1e0b3a", borderWidth: 1.5, borderColor: ALTIN, shadowColor: renk.altin, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 8 }}>
      <View style={{ width: gorselG, height: gorselY, borderRadius: genislik * 0.035, overflow: "hidden", backgroundColor: "#2a1050" }}>
        {kart ? (
          <Image source={kart.gorsel} style={{ width: "100%", height: "100%", transform: ters ? [{ rotate: "180deg" }] : undefined }} resizeMode="cover" />
        ) : (
          <KartArkasi genislik={gorselG} />
        )}
      </View>
      <View style={{ marginTop: pay, paddingVertical: pay * 0.8, borderRadius: genislik * 0.03, backgroundColor: "#2e1065", borderWidth: 0.6, borderColor: "rgba(233,196,106,0.6)" }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: renk.altinAcik, fontFamily: yazi.baslik, fontSize: yaziBoy, textAlign: "center", letterSpacing: 0.4 }}>
          {isim.toLocaleUpperCase("tr")}
        </Text>
      </View>
    </View>
  );
}
