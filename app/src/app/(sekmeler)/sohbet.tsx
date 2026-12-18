import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Cadi } from "@/components/Cadi";
import { Ikon } from "@/components/Ikon";
import { Ekran, Hap, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { fonksiyon, sirdasMi, supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

type Mesaj = { id: string | number; rol: "user" | "assistant"; icerik: string };
const KARSILAMA: Mesaj = { id: "k", rol: "assistant", icerik: "Hoş geldin güzel ruh ✦ Kalbinden geçen soruyu fısılda bana, yıldızlara soralım." };

function Avatar({ boyut = 30 }: { boyut?: number }) {
  return (
    <View style={{ width: boyut, height: boyut, borderRadius: boyut / 2, overflow: "hidden", borderWidth: 1.5, borderColor: renk.altin, backgroundColor: "#2a1050" }}>
      <Cadi genislik={boyut} yuz />
    </View>
  );
}

export default function Sohbet() {
  const { profil, ayarlar } = useOturum();
  const i = useSafeAreaInsets();
  const [mesajlar, setMesajlar] = useState<Mesaj[]>([KARSILAMA]);
  const [metin, setMetin] = useState("");
  const [yaziyor, setYaziyor] = useState(false);
  const [kalan, setKalan] = useState<number | null>(null);
  const [sinir, setSinir] = useState(false);
  const liste = useRef<FlatList<Mesaj>>(null);
  const sirdas = sirdasMi(profil);

  useEffect(() => {
    if (!profil) return;
    supabase.from("sohbet_mesajlari").select("id, rol, icerik").eq("user_id", profil.id).order("olusturuldu").limit(200)
      .then(({ data }) => setMesajlar([KARSILAMA, ...((data as Mesaj[]) ?? [])]));
    const limit = ayarlar?.sohbet.gunluk_ucretsiz_mesaj ?? 5;
    supabase.from("sohbet_mesajlari").select("id", { count: "exact", head: true }).eq("user_id", profil.id).eq("rol", "user")
      .gte("olusturuldu", new Date(Date.now() - 864e5).toISOString())
      .then(({ count }) => setKalan(Math.max(0, limit - (count ?? 0))));
  }, [profil, ayarlar]);

  const gonder = async (yazi_?: string) => {
    const m = (yazi_ ?? metin).trim();
    if (!m || yaziyor) return;
    setMetin("");
    setMesajlar((l) => [...l, { id: Date.now(), rol: "user", icerik: m }]);
    setYaziyor(true);
    try {
      const y = await fonksiyon<{ cevap: string; kalan: number | null }>("sohbet", { mesaj: m });
      setMesajlar((l) => [...l, { id: Date.now() + 1, rol: "assistant", icerik: y.cevap }]);
      setKalan(y.kalan);
    } catch (e) {
      const hata = (e as Error).message;
      if (hata.includes("ücretsiz mesaj")) setSinir(true);
      setMesajlar((l) => [...l, { id: Date.now() + 1, rol: "assistant", icerik: hata.includes("ücretsiz mesaj") ? "Bugünlük fısıltılarımız bitti canım… Sırdaşım olursan seninle sınırsız konuşurum ✦" : "Kristal küre biraz bulandı, tekrar sorar mısın?" }]);
    } finally {
      setYaziyor(false);
    }
  };

  return (
    <Ekran kaydir={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={0}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" }}>
          <Avatar boyut={42} />
          <View style={{ flex: 1 }}>
            <T tur="kalin" style={{ fontSize: 15 }}>Cadı Falı</T>
            <Text style={{ color: renk.yesil, fontSize: 11, fontFamily: yazi.normal }}>● {yaziyor ? "yazıyor…" : "çevrimiçi"}</Text>
          </View>
          {!sirdas && kalan !== null && <Hap yazi={`${kalan} mesaj`} secili />}
        </View>
        <FlatList
          ref={liste}
          data={mesajlar}
          keyExtractor={(m) => String(m.id)}
          onContentSizeChange={() => liste.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ gap: 10, paddingVertical: 12 }}
          renderItem={({ item }) => item.rol === "user" ? (
            <View style={{ alignSelf: "flex-end", maxWidth: "80%", backgroundColor: "#7c3aed", paddingVertical: 10, paddingHorizontal: 13, borderRadius: 18, borderBottomRightRadius: 4 }}>
              <T style={{ color: "#fff" }}>{item.icerik}</T>
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end", maxWidth: "88%" }}>
              <Avatar />
              <View style={{ backgroundColor: renk.kart, borderWidth: 1, borderColor: renk.kenar, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 18, borderBottomLeftRadius: 4, flexShrink: 1 }}>
                <T style={{ lineHeight: 19 }}>{item.icerik}</T>
              </View>
            </View>
          )}
          ListFooterComponent={yaziyor ? <ActivityIndicator color={renk.altin} style={{ alignSelf: "flex-start", marginLeft: 40 }} /> : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginLeft: 38 }}>
              <Hap yazi="✦ Kart seç" secili onPress={() => router.push("/fal/tarot")} />
              <Hap yazi="Kahve falı gönder" onPress={() => router.push("/fal/kahve")} />
              <Hap yazi="Bugün beni ne bekliyor?" onPress={() => gonder("Bugün beni ne bekliyor?")} />
            </View>
          )}
        />
        <View style={{ paddingBottom: i.bottom + 90, paddingTop: 8 }}>
          {(sinir || (!sirdas && kalan === 0)) && (
            <Pressable onPress={() => router.push("/premium")}>
              <T tur="soluk" style={{ textAlign: "center", fontSize: 11, marginBottom: 6 }}>Sınırsız sohbet için <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>Cadının Sırdaşı ol ›</Text></T>
            </Pressable>
          )}
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <TextInput value={metin} onChangeText={setMetin} onSubmitEditing={() => gonder()} placeholder="Cadı Falı'ya fısılda…" placeholderTextColor={renk.cokSoluk} multiline
              style={{ flex: 1, backgroundColor: "#1f0f36", borderWidth: 1, borderColor: "rgba(107,63,160,0.5)", borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, color: renk.metin, fontFamily: yazi.normal, fontSize: 13.5, maxHeight: 110 }} />
            <Pressable onPress={() => gonder()} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: renk.altin, alignItems: "center", justifyContent: "center" }}>
              <Ikon ad="gonder" boyut={20} renk={renk.yazi} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Ekran>
  );
}
