import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";
import { useOturum } from "@/lib/oturum";
import { fonksiyon, sirdasMi } from "@/lib/supabase";
import { renk } from "@/lib/tema";
import { Ikon } from "./Ikon";
import { Kart, T } from "./Ui";

const dk = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Fal yorumunu Cadı Falı'nın sesiyle dinletir. Ses ilk dokunuşta hazırlanır. */
export function SesCalar({ falNo }: { falNo: string }) {
  const [adres, setAdres] = useState<string | null>(null);
  const [hazirlaniyor, setHazirlaniyor] = useState(false);
  const oynatici = useAudioPlayer(adres ? { uri: adres } : undefined);
  const durum = useAudioPlayerStatus(oynatici);
  const { profil } = useOturum();
  const kilitli = !sirdasMi(profil);
  useEffect(() => { if (adres) oynatici.play(); }, [adres, oynatici]);

  const dokun = async () => {
    if (adres) return durum.playing ? oynatici.pause() : oynatici.play();
    if (kilitli) return router.push("/premium");
    setHazirlaniyor(true);
    try {
      const { adres: a } = await fonksiyon<{ adres: string }>("ses-olustur", { fal_id: falNo });
      setAdres(a);
    } catch (e) { Alert.alert("Sesli yorum", (e as Error).message); } finally { setHazirlaniyor(false); }
  };
  const oran = durum.duration ? durum.currentTime / durum.duration : 0;
  return (
    <Kart altin style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }}>
      <Pressable onPress={dokun} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: renk.altin, alignItems: "center", justifyContent: "center" }}>
        {hazirlaniyor ? <ActivityIndicator color={renk.yazi} /> : <Ikon ad={kilitli ? "kilit" : durum.playing ? "duraklat" : "oynat"} boyut={18} renk={renk.yazi} />}
      </Pressable>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          <Ikon ad="ses" boyut={14} renk={renk.altin} />
          <T tur="kalin" style={{ fontSize: 12 }}>Cadı Falı’nın sesinden dinle</T>
          {kilitli && <T tur="altin" style={{ fontSize: 10.5 }}>· Sırdaş’a özel</T>}
        </View>
        <View style={{ height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.15)", marginTop: 7 }}>
          <View style={{ width: `${oran * 100}%`, height: "100%", borderRadius: 3, backgroundColor: renk.altin }} />
        </View>
      </View>
      {adres && <T tur="soluk" style={{ fontSize: 11 }}>{dk(durum.currentTime)} / {dk(durum.duration || 0)}</T>}
    </Kart>
  );
}
