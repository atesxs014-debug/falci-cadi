import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, Linking, Pressable, Share, Text, TextInput, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { Anahtar, Baslik, Dugme, Ekran, Kart, s, T } from "@/components/Ui";
import { bildirimAyarla, telefonIzniVar, type BildirimTuru } from "@/lib/bildirim";
import { davetMetni } from "@/lib/kazan";
import { useOturum } from "@/lib/oturum";
import { BELGE_ADRESI, KARTLA_ALTIN, uygulamaLinki } from "@/lib/sabit";
import { fonksiyon, sirdasMi, supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

function Satir({ ikon, yazi: metin, sag, onPress }: { ikon: IkonAdi; yazi: string; sag?: React.ReactNode; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" }}>
      <Ikon ad={ikon} boyut={19} renk={renk.lila} />
      <T style={{ flex: 1 }}>{metin}</T>
      {sag}
    </Pressable>
  );
}

const BILDIRIMLER: { tur: BildirimTuru; ad: string; aciklama: string }[] = [
  { tur: "bildirim_fal", ad: "Falım hazır olunca", aciklama: "Yorumun yazılınca haber verir" },
  { tur: "bildirim_izni", ad: "Günün fısıltısı", aciklama: "Her sabah 09:00'da kısa bir hatırlatma" },
  { tur: "bildirim_kampanya", ad: "Kampanya ve duyurular", aciklama: "İndirim, hediye ve yenilikler (ticari ileti)" },
];

/** Profil > Reklam tercihi: kişiselleştirilmiş reklam için açık rıza (KVKK m.5/1), her an geri alınabilir. */
function ReklamAyari() {
  const { profil, yenile } = useOturum();
  const [bekle, setBekle] = useState(false);
  if (!profil) return null;
  const degistir = async (acik: boolean) => {
    setBekle(true);
    await supabase.from("profiller").update({ kisisel_reklam_izni: acik, kisisel_reklam_at: new Date().toISOString() }).eq("id", profil.id);
    await yenile();
    setBekle(false);
  };
  return (
    <Kart style={{ marginTop: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T tur="kalin">Kişiselleştirilmiş reklam</T>
          <T tur="soluk" style={{ fontSize: 12 }}>Kapalıyken ilgi alanına göre değil, genel reklamlar gösterilir. Ödüller değişmez.</T>
        </View>
        <Anahtar etiket="Kişiselleştirilmiş reklam" deger={!!profil.kisisel_reklam_izni} devreDisi={bekle} degis={degistir} />
      </View>
    </Kart>
  );
}

/** Profil > Bildirimler: her tür ayrı açılıp kapanır; telefon izni kapalıysa uyarı ve ayar düğmesi çıkar. */
function BildirimAyarlari() {
  const { profil, yenile } = useOturum();
  const [izin, setIzin] = useState(true);
  const [bekleyen, setBekleyen] = useState<Partial<Record<BildirimTuru, boolean>>>({});
  const izniKontrol = useCallback(() => { telefonIzniVar().then(setIzin); }, []);
  useEffect(() => {
    izniKontrol();
    // Kullanıcı telefon ayarlarından dönünce izin durumunu tazele.
    const abone = AppState.addEventListener("change", (d) => { if (d === "active") izniKontrol(); });
    return () => abone.remove();
  }, [izniKontrol]);
  if (!profil) return null;
  const herhangiAcik = BILDIRIMLER.some((b) => profil[b.tur]);

  const degistir = async (tur: BildirimTuru, acik: boolean) => {
    setBekleyen((b) => ({ ...b, [tur]: acik }));
    const oldu = await bildirimAyarla(profil.id, tur, acik).catch(() => false);
    if (!oldu) Alert.alert("Bildirim izni kapalı", "Bildirim alabilmek için telefonunun ayarlarından Cadının Fısıltısı'na bildirim izni ver.", [
      { text: "Vazgeç", style: "cancel" }, { text: "Ayarları aç", onPress: () => Linking.openSettings() },
    ]);
    await yenile();
    izniKontrol();
    setBekleyen((b) => { const y = { ...b }; delete y[tur]; return y; });
  };

  return (
    <Kart style={{ marginTop: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Ikon ad="zil" boyut={18} renk={renk.altin} />
        <T tur="kalin">Bildirimler</T>
      </View>
      {!izin && herhangiAcik && (
        <Pressable onPress={() => Linking.openSettings()} style={{ marginTop: 8, padding: 10, borderRadius: 12, backgroundColor: "rgba(243,200,104,0.1)" }}>
          <T style={{ fontSize: 12, color: renk.altin }}>Telefonunun ayarlarında bildirim izni kapalı, bu yüzden bildirim gelmiyor. Açmak için dokun ›</T>
        </Pressable>
      )}
      {BILDIRIMLER.map((b) => (
        <View key={b.tur} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" }}>
          <View style={{ flex: 1 }}>
            <T>{b.ad}</T>
            <T tur="soluk" style={{ fontSize: 12 }}>{b.aciklama}</T>
          </View>
          <Anahtar etiket={b.ad} deger={bekleyen[b.tur] ?? !!profil[b.tur]} devreDisi={b.tur in bekleyen} degis={(v) => degistir(b.tur, v)} />
        </View>
      ))}
      <T tur="soluk" style={{ fontSize: 12, marginTop: 8 }}>Onayını istediğin an buradan geri alabilirsin. Kampanya bildirimleri yalnızca bu anahtar açıkken gönderilir.</T>
    </Kart>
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
    if (r.tur === "indirim" && !KARTLA_ALTIN) return Alert.alert("Kod", "Bu indirim kodu uygulamanın bu sürümünde kullanılamıyor.");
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
          <T tur="soluk" style={{ fontSize: 12 }}>{[profil.gunes_burcu, profil.yukselen && `Yükselen ${profil.yukselen}`].filter(Boolean).join(" · ")}</T>
        </View>
        {(sirdas || KARTLA_ALTIN) && <Pressable onPress={() => router.push("/premium")} style={{ flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: renk.altin, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ikon ad="tac" boyut={12} renk={renk.altin} />
          <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 12 }}>{sirdas ? "Sırdaş" : "Sırdaş ol"}</Text>
        </Pressable>}
      </Kart>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
        {[[(profil.altin ?? 0).toLocaleString("tr-TR"), "Altın", renk.altin], [String(profil.fal_hakki), "Fal hakkı", renk.sari], [`${profil.seri_gun} gün`, "Giriş serisi", renk.ates],
          [sirdas ? new Date(profil.sirdas_bitis!).toLocaleDateString("tr-TR") : "—", "Sırdaş", renk.lila]].map(([d, e, r]) => (
          <Kart key={e} style={{ flex: 1, alignItems: "center", padding: 8 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: r, fontFamily: yazi.siyah, fontSize: 15 }}>{d}</Text>
            <T tur="soluk" style={{ fontSize: 12 }}>{e}</T>
          </Kart>
        ))}
      </View>

      <Kart altin style={{ marginTop: 12, backgroundColor: renk.zeminDavet }}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <Ikon ad="insanlar" boyut={26} renk={renk.yesil} />
          <View style={{ flex: 1 }}>
            <T tur="kalin">Arkadaşını davet et</T>
            <T tur="soluk" style={{ fontSize: 12 }}>Arkadaşın ilk falına baktırınca sen {davetci}, o {davetli} Altın kazanır</T>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <View style={{ flex: 1, borderWidth: 1.5, borderStyle: "dashed", borderColor: renk.altin, borderRadius: 16, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: yazi.baslik, letterSpacing: 3, color: renk.altin, fontSize: 18 }}>{profil.davet_kodu}</Text>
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
        <T tur="soluk" style={{ fontSize: 12 }}>Bedava fal kodun ya da indirim kodun varsa buraya gir</T>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          <TextInput value={hediye} onChangeText={setHediye} autoCapitalize="characters" autoCorrect={false} placeholder="Kod" placeholderTextColor={renk.cokSoluk} style={[s.girdi, { flex: 1, paddingVertical: 9 }]} />
          <Dugme yazi="Kullan" tur="cizgi" onPress={hediyeGir} devreDisi={hediye.trim().length < 3} />
        </View>
      </Kart>
      <BildirimAyarlari />
      <ReklamAyari />
      <Kart style={{ marginTop: 12, paddingVertical: 2 }}>
        <Satir ikon="kisi" yazi="Doğum bilgilerim" onPress={() => router.push("/profil-duzenle")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="hediye" yazi="Altın kazan" onPress={() => router.push("/kazan")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="kart" yazi="Cadı Mağazası" onPress={() => router.push("/magaza")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="yardim" yazi="Destek" onPress={() => router.push("/destek")} sag={<T tur="soluk">›</T>} />
        <Satir ikon="kalkan" yazi="Gizlilik ve KVKK" onPress={() => WebBrowser.openBrowserAsync(`${BELGE_ADRESI}/kvkk`)} sag={<T tur="soluk">›</T>} />
        <Satir ikon="cikis" yazi="Çıkış yap" onPress={() => supabase.auth.signOut()} />
        <Satir ikon="cop" yazi="Hesabımı sil" onPress={hesapSil} />
      </Kart>
      <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 14 }}>Fallar ve yorumlar eğlence amaçlıdır.</T>
    </Ekran>
  );
}
