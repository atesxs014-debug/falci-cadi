import { useState } from "react";
import { CubukListe, Degisim, GunlukGrafik, SaatIsi } from "../grafik";
import { HataKutu, Istatistik, Sekmeler, useVeri, Yukleniyor } from "../ortak";
import { git, ODEME_TURU_AD, rpc, sayi, supabase, tl, TUR_AD } from "../supabase";

type Donem = { ciro: number; satis: number; odeyen: number; yeni_kullanici: number; fal: number; reklam: number; sohbet: number; davetle_gelen: number; hatali_fal: number };
type Pano = {
  gun: number; donem: Donem; onceki: Donem;
  bugun: { ciro: number; fal: number; yeni_kullanici: number; reklam: number; aktif: number };
  genel: { kullanici: number; aktif_7: number; aktif_30: number; aktif_sirdas: number; bildirim_izni: number; toplam_ciro: number; odeyen_toplam: number;
    bekleyen_hak: number; bekleyen_odeme: number; acik_destek: number; cikti_orani: number | null; cikti_oy: number };
  gunluk: { gun: string; ciro: number; yeni: number; fal: number; reklam: number; sohbet: number }[];
  urunler: { urun: string; adet: number; tutar: number }[];
  turler: { tur: string; adet: number }[];
  odeme_turleri: Record<string, number>;
  saatler: number[];
};
export type PanelAyar = { shopier_komisyon_yuzde: number; aylik_hedef: number };

export async function panelAyarGetir(): Promise<PanelAyar> {
  const { data } = await supabase.from("ayarlar").select("deger").eq("anahtar", "panel").maybeSingle();
  const d = (data?.deger ?? {}) as Partial<PanelAyar>;
  return { shopier_komisyon_yuzde: Number(d.shopier_komisyon_yuzde) || 0, aylik_hedef: Number(d.aylik_hedef) || 0 };
}

const SURELER: ["7" | "30" | "90" | "ay", string][] = [["7", "7 gün"], ["30", "30 gün"], ["90", "90 gün"], ["ay", "Bu ay"]];
type Seri = "ciro" | "net" | "yeni" | "fal" | "reklam" | "sohbet";

export function GenelBakis() {
  const [sure, setSure] = useState<"7" | "30" | "90" | "ay">("30");
  const [seri, setSeri] = useState<Seri>("ciro");
  const ayinGunu = Number(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }).slice(8, 10));
  const gun = sure === "ay" ? ayinGunu : Number(sure);
  const { veri, hata } = useVeri(async () => {
    const [p, ay, ayar, urunler] = await Promise.all([
      rpc<Pano>("yonetim_pano", { gun }),
      rpc<Pano>("yonetim_pano", { gun: ayinGunu }),
      panelAyarGetir(),
      supabase.from("ayarlar").select("deger").eq("anahtar", "urunler").maybeSingle().then((r) => (r.data?.deger ?? {}) as Record<string, { ad: string }>),
    ]);
    return { p, ayCiro: Number(ay.donem.ciro), ayar, urunler };
  }, [gun]);

  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  const { p, ayCiro, ayar, urunler } = veri;
  const kom = Number(ayar.shopier_komisyon_yuzde) || 0;
  const net = (n: number) => Number(n) * (1 - kom / 100);
  const d = p.donem, o = p.onceki;
  const hedefYuzde = ayar.aylik_hedef ? Math.min(100, (100 * ayCiro) / ayar.aylik_hedef) : 0;
  const ayKalanGun = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() - ayinGunu;
  const tahmin = ayinGunu ? (ayCiro / ayinGunu) * (ayinGunu + ayKalanGun) : 0;

  const yapilacak = [
    p.genel.acik_destek > 0 && { metin: `${p.genel.acik_destek} açık destek talebi`, git: "destek", renk: "sari" },
    p.genel.bekleyen_odeme > 0 && { metin: `${p.genel.bekleyen_odeme} bekleyen ödeme (son 2 gün)`, git: "satislar/bekliyor", renk: "sari" },
    d.hatali_fal > 0 && { metin: `${d.hatali_fal} hatalı fal (hakları otomatik iade edildi)`, git: "fallar/hata", renk: "kirmizi" },
    !kom && { metin: "Shopier komisyon oranını gir, net ciro hesaplansın", git: "ayarlar", renk: "soluk" },
    !ayar.aylik_hedef && { metin: "Aylık ciro hedefi koy", git: "ayarlar", renk: "soluk" },
  ].filter(Boolean) as { metin: string; git: string; renk: string }[];

  const seriler: [Seri, string][] = [["ciro", "Brüt ciro"], ["net", "Net ciro"], ["yeni", "Yeni kullanıcı"], ["fal", "Fal"], ["reklam", "Reklam"], ["sohbet", "Sohbet mesajı"]];
  const paraMi = seri === "ciro" || seri === "net";
  const grafikVeri = p.gunluk.map((g) => ({ gun: g.gun, deger: seri === "net" ? net(g.ciro) : Number(g[seri as keyof typeof g]) }));
  const odemeTur = Object.entries(p.odeme_turleri ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <div className="baslik-satir">
        <h1>Genel Bakış</h1>
        <Sekmeler secenekler={SURELER} deger={sure} degis={setSure} />
      </div>

      <h3 className="bolum">Bugün</h3>
      <div className="kartlar">
        <Istatistik vurgu etiket="Brüt ciro" deger={tl(p.bugun.ciro)} alt={kom ? `Net ${tl(net(p.bugun.ciro))}` : undefined} />
        <Istatistik etiket="Bakılan fal" deger={sayi(p.bugun.fal)} />
        <Istatistik etiket="Yeni kullanıcı" deger={sayi(p.bugun.yeni_kullanici)} />
        <Istatistik etiket="İzlenen reklam" deger={sayi(p.bugun.reklam)} />
        <Istatistik etiket="Bugün giren" deger={sayi(p.bugun.aktif)} />
      </div>

      <div className="iki-kolon">
        <div className="kart">
          <h3>Yapılacaklar</h3>
          {yapilacak.length === 0 ? <p className="yesil" style={{ margin: 0 }}>✓ Bekleyen iş yok</p> : (
            <ul className="yapilacak">{yapilacak.map((y) => (
              <li key={y.metin} onClick={() => git(y.git)}><span className={`nokta ${y.renk}`} />{y.metin}<span className="soluk">›</span></li>
            ))}</ul>
          )}
        </div>
        <div className="kart">
          <h3>Aylık hedef</h3>
          {ayar.aylik_hedef ? (
            <>
              <div className="satir" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                <b className="altin" style={{ fontSize: 22 }}>{tl(ayCiro)}</b><span className="soluk">/ {tl(ayar.aylik_hedef)}</span>
              </div>
              <div className="ilerleme"><div style={{ width: `${hedefYuzde}%` }} /></div>
              <div className="satir soluk" style={{ justifyContent: "space-between", marginTop: 8, marginBottom: 0, fontSize: 12 }}>
                <span>%{Math.round(hedefYuzde)} · {ayKalanGun} gün kaldı</span>
                <span>Bu hızla ay sonu: {tl(Math.round(tahmin))}</span>
              </div>
            </>
          ) : <p className="soluk" style={{ margin: 0 }}>Hedef koymadın. <a onClick={() => git("ayarlar")}>Ayarlardan ekle</a></p>}
        </div>
      </div>

      <h3 className="bolum">Son {p.gun} gün <span className="soluk" style={{ fontWeight: 400 }}>· önceki {p.gun} güne göre</span></h3>
      <div className="kartlar">
        <Istatistik vurgu etiket="Brüt ciro" deger={tl(d.ciro)} alt={<Degisim simdi={Number(d.ciro)} onceki={Number(o.ciro)} />} />
        <Istatistik etiket={`Net ciro${kom ? ` (%${kom} kom.)` : ""}`} deger={tl(net(d.ciro))} alt={kom ? <Degisim simdi={net(d.ciro)} onceki={net(o.ciro)} /> : <span className="soluk">komisyon girilmedi</span>} />
        <Istatistik etiket="Satış" deger={sayi(d.satis)} alt={<Degisim simdi={d.satis} onceki={o.satis} />} />
        <Istatistik etiket="Ödeme yapan" deger={sayi(d.odeyen)} alt={<>Kişi başı {tl(d.odeyen ? Number(d.ciro) / d.odeyen : 0)}</>} />
        <Istatistik etiket="Yeni kullanıcı" deger={sayi(d.yeni_kullanici)} alt={<Degisim simdi={d.yeni_kullanici} onceki={o.yeni_kullanici} />} />
        <Istatistik etiket="Bakılan fal" deger={sayi(d.fal)} alt={<Degisim simdi={d.fal} onceki={o.fal} />} />
        <Istatistik etiket="İzlenen reklam" deger={sayi(d.reklam)} alt={<Degisim simdi={d.reklam} onceki={o.reklam} />} />
        <Istatistik etiket="Sohbet mesajı" deger={sayi(d.sohbet)} alt={<Degisim simdi={d.sohbet} onceki={o.sohbet} />} />
        <Istatistik etiket="Davetle gelen" deger={sayi(d.davetle_gelen)} alt={<Degisim simdi={d.davetle_gelen} onceki={o.davetle_gelen} />} />
      </div>

      <div className="kart">
        <div className="satir" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Günlük grafik</h3>
          <Sekmeler secenekler={seriler} deger={seri} degis={setSeri} />
        </div>
        <GunlukGrafik veri={grafikVeri} bicim={paraMi ? tl : sayi} />
      </div>

      <div className="iki-kolon">
        <div className="kart">
          <h3>Satılan ürünler</h3>
          <CubukListe bicim={tl} bos="Bu dönemde satış yok"
            satirlar={p.urunler.map((u) => ({ ad: urunler[u.urun]?.ad ?? u.urun, deger: Number(u.tutar), alt: `${u.adet} adet` }))} />
        </div>
        <div className="kart">
          <h3>Fal türleri</h3>
          <CubukListe bos="Bu dönemde fal yok" satirlar={p.turler.map((t) => ({ ad: TUR_AD[t.tur] ?? t.tur, deger: t.adet }))} />
        </div>
        <div className="kart">
          <h3>Fallar nasıl ödendi</h3>
          <CubukListe bos="Bu dönemde fal yok" satirlar={odemeTur.map(([k, n]) => ({ ad: ODEME_TURU_AD[k] ?? k, deger: n }))} />
        </div>
        <div className="kart">
          <h3>Saatlere göre fal yoğunluğu</h3>
          <SaatIsi saatler={p.saatler ?? []} />
        </div>
      </div>

      <h3 className="bolum">Tüm zamanlar</h3>
      <div className="kartlar">
        <Istatistik etiket="Toplam kullanıcı" deger={sayi(p.genel.kullanici)} />
        <Istatistik etiket="Son 7 gün aktif" deger={sayi(p.genel.aktif_7)} alt={`30 gün: ${sayi(p.genel.aktif_30)}`} />
        <Istatistik etiket="Aktif Sırdaş" deger={sayi(p.genel.aktif_sirdas)} />
        <Istatistik etiket="Bildirim izni veren" deger={sayi(p.genel.bildirim_izni)} />
        <Istatistik etiket="Toplam brüt ciro" deger={tl(p.genel.toplam_ciro)} alt={kom ? `Net ${tl(net(p.genel.toplam_ciro))}` : undefined} />
        <Istatistik etiket="Ödeme yapan (toplam)" deger={sayi(p.genel.odeyen_toplam)}
          alt={p.genel.kullanici ? `Dönüşüm %${Math.round((100 * p.genel.odeyen_toplam) / p.genel.kullanici)}` : undefined} />
        <Istatistik etiket="Kullanılmamış fal hakkı" deger={sayi(p.genel.bekleyen_hak)} />
        <Istatistik etiket="“Çıktı” diyenler" deger={p.genel.cikti_orani == null ? "—" : `%${p.genel.cikti_orani}`} alt={`${p.genel.cikti_oy} oy`} />
      </div>
    </>
  );
}
