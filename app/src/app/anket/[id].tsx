import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, TextInput, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Ikon } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Hap, Kart, s, T, Yukleniyor } from "@/components/Ui";
import type { KazancSonuc } from "@/lib/kazan";
import { useOturum } from "@/lib/oturum";
import { supabase } from "@/lib/supabase";
import { renk } from "@/lib/tema";

type Soru = { id: string; metin: string; tur: "tek" | "coklu" | "puan" | "metin"; secenekler?: string[]; zorunlu?: boolean };
type Anket = { id: string; baslik: string; aciklama: string | null; altin: number; sorular: Soru[] };
type Cevap = string | string[] | number;

const bos = (c?: Cevap) => c === undefined || c === "" || (Array.isArray(c) && c.length === 0) || (typeof c === "string" && c.trim().length < 2);

export default function AnketEkrani() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { yenile } = useOturum();
  const [anket, setAnket] = useState<Anket | null | undefined>(undefined);
  const [cevap, setCevap] = useState<Record<string, Cevap>>({});
  const [gonderiliyor, setGonderiliyor] = useState(false);

  useEffect(() => {
    supabase.from("anketler").select("id, baslik, aciklama, altin, sorular").eq("id", id).maybeSingle()
      .then(({ data }) => setAnket((data as Anket | null) ?? null));
  }, [id]);

  if (anket === undefined) return <Ekran><Baslik ust="ANKET" baslik="Anket" /><Yukleniyor /></Ekran>;
  if (anket === null) return <Ekran><Baslik ust="ANKET" baslik="Anket" /><Kart><T tur="soluk">Bu anket artık açık değil.</T></Kart></Ekran>;

  const ayarla = (k: string, v: Cevap) => setCevap((c) => ({ ...c, [k]: v }));
  const eksik = anket.sorular.filter((q) => q.zorunlu !== false && bos(cevap[q.id])).length;

  const gonder = async () => {
    setGonderiliyor(true);
    const { data, error } = await supabase.rpc("anket_cevapla", { p_anket: anket.id, p_cevaplar: cevap });
    setGonderiliyor(false);
    const r = data as KazancSonuc | null;
    if (error || !r) return Alert.alert("Anket", "Gönderilemedi, tekrar dener misin?");
    if (!r.basarili) return Alert.alert("Anket", r.mesaj);
    await yenile();
    Alert.alert("Teşekkürler ✦", r.mesaj, [{ text: "Tamam", onPress: () => router.back() }]);
  };

  return (
    <Ekran>
      <Baslik ust="ANKET" baslik={anket.baslik} />
      <Kart altin style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <AltinPara boyut={30} />
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ fontSize: 13 }}>Tamamlayınca {anket.altin} Altın</T>
          {anket.aciklama ? <T tur="soluk" style={{ fontSize: 12 }}>{anket.aciklama}</T> : null}
        </View>
      </Kart>
      <T tur="soluk" style={{ fontSize: 12, marginTop: 8 }}>Doğru ya da yanlış cevap yok, aklından geçeni seç.</T>

      {anket.sorular.map((q, i) => (
        <Kart key={q.id} style={{ marginTop: 12 }}>
          <T tur="kalin" style={{ fontSize: 14 }}>{i + 1}. {q.metin}{q.zorunlu === false ? <T tur="soluk" style={{ fontSize: 12 }}>  (isteğe bağlı)</T> : null}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {q.tur === "tek" && q.secenekler?.map((o) => <Hap key={o} yazi={o} secili={cevap[q.id] === o} onPress={() => ayarla(q.id, o)} />)}
            {q.tur === "coklu" && q.secenekler?.map((o) => {
              const liste = (cevap[q.id] as string[] | undefined) ?? [];
              const secili = liste.includes(o);
              return <Hap key={o} yazi={o} secili={secili} onPress={() => ayarla(q.id, secili ? liste.filter((x) => x !== o) : [...liste, o])} />;
            })}
            {q.tur === "puan" && [1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => ayarla(q.id, n)} accessibilityRole="button" accessibilityLabel={`${n} puan`} hitSlop={6}>
                <Ikon ad="yildiz" boyut={30} renk={(cevap[q.id] as number | undefined ?? 0) >= n ? renk.altin : "rgba(255,255,255,0.18)"} />
              </Pressable>
            ))}
          </View>
          {q.tur === "metin" && (
            <TextInput value={(cevap[q.id] as string | undefined) ?? ""} onChangeText={(t) => ayarla(q.id, t)} multiline maxLength={1000}
              placeholder="Yaz…" placeholderTextColor={renk.cokSoluk} style={[s.girdi, { minHeight: 80, textAlignVertical: "top" }]} />
          )}
          {q.tur === "coklu" && <T tur="soluk" style={{ fontSize: 12, marginTop: 6 }}>Birden fazla seçebilirsin</T>}
        </Kart>
      ))}

      <Dugme style={{ marginTop: 16 }} yazi={eksik ? `${eksik} soru kaldı` : `Gönder, ${anket.altin} Altın kazan`} onPress={gonder} yukleniyor={gonderiliyor} devreDisi={eksik > 0} />
    </Ekran>
  );
}
