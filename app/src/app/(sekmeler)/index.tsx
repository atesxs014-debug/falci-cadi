import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Cadi, Fincan } from "@/components/Cadi";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { Dugme, Ekran, Kart, T } from "@/components/Ui";
import { useReklamDurumu } from "@/lib/fal";
import { altinYaz } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { sirdasMi, supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

function FalKarti({ baslik, aciklama, dugme, r, gorsel, yol }: { baslik: string; aciklama: string; dugme: string; r: string; gorsel: React.ReactNode; yol: string }) {
  return (
    <Kart onPress={() => router.push(yol as never)} style={{ flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 10, padding: 12 }}>
      <View style={{ width: 74, height: 74, borderRadius: 16, backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: r + "55" }}>{gorsel}</View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: r, fontFamily: yazi.siyah, fontSize: 14, letterSpacing: 0.5 }}>{baslik}</Text>
        <T tur="soluk" style={{ marginVertical: 3 }}>{aciklama}</T>
        <View style={{ alignSelf: "flex-start", borderWidth: 1.5, borderColor: r + "88", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginTop: 4 }}>
          <Text style={{ color: renk.metin, fontFamily: yazi.cokKalin, fontSize: 12 }}>{dugme} ✦</Text>
        </View>
      </View>
    </Kart>
  );
}

function Kutucuk({ baslik, aciklama, ikon, r, yol }: { baslik: string; aciklama: string; ikon: IkonAdi; r: string; yol: string }) {
  // Dört kutu da aynı genişlik ve yükseklikte: flex 1 + sabit yükseklik, metin taşarsa kısalır.
  return (
    <Kart onPress={() => router.push(yol as never)} dis={{ flex: 1, flexBasis: 0, minWidth: 0 }} style={{ height: 142, padding: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: r + "22", borderWidth: 1, borderColor: r + "66", alignItems: "center", justifyContent: "center" }}>
        <Ikon ad={ikon} boyut={22} renk={r} />
      </View>
      <Text numberOfLines={1} style={{ color: r, fontFamily: yazi.cokKalin, fontSize: 13, marginTop: 8 }}>{baslik}</Text>
      <T tur="soluk" style={{ fontSize: 12, lineHeight: 16 }}>{aciklama}</T>
    </Kart>
  );
}

export default function AnaSayfa() {
  const { profil, ayarlar, seriHediye } = useOturum();
  const reklam = useReklamDurumu();
  const [fisilti, setFisilti] = useState<string | null>(null);
  const odulGunu = ayarlar?.seri.odul_gunu ?? 7;
  const seri = profil?.seri_gun ?? 0;

  useEffect(() => {
    if (!profil?.gunes_burcu) return;
    supabase.functions.invoke(`gunluk-fisilti?burc=${encodeURIComponent(profil.gunes_burcu)}`, { method: "GET" })
      .then(({ data }) => setFisilti((data as { metin?: string } | null)?.metin ?? null));
  }, [profil?.gunes_burcu]);
  useEffect(() => { if (seriHediye) Alert.alert("Tebrikler! 🎁", `${odulGunu} gün üst üste geldin, 1 bedava fal hakkı kazandın.`); }, [seriHediye, odulGunu]);

  return (
    <Ekran>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <View>
          <Text style={{ fontFamily: yazi.baslik, fontSize: 20, color: renk.altin }}>Falcı Cadı</Text>
          <Text style={{ fontFamily: yazi.kalin, fontSize: 11, letterSpacing: 3, color: renk.lila }}>FALIN FISILDIYOR</Text>
        </View>
        <Pressable onPress={() => router.push("/magaza")} accessibilityRole="button" accessibilityLabel={`${profil?.altin ?? 0} Altın, mağazayı aç`} style={{ flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: renk.kutu, borderWidth: 1, borderColor: "rgba(217,164,65,0.4)", borderRadius: 30, paddingVertical: 5, paddingLeft: 6, paddingRight: 12 }}>
          <AltinPara boyut={22} />
          <Text style={{ color: renk.altinAcik, fontFamily: yazi.cokKalin }}>{(profil?.altin ?? 0).toLocaleString("tr-TR")}</Text>
          {(profil?.fal_hakki ?? 0) > 0 && <Text style={{ color: renk.lila, fontFamily: yazi.orta, fontSize: 12 }}>· {profil?.fal_hakki} fal</Text>}
          <Text style={{ color: renk.altin, fontFamily: yazi.siyah }}>+</Text>
        </Pressable>
      </View>

      <Kart altin style={{ height: 200, overflow: "hidden" }}>
        <View style={{ position: "absolute", right: -14, bottom: -6 }}><Cadi genislik={180} /></View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: renk.yesil }} />
          <T style={{ fontSize: 12, fontFamily: yazi.kalin }}>Çevrimiçi</T>
        </View>
        <Text style={{ fontFamily: yazi.baslik, fontSize: 28, color: renk.altin, marginTop: 26 }}>Cadı Falı</Text>
        <Text style={{ fontFamily: yazi.cokKalin, fontSize: 11, letterSpacing: 2.5, color: renk.metin, marginTop: 4 }}>KADERİNİ FISILDIYOR</Text>
        <T tur="soluk" style={{ width: 190, marginTop: 8 }}>Fincanın, kartların ve yıldızların sana söylediklerini dinle.</T>
      </Kart>

      {fisilti && (
        <Kart style={{ marginTop: 12, flexDirection: "row", gap: 12, alignItems: "center", borderColor: "rgba(243,200,104,0.35)" }}>
          <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: "rgba(243,200,104,0.13)", alignItems: "center", justifyContent: "center" }}>
            <Ikon ad="ay" boyut={26} renk={renk.altin} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 11, letterSpacing: 2.5 }}>GÜNÜN FISILTISI · {profil?.gunes_burcu?.toLocaleUpperCase("tr")}</Text>
            <T style={{ fontSize: 13, lineHeight: 18, marginTop: 2 }}>{fisilti}</T>
          </View>
        </Kart>
      )}

      <Kart style={{ marginTop: 10, paddingHorizontal: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10, marginHorizontal: 4 }}>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Ikon ad="ates" boyut={18} renk={renk.ates} />
            <T tur="kalin" style={{ fontSize: 13 }}>Giriş serin: {seri} gün</T>
          </View>
          <T tur="soluk" style={{ fontSize: 12 }}>{odulGunu}. gün <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>bedava fal</Text></T>
        </View>
        <View style={{ flexDirection: "row" }}>
          {Array.from({ length: odulGunu }, (_, k) => k + 1).map((g) => {
            const tamam = g <= seri, bugun = g === seri + 1;
            return (
              <View key={g} style={{ flex: 1, alignItems: "center" }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: tamam ? renk.altin : bugun ? renk.kutu : "rgba(255,255,255,0.05)", borderWidth: 1.5, borderColor: tamam ? renk.altin : bugun ? renk.mor : "rgba(255,255,255,0.12)" }}>
                  {tamam ? <Ikon ad="tik" boyut={14} renk={renk.yazi} /> : g === odulGunu ? <Ikon ad="hediye" boyut={15} renk={renk.altin} /> : <T tur="soluk" style={{ fontSize: 12 }}>{g}</T>}
                </View>
                <T tur="soluk" style={{ fontSize: 11, marginTop: 3 }}>{g}. gün</T>
              </View>
            );
          })}
        </View>
      </Kart>

      {/* İki kart aynı iskeleti paylaşır (başlık, açıklama, 30px orta satır, altta düğme) ki yan yana hizalı dursun. */}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 10, alignItems: "stretch" }}>
        <Kart style={[st.ikiliKart, { borderColor: "rgba(183,124,255,0.4)" }]}>
          <View style={st.ikiliBaslik}>
            <Ikon ad="oynat" boyut={16} renk={renk.lila} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[st.ikiliBaslikYazi, { color: renk.metin }]}>REKLAMLA ÜCRETSİZ</Text>
          </View>
          <T tur="soluk" style={st.ikiliAciklama}>{reklam.gereken} reklam izle, 1 fal bedava</T>
          <View style={[st.ikiliOrta, { flexDirection: "row", gap: 4 }]}>
            {Array.from({ length: reklam.gereken }, (_, k) => (
              <View key={k} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: k < reklam.izlenen ? renk.mor : "rgba(255,255,255,0.13)" }} />
            ))}
          </View>
          <Dugme style={st.ikiliDugme} yazi={reklam.beklemede ? "YAKINDA" : `İZLE (${reklam.izlenen}/${reklam.gereken})`} tur="mor" onPress={() => router.push("/reklam")} />
        </Kart>
        <Kart altin style={st.ikiliKart}>
          <View style={st.ikiliBaslik}>
            <Ikon ad="simsek" boyut={16} renk={renk.altin} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[st.ikiliBaslikYazi, { color: renk.altin }]}>HEMEN BAK</Text>
          </View>
          <T tur="soluk" style={st.ikiliAciklama}>Beklemeden, detaylı yorum</T>
          <View style={[st.ikiliOrta, { flexDirection: "row", gap: 6 }]}>
            <AltinPara boyut={20} />
            <Text numberOfLines={1} style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 18, lineHeight: 24, includeFontPadding: false }}>{altinYaz(ayarlar?.urunler.fal_1?.fiyat ?? 100)}</Text>
          </View>
          <Dugme style={st.ikiliDugme} yazi="MAĞAZA" onPress={() => router.push("/magaza?bolum=fal")} />
        </Kart>
      </View>

      {!sirdasMi(profil) && (
        <Kart altin onPress={() => router.push("/premium")} style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: renk.zeminPremium }}>
          <Ikon ad="tac" boyut={30} renk={renk.altin} />
          <View style={{ flex: 1 }}>
            <T tur="altin">Cadının Sırdaşı · Premium</T>
            <T tur="soluk" style={{ fontSize: 12 }}>Reklamsız, sınırsız sohbet, haftada 1 bedava fal</T>
          </View>
          <View style={{ backgroundColor: renk.altin, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text style={{ color: renk.yazi, fontFamily: yazi.cokKalin, fontSize: 12 }}>KATIL</Text>
          </View>
        </Kart>
      )}

      <Text style={{ textAlign: "center", fontFamily: yazi.baslik, color: renk.altin, letterSpacing: 4, marginTop: 16, marginBottom: 10, fontSize: 14 }}>✦ FAL ÇEŞİTLERİ ✦</Text>
      <FalKarti baslik="KAHVE FALI" aciklama="Fincan ve tabak fotoğrafını yükle, telvene bakalım." dugme="FİNCANIMI GÖNDER" r={renk.altin} gorsel={<Fincan genislik={60} />} yol="/fal/kahve" />
      <FalKarti baslik="TAROT AÇILIMI" aciklama="Niyetini tut, kartlarını seç, mesajını oku." dugme="KART SEÇ" r={renk.lila} gorsel={<Ikon ad="tarot" boyut={34} renk={renk.lila} />} yol="/fal/tarot" />
      <FalKarti baslik="CADIYLA SOHBET" aciklama="Aklındakini sor, Cadı Falı cevaplasın." dugme="SOHBETE BAŞLA" r={renk.pembeAcik} gorsel={<Ikon ad="sohbet" boyut={36} renk={renk.pembe} />} yol="/sohbet" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Kutucuk baslik="Rüya Yorumu" aciklama="Rüyanı anlat, sembolleri çözelim" ikon="ay" r={renk.mavi} yol="/fal/ruya" />
        <Kutucuk baslik="El Falı" aciklama="Avucunun fotoğrafını çek, çizgilerini okuyalım" ikon="el" r={renk.turuncu} yol="/fal/el" />
      </View>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
        <Kutucuk baslik="Aşk Uyumu" aciklama="İki burcun enerjisi ne diyor?" ikon="kalp" r={renk.pembe} yol="/fal/ask" />
        <Kutucuk baslik="Yıldızname" aciklama="Adın ve anne adınla yıldızını bul" ikon="yildiz" r={renk.sari} yol="/fal/yildizname" />
      </View>
      <Kart onPress={() => router.push("/kazan")} style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 12, borderColor: "rgba(217,164,65,0.45)" }}>
        <Ikon ad="hediye" boyut={28} renk={renk.altin} />
        <View style={{ flex: 1 }}>
          <T tur="kalin" style={{ fontSize: 13 }}>Altın kazan</T>
          <T tur="soluk" style={{ fontSize: 12 }}>Reklam izle, anket doldur, görev yap, <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>arkadaşını davet et</Text></T>
        </View>
        <Text style={{ color: renk.metin, fontFamily: yazi.cokKalin, fontSize: 12 }}>KAZAN ›</Text>
      </Kart>
    </Ekran>
  );
}

const st = StyleSheet.create({
  ikiliKart: { flex: 1, padding: 12 },
  ikiliBaslik: { flexDirection: "row", gap: 6, alignItems: "center", height: 20 },
  ikiliBaslikYazi: { flexShrink: 1, fontFamily: yazi.cokKalin, fontSize: 12, letterSpacing: 0.3 },
  ikiliAciklama: { fontSize: 12, lineHeight: 16, height: 32, marginTop: 6 },
  ikiliOrta: { height: 30, alignItems: "center", marginTop: 4, marginBottom: 8 },
  ikiliDugme: { marginTop: "auto" },
});
