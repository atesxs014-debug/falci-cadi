import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { renk, yazi } from "@/lib/tema";
import { Ikon, type IkonAdi } from "./Ikon";

/** Esnemesiz, yalnızca dikey kaydırma ayarları (ScrollView / FlatList için). */
export const SABIT_KAYDIRMA = {
  bounces: false,
  alwaysBounceVertical: false,
  alwaysBounceHorizontal: false,
  directionalLockEnabled: true,
  overScrollMode: "never",
  showsHorizontalScrollIndicator: false,
  showsVerticalScrollIndicator: false,
} as const;

export function Ekran({ children, kaydir = true, alt }: { children: ReactNode; kaydir?: boolean; alt?: ReactNode }) {
  const i = useSafeAreaInsets();
  return (
    <LinearGradient colors={[renk.arkaUst, renk.arka, renk.arkaKoyu]} locations={[0, 0.45, 1]} style={{ flex: 1, overflow: "hidden" }}>
      {kaydir ? (
        // Sayfa yalnızca dikeyde kayar; kenarlarda esneme (sağa sola / yukarı aşağı sekme) kapalı.
        // Klavye yazılan kutuyu kapatmasın: Android'de (ekran kenardan kenara, pencere küçülmez) sayfa kısalır,
        // iPhone'da kaydırma alanı klavye kadar içeri alınır.
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS === "android"}>
          <ScrollView {...SABIT_KAYDIRMA} style={{ flex: 1 }} automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ flexGrow: 1, paddingTop: i.top + 8, paddingBottom: i.bottom + 110, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={{ flex: 1, paddingTop: i.top + 8, paddingHorizontal: 16 }}>{children}</View>
      )}
      {alt}
    </LinearGradient>
  );
}

export function Baslik({ ust, baslik, geri = true, sag }: { ust?: string; baslik: string; geri?: boolean; sag?: ReactNode }) {
  return (
    <View style={s.baslikSatir}>
      {geri && (
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={s.ikonKutu} hitSlop={8} accessibilityRole="button" accessibilityLabel="Geri">
          <Ikon ad="geri" boyut={20} renk="#fff" />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        {ust && <Text style={s.ust}>{ust}</Text>}
        <Text style={s.baslik} accessibilityRole="header">{baslik}</Text>
      </View>
      {sag}
    </View>
  );
}

export function Kart({ children, style, altin, onPress, dis }: { children: ReactNode; style?: StyleProp<ViewStyle>; altin?: boolean; onPress?: () => void; dis?: StyleProp<ViewStyle> }) {
  // style.backgroundColor verilirse degrade o renkten başlar (yoksa renk degradenin altında kalıp görünmez).
  const { backgroundColor: zemin, ...kalan } = StyleSheet.flatten(style) ?? {};
  const ic = (
    <LinearGradient colors={[zemin ?? "rgba(43,21,72,0.95)", "rgba(25,12,44,0.85)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={[s.kart, altin && { borderColor: "rgba(217,164,65,0.45)" }, dis ? { flex: 1 } : null, kalan]}>
      {children}
    </LinearGradient>
  );
  // dis: kartın satır/ızgara içindeki yerleşimi (ör. eşit genişlik). Basılabilir kartta Pressable'a uygulanır.
  if (onPress) return <Pressable onPress={onPress} style={dis} accessibilityRole="button">{ic}</Pressable>;
  return dis ? <View style={dis}>{ic}</View> : ic;
}

type DugmeTuru = "altin" | "mor" | "cizgi";
export function Dugme({ yazi: metin, onPress, tur = "altin", ikon, yukleniyor, devreDisi, kucuk, style }: {
  yazi: string; /** Dar kartlar için alçak düğme */ kucuk?: boolean; onPress?: () => void; tur?: DugmeTuru; ikon?: IkonAdi; yukleniyor?: boolean; devreDisi?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const renkler: Record<DugmeTuru, [string, string]> = {
    altin: [renk.altinAcik, renk.altinKoyu], mor: [renk.morDugme, renk.morKoyu], cizgi: ["rgba(42,20,70,0.5)", "rgba(42,20,70,0.5)"],
  };
  const yaziRengi = tur === "altin" ? renk.yazi : "#fff";
  return (
    <Pressable onPress={onPress} disabled={devreDisi || yukleniyor} accessibilityRole="button" accessibilityLabel={metin} accessibilityState={{ disabled: !!devreDisi, busy: !!yukleniyor }} style={[{ opacity: devreDisi ? 0.5 : 1 }, style]}>
      <LinearGradient colors={renkler[tur]} start={{ x: 0, y: 0 }} end={tur === "mor" ? { x: 1, y: 0 } : { x: 0, y: 1 }}
        style={[s.dugme, kucuk && { paddingVertical: 9, paddingHorizontal: 8 }, tur === "cizgi" && { borderWidth: 1.5, borderColor: "rgba(183,124,255,0.55)" }]}>
        {yukleniyor ? <ActivityIndicator color={yaziRengi} /> : (
          <>
            {ikon && <Ikon ad={ikon} boyut={17} renk={yaziRengi} />}
            <Text numberOfLines={kucuk ? 1 : undefined} adjustsFontSizeToFit={kucuk} style={[s.dugmeYazi, { color: yaziRengi }, kucuk && { fontSize: 13 }]}>{metin}</Text>
          </>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function Hap({ yazi: metin, secili, onPress, renk: r = renk.altin }: { yazi: string; secili?: boolean; onPress?: () => void; renk?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!secili }} style={[s.hap, secili && { backgroundColor: r + "26", borderColor: r }]}>
      <Text style={[s.hapYazi, secili && { color: r }]}>{metin}</Text>
    </Pressable>
  );
}

export function T({ children, style, tur = "normal" }: { children: ReactNode; style?: StyleProp<TextStyle>; tur?: "normal" | "soluk" | "kalin" | "altin" | "baslik" }) {
  const st: Record<string, TextStyle> = {
    normal: { color: renk.metin, fontFamily: yazi.normal, fontSize: 14 },
    soluk: { color: renk.soluk, fontFamily: yazi.normal, fontSize: 13 },
    kalin: { color: renk.metin, fontFamily: yazi.cokKalin, fontSize: 14 },
    altin: { color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 14 },
    baslik: { color: "#fff", fontFamily: yazi.baslik, fontSize: 20 },
  };
  return <Text style={[st[tur], style]}>{children}</Text>;
}

/** Uygulamadaki bütün açma kapama anahtarları aynı görünsün. */
export function Anahtar({ deger, degis, devreDisi, etiket }: { deger: boolean; degis: (v: boolean) => void; devreDisi?: boolean; etiket: string }) {
  return <Switch value={deger} onValueChange={degis} disabled={devreDisi} accessibilityLabel={etiket}
    trackColor={{ true: renk.altinKoyu, false: "#4b3570" }} thumbColor="#fff" ios_backgroundColor="#4b3570" {...({ activeThumbColor: "#fff" } as object)} />;
}

export function Yukleniyor() {
  return (
    <LinearGradient colors={[renk.arkaUst, renk.arka]} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={renk.altin} size="large" />
    </LinearGradient>
  );
}

export const s = StyleSheet.create({
  baslikSatir: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  ikonKutu: { width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  ust: { color: renk.ust, fontFamily: yazi.cokKalin, fontSize: 12, letterSpacing: 2.5 },
  baslik: { color: "#fff", fontFamily: yazi.baslik, fontSize: 22 },
  kart: { borderRadius: 20, borderWidth: 1, borderColor: renk.kenar, padding: 14 },
  dugme: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 30, paddingVertical: 13, paddingHorizontal: 16 },
  dugmeYazi: { fontFamily: yazi.cokKalin, fontSize: 15, letterSpacing: 0.3 },
  hap: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", backgroundColor: "rgba(255,255,255,0.07)" },
  hapYazi: { color: renk.metin, fontFamily: yazi.kalin, fontSize: 12 },
  satir: { flexDirection: "row", gap: 10 },
  girdi: { minWidth: 0, backgroundColor: "rgba(43,21,72,0.9)", borderWidth: 1, borderColor: renk.kenar, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, color: renk.metin, fontFamily: yazi.orta, fontSize: 14 },
  etiket: { color: renk.soluk, fontFamily: yazi.normal, fontSize: 12, marginBottom: 5, marginLeft: 4 },
});
