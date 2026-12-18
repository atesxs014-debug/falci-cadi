import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { renk } from "@/lib/tema";

/** Kapalı ya da açık tarot kartı. Açık kartta kartın adı yazar. */
export function TarotKart({ genislik = 90, ad, ters }: { genislik?: number; ad?: string; ters?: boolean }) {
  const y = (genislik * 150) / 90;
  if (!ad) {
    return (
      <Svg width={genislik} height={y} viewBox="0 0 90 150">
        <Rect x="1" y="1" width="88" height="148" rx="8" fill="#2a1050" stroke="#d9a441" strokeWidth={2} />
        <Rect x="8" y="8" width="74" height="134" rx="5" fill="none" stroke="#d9a441" strokeOpacity={0.5} />
        <Circle cx="45" cy="75" r="20" fill="none" stroke="#d9a441" />
        <Path d="M53 66a12 12 0 1 1-8 20 10 10 0 0 0 8-20z" fill="#ffe7a0" />
      </Svg>
    );
  }
  return (
    <Svg width={genislik} height={y} viewBox="0 0 90 150" style={ters ? { transform: [{ rotate: "180deg" }] } : undefined}>
      <Defs>
        <LinearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4c1d95" />
          <Stop offset="1" stopColor="#1e0b3a" />
        </LinearGradient>
      </Defs>
      <Rect x="1" y="1" width="88" height="148" rx="8" fill="url(#tg)" stroke={renk.altin} strokeWidth={2} />
      <Rect x="6" y="6" width="78" height="138" rx="5" fill="none" stroke={renk.altin} strokeOpacity={0.4} />
      <Path d="M45 34l7 17 18 1-14 11 5 18-16-10-16 10 5-18-14-11 18-1z" fill="#ffe7a0" />
      <Rect x="8" y="114" width="74" height="26" rx="4" fill="#000" fillOpacity={0.35} />
      <SvgText x="45" y="131" fill={renk.altin} fontSize={ad.length > 10 ? 8 : 9.5} fontWeight="700" textAnchor="middle">{ad.toLocaleUpperCase("tr")}</SvgText>
    </Svg>
  );
}
