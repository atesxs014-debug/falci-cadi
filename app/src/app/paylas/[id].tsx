import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Share, Text, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { Cadi } from "@/components/Cadi";
import { Baslik, Dugme, Ekran, Kart, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { kisaYorum, paylasimMetni } from "@/lib/paylasim";
import { falLinki, PAYLASIM_ADRESI } from "@/lib/sabit";
import { supabase, type Fal } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

/** Falı dışarıya paylaşır: link olarak (WhatsApp vb.) ya da hikâye kartı görseli olarak. */
export default function Paylas() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profil } = useOturum();
  const [fal, setFal] = useState<Fal | null>(null);
  const [kod, setKod] = useState<string | null>(null);
  const kart = useRef<React.ComponentRef<typeof View>>(null);

  useEffect(() => {
    supabase.from("fallar").select("*").eq("id", id).single().then(({ data }) => setFal(data as Fal));
    supabase.rpc("fal_paylasim_ac", { p_fal: id }).then(({ data }) => setKod((data as string | null) ?? null));
  }, [id]);

  const linkPaylas = async () => {
    if (!fal) return;
    const mesaj = paylasimMetni(fal, kod, profil?.davet_kodu);
    try { await Share.share({ message: mesaj }); } catch {}
  };

  const gorselPaylas = async () => {
    try {
      const uri = await captureRef(kart, { format: "png", quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Falını paylaş" });
    } catch { Alert.alert("Paylaşım", "Görsel hazırlanamadı."); }
  };

  const kisaAdres = kod ? falLinki(kod).replace(/^https?:\/\//, "") : PAYLASIM_ADRESI.replace(/^https?:\/\//, "");

  return (
    <Ekran>
      <Baslik ust="PAYLAŞ" baslik="Falını Paylaş" />
      <View ref={kart} collapsable={false} style={{ borderRadius: 22, overflow: "hidden", borderWidth: 2, borderColor: renk.altin, aspectRatio: 9 / 14 }}>
        <LinearGradient colors={["#5b21b6", "#1a0b2e", "#0d0618"]} style={{ flex: 1, alignItems: "center", padding: 18 }}>
          <Text style={{ fontFamily: yazi.baslik, color: renk.altin, fontSize: 18 }}>Falcı Cadı</Text>
          <Cadi genislik={130} />
          <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, letterSpacing: 2.5, fontSize: 10.5, marginTop: 6 }}>
            {fal ? `${TUR_BILGI[fal.tur].ad.toLocaleUpperCase("tr")} · BUGÜN FALIMDA` : "BUGÜN FALIMDA"}
          </Text>
          <Text style={{ fontFamily: yazi.baslik, color: "#fff", fontSize: 18, textAlign: "center", marginTop: 6 }}>“{fal?.ozet ?? "…"}”</Text>
          {fal?.yorum && (
            <Text style={{ color: renk.metin, fontFamily: yazi.normal, fontSize: 11.5, lineHeight: 17, textAlign: "center", marginTop: 8, opacity: 0.9 }}>
              {kisaYorum(fal.yorum, 140)}
            </Text>
          )}
          {fal?.puanlar && (
            <View style={{ flexDirection: "row", gap: 18, marginTop: 12 }}>
              {[["Aşk", fal.puanlar.ask, renk.pembe], ["Kariyer", fal.puanlar.kariyer, renk.altin], ["Kısmet", fal.puanlar.kismet, renk.lila]].map(([a, v, r]) => (
                <View key={String(a)} style={{ alignItems: "center" }}>
                  <Text style={{ color: String(r), fontFamily: yazi.siyah, fontSize: 16 }}>%{v}</Text>
                  <T tur="soluk" style={{ fontSize: 10 }}>{a}</T>
                </View>
              ))}
            </View>
          )}
          <View style={{ marginTop: "auto", alignItems: "center", gap: 2 }}>
            <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 11.5 }}>Devamı ➜ {kisaAdres}</Text>
            {profil?.davet_kodu && <T tur="soluk" style={{ fontSize: 10.5 }}>Sen de baktır · davet kodum {profil.davet_kodu} 🎁</T>}
          </View>
        </LinearGradient>
      </View>

      <Dugme yazi="Link Olarak Paylaş" ikon="paylas" style={{ marginTop: 16 }} onPress={linkPaylas} devreDisi={!fal} />
      <Dugme yazi="Hikâyende Paylaş (Görsel)" tur="cizgi" style={{ marginTop: 10 }} onPress={gorselPaylas} devreDisi={!fal} />
      <Kart style={{ marginTop: 12 }}>
        <T tur="soluk" style={{ fontSize: 11.5, lineHeight: 17 }}>
          Linki açan kişi yalnızca falın özetini, puanlarını ve yorumdan kısa bir bölümü görür; fotoğrafların ve doğum bilgilerin paylaşılmaz.
          Arkadaşın davet kodunla girip ilk falına baktırınca ikinize de 1 fal hakkı gelir.
        </T>
      </Kart>
    </Ekran>
  );
}
