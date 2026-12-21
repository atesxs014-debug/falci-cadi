import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { renk, yazi } from "@/lib/tema";
import { KartArkasi } from "./TarotKart";

export const DESTE = 78;
const KART = 64;
const ADIM = 26;
const BOSLUK = 16;

/** Sürekli karışma: tek bir döngü değerinden kart başına farklı salınım (sinüs) üretilir. */
const NOKTA = Array.from({ length: 13 }, (_, i) => i / 12);
type Hareket = { genlik: number; faz: number; tur: number };
const yeniHareketler = (): Hareket[] => Array.from({ length: DESTE }, (_, i) => ({
  // Komşu kartlar ters yöne gider ki birbirinin üstünden geçip gerçekten karışsın.
  genlik: (i % 2 ? 1 : -1) * (ADIM * (0.8 + Math.random() * 1.6)),
  faz: Math.random() * Math.PI * 2,
  tur: Math.random() < 0.3 ? 2 : 1,
}));

export type DesteKolu = { karistir: () => void };

type KartProps = {
  i: number; sira: number; soluk: boolean; hareket: Hareket; dokun: (i: number) => void;
  dongu: Animated.Value; akis: Animated.Value; karma: Animated.Value; toplanma: number; yon: number;
};

const DesteKarti = memo(function DesteKarti({ i, sira, soluk, hareket, dokun, dongu, akis, karma, toplanma, yon }: KartProps) {
  const secili = sira >= 0;
  const egim = Math.sin((i / DESTE) * Math.PI * 8) * 3;
  const donusum = useMemo(() => {
    const dalga = (f: (aci: number) => number) => dongu.interpolate({ inputRange: NOKTA, outputRange: NOKTA.map((n) => f(n * Math.PI * 2 * hareket.tur + hareket.faz)) });
    // Karıştır düğmesi: kartlar ortada toplanır, iki kez sağa sola geçirilir, yeniden yelpaze olur.
    const ara = [0, 0.25, 0.38, 0.5, 0.62, 0.75, 1];
    const x = karma.interpolate({ inputRange: ara, outputRange: [0, toplanma, toplanma + yon * 58, toplanma, toplanma - yon * 58, toplanma, 0] });
    const y = karma.interpolate({ inputRange: ara, outputRange: [0, 0, -12 * yon, 0, 12 * yon, 0, 0] });
    const don = karma.interpolate({ inputRange: ara, outputRange: ["0deg", "0deg", `${yon * 14}deg`, "0deg", `${-yon * 14}deg`, "0deg", "0deg"] });
    return [
      { translateX: Animated.add(x, Animated.multiply(akis, dalga((a) => Math.sin(a) * hareket.genlik))) },
      { translateY: Animated.add(y, Animated.multiply(akis, dalga((a) => Math.cos(a) * 9))) },
      { rotate: don },
    ];
  }, [dongu, akis, karma, toplanma, yon, hareket]);

  return (
    <Animated.View style={{ width: ADIM, zIndex: secili ? 100 : i, overflow: "visible", opacity: soluk ? 0.45 : 1, transform: donusum }}>
      <Pressable onPress={() => dokun(i)} accessibilityRole="button" accessibilityLabel={secili ? `${sira + 1}. seçtiğin kart` : `${i + 1}. kapalı kart`} accessibilityState={{ selected: secili }}
        style={{ width: KART, transform: [{ translateY: secili ? -24 : Math.abs(egim) * 2 }, { rotate: `${egim}deg` }] }}>
        <View style={{ borderRadius: 6, shadowColor: secili ? renk.altin : "#000", shadowOpacity: secili ? 0.9 : 0.4, shadowRadius: secili ? 12 : 3, shadowOffset: { width: 1, height: 2 } }}>
          <KartArkasi genislik={KART} />
        </View>
        {secili && (
          <View style={{ position: "absolute", top: -10, left: KART / 2 - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: renk.altin, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: renk.altinAcik }}>
            <Text style={{ color: renk.yazi, fontFamily: yazi.siyah, fontSize: 11 }}>{sira + 1}</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
});

/**
 * 78 kartlık kapalı deste. Hiç kart seçilmemişken kartlar sürekli karışır; ilk kart seçilince durur ki
 * diğerleri rahat seçilsin. `karistir()` seçimi sıfırlar ve büyük karıştırma hareketini oynatır.
 */
export const TarotDeste = forwardRef<DesteKolu, { secilen: number[]; dokun: (i: number) => void; karisiyor: (v: boolean) => void }>(function TarotDeste({ secilen, dokun, karisiyor }, ref) {
  const { width } = useWindowDimensions();
  const dongu = useRef(new Animated.Value(0)).current;
  const akis = useRef(new Animated.Value(0)).current;
  const karma = useRef(new Animated.Value(0)).current;
  const kaydirma = useRef(BOSLUK);
  const mesgul = useRef(false);
  const [hareketler, setHareketler] = useState(yeniHareketler);
  const [merkez, setMerkez] = useState(width / 2);
  const [azHareket, setAzHareket] = useState(false);
  const [karmaNo, setKarmaNo] = useState(0);
  const durgun = secilen.length > 0 || azHareket;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setAzHareket).catch(() => {});
    const abone = AccessibilityInfo.addEventListener("reduceMotionChanged", setAzHareket);
    return () => abone.remove();
  }, []);

  useEffect(() => {
    const d = Animated.loop(Animated.timing(dongu, { toValue: 1, duration: 7000, easing: Easing.linear, useNativeDriver: true }));
    if (!durgun) d.start();
    Animated.timing(akis, { toValue: durgun ? 0 : 1, duration: durgun ? 250 : 900, useNativeDriver: true }).start();
    return () => d.stop();
  }, [durgun, dongu, akis]);

  const oynat = useCallback(() => {
    if (mesgul.current) return;
    mesgul.current = true;
    karisiyor(true);
    setMerkez(kaydirma.current + width / 2);
    setKarmaNo((n) => n + 1);
  }, [width, karisiyor]);
  useImperativeHandle(ref, () => ({ karistir: oynat }), [oynat]);

  // Yeni merkez karta işlendikten sonra hareketi başlat.
  useEffect(() => {
    if (!karmaNo) return;
    karma.setValue(0);
    const a = Animated.timing(karma, { toValue: 1, duration: azHareket ? 1 : 1500, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    a.start(() => {
      karma.setValue(0);
      setHareketler(yeniHareketler());
      mesgul.current = false;
      karisiyor(false);
    });
    return () => a.stop();
  }, [karmaNo]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -BOSLUK, marginTop: 6, flexGrow: 0 }} scrollEventThrottle={32}
      onScroll={(e) => { kaydirma.current = e.nativeEvent.contentOffset.x; }}
      contentContainerStyle={{ paddingHorizontal: BOSLUK, paddingTop: 34, paddingBottom: 22, flexDirection: "row" }}>
      {hareketler.map((h, i) => {
        const sira = secilen.indexOf(i);
        return (
          <DesteKarti key={i} i={i} sira={sira} soluk={secilen.length === 3 && sira < 0} hareket={h} dokun={dokun}
            dongu={dongu} akis={akis} karma={karma} yon={i % 2 ? 1 : -1}
            toplanma={merkez - KART / 2 - BOSLUK - i * ADIM} />
        );
      })}
      <View style={{ width: KART - ADIM }} />
    </ScrollView>
  );
});
