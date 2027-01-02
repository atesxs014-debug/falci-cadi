import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, Share, Text, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Kart, T, Yukleniyor } from "@/components/Ui";
import { davetMetni, kazanDurumu, type Gorev, type KazanDurumu, type KazancSonuc } from "@/lib/kazan";
import { altinYaz } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { odulGelmediMetni, odulluReklamGoster, reklamYokMetni } from "@/lib/reklam";
import { uygulamaLinki } from "@/lib/sabit";
import { supabase, type FalTuru } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

const GOREV_YOL: Record<string, string> = { profil: "/profil-duzenle", bildirim: "/profil", ilk_fal: "/", uc_tur: "/" };

function Bolum({ ikon, baslik, alt, r = renk.altin }: { ikon: IkonAdi; baslik: string; alt?: string; r?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 20, marginBottom: 8 }}>
      <Ikon ad={ikon} boyut={18} renk={r} />
      <T tur="kalin" style={{ flex: 1 }}>{baslik}</T>
      {alt && <T tur="soluk" style={{ fontSize: 12 }}>{alt}</T>}
    </View>
  );
}

function Odul({ n }: { n: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <AltinPara boyut={15} />
      <Text style={{ color: renk.altin, fontFamily: yazi.siyah, fontSize: 13 }}>+{n}</Text>
    </View>
  );
}

export default function Kazan() {
  const { profil, ayarlar, yenile } = useOturum();
  const [d, setD] = useState<KazanDurumu | null>(null);
  const [izleniyor, setIzleniyor] = useState(false);
  const [alinan, setAlinan] = useState<string | null>(null);

  const [hata, setHata] = useState(false);
  const yukle = useCallback(async () => {
    setHata(false);
    const y = await kazanDurumu().catch(() => null);
    if (y) setD(y); else setHata(true);
  }, []);
  useFocusEffect(useCallback(() => { yukle(); }, [yukle]));

  if (!profil) return null;
  if (!d && hata) return (
    <Ekran>
      <Baslik ust="ÖDÜLLER" baslik="Altın Kazan" />
      <Kart style={{ alignItems: "center", gap: 10 }}>
        <T tur="kalin">Ödüller yüklenemedi</T>
        <T tur="soluk" style={{ textAlign: "center" }}>İnternet bağlantını kontrol edip tekrar dene.</T>
        <Dugme yazi="Tekrar Dene" onPress={yukle} />
      </Kart>
    </Ekran>
  );
  if (!d) return <Ekran><Baslik ust="ÖDÜLLER" baslik="Altın Kazan" /><Yukleniyor /></Ekran>;

  const reklamBitti = d.reklam.bugun >= d.reklam.sinir;
  const reklamIzle = async () => {
    setIzleniyor(true);
    const once = d.reklam.bugun;
    const sonuc = await odulluReklamGoster(profil.id, "altin", !!ayarlar?.reklam.test_reklam, !!profil.kisisel_reklam_izni);
    if (sonuc === "yok") Alert.alert("Reklam", reklamYokMetni());
    if (sonuc === "yarida") Alert.alert("Reklam", "Altın için reklamı sonuna kadar izlemelisin.");
    // Ödül sunucuya birkaç saniyede ulaşır.
    let geldi = false;
    for (let i = 0; i < 6 && sonuc === "izlendi"; i++) {
      await new Promise((c) => setTimeout(c, 1200));
      const y = await kazanDurumu();
      if (y) setD(y);
      if (y && y.reklam.bugun > once) { geldi = true; break; }
    }
    if (sonuc === "izlendi" && !geldi) Alert.alert("Reklam", odulGelmediMetni());
    await yenile();
    setIzleniyor(false);
  };

  const gorevAl = async (g: Gorev) => {
    setAlinan(g.k);
    const { data, error } = await supabase.rpc("gorev_odul_al", { p_gorev: g.k });
    setAlinan(null);
    const r = data as KazancSonuc | null;
    if (error || !r) return Alert.alert("Görev", "Şu an alınamadı, tekrar dener misin?");
    Alert.alert(r.basarili ? "Tebrikler ✦" : "Görev", r.mesaj);
    await Promise.all([yukle(), yenile()]);
  };

  const davetPaylas = () => Share.share({ message: davetMetni(d.davet.kod, d.davet.davetli_altin, uygulamaLinki(d.davet.kod)) });

  return (
    <Ekran>
      <Baslik ust="ÖDÜLLER" baslik="Altın Kazan" />

      <Kart altin style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <AltinPara boyut={46} />
        <View style={{ flex: 1 }}>
          <T tur="soluk" style={{ fontSize: 12 }}>Bakiyen</T>
          <Text style={{ color: renk.altin, fontFamily: yazi.siyah, fontSize: 24 }}>{altinYaz(profil.altin)}</Text>
          <T tur="soluk" style={{ fontSize: 12 }}>Bugüne kadar kazandığın: {altinYaz(d.toplam_kazanc)}</T>
        </View>
        <Dugme yazi="Harca" tur="cizgi" onPress={() => router.push("/magaza?bolum=fal")} />
      </Kart>

      {/* A) Reklam */}
      <Bolum ikon="oynat" baslik="Reklam izle" alt={`Bugün ${d.reklam.bugun}/${d.reklam.sinir}`} r={renk.lila} />
      <Kart style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ fontSize: 13 }}>Kısa bir reklam izle</T>
          <T tur="soluk" style={{ fontSize: 12 }}>{reklamBitti ? "Bugünlük bu kadar, yarın yine gel ✨" : `Her reklam ${d.reklam.altin} Altın`}</T>
        </View>
        <Dugme yazi={reklamBitti ? "Yarın" : `+${d.reklam.altin}`} ikon={reklamBitti ? undefined : "oynat"} tur="mor" onPress={reklamIzle} yukleniyor={izleniyor} devreDisi={reklamBitti} />
      </Kart>

      {/* B) Anketler */}
      <Bolum ikon="grafik" baslik="Anket doldur" alt={d.anketler.length ? `${d.anketler.length} anket` : undefined} r={renk.mavi} />
      {d.anketler.length === 0 ? (
        <Kart><T tur="soluk" style={{ fontSize: 12 }}>Şu an açık anket yok. Yeni anket gelince burada göreceksin.</T></Kart>
      ) : d.anketler.map((a) => (
        <Kart key={a.id} onPress={() => router.push(`/anket/${a.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <View style={{ flex: 1 }}>
            <T tur="kalin" style={{ fontSize: 13 }}>{a.baslik}</T>
            <T tur="soluk" style={{ fontSize: 12 }}>{a.soru} soru · yaklaşık {Math.max(1, Math.round(a.soru / 3))} dakika</T>
          </View>
          <Odul n={a.altin} />
        </Kart>
      ))}

      {/* C) Görevler: dürüst değerlendirme + tek seferlik görevler */}
      <Bolum ikon="yildiz" baslik="Fallarını değerlendir" alt={`Bugün ${d.degerlendirme.bugun}/${d.degerlendirme.sinir}`} />
      <Kart>
        <T tur="soluk" style={{ fontSize: 12 }}>
          Baktırdığın falı dürüstçe puanla ve ne düşündüğünü yaz. Verdiğin puan ödülü etkilemez: 1 yıldız da 5 yıldız da aynı {d.degerlendirme.altin} Altın'ı kazandırır.
        </T>
        {d.degerlendirme.fallar.length === 0 ? (
          <T tur="soluk" style={{ fontSize: 12, marginTop: 8, color: renk.cokSoluk }}>Değerlendirilecek falın yok. Yeni bir fal baktırınca burada çıkar.</T>
        ) : d.degerlendirme.fallar.map((f) => {
          const b = TUR_BILGI[f.tur as FalTuru];
          return (
            <Pressable key={f.id} onPress={() => router.push(`/degerlendir/${f.id}`)}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", marginTop: 8 }}>
              <Ikon ad={b?.ikon ?? "yildiz"} boyut={18} renk={b?.renk ?? renk.altin} />
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 13 }}>{b?.ad ?? f.tur}</T>
                <T tur="soluk" style={{ fontSize: 12 }}>{new Date(f.olusturuldu).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}</T>
              </View>
              {d.degerlendirme.bugun < d.degerlendirme.sinir ? <Odul n={d.degerlendirme.altin} /> : <T tur="soluk" style={{ fontSize: 12 }}>Değerlendir ›</T>}
            </Pressable>
          );
        })}
      </Kart>

      <Bolum ikon="tik" baslik="Görevler" r={renk.yesil} />
      <Kart style={{ paddingVertical: 4 }}>
        {d.gorevler.map((g, i) => (
          <View key={g.k} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: i < d.gorevler.length - 1 ? 1 : 0, borderBottomColor: "rgba(255,255,255,0.06)" }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: g.alindi ? renk.yesil : "transparent", borderWidth: g.alindi ? 0 : 2, borderColor: g.tamam ? renk.altin : "rgba(255,255,255,0.2)" }}>
              {g.alindi && <Ikon ad="tik" boyut={12} renk={renk.arkaKoyu} />}
            </View>
            <View style={{ flex: 1 }}>
              <T style={{ fontSize: 13, color: g.alindi ? renk.cokSoluk : renk.metin }}>{g.ad}</T>
              <T tur="soluk" style={{ fontSize: 12 }}>{g.aciklama}</T>
            </View>
            {g.alindi ? <T tur="soluk" style={{ fontSize: 12 }}>Alındı</T>
              : g.tamam ? (
                <Pressable disabled={alinan !== null} onPress={() => gorevAl(g)} style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: renk.altin, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 }}>
                  <AltinPara boyut={14} />
                  <Text style={{ color: renk.yazi, fontFamily: yazi.siyah, fontSize: 12 }}>{alinan === g.k ? "…" : `Al +${g.altin}`}</Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => GOREV_YOL[g.k] && router.push(GOREV_YOL[g.k] as never)}><Odul n={g.altin} /></Pressable>
              )}
          </View>
        ))}
      </Kart>

      {/* D) Davet */}
      <Bolum ikon="insanlar" baslik="Arkadaşını davet et" r={renk.yesil} />
      <Kart altin style={{ backgroundColor: renk.zeminDavet }}>
        <T tur="soluk" style={{ fontSize: 12 }}>
          Arkadaşın kodunla kaydolup ilk falına baktırınca sen {d.davet.davetci_altin}, o {d.davet.davetli_altin} Altın kazanır. Sadece kaydolmak yetmez, gerçekten fal baktırması gerekir.
        </T>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <View style={{ flex: 1, borderWidth: 1.5, borderStyle: "dashed", borderColor: renk.altin, borderRadius: 16, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: yazi.baslik, letterSpacing: 3, color: renk.altin, fontSize: 18 }}>{d.davet.kod}</Text>
          </View>
          <Dugme yazi="Paylaş" ikon="paylas" onPress={davetPaylas} />
        </View>
        <T tur="soluk" style={{ fontSize: 12, marginTop: 10 }}>{d.davet.davet_edilen} kişi kodunla geldi · {d.davet.odullu} kişi ilk falına baktırdı</T>
      </Kart>

      <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 16 }}>
        Altın yalnızca Cadının Fısıltısı içinde fal, sohbet ve mağaza indirimi için harcanır.{"\n"}Nakde çevrilmez, başka hesaba aktarılmaz. Kötüye kullanımda ödüller geri alınabilir.
      </T>
    </Ekran>
  );
}
