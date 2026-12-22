import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Ikon } from "@/components/Ikon";
import { Dugme, Ekran, Kart, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { altinYaz, tl } from "@/lib/magaza";
import { odemeDurumu } from "@/lib/odeme";
import { supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

type Odeme = { siparis_no: string; urun: string; tutar: number; durum: "bekliyor" | "odendi" | "basarisiz" | "iptal"; odendi: string | null; olusturuldu: string };

export default function OdemeSonuc() {
  // kapatti: ödeme sayfası kullanıcı tarafından kapatıldı; "onaylanıyor" diye bekletmeden seçenekler gösterilir.
  const { siparis, kapatti } = useLocalSearchParams<{ siparis: string; kapatti?: string }>();
  const { profil, ayarlar, yenile } = useOturum();
  const [o, setO] = useState<Odeme | null>(null);

  // bekle: onay bekleniyor · gecikti: bir dakikadır onay yok · durdu: kontrol bitti, elle yenilenir
  const [asama, setAsama] = useState<"bekle" | "gecikti" | "durdu">(kapatti ? "gecikti" : "bekle");
  const [tur, setTur] = useState(0);

  useEffect(() => {
    let say = 0;
    setAsama(kapatti && tur === 0 ? "gecikti" : "bekle");
    const t = setInterval(async () => {
      // Bildirim gecikirse arada bir sunucudan Shopier'e doğrudan bakması istenir.
      if (say % 8 === 1) odemeDurumu(siparis);
      const { data } = await supabase.from("odemeler").select("*").eq("siparis_no", siparis).maybeSingle();
      if (data) setO(data as Odeme);
      say++;
      if (say === 40 && !(kapatti && tur === 0)) setAsama("gecikti");
      if ((data && data.durum !== "bekliyor") || say > 120) {
        clearInterval(t);
        setAsama("durdu");
        if (data?.durum === "odendi") yenile();
      }
    }, 1500);
    return () => clearInterval(t);
  }, [siparis, kapatti, yenile, tur]);

  if (!o || o.durum === "bekliyor") {
    return (
      <Ekran>
        <View style={{ alignItems: "center", marginTop: 160, gap: 14 }}>
          {asama === "durdu" ? <Ikon ad="kum" boyut={44} renk={renk.altin} /> : <ActivityIndicator color={renk.altin} size="large" />}
          <T tur="kalin" style={{ fontSize: 16 }}>{asama === "bekle" ? "Ödemen onaylanıyor…" : "Henüz ödeme onayı gelmedi"}</T>
          {asama !== "bekle" && (
            <T tur="soluk" style={{ textAlign: "center", marginHorizontal: 12, lineHeight: 20 }}>
              Ödeme sayfasını tamamlamadan kapattıysan kartından para çekilmez, yeniden deneyebilirsin. Ödediysen onay gelince hesabına kendiliğinden eklenir.{"\n"}Sipariş no: {siparis}
            </T>
          )}
          {kapatti && asama !== "bekle" && <Dugme yazi="Ödemeyi Yeniden Dene" onPress={() => (router.canGoBack() ? router.back() : router.replace("/magaza"))} />}
          {asama === "durdu" && <Dugme yazi="Yeniden Kontrol Et" onPress={() => setTur((x) => x + 1)} />}
          {asama !== "bekle" && <Dugme yazi="Destek" tur="cizgi" ikon="yardim" onPress={() => router.replace("/destek")} />}
          <Dugme yazi="Ana Sayfaya Dön" tur="cizgi" onPress={() => router.replace("/")} />
        </View>
      </Ekran>
    );
  }
  const basarili = o.durum === "odendi";
  const u = ayarlar?.urunler[o.urun];
  return (
    <Ekran>
      <View style={{ alignItems: "center", marginTop: 40 }}>
        <View style={{ width: 78, height: 78, borderRadius: 39, backgroundColor: basarili ? renk.yesil : renk.kirmizi, alignItems: "center", justifyContent: "center" }}>
          <Ikon ad={basarili ? "tik" : "kapat"} boyut={40} renk={renk.arkaKoyu} />
        </View>
        <Text style={{ fontFamily: yazi.baslik, fontSize: 24, color: "#fff", marginTop: 14 }}>{basarili ? "Ödeme Başarılı!" : "Ödeme Tamamlanamadı"}</Text>
        <T tur="soluk" style={{ marginTop: 4, textAlign: "center" }}>{o.urun.startsWith("mistik_") ? (basarili ? "Siparişin alındı, cadı paketini hazırlıyor ✦ Kargo durumunu Cadı Mağazası › Siparişlerim'den izleyebilirsin." : "Kartından para çekilmedi, indirim için ayırdığın Altın hesabına geri döndü.") : basarili ? (u?.altin ? `${altinYaz(u.altin)} hesabına yüklendi ✦` : u?.gun ? "Sırdaş üyeliğin başladı ✦" : u?.mesaj ? "Mesajların hesabına eklendi, Cadı Falı seni bekliyor ✦" : "Fal hakkın hesabına eklendi") : "Kartından para çekilmedi. Tekrar deneyebilir ya da bize yazabilirsin."}</T>
      </View>
      <Kart style={{ marginTop: 20 }}>
        {[["Ürün", u?.altin ? altinYaz(u.altin) : u?.ad ?? (o.urun.startsWith("mistik_") ? "Cadı Mağazası ürünü" : o.urun)], ["Tutar", tl(o.tutar)], ["Ödeme yöntemi", "Kart · Shopier"], ["Sipariş no", o.siparis_no],
          ["Tarih", new Date(o.odendi ?? o.olusturuldu).toLocaleString("tr-TR")], ...(basarili && u?.fal ? [["Toplam fal hakkın", String(profil?.fal_hakki ?? "")]] : []), ...(basarili && u?.mesaj ? [["Toplam mesaj hakkın", String(profil?.mesaj_hakki ?? "")]] : []), ...(basarili && u?.altin ? [["Altın bakiyen", altinYaz(profil?.altin)]] : [])].map(([a, b]) => (
          <View key={a} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8 }}>
            <T tur="soluk">{a}</T><T tur="kalin" style={{ fontSize: 13 }}>{b}</T>
          </View>
        ))}
      </Kart>
      {basarili ? (
        <Dugme yazi={o.urun.startsWith("mistik_") ? "Siparişlerim" : u?.altin ? "Mağazaya Git" : u?.mesaj ? "Sohbete Dön" : "Falımı Gönder"} style={{ marginTop: 18 }} onPress={() => router.replace(o.urun.startsWith("mistik_") ? "/magaza" : u?.altin ? "/magaza?bolum=fal" : u?.mesaj ? "/sohbet" : "/fal/kahve")} />
      ) : (
        <Dugme yazi="Tekrar Dene" style={{ marginTop: 18 }} onPress={() => router.replace((o.urun.startsWith("mistik_") ? "/magaza" : `/odeme?urun=${o.urun}`) as never)} />
      )}
      <Dugme yazi={basarili ? "Ana Sayfaya Dön" : "Destek"} tur="cizgi" style={{ marginTop: 10 }} onPress={() => router.replace(basarili ? "/" : "/destek")} />
    </Ekran>
  );
}
