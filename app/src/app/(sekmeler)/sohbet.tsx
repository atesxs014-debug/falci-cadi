import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Cadi } from "@/components/Cadi";
import { Ikon } from "@/components/Ikon";
import { Dugme, Ekran, Hap, Kart, SABIT_KAYDIRMA, T } from "@/components/Ui";
import { icerikBildir } from "@/lib/icerikBildir";
import { useOturum } from "@/lib/oturum";
import { odulGelmediMetni, odulluReklamGoster, reklamYokMetni } from "@/lib/reklam";
import { KARTLA_ALTIN } from "@/lib/sabit";
import { fonksiyon, sirdasMi, supabase, type FalTuru } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

type Mesaj = { id: string | number; rol: "user" | "assistant"; icerik: string };
type KonuFal = { id: string; tur: FalTuru; olusturuldu: string; durum: string };
const KARSILAMA: Mesaj = { id: "k", rol: "assistant", icerik: "Hoş geldin güzel ruh ✦ Kalbinden geçen soruyu fısılda bana, yıldızlara soralım." };

/** Fal türüne göre hazır soru önerileri. */
const FAL_SORULARI: Record<FalTuru, string[]> = {
  kahve: ["Fincanımda aşkla ilgili ne gördün?", "Bu fal ne zaman çıkar?", "Kısmetim açık mı?"],
  tarot: ["Kartlar aşk hayatım için ne diyor?", "En önemli kart hangisi?", "Bundan sonra ne yapmalıyım?"],
  ruya: ["Bu rüya neye işaret ediyor?", "Rüyam iyiye mi yorulur?", "Dikkat etmem gereken bir şey var mı?"],
  el: ["Kader çizgim ne söylüyor?", "Aşk hayatım için ne gördün?", "Kariyerimde değişim var mı?"],
  ask: ["Bu ilişki uzun sürer mi?", "Aramızdaki en büyük engel ne?", "İlk adımı ben mi atmalıyım?"],
  yildizname: ["Şanslı dönemim ne zaman?", "Yıldızım aşk için ne diyor?", "Hangi konuda dikkatli olmalıyım?"],
};

function Avatar({ boyut = 30 }: { boyut?: number }) {
  return (
    <View style={{ width: boyut, height: boyut, borderRadius: boyut / 2, overflow: "hidden", borderWidth: 1.5, borderColor: renk.altin, backgroundColor: renk.kutu }}>
      <Cadi genislik={boyut} yuz />
    </View>
  );
}

export default function Sohbet() {
  const { profil, ayarlar, yenile } = useOturum();
  const { fal: falNo } = useLocalSearchParams<{ fal?: string }>();
  const i = useSafeAreaInsets();
  const [mesajlar, setMesajlar] = useState<Mesaj[]>([KARSILAMA]);
  const [metin, setMetin] = useState("");
  const [yaziyor, setYaziyor] = useState(false);
  const [ucretsizKalan, setUcretsizKalan] = useState(0);
  const [konu, setKonu] = useState<KonuFal | null>(null);
  const [reklamda, setReklamda] = useState(false);
  // Klavye açıkken alttaki sekme çubuğu onun arkasında kalır; yazı kutusu klavyenin hemen üstüne otursun.
  const [klavye, setKlavye] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const ac = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setKlavye(true));
    const kapa = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setKlavye(false));
    return () => { ac.remove(); kapa.remove(); };
  }, []);
  const liste = useRef<FlatList<Mesaj>>(null);
  const sirdas = sirdasMi(profil);
  const kalan = sirdas ? null : ucretsizKalan + (profil?.mesaj_hakki ?? 0);
  const bitti = kalan === 0;
  const reklamMesaj = ayarlar?.sohbet.reklam_mesaj ?? 3;

  useEffect(() => {
    if (!profil) return;
    supabase.from("sohbet_mesajlari").select("id, rol, icerik").eq("user_id", profil.id).order("olusturuldu", { ascending: false }).limit(200)
      .then(({ data }) => setMesajlar([KARSILAMA, ...((data as Mesaj[]) ?? []).reverse()]));
    const limit = ayarlar?.sohbet.gunluk_ucretsiz_mesaj ?? 0;
    if (limit <= 0) { setUcretsizKalan(0); return; }
    supabase.from("sohbet_mesajlari").select("id", { count: "exact", head: true }).eq("user_id", profil.id).eq("rol", "user")
      .gte("olusturuldu", new Date(Date.now() - 864e5).toISOString())
      .then(({ count }) => setUcretsizKalan(Math.max(0, limit - (count ?? 0))));
  }, [profil?.id, ayarlar]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Sohbete Sor" ile gelindiyse o falı konu olarak yükle.
  useEffect(() => {
    if (!falNo) { setKonu(null); return; }
    supabase.from("fallar").select("id, tur, olusturuldu, durum").eq("id", falNo).maybeSingle()
      .then(({ data }) => setKonu(data && data.durum === "hazir" ? (data as KonuFal) : null));
  }, [falNo]);

  const konuAdi = konu ? TUR_BILGI[konu.tur].ad : "";
  const gosterilen = useMemo(() => konu
    ? [...mesajlar, { id: `konu-${konu.id}`, rol: "assistant" as const, icerik: `${konuAdi} yorumun hâlâ gözümün önünde canım ✦ Bu falla ilgili aklına takılan ne varsa sor, ona göre fısıldayayım.` }]
    : mesajlar, [mesajlar, konu, konuAdi]);

  const konuyuKapat = () => { setKonu(null); router.setParams({ fal: undefined }); };

  const gonder = async (yazi_?: string) => {
    const m = (yazi_ ?? metin).trim();
    if (!m || yaziyor) return;
    if (bitti) return;
    setMetin("");
    setMesajlar((l) => [...l, { id: Date.now(), rol: "user", icerik: m }]);
    setYaziyor(true);
    try {
      const y = await fonksiyon<{ cevap: string; kalan: number | null }>("sohbet", { mesaj: m, fal_id: konu?.id });
      setMesajlar((l) => [...l, { id: Date.now() + 1, rol: "assistant", icerik: y.cevap }]);
      if (ucretsizKalan > 0) setUcretsizKalan((u) => u - 1);
    } catch (e) {
      const hata = (e as Error).message;
      const sinir = hata.includes("hakkın bitti") || hata.includes("ücretsiz mesaj");
      setMesajlar((l) => [...l, { id: Date.now() + 1, rol: "assistant", icerik: sinir ? "Fısıltılarımız bitti canım… Bir reklam izlersen ya da mesaj alırsan kaldığımız yerden devam ederiz ✦" : hata }]);
      if (sinir) setUcretsizKalan(0);
    } finally {
      setYaziyor(false);
      yenile();
    }
  };

  const reklamIzle = async () => {
    if (!profil || reklamda) return;
    setReklamda(true);
    // Günlük sınır dolduysa kullanıcı boşuna reklam izlemesin.
    const sinir = ayarlar?.sohbet.gunluk_reklam_siniri ?? 10;
    const { count } = await supabase.from("reklam_izlemeleri").select("id", { count: "exact", head: true })
      .eq("user_id", profil.id).eq("amac", "sohbet").gte("olusturuldu", new Date(Date.now() - 864e5).toISOString());
    if ((count ?? 0) >= sinir) {
      setReklamda(false);
      return Alert.alert("Reklam", `Son 24 saatte ${sinir} reklam izledin, bugünlük sınıra ulaştın. Yarın yine gel ya da mesaj paketi al ✨`);
    }
    const onceki = profil.mesaj_hakki ?? 0;
    const sonuc = await odulluReklamGoster(profil.id, "sohbet", !!ayarlar?.reklam.test_reklam, !!profil.kisisel_reklam_izni);
    if (sonuc === "yok") Alert.alert("Reklam", reklamYokMetni());
    if (sonuc === "yarida") Alert.alert("Reklam", "Mesaj kazanmak için reklamı sonuna kadar izlemelisin.");
    if (sonuc === "izlendi") {
      // Ödül sunucuya birkaç saniyede ulaşır.
      let geldi = false;
      for (let k = 0; k < 6; k++) {
        const { data } = await supabase.from("profiller").select("mesaj_hakki").eq("id", profil.id).single();
        if ((data?.mesaj_hakki ?? 0) > onceki) { geldi = true; break; }
        await new Promise((c) => setTimeout(c, 1500));
      }
      await yenile();
      if (!geldi) Alert.alert("Reklam", odulGelmediMetni());
    }
    setReklamda(false);
  };

  const oneriler = konu ? FAL_SORULARI[konu.tur] : ["Bugün beni ne bekliyor?", "Aşk hayatımda neler olacak?"];

  return (
    <Ekran kaydir={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" }}>
          <Avatar boyut={42} />
          <View style={{ flex: 1 }}>
            <T tur="kalin" style={{ fontSize: 15 }}>Cadı Falı</T>
            <Text style={{ color: renk.yesil, fontSize: 12, fontFamily: yazi.normal }}>● {yaziyor ? "yazıyor…" : "çevrimiçi"}</Text>
          </View>
          {kalan !== null && <Hap yazi={`${kalan} mesaj`} secili onPress={() => router.push("/magaza?bolum=mesaj")} />}
        </View>
        {konu && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: TUR_BILGI[konu.tur].renk + "1f", borderWidth: 1, borderColor: TUR_BILGI[konu.tur].renk + "66" }}>
            <Ikon ad={TUR_BILGI[konu.tur].ikon} boyut={16} renk={TUR_BILGI[konu.tur].renk} />
            <Pressable style={{ flex: 1 }} onPress={() => router.push(`/fal/${konu.id}`)}>
              <T style={{ fontSize: 12 }}>
                <Text style={{ color: TUR_BILGI[konu.tur].renk, fontFamily: yazi.cokKalin }}>{konuAdi}</Text>
                {" · "}{new Date(konu.olusturuldu).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} falın hakkında konuşuyorsun
              </T>
            </Pressable>
            <Pressable onPress={konuyuKapat} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fal konusunu kapat"><Ikon ad="kapat" boyut={14} renk={renk.soluk} /></Pressable>
          </View>
        )}
        <FlatList
          {...SABIT_KAYDIRMA}
          ref={liste}
          data={gosterilen}
          keyExtractor={(m) => String(m.id)}
          onContentSizeChange={() => liste.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ gap: 10, paddingVertical: 12 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => item.rol === "user" ? (
            <View style={{ alignSelf: "flex-end", maxWidth: "80%", backgroundColor: renk.morKoyu, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 20, borderBottomRightRadius: 4 }}>
              <T style={{ color: "#fff" }}>{item.icerik}</T>
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end", maxWidth: "88%" }}>
              <Avatar />
              <View style={{ flexShrink: 1 }}>
                <View style={{ backgroundColor: renk.kart, borderWidth: 1, borderColor: renk.kenar, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 20, borderBottomLeftRadius: 4 }}>
                  <T style={{ lineHeight: 19 }}>{item.icerik}</T>
                </View>
                {item.id !== "k" && !String(item.id).startsWith("konu-") && (
                  <Pressable onPress={() => icerikBildir("sohbet", String(item.id), item.icerik)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Bu mesajı bildir" style={{ alignSelf: "flex-start", marginTop: 3, marginLeft: 8 }}>
                    <T tur="soluk" style={{ fontSize: 11 }}>Bildir</T>
                  </Pressable>
                )}
              </View>
            </View>
          )}
          ListFooterComponent={yaziyor ? <ActivityIndicator color={renk.altin} style={{ alignSelf: "flex-start", marginLeft: 40 }} /> : bitti ? undefined : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginLeft: 38 }}>
              {oneriler.map((o, k) => <Hap key={o} yazi={o} secili={k === 0} onPress={() => gonder(o)} />)}
              {!konu && <Hap yazi="✦ Kart seç" onPress={() => router.push("/fal/tarot")} />}
            </View>
          )}
        />
        <View style={{ paddingBottom: klavye ? 8 : i.bottom + 90, paddingTop: 8 }}>
          {bitti ? (
            <Kart altin style={{ padding: 12 }}>
              <T tur="altin" style={{ textAlign: "center" }}>Cadıyla konuşmaya devam et</T>
              <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 2, marginBottom: 10 }}>Mesaj hakkın kalmadı. Bir reklam izle ya da mesaj paketi al.</T>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Dugme style={{ flex: 1 }} tur="mor" ikon="oynat" yazi={`Reklam İzle · +${reklamMesaj}`} onPress={reklamIzle} yukleniyor={reklamda} />
                <Dugme style={{ flex: 1 }} ikon="kart" yazi="Mesaj Al" onPress={() => router.push("/magaza?bolum=mesaj")} />
              </View>
              {KARTLA_ALTIN && <Pressable onPress={() => router.push("/premium")}>
                <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 8 }}>Sınırsız sohbet için <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>Cadının Sırdaşı ol ›</Text></T>
              </Pressable>}
            </Kart>
          ) : (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <TextInput value={metin} onChangeText={setMetin} onSubmitEditing={() => gonder()} placeholder={konu ? `${konuAdi} hakkında sor…` : "Cadı Falı'ya fısılda…"} placeholderTextColor={renk.cokSoluk} multiline
                style={{ flex: 1, backgroundColor: renk.girdi, borderWidth: 1, borderColor: "rgba(107,63,160,0.5)", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, color: renk.metin, fontFamily: yazi.normal, fontSize: 14, maxHeight: 110 }} />
              <Pressable onPress={() => gonder()} accessibilityRole="button" accessibilityLabel="Mesajı gönder" style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: renk.altin, alignItems: "center", justifyContent: "center" }}>
                <Ikon ad="gonder" boyut={20} renk={renk.yazi} />
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Ekran>
  );
}
