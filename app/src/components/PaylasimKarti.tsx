import { LinearGradient } from "expo-linear-gradient";
import { forwardRef, type ComponentRef } from "react";
import { Image, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { kisaYorum } from "@/lib/paylasim";
import type { Fal } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

/**
 * Instagram hikâyesine uygun (9:16) paylaşım kartı · "Altın çerçeve" tasarımı.
 * Cadı, falın özeti, kısa yorum, 3 puan; altta QR + fal linki + davet kodu.
 */
export const PaylasimKarti = forwardRef<ComponentRef<typeof View>, { fal: Fal | null; link: string; gorunenLink?: string | null; davetKodu?: string }>(function PaylasimKarti({ fal, link, gorunenLink, davetKodu }, ref) {
  // QR sitenin kendi linkini taşır; yazı olarak (varsa) is.gd kısa linki görünür.
  const kisaLink = (gorunenLink || link).replace(/^https?:\/\//, "");
  return (
    <View ref={ref} collapsable={false} style={{ aspectRatio: 9 / 16, borderRadius: 18, overflow: "hidden" }}>
      <LinearGradient colors={["#6d28d9", "#3a1760", "#1a0b2e", renk.arkaKoyu]} locations={[0, 0.3, 0.62, 1]} style={{ flex: 1, padding: 12 }}>
        <View style={{ flex: 1, borderWidth: 2, borderColor: renk.altin, borderRadius: 20, padding: 4 }}>
          <View style={{ flex: 1, borderWidth: 1, borderColor: "rgba(243,200,104,0.35)", borderRadius: 16, alignItems: "center", paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 }}>
            <Text style={{ fontFamily: yazi.baslik, color: renk.altin, fontSize: 17, letterSpacing: 2 }}>CADININ FISILTISI</Text>
            <Image source={require("../../assets/icon.png")} style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: renk.altin, marginTop: 10, marginBottom: 8 }} />
            <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, letterSpacing: 2.5, fontSize: 9 }}>
              ✦ {fal ? TUR_BILGI[fal.tur].ad.toLocaleUpperCase("tr") : "FAL"} · BUGÜN FALIMDA ✦
            </Text>
            <Text style={{ fontFamily: yazi.baslik, color: "#fff", fontSize: 17, lineHeight: 23, textAlign: "center", marginTop: 8 }} numberOfLines={4}>
              “{fal?.ozet ?? "…"}”
            </Text>
            {!!fal?.yorum && (
              <Text style={{ color: renk.metin, fontFamily: yazi.normal, fontStyle: "italic", fontSize: 10.5, lineHeight: 16, textAlign: "center", marginTop: 8, opacity: 0.92 }} numberOfLines={4}>
                {kisaYorum(fal.yorum, 130)}
              </Text>
            )}
            {fal?.puanlar && (
              <View style={{ flexDirection: "row", gap: 18, marginTop: 10 }}>
                {([["Aşk", fal.puanlar.ask, renk.pembe], ["Kariyer", fal.puanlar.kariyer, renk.altin], ["Kısmet", fal.puanlar.kismet, renk.lila]] as const).map(([a, v, r]) => (
                  <View key={a} style={{ alignItems: "center" }}>
                    <Text style={{ color: r, fontFamily: yazi.siyah, fontSize: 15 }}>%{v}</Text>
                    <Text style={{ color: renk.soluk, fontFamily: yazi.normal, fontSize: 9 }}>{a}</Text>
                  </View>
                ))}
              </View>
            )}
            <View style={{ marginTop: "auto", alignSelf: "stretch", flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: "rgba(13,6,24,0.55)", borderRadius: 14, padding: 8 }}>
              <View style={{ backgroundColor: "#fff", borderRadius: 8, padding: 5 }}>
                <QRCode value={link} size={56} color={renk.kutu} backgroundColor="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 11.5 }}>Falımın devamı ➜</Text>
                <Text style={{ color: renk.soluk, fontFamily: yazi.normal, fontSize: 9.5 }} numberOfLines={1}>{kisaLink}</Text>
                {!!davetKodu && (
                  <Text style={{ color: renk.soluk, fontFamily: yazi.normal, fontSize: 9.5 }}>
                    🎁 Davet kodum <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>{davetKodu}</Text>
                  </Text>
                )}
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
});
