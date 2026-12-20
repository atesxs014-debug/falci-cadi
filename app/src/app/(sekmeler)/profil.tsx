import { router } from "expo-router";
import { useState } from "react";
import { Alert, Linking, Pressable, Share, Switch, Text, TextInput, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Kart, s, T } from "@/components/Ui";
import { bildirimIzniAl, bildirimKapat } from "@/lib/bildirim";
import { davetMetni } from "@/lib/kazan";
import { useOturum } from "@/lib/oturum";
import { BELGE_ADRESI, uygulamaLinki } from "@/lib/sabit";
import { fonksiyon, sirdasMi, supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

function Satir({ ikon, yazi: metin, sag, onPress }: { ikon: IkonAdi; yazi: string; sag?: React.ReactNode; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" }}>
      <Ikon ad={ikon} boyut={19} renk={renk.lila} />
      <T style={{ flex: 1 }}>{metin}</T>
      {sag}
    </Pressable>
  );
}

export default function Profil() {
  const { profil, ayarlar, yenile } = useOturum();
  const [kod, setKod] = useState("");
  const [hediye, setHediye] = useState("");
  if (!profil) return null;
  const sirdas = sirdasMi(profil);

  const davetci = ayarlar?.davet?.davetci_altin ?? 100, davetli = ayarlar?.davet?.davetli_altin ?? 100;
  const davetPaylas = () => Share.share({ message: davetMetni(profil.davet_kodu, davetli, uygulamaLinki(profil.davet_kodu)) });

  const kodGir = async () => {
    const { data } = await supabase.rpc("davet_kodu_kullan", { kod });
    Alert.alert("Davet kodu", data ? `Kod kaydedildi! İlk falını baktırınca sana ${davetli} Altın hediye.` : "Kod geçersiz ya da daha önce bir kod girmişsin.");
    if (data) { setKod(""); yenile(); }
  };

  const hediyeGir = async () => {
    const { data, error } = await supabase.rpc("kod_kullan", { p_kod: hediye.trim() });
    const r = data as { gecerli: boolean; tur?: string; kod?: string; mesaj: string } | null;
    if (error || !r) return Alert.alert("Kod", "Kod kontrol edilemedi, tekrar dene.");
    if (!r.gecerli) return Alert.alert("Kod", r.mesaj);
    setHediye("");
    if (r.tur === "indirim") return router.push(`/odeme?kod=${encodeURIComponent(r.kod!)}`);
    Alert.alert("Hediye 🎁", r.mesaj); yenile();
  };

  const hesapSil = () => Alert.alert("Hesabımı sil", "Tüm fallarını, fotoğraflarını ve kalan fal haklarını kalıcı olarak sileceğiz. Emin misin?", [
    { text: "Vazgeç", style: "cancel" },
    { text: "Sil", style: "destructive", onPress: async () => {
      try { await fonksiyon("hesap-sil"); await supabase.auth.signOut(); } catch (e) { Alert.alert("Hata", (e as Error).message); }
    } },
  ]);

  return (
    <Ekran>
      <Baslik ust="HESABIM" baslik="Profil" geri={false} />
      <Kart style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: renk.morKoyu, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 22 }}>{(profil.ad ?? "?").charAt(0).toLocaleUpperCase("tr")}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ fontSize: 16 }}>{profil.ad}</T>
          <T tur="soluk" style={{ fontSize: 11.5 }}>{[profil.gunes_burcu, profil.yukselen && `Yükselen ${profil.yukselen}`].filter(Boolean).join(" · ")}</T>
        </View>
        <Pressable onPress={() => router.push("/premium")} style={{ flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: renk.altin, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ikon ad="tac" boyut={12} renk={renk.altin} />
          <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 11 }}>{sirdas ? "Sırdaş" : "Sırdaş ol"}</Text>
        </Pressable>
      </Kart>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
        {[[(profil.altin ?? 0).toLocaleString("tr-TR"), "Altın", renk.altin], [String(profil.fal_hakki), "Fal hakkı", "#fde68a"], [`${profil.seri_gun} gün`, "Giriş serisi", "#fb923c"],
          [sirdas ? new Date(profil.sirdas_bitis!).toLocaleDateString("tr-TR") : "—", "Sırdaş bitişi", renk.lila]].map(([d, e, r]) => (
          <Kart key={e} style={{ flex: 1, alignItems: "center", padding: 8 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: r, fontFamily: yazi.siyah, fontSize: 15 }}>{d}</Text>
            <T tur="soluk" style={{ fontSize: 10.5 }}>{e}</T>
          </Kart>
        ))}
      </View>

      <Kart altin style={{ marginTop: 12, backgroundColor: "#16301f" }}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <Ikon ad="insanlar" boyut={26} renk={renk.yesil} />
          <View style={{ flex: 1 }}>
            <T tur="kalin">Arkadaşını davet et</T>
            <T tur="soluk" style={{ fontSize: 11 }}>Arkadaşın ilk falına baktırınca sen {davetci}, o {davetli} Altın kazanır</T>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <View style={{ flex: 1, borderWidth: 1.5, borderStyle: "dashed", borderColor: renk.altin, borderRadius: 14, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: yazi.baslik, letterSpacing: 3, color: renk.altin, fontSize: 17 }}>{profil.davet_kodu}</Text>
          </View>
          <Dugme yazi="Paylaş" ikon="paylas" onPress={davetPaylas} />
        </View>
        {!profil.davet_eden && (
          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
            <TextInput value={kod} onChangeText={setKod} autoCapitalize="characters" placeholder="Arkadaşının kodu" placeholderTextColor={renk.cokSoluk} style={[s.girdi, { flex: 1, paddingVertical: 9 }]} />
            <Dugme yazi="Gir" tur="cizgi" onPress={kodGir} devreDisi={kod.length < 6} />
          </View>
        )}
      </Kart>

      <Kart style={{ marginTop: 12 }}>
        <T tur="kalin">Hediye veya kampanya kodu</T>
        <T tur="soluk" style={{ fontSize: 11 }}>Bedava fal kodun ya da indirim kodun varsa buraya gir</T>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          <TextInput value={hediye} onChangeText={setHediye} autoCapitalize="characters" autoCorrect={false} placeholder="Kod" placeholderTextColor={renk.cokSoluk} style={[s.girdi, { flex: 1, paddingVertical: 9 }]} />
          <Dugme yazi="Kullan" tur="cizgi" onPress={hediyeGir} devreDisi={hediye.trim().length < 3} />
        </View>
      </Kart>
      <Kart style={{ marginTop: 12, paddingVertical: 2 }}>
        <Satir ikon="zil" yazi="Günlük fal bildirimi" sag={<Switch value={profil.bildirim_izni} trackColor={{ true: renk.altinKoyu }} onValueChange={async (v) => {
          if (v) {
            const izin = await bildirimIzniAl(profil.id);
            if (!izin) Alert.alert("Bildirim izni kapalı", "Bildirim alabilmek için telefonunun ayarlarından Falcı Cadı'ya bildirim izni ver.", [
              { text: "Vazgeç", style: "cancel" }, { text: "Ayarları aç", onPress: () => Linking.openSettings() },
            ]);
          } else await bildirimKapat(profil.id);
          yenile();
        }} />} />
        <Satir ikon="kisi" yazi="Doğum bilgilerim" onPress={() => router.push("/profil-duzenle")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="hediye" yazi="Altın kazan" onPress={() => router.push("/kazan")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="kart" yazi="Mağaza · Altın yükle" onPress={() => router.push("/magaza")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="kalp" yazi="Destek" onPress={() => router.push("/destek")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="kalkan" yazi="Gizlilik ve KVKK" onPress={() => WebBrowser.openBrowserAsync(`${BELGE_ADRESI}/kvkk`)} sag={<T tur="soluk">›</T>} />
        <Satir ikon="geri" yazi="Çıkış yap" onPress={() => supabase.auth.signOut()} />
        <Satir ikon="kilit" yazi="Hesabımı sil" onPress={hesapSil} />
      </Kart>
      <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 14 }}>Fallar ve yorumlar eğlence amaçlıdır.</T>
    </Ekran>
  );
}
