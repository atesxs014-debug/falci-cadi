import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Ikon } from "@/components/Ikon";
import { Dugme, Ekran, Kart, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

type Odeme = { siparis_no: string; urun: string; tutar: number; durum: "bekliyor" | "odendi" | "basarisiz"; odendi: string | null; olusturuldu: string };

export default function OdemeSonuc() {
  const { siparis } = useLocalSearchParams<{ siparis: string }>();
  const { profil, ayarlar, yenile } = useOturum();
  const [o, setO] = useState<Odeme | null>(null);

  useEffect(() => {
    let say = 0;
    const t = setInterval(async () => {
      const { data } = await supabase.from("odemeler").select("*").eq("siparis_no", siparis).single();
      setO(data as Odeme);
      if ((data && data.durum !== "bekliyor") || ++say > 120) {
        clearInterval(t);
        if (data?.durum === "odendi") yenile();
      }
    }, 1500);
    return () => clearInterval(t);
  }, [siparis, yenile]);

  if (!o || o.durum === "bekliyor") {
    return (
      <Ekran>
        <View style={{ alignItems: "center", marginTop: 160, gap: 14 }}>
          <ActivityIndicator color={renk.altin} size="large" />
          <T tur="soluk">Ödemen onaylanıyor…</T>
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
          <Ikon ad={basarili ? "tik" : "kapat"} boyut={40} renk="#0d0618" />
        </View>
        <Text style={{ fontFamily: yazi.baslik, fontSize: 24, color: "#fff", marginTop: 14 }}>{basarili ? "Ödeme Başarılı!" : "Ödeme Tamamlanamadı"}</Text>
        <T tur="soluk" style={{ marginTop: 4, textAlign: "center" }}>{o.urun.startsWith("mistik_") ? (basarili ? "Siparişin alındı, cadı paketini hazırlıyor ✦ Kargo durumunu Cadı Mağazası › Siparişlerim'den izleyebilirsin." : "Kartından para çekilmedi, indirim için ayırdığın Altın hesabına geri döndü.") : basarili ? (u?.altin ? `${u.altin} Altın hesabına yüklendi ✦` : u?.gun ? "Sırdaş üyeliğin başladı ✦" : u?.mesaj ? "Mesajların hesabına eklendi, Cadı Falı seni bekliyor ✦" : "Fal hakkın hesabına eklendi") : "Kartından para çekilmedi. Tekrar deneyebilir ya da bize yazabilirsin."}</T>
      </View>
      <Kart style={{ marginTop: 20 }}>
        {[["Ürün", u?.ad ?? o.urun], ["Tutar", `${Number(o.tutar).toFixed(2)} ₺`], ["Ödeme yöntemi", "Kart · Shopier"], ["Sipariş no", o.siparis_no],
          ["Tarih", new Date(o.odendi ?? o.olusturuldu).toLocaleString("tr-TR")], ...(basarili && u?.fal ? [["Toplam fal hakkın", String(profil?.fal_hakki ?? "")]] : []), ...(basarili && u?.mesaj ? [["Toplam mesaj hakkın", String(profil?.mesaj_hakki ?? "")]] : []), ...(basarili && u?.altin ? [["Altın bakiyen", String(profil?.altin ?? "")]] : [])].map(([a, b]) => (
          <View key={a} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8 }}>
            <T tur="soluk">{a}</T><T tur="kalin" style={{ fontSize: 12.5 }}>{b}</T>
          </View>
        ))}
      </Kart>
      {basarili ? (
        <Dugme yazi={u?.altin ? "Mağazaya Git" : u?.mesaj ? "Sohbete Dön" : "Falımı Gönder"} style={{ marginTop: 18 }} onPress={() => router.replace(u?.altin ? "/magaza?bolum=fal" : u?.mesaj ? "/sohbet" : "/fal/kahve")} />
      ) : (
        <Dugme yazi="Tekrar Dene" style={{ marginTop: 18 }} onPress={() => router.replace(`/odeme?urun=${o.urun}`)} />
      )}
      <Dugme yazi={basarili ? "Ana Sayfaya Dön" : "Destek"} tur="cizgi" style={{ marginTop: 10 }} onPress={() => router.replace(basarili ? "/" : "/destek")} />
    </Ekran>
  );
}
