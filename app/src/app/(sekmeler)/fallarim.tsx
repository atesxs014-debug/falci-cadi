import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Fincan } from "@/components/Cadi";
import { Ikon } from "@/components/Ikon";
import { Baslik, Ekran, Hap, Kart, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { supabase, type Fal, type FalTuru } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

const FILTRE: (FalTuru | "hepsi")[] = ["hepsi", "kahve", "tarot", "ruya", "el", "ask", "yildizname"];

export default function Fallarim() {
  const { profil } = useOturum();
  const [fallar, setFallar] = useState<Fal[]>([]);
  const [filtre, setFiltre] = useState<FalTuru | "hepsi">("hepsi");

  useFocusEffect(useCallback(() => {
    if (!profil) return;
    supabase.from("fallar").select("*").eq("user_id", profil.id).order("olusturuldu", { ascending: false }).limit(100)
      .then(({ data }) => setFallar((data as Fal[]) ?? []));
  }, [profil]));

  const isaretle = async (f: Fal, cikti: boolean) => {
    setFallar((l) => l.map((x) => (x.id === f.id ? { ...x, cikti } : x)));
    await supabase.from("fallar").update({ cikti }).eq("id", f.id);
  };

  const gorunen = fallar.filter((f) => filtre === "hepsi" || f.tur === filtre);
  const isaretli = fallar.filter((f) => f.cikti !== null);
  const oran = isaretli.length ? Math.round((100 * isaretli.filter((f) => f.cikti).length) / isaretli.length) : null;

  return (
    <Ekran>
      <Baslik ust="GEÇMİŞ" baslik="Fallarım" geri={false} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {FILTRE.map((t) => <Hap key={t} yazi={t === "hepsi" ? "Tümü" : TUR_BILGI[t].ad} secili={filtre === t} onPress={() => setFiltre(t)} />)}
      </View>
      {oran !== null && (
        <Kart altin style={{ flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 12 }}>
          <Ikon ad="grafik" boyut={26} renk={renk.altin} />
          <View>
            <T tur="kalin" style={{ fontSize: 13 }}>Fallarının <Text style={{ color: renk.altin }}>%{oran}</Text>’i çıktı!</T>
            <T tur="soluk" style={{ fontSize: 12 }}>Son {isaretli.length} falından {isaretli.filter((f) => f.cikti).length}’i tuttu</T>
          </View>
        </Kart>
      )}
      {gorunen.length === 0 && <T tur="soluk" style={{ textAlign: "center", marginTop: 30 }}>Henüz falın yok. Hadi ilk fincanını gönder ✦</T>}
      {gorunen.map((f) => {
        const b = TUR_BILGI[f.tur];
        const hazir = f.durum === "hazir" && new Date(f.hazir_olma_zamani) <= new Date();
        const tarih = new Date(f.olusturuldu).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
        return (
          <Kart key={f.id} onPress={() => router.push(`/fal/${f.id}`)} style={{ marginBottom: 10, padding: 12 }}>
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: b.renk + "22", borderWidth: 1, borderColor: b.renk + "66", alignItems: "center", justifyContent: "center" }}>
                {f.tur === "kahve" ? <Fincan genislik={32} /> : <Ikon ad={b.ikon} boyut={22} renk={b.renk} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: b.renk, fontFamily: yazi.cokKalin, fontSize: 14 }}>{b.ad}</Text>
                <T tur="soluk" style={{ fontSize: 12 }}>{tarih}</T>
              </View>
              {!hazir && <T tur="soluk" style={{ fontSize: 12 }}>{f.durum === "hata" ? "Okunamadı" : "Hazırlanıyor…"}</T>}
            </View>
            {hazir && f.ozet && <T style={{ fontSize: 13, marginTop: 8, lineHeight: 18 }}>{f.ozet}</T>}
            {hazir && f.cikti === null && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)" }}>
                <T style={{ flex: 1, fontSize: 12 }}>Falın çıktı mı?</T>
                <Pressable onPress={() => isaretle(f, true)} style={{ borderWidth: 1, borderColor: renk.yesil, backgroundColor: "rgba(74,222,128,0.13)", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 5 }}>
                  <Text style={{ color: renk.yesilAcik, fontFamily: yazi.cokKalin, fontSize: 12 }}>Çıktı ✓</Text>
                </Pressable>
                <Pressable onPress={() => isaretle(f, false)} style={{ borderWidth: 1, borderColor: "rgba(255,255,255,0.2)", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 5 }}>
                  <Text style={{ color: renk.soluk, fontFamily: yazi.cokKalin, fontSize: 12 }}>Henüz değil</Text>
                </Pressable>
              </View>
            )}
            {f.cikti === true && <T style={{ color: renk.yesilAcik, fontSize: 12, marginTop: 8, fontFamily: yazi.cokKalin }}>✓ Çıktı dedin</T>}
            {hazir && f.cikti === false && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                <T tur="soluk" style={{ flex: 1, fontSize: 12 }}>Henüz çıkmadı dedin</T>
                <Pressable onPress={() => isaretle(f, true)} hitSlop={8} accessibilityRole="button">
                  <Text style={{ color: renk.yesilAcik, fontFamily: yazi.cokKalin, fontSize: 12 }}>Artık çıktı ✓</Text>
                </Pressable>
              </View>
            )}
          </Kart>
        );
      })}
    </Ekran>
  );
}
