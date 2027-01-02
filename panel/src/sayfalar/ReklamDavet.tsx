import { useState } from "react";
import { GunlukGrafik } from "../grafik";
import { Bos, HataKutu, Istatistik, Sekmeler, useVeri, Yukleniyor } from "../ortak";
import { git, rpc, sayi } from "../supabase";

type Veri = {
  reklam: { izlenme: number; izleyen: number; kullanilmamis: number; reklam_fali: number; gunluk: { gun: string; izlenme: number; fal: number }[];
    en_cok: { id: string; ad: string | null; davet_kodu: string; adet: number }[] };
  davet: { toplam: number; donem: number; odullu: number; davet_eden_sayisi: number; gunluk: { gun: string; adet: number }[];
    en_cok: { id: string; ad: string | null; davet_kodu: string; adet: number; odullu: number }[] };
};

type Kar = { bin_gelir: number; gelir: number; bedava_gider: number; sohbet_gider: number; parali_gider: number; reklam_fali: number;
  reklam_fali_ort: number | null; test_reklam: boolean; baslangic: string | null };
const usd = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(n) < 1 ? 4 : 2 })} $`;

function ReklamKari({ gun }: { gun: number }) {
  const { veri: k, hata } = useVeri(() => rpc<Kar>("yonetim_reklam_kar", { gun }), [gun]);
  if (hata) return <HataKutu mesaj={hata} />;
  if (!k) return <Yukleniyor />;
  const kar = k.gelir - k.bedava_gider;
  return (
    <>
      <h3 className="bolum">Reklam kârı (tahmini)</h3>
      {k.test_reklam && <div className="uyari">Test reklamı açık. Test reklamları para kazandırmaz, bu yüzden gerçek gelir buradakinden düşük olabilir.</div>}
      <div className="kartlar">
        <Istatistik vurgu etiket={kar >= 0 ? "Kâr" : "Zarar"} deger={usd(Math.abs(kar))} alt="gelir − bedava kullanım gideri" />
        <Istatistik etiket="Reklam geliri" deger={usd(k.gelir)} alt={`1000 izlemeye ${usd(k.bin_gelir)}`} />
        <Istatistik etiket="Bedava fal ve sohbet gideri" deger={usd(k.bedava_gider)} alt={`sohbet ${usd(k.sohbet_gider)}`} />
        <Istatistik etiket="Reklamlı fal başına gider" deger={k.reklam_fali_ort == null ? "—" : usd(Number(k.reklam_fali_ort))} />
        <Istatistik etiket="Paralı falların gideri" deger={usd(k.parali_gider)} alt="satış gelirinden karşılanır" />
      </div>
      <p className="soluk kucuk">Gider {k.baslangic ? new Date(k.baslangic).toLocaleDateString("tr-TR") : "ilk falla"} itibarıyla ölçülüyor; öncesi kayıtlı değil. 1000 izleme gelirini <a href="#ayarlar">Fiyatlar ve Ayarlar</a> sayfasından AdMob'daki gerçek değerle güncelle.</p>
    </>
  );
}

export function ReklamDavet() {
  const [gun, setGun] = useState<"7" | "30" | "90">("30");
  const [seri, setSeri] = useState<"izlenme" | "fal">("izlenme");
  const { veri, hata } = useVeri(() => rpc<Veri>("yonetim_reklam_davet", { gun: Number(gun) }), [gun]);
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  const r = veri.reklam, d = veri.davet;
  return (
    <>
      <div className="baslik-satir"><h1>Reklam ve Davet</h1>
        <Sekmeler deger={gun} degis={setGun} secenekler={[["7", "7 gün"], ["30", "30 gün"], ["90", "90 gün"]]} /></div>

      <ReklamKari gun={Number(gun)} />

      <h3 className="bolum">Ödüllü reklamlar</h3>
      <div className="kartlar">
        <Istatistik vurgu etiket="İzlenen reklam" deger={sayi(r.izlenme)} />
        <Istatistik etiket="İzleyen kişi" deger={sayi(r.izleyen)} alt={r.izleyen ? `Kişi başı ${(r.izlenme / r.izleyen).toFixed(1)}` : undefined} />
        <Istatistik etiket="Reklamla bakılan fal" deger={sayi(r.reklam_fali)} />
        <Istatistik etiket="Henüz kullanılmamış izlenme" deger={sayi(r.kullanilmamis)} alt="fal hakkına dönüşmemiş" />
      </div>
      <div className="kart">
        <div className="satir" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Günlük</h3>
          <Sekmeler deger={seri} degis={setSeri} secenekler={[["izlenme", "İzlenme"], ["fal", "Reklamla fal"]]} />
        </div>
        <GunlukGrafik veri={r.gunluk.map((g) => ({ gun: g.gun, deger: g[seri] }))} />
      </div>
      <div className="kart">
        <h3>En çok reklam izleyenler</h3>
        {r.en_cok.length === 0 ? <Bos>Bu dönemde reklam izlenmedi.</Bos> : (
          <div className="liste">{r.en_cok.map((k, i) => (
            <div key={k.id} className="liste-satir tiklanir" onClick={() => git(`kullanici/${k.id}`)}>
              <div><span className="sira">{i + 1}</span> <b>{k.ad ?? "İsimsiz"}</b> <span className="soluk kucuk">{k.davet_kodu}</span></div>
              <b className="altin">{k.adet}</b>
            </div>
          ))}</div>
        )}
      </div>

      <h3 className="bolum">Davetler</h3>
      <div className="kartlar">
        <Istatistik vurgu etiket={`Davetle gelen (${gun} gün)`} deger={sayi(d.donem)} />
        <Istatistik etiket="Davetle gelen (toplam)" deger={sayi(d.toplam)} />
        <Istatistik etiket="İlk falına bakan (ödül verilen)" deger={sayi(d.odullu)} alt={d.toplam ? `Dönüşüm %${Math.round((100 * d.odullu) / d.toplam)}` : undefined} />
        <Istatistik etiket="Davet eden kişi" deger={sayi(d.davet_eden_sayisi)} />
      </div>
      <div className="kart">
        <h3>Günlük davetle gelen</h3>
        <GunlukGrafik veri={d.gunluk.map((g) => ({ gun: g.gun, deger: g.adet }))} />
      </div>
      <div className="kart">
        <h3>En çok davet edenler</h3>
        {d.en_cok.length === 0 ? <Bos>Henüz davetle gelen yok.</Bos> : (
          <div className="liste">{d.en_cok.map((k, i) => (
            <div key={k.id} className="liste-satir tiklanir" onClick={() => git(`kullanici/${k.id}`)}>
              <div><span className="sira">{i + 1}</span> <b>{k.ad ?? "İsimsiz"}</b> <span className="soluk kucuk">{k.davet_kodu}</span></div>
              <div className="sag"><b className="altin">{k.adet} kişi</b><div className="soluk kucuk">{k.odullu} ödül</div></div>
            </div>
          ))}</div>
        )}
      </div>
    </>
  );
}
