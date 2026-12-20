import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Fincan } from "@/components/Cadi";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { Baslik, Dugme, Ekran, Hap, Kart, T } from "@/components/Ui";
import { altinYaz, magazaAl } from "@/lib/magaza";
import { useOturum } from "@/lib/oturum";
import { enCokAltin, sirdasMi, supabase, type MistikUrun, type Urun } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

type Hareket = { id: number; miktar: number; bakiye: number; tur: string; aciklama: string | null; olusturuldu: string };
type Bolum = "yukle" | "fal" | "mesaj" | "sirdas" | "urun";
type Siparis = { siparis_no: string; urun: string; tutar: number; altin_indirim: number; kargo_durum: string | null; kargo_firma: string | null; kargo_takip: string | null; odendi: string | null; mistik_urunler: { ad: string } | null };
const KARGO_AD: Record<string, string> = { hazirlaniyor: "Hazırlanıyor", kargoda: "Kargoda", teslim: "Teslim edildi", iade: "İade" };

const sirala = (liste: [string, Urun][], alan: keyof Urun) => liste.sort((a, b) => Number(a[1][alan] ?? 0) - Number(b[1][alan] ?? 0));

export default function Magaza() {
  const { bolum: ilk } = useLocalSearchParams<{ bolum?: Bolum }>();
  const { profil, ayarlar, yenile } = useOturum();
  const [bolum, setBolum] = useState<Bolum>(ilk ?? "yukle");
  const [alinan, setAlinan] = useState<string | null>(null);
  const [hareketler, setHareketler] = useState<Hareket[]>([]);
  const [mistik, setMistik] = useState<MistikUrun[] | null>(null);
  const [siparisler, setSiparisler] = useState<Siparis[]>([]);
  const mistikAcik = ayarlar?.mistik?.acik !== false;
  const yuzde = ayarlar?.mistik?.altin_max_yuzde ?? 20;
  const urunler = Object.entries(ayarlar?.urunler ?? {});
  const yuklemeler = sirala(urunler.filter(([k]) => k.startsWith("altin_")), "fiyat");
  const liste: Record<Exclude<Bolum, "yukle" | "urun">, [string, Urun][]> = {
    fal: sirala(urunler.filter(([k]) => k.startsWith("fal_")), "fal"),
    mesaj: sirala(urunler.filter(([k]) => k.startsWith("mesaj_")), "mesaj"),
    sirdas: sirala(urunler.filter(([k]) => k.startsWith("sirdas_")), "gun"),
  };
  const altin = profil?.altin ?? 0;

  const hareketYukle = () => {
    if (!profil) return;
    supabase.from("altin_hareketleri").select("id, miktar, bakiye, tur, aciklama, olusturuldu").eq("user_id", profil.id)
      .order("olusturuldu", { ascending: false }).limit(15).then(({ data }) => setHareketler((data ?? []) as Hareket[]));
  };
  useEffect(hareketYukle, [profil?.id, profil?.altin]);

  useEffect(() => {
    if (bolum !== "urun" || !profil) return;
    supabase.from("mistik_urunler").select("id, ad, aciklama, fiyat, gorsel, stok, sira").eq("aktif", true)
      .order("sira").order("id").then(({ data }) => setMistik((data ?? []) as MistikUrun[]));
    supabase.from("odemeler").select("siparis_no, urun, tutar, altin_indirim, kargo_durum, kargo_firma, kargo_takip, odendi, mistik_urunler(ad)")
      .eq("user_id", profil.id).eq("durum", "odendi").not("mistik_urun_id", "is", null)
      .order("odendi", { ascending: false }).limit(10).then(({ data }) => setSiparisler((data ?? []) as unknown as Siparis[]));
  }, [bolum, profil?.id]);

  const al = async (k: string, u: Urun) => {
    setAlinan(k);
    const tamam = await magazaAl(k, yenile);
    setAlinan(null);
    if (!tamam) return;
    if (u.fal) Alert.alert("Hazır ✦", `${u.ad} hesabına eklendi.`, [{ text: "Tamam" }, { text: "Falımı Gönder", onPress: () => router.replace("/fal/kahve") }]);
    else if (u.mesaj) Alert.alert("Hazır ✦", `${u.ad} hesabına eklendi.`, [{ text: "Tamam" }, { text: "Sohbete Git", onPress: () => router.replace("/sohbet") }]);
    else Alert.alert("Sırdaş oldun ✦", `${u.ad} başladı. Cadı Falı artık en yakın sırdaşın.`);
  };

  const birimMetni = (k: string, u: Urun) => {
    if (u.fal) return u.fal > 1 ? `Fal başı ${Math.round(u.fiyat / u.fal)} Altın` : "Kahve, tarot, rüya, el falı… hepsinde geçerli";
    if (u.mesaj) return `Mesaj başı ${(u.fiyat / u.mesaj).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} Altın`;
    if (u.gun) return k.endsWith("yil") ? `Ayda ${Math.round(u.fiyat / 12)} Altın · reklamsız, sınırsız sohbet` : "Reklamsız, sınırsız sohbet, haftada 1 bedava fal";
    return "";
  };
  const ikon: Record<Exclude<Bolum, "yukle" | "urun">, IkonAdi> = { fal: "yildiz", mesaj: "kalp", sirdas: "tac" };

  return (
    <Ekran>
      <Baslik ust="MAĞAZA" baslik="Cadının Dükkânı" />

      <Kart altin style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <AltinPara boyut={46} />
        <View style={{ flex: 1 }}>
          <T tur="soluk" style={{ fontSize: 11 }}>Bakiyen</T>
          <Text style={{ color: renk.altin, fontFamily: yazi.siyah, fontSize: 24 }}>{altinYaz(altin)}</Text>
          <T tur="soluk" style={{ fontSize: 11 }}>{profil?.fal_hakki ?? 0} fal hakkı · {profil?.mesaj_hakki ?? 0} mesaj{sirdasMi(profil) ? " · Sırdaş ✦" : ""}</T>
        </View>
        {bolum !== "yukle" && <Dugme yazi="Yükle" ikon="kart" onPress={() => setBolum("yukle")} />}
      </Kart>

      <Kart onPress={() => router.push("/kazan")} style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
        <Ikon ad="hediye" boyut={22} renk={renk.altin} />
        <T style={{ flex: 1, fontSize: 12.5 }}>Kart kullanmadan da Altın kazan: reklam, anket, görev, davet</T>
        <T tur="altin" style={{ fontSize: 12 }}>KAZAN ›</T>
      </Kart>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
        {([["yukle", "Altın Yükle"], ["fal", "Fal"], ["mesaj", "Sohbet"], ["sirdas", "Sırdaş"], ...(mistikAcik ? [["urun", "Mistik Ürünler"]] : [])] as [Bolum, string][]).map(([k, a]) => (
          <Hap key={k} yazi={a} secili={bolum === k} onPress={() => setBolum(k)} />
        ))}
      </View>

      {bolum === "yukle" ? (
        <>
          <T tur="soluk" style={{ fontSize: 11.5, marginTop: 12, marginBottom: 8 }}>Kartınla bir kez Altın yükle, falı, sohbeti ve Sırdaş üyeliğini tek dokunuşla al.</T>
          {yuklemeler.map(([k, u]) => {
            const bonus = (u.altin ?? 0) - u.fiyat;
            return (
              <Pressable key={k} onPress={() => router.push(`/odeme?urun=${k}`)}>
                <Kart style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 12 }}>
                  <AltinPara boyut={34} />
                  <View style={{ flex: 1 }}>
                    <T tur="kalin" style={{ fontSize: 15 }}>{altinYaz(u.altin)}</T>
                    <T tur="soluk" style={{ fontSize: 11 }}>{Math.floor((u.altin ?? 0) / (ayarlar?.urunler.fal_1?.fiyat ?? 100))} fala yeter</T>
                  </View>
                  {bonus > 0 && (
                    <View style={{ borderWidth: 1, borderColor: renk.pembe, backgroundColor: "rgba(244,114,182,0.2)", borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 }}>
                      <Text style={{ color: "#f9a8d4", fontSize: 10.5, fontFamily: yazi.cokKalin }}>+{bonus} HEDİYE</Text>
                    </View>
                  )}
                  <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 16 }}>{u.fiyat.toLocaleString("tr-TR")} ₺</Text>
                </Kart>
              </Pressable>
            );
          })}
          <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 4 }}>Ödeme Shopier güvenli ödeme sayfasında kartla alınır.{"\n"}Kullanılmamış Altın 14 gün içinde iade edilir.</T>
        </>
      ) : bolum === "urun" ? (
        <View style={{ marginTop: 12 }}>
          <T tur="soluk" style={{ fontSize: 11.5, marginBottom: 8 }}>Kapına kadar gelen mistik ürünler. Altınınla fiyatın %{yuzde}'sine kadar indirim alırsın, kalanı kartla ödenir. Kargo dahil.</T>
          {mistik === null && <T tur="soluk">Yükleniyor…</T>}
          {mistik?.length === 0 && <Kart><T tur="soluk" style={{ textAlign: "center" }}>Cadının rafları yakında doluyor ✦</T></Kart>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {mistik?.map((m) => {
              const tukendi = m.stok !== null && m.stok <= 0;
              const indirim = Math.min(enCokAltin(m.fiyat, yuzde), altin);
              return (
                <Pressable key={m.id} disabled={tukendi} onPress={() => router.push(`/urun/${m.id}`)} style={{ width: "48%", opacity: tukendi ? 0.5 : 1 }}>
                  <Kart style={{ padding: 0, overflow: "hidden" }}>
                    {m.gorsel ? <Image source={{ uri: m.gorsel }} style={{ width: "100%", aspectRatio: 1 }} resizeMode="cover" />
                      : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: "#2e1260", alignItems: "center", justifyContent: "center" }}><Ikon ad="isilti" boyut={40} renk={renk.altin} /></View>}
                    <View style={{ padding: 10 }}>
                      <T tur="kalin" style={{ fontSize: 13 }}>{m.ad}</T>
                      <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 15, marginTop: 2 }}>{Number(m.fiyat).toLocaleString("tr-TR")} ₺</Text>
                      <T tur="altin" style={{ fontSize: 10.5 }}>{tukendi ? "Tükendi" : indirim > 0 ? `Altınla ${indirim} ₺ indirim` : `%${yuzde}'e kadar Altın indirimi`}</T>
                    </View>
                  </Kart>
                </Pressable>
              );
            })}
          </View>
          {siparisler.length > 0 && (
            <>
              <T tur="kalin" style={{ marginTop: 18, marginBottom: 8 }}>Siparişlerim</T>
              <Kart style={{ paddingVertical: 4 }}>
                {siparisler.map((o, i) => (
                  <View key={o.siparis_no} style={{ paddingVertical: 9, borderBottomWidth: i < siparisler.length - 1 ? 1 : 0, borderBottomColor: "rgba(255,255,255,0.06)" }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <T style={{ fontSize: 12.5, flex: 1 }}>{o.mistik_urunler?.ad ?? "Ürün"}</T>
                      <T tur="altin" style={{ fontSize: 12 }}>{KARGO_AD[o.kargo_durum ?? "hazirlaniyor"]}</T>
                    </View>
                    <T tur="soluk" style={{ fontSize: 10.5 }}>{o.siparis_no} · {Number(o.tutar).toLocaleString("tr-TR")} ₺{o.altin_indirim ? ` + ${o.altin_indirim} Altın` : ""}</T>
                    {o.kargo_takip && <T style={{ fontSize: 11 }}>{o.kargo_firma ? `${o.kargo_firma} · ` : ""}Takip no: {o.kargo_takip}</T>}
                  </View>
                ))}
              </Kart>
            </>
          )}
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>
          {liste[bolum].map(([k, u]) => {
            const yetmez = altin < u.fiyat;
            return (
              <Kart key={k} style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: "#2e1260", alignItems: "center", justifyContent: "center" }}>
                  {bolum === "fal" ? <Fincan genislik={34} /> : <Ikon ad={ikon[bolum]} boyut={24} renk={bolum === "mesaj" ? renk.pembe : renk.altin} />}
                </View>
                <View style={{ flex: 1 }}>
                  <T tur="kalin">{u.ad}</T>
                  <T tur="soluk" style={{ fontSize: 11 }}>{birimMetni(k, u)}</T>
                </View>
                <Pressable disabled={alinan !== null} onPress={() => al(k, u)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: yetmez ? "rgba(42,20,70,0.6)" : renk.altin, borderWidth: 1, borderColor: renk.altin, opacity: alinan && alinan !== k ? 0.5 : 1 }}>
                  <AltinPara boyut={16} />
                  <Text style={{ color: yetmez ? renk.altin : renk.yazi, fontFamily: yazi.siyah, fontSize: 13 }}>{alinan === k ? "…" : u.fiyat.toLocaleString("tr-TR")}</Text>
                </Pressable>
              </Kart>
            );
          })}
          {bolum === "sirdas" && <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 4 }}>Tek seferlik alımdır, otomatik yenilenmez.</T>}
        </View>
      )}

      {hareketler.length > 0 && (
        <>
          <T tur="kalin" style={{ marginTop: 20, marginBottom: 8 }}>Son hareketler</T>
          <Kart style={{ paddingVertical: 4 }}>
            {hareketler.map((h, i) => (
              <View key={h.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 9, borderBottomWidth: i < hareketler.length - 1 ? 1 : 0, borderBottomColor: "rgba(255,255,255,0.06)" }}>
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 12.5 }}>{h.tur === "yukleme" ? "Altın yükleme" : h.tur === "yonetici" ? (h.miktar > 0 ? "Hediye Altın" : "Bakiye düzeltme") : h.aciklama ?? "Harcama"}</T>
                  <T tur="soluk" style={{ fontSize: 10.5 }}>{new Date(h.olusturuldu).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</T>
                </View>
                <Text style={{ color: h.miktar > 0 ? renk.yesil : "#fff", fontFamily: yazi.cokKalin }}>{h.miktar > 0 ? "+" : ""}{h.miktar.toLocaleString("tr-TR")}</Text>
              </View>
            ))}
          </Kart>
        </>
      )}
    </Ekran>
  );
}
