import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Cadi, Fincan } from "@/components/Cadi";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { SesCalar } from "@/components/SesCalar";
import { TarotKart } from "@/components/TarotKart";
import { Baslik, Dugme, Ekran, Kart, s, T, Yukleniyor } from "@/components/Ui";
import { falBildirimiIptal } from "@/lib/bildirim";
import { icerikBildir } from "@/lib/icerikBildir";
import { useOturum } from "@/lib/oturum";
import { supabase, type Fal } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";
import { TUR_BILGI } from "@/lib/turler";

const ADIMLAR: Record<string, string[]> = {
  kahve: ["Fotoğrafların alındı", "Fincanın dibi okunuyor", "Tabağa bakılıyor", "Yorum yazılıyor"],
  el: ["Fotoğrafın alındı", "Hayat çizgisi okunuyor", "Kalp ve akıl çizgilerine bakılıyor", "Yorum yazılıyor"],
  diger: ["Niyetin alındı", "Yıldızlara soruluyor", "Semboller yorumlanıyor", "Yorum yazılıyor"],
};

function Bekleme({ fal, simdi }: { fal: Fal; simdi: number }) {
  const bas = new Date(fal.olusturuldu).getTime();
  const son = Math.max(new Date(fal.hazir_olma_zamani).getTime(), bas + 45_000);
  const oran = Math.min(0.97, (simdi - bas) / (son - bas));
  const kalanDk = Math.max(1, Math.ceil((son - simdi) / 60000));
  const adimlar = ADIMLAR[fal.tur] ?? ADIMLAR.diger;
  const aktif = Math.min(adimlar.length - 1, Math.floor(oran * adimlar.length));
  const r = 104, cevre = 2 * Math.PI * r;
  return (
    <View style={{ alignItems: "center" }}>
      <View style={{ width: 230, height: 230, marginTop: 20, alignItems: "center", justifyContent: "center" }}>
        <Svg width={230} height={230} style={{ position: "absolute" }}>
          <Circle cx={115} cy={115} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={8} fill="none" />
          <Circle cx={115} cy={115} r={r} stroke={renk.altin} strokeWidth={8} fill="none" strokeLinecap="round"
            strokeDasharray={`${cevre * oran} ${cevre}`} transform="rotate(-90 115 115)" />
        </Svg>
        {fal.tur === "kahve" ? <Fincan genislik={130} /> : <Cadi genislik={120} />}
      </View>
      <Text style={{ fontFamily: yazi.baslik, fontSize: 20, color: "#fff", marginTop: 16, textAlign: "center" }}>
        {fal.tur === "kahve" ? "Cadı Falı fincanına bakıyor…" : fal.tur === "el" ? "Cadı Falı avucunu okuyor…" : "Cadı Falı yıldızlara soruyor…"}
      </Text>
      <T tur="soluk" style={{ marginTop: 6 }}>Sabırlı ol güzel ruh</T>
      <View style={{ marginTop: 12, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", paddingHorizontal: 12, paddingVertical: 5 }}>
        <T style={{ fontSize: 12 }}>Yaklaşık <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>{kalanDk} dakika</Text> kaldı</T>
      </View>
      <Kart style={{ alignSelf: "stretch", marginTop: 18, paddingVertical: 4 }}>
        {adimlar.map((a, i) => (
          <View key={a} style={{ flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 9 }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: i < aktif ? renk.yesil : "transparent", borderWidth: i < aktif ? 0 : 2, borderColor: i === aktif ? renk.altin : "rgba(255,255,255,0.2)" }}>
              {i < aktif && <Ikon ad="tik" boyut={12} renk={renk.arkaKoyu} />}
            </View>
            <T style={{ color: i > aktif ? renk.cokSoluk : renk.metin, fontSize: 13 }}>{a}</T>
          </View>
        ))}
      </Kart>
      <T tur="soluk" style={{ fontSize: 12, marginTop: 12, textAlign: "center" }}>Uygulamayı kapatabilirsin, falın hazır olunca bildirim göndereceğiz.</T>
    </View>
  );
}

function Yorum({ metin }: { metin: string }) {
  return (
    <Kart style={{ marginTop: 10 }}>
      {metin.split("\n").filter((x) => x.trim()).map((satir, i) => satir.startsWith("## ") ? (
        <Text key={i} style={{ color: renk.altin, fontFamily: yazi.baslik, fontSize: 15, marginTop: i ? 12 : 0, marginBottom: 4 }}>{satir.slice(3)}</Text>
      ) : (
        <T key={i} style={{ lineHeight: 21, fontSize: 14, marginBottom: 6 }}>{satir.replace(/\*\*/g, "")}</T>
      ))}
    </Kart>
  );
}

export default function FalSonucu() {
  const { ayarlar } = useOturum();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [fal, setFal] = useState<Fal | null>(null);
  const [yok, setYok] = useState(false);
  const [simdi, setSimdi] = useState(Date.now());

  useEffect(() => {
    let iptal = false, bitti = false;
    const getir = async () => {
      if (bitti) return;
      const { data, error } = await supabase.from("fallar").select("*").eq("id", id).maybeSingle();
      if (iptal) return;
      if (data) { setFal(data as Fal); bitti = data.durum !== "hazirlaniyor"; }
      else if (!error) { setYok(true); bitti = true; }
    };
    getir();
    const t = setInterval(() => { setSimdi(Date.now()); getir(); }, 5000);
    return () => { iptal = true; clearInterval(t); };
  }, [id]);

  const hazir = !!fal && fal.durum === "hazir" && new Date(fal.hazir_olma_zamani).getTime() <= simdi;
  // Fal ekranda görüldüyse (ya da okunamadıysa) "Falın hazır" bildirimi artık gereksiz.
  useEffect(() => { if (hazir || fal?.durum === "hata") falBildirimiIptal(id); }, [hazir, fal?.durum, id]);

  if (yok) return <Ekran><Baslik ust="FALLARIM" baslik="Fal bulunamadı" /><Kart><T tur="soluk">Bu fal hesabında yok ya da silinmiş.</T></Kart></Ekran>;
  if (!fal) return <Yukleniyor />;
  const b = TUR_BILGI[fal.tur];
  const kartlar = (fal.girdi.kartlar ?? []) as { konum: string; kart: string; id?: string; ters: boolean }[];

  return (
    <Ekran>
      <Baslik ust={hazir ? "FALIN HAZIR ✦" : fal.durum === "hata" ? "FALIN OKUNAMADI" : "FALIN HAZIRLANIYOR"} baslik={`${b.ad}${hazir ? " Yorumu" : ""}`}
        sag={hazir ? <Pressable onPress={() => router.push(`/paylas/${fal.id}`)} style={s.ikonKutu} hitSlop={8} accessibilityRole="button" accessibilityLabel="Falını paylaş"><Ikon ad="paylas" boyut={18} renk="#fff" /></Pressable> : undefined} />
      {fal.tur === "tarot" && kartlar.length > 0 && (
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 10, marginBottom: 10 }}>
          {kartlar.map((k) => (
            <View key={k.konum} style={{ alignItems: "center" }}>
              <TarotKart genislik={96} ad={k.kart} id={k.id} ters={k.ters} />
              <T tur="soluk" style={{ fontSize: 12, marginTop: 4 }}>{k.konum.toLocaleUpperCase("tr")}{k.ters ? " · ters" : ""}</T>
            </View>
          ))}
        </View>
      )}
      {fal.durum === "hata" ? (
        <Kart style={{ alignItems: "center", gap: 8 }}>
          <T tur="altin">Kristal küre bulandı…</T>
          <T tur="soluk" style={{ textAlign: "center" }}>Bu falı şu an okuyamadım canım. Hakkını hesabına geri ekledim, tekrar dener misin?</T>
          <Dugme yazi="Tekrar Dene" onPress={() => router.replace(`/fal/${fal.tur}` as never)} />
        </Kart>
      ) : !hazir ? (
        <Bekleme fal={fal} simdi={simdi} />
      ) : (
        <>
          <Kart altin style={{ flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: renk.zeminFal }}>
            <View style={{ width: 60, height: 60, borderRadius: 30, overflow: "hidden", borderWidth: 2, borderColor: renk.altin, backgroundColor: renk.kutu }}>
              <Cadi genislik={60} yuz />
            </View>
            <View style={{ flex: 1 }}>
              <T tur="altin" style={{ fontSize: 15 }}>Cadı Falı {fal.tur === "kahve" ? "fincanına baktı" : fal.tur === "el" ? "avucunu okudu" : "fısıldıyor"}</T>
              <T tur="soluk" style={{ fontSize: 12 }}>{new Date(fal.hazir_olma_zamani).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</T>
            </View>
          </Kart>
          {fal.puanlar && (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              {([["kalp", "Aşk", fal.puanlar.ask, renk.pembe], ["canta", "Kariyer", fal.puanlar.kariyer, renk.altin], ["isilti", "Sağlık", fal.puanlar.saglik, renk.yesil], ["ay", "Kısmet", fal.puanlar.kismet, renk.lila]] as [IkonAdi, string, number, string][]).map(([i, a, v, r]) => (
                <Kart key={a} style={{ flex: 1, alignItems: "center", padding: 10 }}>
                  <Ikon ad={i} boyut={20} renk={r} />
                  <T tur="soluk" style={{ fontSize: 12, marginTop: 3 }}>{a}</T>
                  <Text style={{ color: r, fontFamily: yazi.siyah, fontSize: 14 }}>%{v}</Text>
                </Kart>
              ))}
            </View>
          )}
          {ayarlar?.ses?.acik === 1 && <SesCalar falNo={fal.id} />}
          {fal.yorum && <Yorum metin={fal.yorum} />}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
            <Dugme style={{ flex: 1 }} yazi="Sohbete Sor" tur="cizgi" ikon="sohbet" onPress={() => router.push({ pathname: "/sohbet", params: { fal: fal.id } })} />
            <Dugme style={{ flex: 1 }} yazi="Falını Paylaş" ikon="paylas" onPress={() => router.push(`/paylas/${fal.id}`)} />
          </View>
          <Pressable onPress={() => router.push(`/degerlendir/${fal.id}`)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 14 }}>
            <Ikon ad="yildiz" boyut={15} renk={renk.altin} />
            <T tur="altin" style={{ fontSize: 13 }}>Bu falı değerlendir, Altın kazan</T>
          </Pressable>
          <Pressable onPress={() => icerikBildir("fal", fal.id, fal.yorum ?? "")} hitSlop={8} accessibilityRole="button" style={{ alignSelf: "center", marginTop: 14 }}>
            <T tur="soluk" style={{ fontSize: 12, textDecorationLine: "underline" }}>Uygunsuz yorumu bildir</T>
          </Pressable>
          <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 8 }}>Fallar eğlence amaçlıdır.</T>
        </>
      )}
    </Ekran>
  );
}
