import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Image, Pressable, Text, TextInput, View } from "react-native";
import { AltinPara } from "@/components/AltinPara";
import { Fincan } from "@/components/Cadi";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { OneriKarti } from "@/components/OneriKarti";
import { SadakatKarti } from "@/components/SadakatKarti";
import { Baslik, Dugme, Ekran, Hap, Kart, s as ui, T } from "@/components/Ui";
import { altinYaz, magazaAl, tl } from "@/lib/magaza";
import { oneriDurumu, type OneriDurumu } from "@/lib/oneri";
import { sadakatDurumu, type SadakatDurumu } from "@/lib/sadakat";
import { useOturum } from "@/lib/oturum";
import { KARTLA_ALTIN } from "@/lib/sabit";
import { enCokAltin, indirimYuzde, sirdasMi, supabase, type MistikUrun, type Urun } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

type Hareket = { id: number; miktar: number; bakiye: number; tur: string; aciklama: string | null; olusturuldu: string };
type Bolum = "yukle" | "fal" | "mesaj" | "sirdas" | "urun";
type Siparis = { siparis_no: string; urun: string; tutar: number; altin_indirim: number; kargo_durum: string | null; kargo_firma: string | null; kargo_takip: string | null; odendi: string | null; mistik_urunler: { ad: string } | null };
const KARGO_AD: Record<string, string> = { hazirlaniyor: "Hazırlanıyor", kargoda: "Kargoda", teslim: "Teslim edildi", iade: "İade" };
type Siralama = "onerilen" | "yeni" | "ucuz" | "pahali";
const SIRALAMA: [Siralama, string][] = [["onerilen", "Önerilen"], ["yeni", "En yeni"], ["ucuz", "En ucuz"], ["pahali", "En pahalı"]];

const sirala = (liste: [string, Urun][], alan: keyof Urun) => liste.sort((a, b) => Number(a[1][alan] ?? 0) - Number(b[1][alan] ?? 0));

export default function Magaza() {
  const { bolum: ilk } = useLocalSearchParams<{ bolum?: Bolum }>();
  const { profil, ayarlar, yenile } = useOturum();
  const mistikAcik = ayarlar?.mistik?.acik !== false;
  // Mağaza açılınca önce Cadı Mağazası ürünleri gelir; satış kapalıysa Altın yükleme.
  const [bolum, setBolum] = useState<Bolum>((ilk === "yukle" && !KARTLA_ALTIN ? undefined : ilk) ?? (mistikAcik ? "urun" : KARTLA_ALTIN ? "yukle" : "fal"));
  const [alinan, setAlinan] = useState<string | null>(null);
  const [hareketler, setHareketler] = useState<Hareket[]>([]);
  const [mistik, setMistik] = useState<MistikUrun[] | null>(null);
  const [siparisler, setSiparisler] = useState<Siparis[]>([]);
  const [oneri, setOneri] = useState<OneriDurumu | null>(null);
  const [sadakat, setSadakat] = useState<SadakatDurumu | null>(null);
  const [ara, setAra] = useState("");
  const [kategori, setKategori] = useState<string | null>(null);
  const [siralama, setSiralama] = useState<Siralama>("onerilen");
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
    oneriDurumu().then(setOneri);
    sadakatDurumu().then(setSadakat);
    // "*": kategori / eski fiyat / ek görsel alanları kurulu değilse de sorgu çalışsın.
    supabase.from("mistik_urunler").select("*").eq("aktif", true)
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
  const kategoriler = useMemo(() => [...new Set((mistik ?? []).map((m) => m.kategori?.trim()).filter((k): k is string => !!k))].sort((a, b) => a.localeCompare(b, "tr")), [mistik]);
  const gorunen = useMemo(() => {
    const q = ara.trim().toLocaleLowerCase("tr");
    const l = (mistik ?? []).filter((m) => (!kategori || m.kategori?.trim() === kategori)
      && (!q || `${m.ad} ${m.aciklama ?? ""} ${m.kategori ?? ""}`.toLocaleLowerCase("tr").includes(q)));
    const stokta = (m: MistikUrun) => (m.stok !== null && m.stok <= 0 ? 1 : 0); // tükenenler en sonda
    return l.sort((a, b) => stokta(a) - stokta(b) || (
      siralama === "ucuz" ? Number(a.fiyat) - Number(b.fiyat)
      : siralama === "pahali" ? Number(b.fiyat) - Number(a.fiyat)
      : siralama === "yeni" ? (b.olusturuldu ?? "").localeCompare(a.olusturuldu ?? "") || b.id - a.id
      : a.sira - b.sira || a.id - b.id));
  }, [mistik, ara, kategori, siralama]);

  const ikon: Record<Exclude<Bolum, "yukle" | "urun">, IkonAdi> = { fal: "yildiz", mesaj: "sohbet", sirdas: "tac" };

  return (
    <Ekran>
      <Baslik ust="MAĞAZA" baslik="Cadı Mağazası" />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {([...(mistikAcik ? [["urun", "Ürünler"]] : []), ...(KARTLA_ALTIN ? [["yukle", "Altın Yükle"]] : []), ["fal", "Fal"], ["mesaj", "Sohbet"], ...(KARTLA_ALTIN ? [["sirdas", "Sırdaş"]] : [])] as [Bolum, string][]).map(([k, a]) => (
          <Hap key={k} yazi={a} secili={bolum === k} onPress={() => setBolum(k)} />
        ))}
      </View>

      {bolum !== "urun" && (
        <>
          <Kart altin style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <AltinPara boyut={46} />
            <View style={{ flex: 1 }}>
              <T tur="soluk" style={{ fontSize: 12 }}>Bakiyen</T>
              <Text style={{ color: renk.altin, fontFamily: yazi.siyah, fontSize: 24 }}>{altinYaz(altin)}</Text>
              <T tur="soluk" style={{ fontSize: 12 }}>{profil?.fal_hakki ?? 0} fal hakkı · {profil?.mesaj_hakki ?? 0} mesaj{sirdasMi(profil) ? " · Sırdaş ✦" : ""}</T>
            </View>
            {KARTLA_ALTIN && bolum !== "yukle" && <Dugme yazi="Yükle" ikon="kart" onPress={() => setBolum("yukle")} />}
          </Kart>

          <Kart onPress={() => router.push("/kazan")} style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
            <Ikon ad="hediye" boyut={22} renk={renk.altin} />
            <T style={{ flex: 1, fontSize: 13 }}>{KARTLA_ALTIN ? "Kart kullanmadan da Altın kazan" : "Altın kazan"}: reklam, anket, görev, davet</T>
            <T tur="altin" style={{ fontSize: 12 }}>KAZAN ›</T>
          </Kart>
        </>
      )}

      {bolum === "yukle" ? (
        <>
          <T tur="soluk" style={{ fontSize: 12, marginTop: 12, marginBottom: 8 }}>Kartınla bir kez Altın yükle, falı, sohbeti ve Sırdaş üyeliğini tek dokunuşla al.</T>
          {yuklemeler.length === 0 && <Kart style={{ marginBottom: 8 }}><T tur="soluk" style={{ textAlign: "center" }}>Paketler yükleniyor… Uzun sürerse internet bağlantını kontrol et.</T></Kart>}
          {yuklemeler.map(([k, u]) => {
            const bonus = (u.altin ?? 0) - u.fiyat;
            return (
              <Pressable key={k} onPress={() => router.push(`/odeme?urun=${k}`)}>
                <Kart style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 12 }}>
                  <AltinPara boyut={34} />
                  <View style={{ flex: 1 }}>
                    <T tur="kalin" style={{ fontSize: 15 }}>{altinYaz(u.altin)}</T>
                    <T tur="soluk" style={{ fontSize: 12 }}>{Math.floor((u.altin ?? 0) / (ayarlar?.urunler.fal_1?.fiyat ?? 100))} fala yeter</T>
                  </View>
                  {bonus > 0 && (
                    <View style={{ borderWidth: 1, borderColor: renk.pembe, backgroundColor: "rgba(244,114,182,0.2)", borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 }}>
                      <Text style={{ color: renk.pembeAcik, fontSize: 12, fontFamily: yazi.cokKalin }}>+{bonus} HEDİYE</Text>
                    </View>
                  )}
                  <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 16 }}>{tl(u.fiyat)}</Text>
                </Kart>
              </Pressable>
            );
          })}
          <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 4 }}>Ödeme Shopier güvenli ödeme sayfasında kartla alınır.{"\n"}Kullanılmamış Altın 14 gün içinde iade edilir.</T>
        </>
      ) : bolum === "urun" ? (
        <View>
          <Kart altin style={{ backgroundColor: renk.zeminPremium, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Ikon ad="isilti" boyut={30} renk={renk.altin} />
            <View style={{ flex: 1 }}>
              <T tur="altin">Cadının seçtikleri kapında</T>
              <T tur="soluk" style={{ fontSize: 12 }}>Kargo bedava · Altınınla %{yuzde}'ye kadar indirim · Shopier güvenli ödeme</T>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <AltinPara boyut={22} />
              <T tur="altin" style={{ fontSize: 12, marginTop: 2 }}>{altinYaz(altin)}</T>
            </View>
          </Kart>

          {sadakat && !!mistik?.length && <SadakatKarti d={sadakat} />}

          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 12 }}>
            <TextInput value={ara} onChangeText={setAra} placeholder="Ürün ara: tütsü, tarot, taş…" placeholderTextColor={renk.cokSoluk}
              returnKeyType="search" style={[ui.girdi, { flex: 1, paddingVertical: 10, paddingRight: ara ? 40 : 14 }]} />
            {!!ara && <Pressable onPress={() => setAra("")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Aramayı temizle" style={{ position: "absolute", right: 12 }}><Ikon ad="kapat" boyut={16} renk={renk.soluk} /></Pressable>}
          </View>

          {kategoriler.length > 0 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
              {[null, ...kategoriler].map((k) => <Hap key={k ?? "_"} yazi={k ?? "Tümü"} secili={kategori === k} onPress={() => setKategori(k)} renk={renk.lila} />)}
            </View>
          )}
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 10, marginBottom: 10 }}>
            <T tur="soluk" style={{ fontSize: 12 }}>Sırala:</T>
            {SIRALAMA.map(([k, a]) => (
              <Pressable key={k} onPress={() => setSiralama(k)} hitSlop={6}>
                <T tur={siralama === k ? "altin" : "soluk"} style={{ fontSize: 12 }}>{a}</T>
              </Pressable>
            ))}
          </View>

          {mistik === null && <T tur="soluk">Yükleniyor…</T>}
          {mistik?.length === 0 && <Kart><T tur="soluk" style={{ textAlign: "center" }}>Cadı Mağazası'nın rafları yakında doluyor ✦</T></Kart>}
          {!!mistik?.length && gorunen.length === 0 && <Kart><T tur="soluk" style={{ textAlign: "center" }}>Aradığın ürünü bulamadık.</T></Kart>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
            {gorunen.map((m) => {
              const tukendi = m.stok !== null && m.stok <= 0;
              const indirim = Math.min(enCokAltin(m.fiyat, yuzde), altin);
              const yuzdeIndirim = indirimYuzde(m);
              return (
                <Pressable key={m.id} onPress={() => router.push(`/urun/${m.id}`)} style={{ width: "48.5%", opacity: tukendi ? 0.55 : 1 }}>
                  <Kart style={{ padding: 0, overflow: "hidden", flex: 1 }}>
                    <View>
                      {m.gorsel ? <Image source={{ uri: m.gorsel }} style={{ width: "100%", aspectRatio: 1 }} resizeMode="cover" />
                        : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center" }}><Ikon ad="isilti" boyut={40} renk={renk.altin} /></View>}
                      {(yuzdeIndirim > 0 || tukendi) && (
                        <View style={{ position: "absolute", top: 8, left: 8, backgroundColor: tukendi ? "rgba(20,10,35,0.85)" : renk.pembe, borderRadius: 12, paddingHorizontal: 7, paddingVertical: 2 }}>
                          <Text style={{ color: tukendi ? "#fff" : renk.yazi, fontFamily: yazi.cokKalin, fontSize: 11 }}>{tukendi ? "TÜKENDİ" : `%${yuzdeIndirim} İNDİRİM`}</Text>
                        </View>
                      )}
                    </View>
                    <View style={{ padding: 10 }}>
                      {!!m.kategori && <T tur="soluk" style={{ fontSize: 11, letterSpacing: 0.5 }}>{m.kategori.toLocaleUpperCase("tr")}</T>}
                      <T tur="kalin" style={{ fontSize: 13 }} >{m.ad}</T>
                      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 2 }}>
                        <Text style={{ color: "#fff", fontFamily: yazi.siyah, fontSize: 15 }}>{tl(m.fiyat)}</Text>
                        {yuzdeIndirim > 0 && <Text style={{ color: renk.soluk, fontFamily: yazi.normal, fontSize: 12, textDecorationLine: "line-through" }}>{tl(m.eski_fiyat!)}</Text>}
                      </View>
                      <T tur="altin" style={{ fontSize: 12 }}>{tukendi ? "Yakında yeniden" : indirim > 0 ? `Altınla ${indirim} ₺ daha az öde` : `%${yuzde}'ye kadar Altın indirimi`}</T>
                    </View>
                  </Kart>
                </Pressable>
              );
            })}
          </View>
          {oneri && <OneriKarti d={oneri} />}
          {siparisler.length > 0 && (
            <>
              <T tur="kalin" style={{ marginTop: 18, marginBottom: 8 }}>Siparişlerim</T>
              <Kart style={{ paddingVertical: 4 }}>
                {siparisler.map((o, i) => (
                  <View key={o.siparis_no} style={{ paddingVertical: 9, borderBottomWidth: i < siparisler.length - 1 ? 1 : 0, borderBottomColor: "rgba(255,255,255,0.06)" }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <T style={{ fontSize: 13, flex: 1 }}>{o.mistik_urunler?.ad ?? "Ürün"}</T>
                      <T tur="altin" style={{ fontSize: 12 }}>{KARGO_AD[o.kargo_durum ?? "hazirlaniyor"]}</T>
                    </View>
                    <T tur="soluk" style={{ fontSize: 12 }}>{o.siparis_no} · {tl(o.tutar)}{o.altin_indirim ? ` + ${o.altin_indirim} Altın` : ""}</T>
                    {o.kargo_takip && <T style={{ fontSize: 12 }}>{o.kargo_firma ? `${o.kargo_firma} · ` : ""}Takip no: {o.kargo_takip}</T>}
                  </View>
                ))}
              </Kart>
            </>
          )}
          <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 14 }}>Ödeme Shopier güvenli ödeme sayfasında kartla alınır, teslimat adresin orada istenir.{"\n"}Ambalajı açılmamış ürünlerde 14 gün cayma hakkın vardır.</T>
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>
          {liste[bolum].map(([k, u]) => {
            const yetmez = (bolum === "sirdas" ? profil?.altin_kart ?? 0 : altin) < u.fiyat;
            return (
              <Kart key={k} style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8, padding: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: renk.kutu, alignItems: "center", justifyContent: "center" }}>
                  {bolum === "fal" ? <Fincan genislik={34} /> : <Ikon ad={ikon[bolum]} boyut={24} renk={bolum === "mesaj" ? renk.pembe : renk.altin} />}
                </View>
                <View style={{ flex: 1 }}>
                  <T tur="kalin">{u.ad}</T>
                  <T tur="soluk" style={{ fontSize: 12 }}>{birimMetni(k, u)}</T>
                </View>
                <Pressable disabled={alinan !== null} onPress={() => al(k, u)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: yetmez ? "rgba(42,20,70,0.6)" : renk.altin, borderWidth: 1, borderColor: renk.altin, opacity: alinan && alinan !== k ? 0.5 : 1 }}>
                  <AltinPara boyut={16} />
                  <Text style={{ color: yetmez ? renk.altin : renk.yazi, fontFamily: yazi.siyah, fontSize: 13 }}>{alinan === k ? "…" : u.fiyat.toLocaleString("tr-TR")}</Text>
                </Pressable>
              </Kart>
            );
          })}
          {bolum === "sirdas" && <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 4 }}>Yalnızca kartla yüklenen Altınla alınır (sende {altinYaz(profil?.altin_kart)} var), kazanılan Altın geçmez.{"\n"}Tek seferlik alımdır, otomatik yenilenmez.</T>}
        </View>
      )}

      {bolum !== "urun" && hareketler.length > 0 && (
        <>
          <T tur="kalin" style={{ marginTop: 20, marginBottom: 8 }}>Son hareketler</T>
          <Kart style={{ paddingVertical: 4 }}>
            {hareketler.map((h, i) => (
              <View key={h.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 9, borderBottomWidth: i < hareketler.length - 1 ? 1 : 0, borderBottomColor: "rgba(255,255,255,0.06)" }}>
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 13 }}>{h.tur === "yukleme" ? "Altın yükleme" : h.tur === "yonetici" ? (h.miktar > 0 ? "Hediye Altın" : "Bakiye düzeltme") : h.aciklama ?? "Harcama"}</T>
                  <T tur="soluk" style={{ fontSize: 12 }}>{new Date(h.olusturuldu).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</T>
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
