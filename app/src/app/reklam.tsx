import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Ikon } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Kart, T } from "@/components/Ui";
import { useReklamDurumu } from "@/lib/fal";
import { altinYaz } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { odulGelmediMetni, odulluReklamGoster, reklamYokMetni } from "@/lib/reklam";
import { renk, yazi } from "@/lib/tema";

const sure = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, "0")).join(":");
};

export default function Reklam() {
  const { profil, ayarlar } = useOturum();
  const r = useReklamDurumu();
  const [simdi, setSimdi] = useState(Date.now());
  const [izleniyor, setIzleniyor] = useState(false);
  useEffect(() => { const t = setInterval(() => setSimdi(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (r.sifirlanma && simdi >= r.sifirlanma) r.yenile(); }, [r.sifirlanma && simdi >= r.sifirlanma]); // eslint-disable-line react-hooks/exhaustive-deps

  const izle = async () => {
    if (!profil) return;
    setIzleniyor(true);
    const sonuc = await odulluReklamGoster(profil.id, "fal", !!ayarlar?.reklam.test_reklam, !!profil.kisisel_reklam_izni);
    if (sonuc === "yok") Alert.alert("Reklam", reklamYokMetni());
    if (sonuc === "yarida") Alert.alert("Reklam", "Ödül için reklamı sonuna kadar izlemelisin.");
    // Ödül sunucuya AdMob üzerinden birkaç saniyede ulaşır.
    if (sonuc === "izlendi") {
      const once = r.izlenen;
      let geldi = false;
      for (let i = 0; i < 6 && !geldi; i++) { await new Promise((c) => setTimeout(c, 1500)); geldi = (await r.yenile()) > once; }
      if (!geldi) Alert.alert("Reklam", odulGelmediMetni());
    }
    setIzleniyor(false);
  };

  const Slot = ({ n }: { n: number }) => {
    const tamam = n <= r.izlenen, sira = n === r.izlenen + 1;
    const c = tamam ? renk.yesil : sira ? renk.altin : renk.cokSoluk;
    return (
      <View style={{ flex: 1, alignItems: "center" }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: c, alignItems: "center", justifyContent: "center", backgroundColor: tamam ? renk.yesil : sira ? renk.altin : renk.kutu }}>
          <Ikon ad={tamam ? "tik" : sira ? "oynat" : "kilit"} boyut={20} renk={tamam || sira ? renk.yazi : renk.cokSoluk} />
        </View>
        <T tur="kalin" style={{ fontSize: 12, marginTop: 6 }}>{n}. Reklam</T>
        <Text style={{ fontSize: 12, color: c, fontFamily: yazi.normal }}>{tamam ? "İzlendi" : sira ? "Sıradaki" : "Kilitli"}</Text>
      </View>
    );
  };

  return (
    <Ekran>
      <Baslik ust="ÜCRETSİZ FAL" baslik="Reklamla Fal Hakkı" />
      <Kart altin style={{ alignItems: "center", paddingVertical: 18 }}>
        <View style={{ width: 74, height: 74, borderRadius: 37, borderWidth: 2, borderColor: renk.altin, backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center" }}>
          <Ikon ad="hediye" boyut={36} renk={renk.altin} />
        </View>
        <Text style={{ fontFamily: yazi.baslik, fontSize: 18, color: "#fff", marginTop: 10, textAlign: "center" }}>
          {r.gereken} reklam izle, <Text style={{ color: renk.altin }}>1 fal bedava!</Text>
        </Text>
        <T tur="soluk" style={{ marginTop: 4, textAlign: "center" }}>Her {ayarlar?.reklam.bekleme_saat ?? 8} saatte bir reklamla ücretsiz fal baktırabilirsin.</T>
      </Kart>
      <Kart style={{ marginTop: 12, paddingHorizontal: 8 }}>
        <View style={{ flexDirection: "row" }}>{Array.from({ length: r.gereken }, (_, i) => <Slot key={i} n={i + 1} />)}</View>
        <View style={{ height: 8, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.08)", marginTop: 16, marginHorizontal: 8, overflow: "hidden" }}>
          <View style={{ width: `${(100 * r.izlenen) / r.gereken}%`, height: "100%", backgroundColor: renk.mor }} />
        </View>
        <T tur="soluk" style={{ textAlign: "center", marginTop: 6, fontSize: 12 }}>{r.izlenen} / {r.gereken} tamamlandı</T>
        {r.sifirlanma > simdi && (
          <T tur="soluk" style={{ textAlign: "center", marginTop: 2, fontSize: 12 }}>
            {r.hazir ? "Ücretsiz falını kullanmazsan" : "İzlediğin reklamlar"} {sure(r.sifirlanma - simdi)} sonra sıfırlanır
          </T>
        )}
      </Kart>
      {r.hazir ? (
        r.beklemede ? (
          <Kart style={{ marginTop: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Ikon ad="kum" boyut={22} renk={renk.lila} />
            <View style={{ flex: 1 }}>
              <T tur="kalin" style={{ fontSize: 13 }}>Sonraki ücretsiz hak</T>
              <T tur="soluk" style={{ fontSize: 12 }}>Reklamların hazır, süre dolunca kullanabilirsin</T>
            </View>
            <Text style={{ fontFamily: yazi.baslik, fontSize: 18, color: renk.lila }}>{sure(r.acilis - simdi)}</Text>
          </Kart>
        ) : (
          <Dugme yazi="Ücretsiz Falımı Seç" style={{ marginTop: 14 }} onPress={() => router.replace("/")} />
        )
      ) : (
        <Dugme yazi={`${r.izlenen + 1}. Reklamı İzle`} ikon="oynat" style={{ marginTop: 14 }} onPress={izle} yukleniyor={izleniyor} />
      )}
      {r.beklemede && !r.hazir && (
        <T tur="soluk" style={{ textAlign: "center", marginTop: 8, fontSize: 12 }}>Reklamları şimdi izleyebilirsin; ücretsiz falın {sure(r.acilis - simdi)} sonra açılır.</T>
      )}
      <Kart altin style={{ marginTop: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Ikon ad="simsek" boyut={26} renk={renk.altin} />
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ fontSize: 13 }}>Beklemek istemiyor musun?</T>
          <T tur="soluk" style={{ fontSize: 12 }}>Reklam izlemeden 1 fal hakkı al</T>
        </View>
        <Dugme yazi={altinYaz(ayarlar?.urunler.fal_1?.fiyat ?? 100)} onPress={() => router.push("/magaza?bolum=fal")} />
      </Kart>
    </Ekran>
  );
}
