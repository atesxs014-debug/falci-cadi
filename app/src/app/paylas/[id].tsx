import * as Sharing from "expo-sharing";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, Share, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { PaylasimKarti } from "@/components/PaylasimKarti";
import { Baslik, Dugme, Ekran, Kart, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { linkiKisalt } from "@/lib/kisalt";
import { paylasimLinki, paylasimMetni } from "@/lib/paylasim";
import { supabase, type Fal } from "@/lib/supabase";

/** Falı dışarıya paylaşır: link olarak (WhatsApp vb.) ya da hikâye kartı görseli olarak. */
export default function Paylas() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profil, ayarlar } = useOturum();
  const davetci = ayarlar?.davet?.davetci_altin ?? 100, davetli = ayarlar?.davet?.davetli_altin ?? 100;
  const [fal, setFal] = useState<Fal | null>(null);
  const [kod, setKod] = useState<string | null>(null);
  const [kodHazir, setKodHazir] = useState(false);
  const [kisa, setKisa] = useState<string | null>(null);
  const kart = useRef<React.ComponentRef<typeof View>>(null);

  useEffect(() => {
    supabase.from("fallar").select("*").eq("id", id).single().then(({ data }) => setFal(data as Fal));
    supabase.rpc("fal_paylasim_ac", { p_fal: id }).then(({ data }) => { setKod((data as string | null) ?? null); setKodHazir(true); });
  }, [id]);

  const uzunLink = paylasimLinki(kod, profil?.davet_kodu);
  // Kod gelince linki is.gd ile kısalt; olmazsa sitenin kendi linki kullanılır.
  useEffect(() => {
    if (!kodHazir) return;
    let iptal = false;
    setKisa(null);
    linkiKisalt(uzunLink).then((k) => { if (!iptal) setKisa(k); });
    return () => { iptal = true; };
  }, [kodHazir, uzunLink]);

  const linkPaylas = async () => {
    if (!fal) return;
    // Kısa link henüz gelmediyse kısa bir süre daha bekle (önbellekteyse hemen döner).
    const link = kisa ?? (await linkiKisalt(uzunLink, 2500));
    const mesaj = paylasimMetni(fal, kod, profil?.davet_kodu, davetli, link);
    try { await Share.share({ message: mesaj }); } catch {}
  };

  const gorselPaylas = async () => {
    try {
      const uri = await captureRef(kart, { format: "png", quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Falını paylaş" });
    } catch { Alert.alert("Paylaşım", "Görsel hazırlanamadı."); }
  };

  return (
    <Ekran>
      <Baslik ust="PAYLAŞ" baslik="Falını Paylaş" />
      <View style={{ paddingHorizontal: 24 }}>
        <PaylasimKarti ref={kart} fal={fal} link={uzunLink} gorunenLink={kisa} davetKodu={profil?.davet_kodu} />
      </View>

      <Dugme yazi="Link Olarak Paylaş" ikon="paylas" style={{ marginTop: 16 }} onPress={linkPaylas} devreDisi={!fal} />
      <Dugme yazi="Hikâyende Paylaş (Görsel)" tur="cizgi" style={{ marginTop: 10 }} onPress={gorselPaylas} devreDisi={!fal} />
      <Kart style={{ marginTop: 12 }}>
        <T tur="soluk" style={{ fontSize: 12, lineHeight: 17 }}>
          Linki açan kişi yalnızca falın özetini, puanlarını ve yorumdan kısa bir bölümü görür; fotoğrafların ve doğum bilgilerin paylaşılmaz.
          Arkadaşın davet kodunla girip ilk falına baktırınca sen {davetci}, o {davetli} Altın kazanır.
        </T>
      </Kart>
    </Ekran>
  );
}
