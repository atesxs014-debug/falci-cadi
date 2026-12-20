import { useState } from "react";
import { Bos, Durum, HataKutu, IslemPenceresi, Istatistik, Sayfalama, Sekmeler, usePanel, useVeri, Yukleniyor } from "../ortak";
import { csvIndir, git, rpc, sayi, supabase, tarih, tl } from "../supabase";
import { panelAyarGetir } from "./GenelBakis";

type Odeme = { id: string; siparis_no: string; user_id: string | null; urun: string; tutar: number; durum: string; shopier_odeme_no: string | null;
  olusturuldu: string; odendi: string | null; kod: string | null; profiller: { ad: string | null } | null };

const gunBasi = (g: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - g + 1); return d.toISOString().slice(0, 10); };

export function Satislar({ durumIlk = "odendi" }: { durumIlk?: string }) {
  const { tam } = usePanel();
  const [durum, setDurum] = useState(durumIlk);
  const [bas, setBas] = useState(gunBasi(30)); const [son, setSon] = useState(new Date().toISOString().slice(0, 10));
  const [ara, setAra] = useState(""); const [sayfa, setSayfa] = useState(0);
  const [onayla, setOnayla] = useState<Odeme | null>(null);
  const BOYUT = 100;

  const sorgu = (tumu = false) => {
    let q = supabase.from("odemeler").select("*, profiller(ad)", { count: "exact" }).order("olusturuldu", { ascending: false })
      .gte("olusturuldu", new Date(bas + "T00:00:00").toISOString()).lte("olusturuldu", new Date(son + "T23:59:59").toISOString());
    if (durum) q = q.eq("durum", durum);
    if (ara.trim()) q = q.ilike("siparis_no", `%${ara.trim().replace(/[%,()]/g, "")}%`);
    return tumu ? q.limit(5000) : q.range(sayfa * BOYUT, sayfa * BOYUT + BOYUT - 1);
  };
  const { veri, hata, yukleniyor, yenile } = useVeri(async () => {
    const [{ data, count, error }, ayar, ozet, urunler] = await Promise.all([
      sorgu(),
      panelAyarGetir(),
      // Özet: seçili aralıktaki tüm ödenmiş satışlar
      supabase.from("odemeler").select("urun, tutar").eq("durum", "odendi")
        .gte("olusturuldu", new Date(bas + "T00:00:00").toISOString()).lte("olusturuldu", new Date(son + "T23:59:59").toISOString()).limit(5000),
      supabase.from("ayarlar").select("deger").eq("anahtar", "urunler").maybeSingle(),
    ]);
    if (error) throw error;
    return { liste: (data ?? []) as Odeme[], toplam: count ?? 0, kom: Number(ayar.shopier_komisyon_yuzde) || 0,
      odenen: (ozet.data ?? []) as { urun: string; tutar: number }[], urunAd: (urunler.data?.deger ?? {}) as Record<string, { ad: string }> };
  }, [durum, bas, son, sayfa, ara]);

  const brut = veri?.odenen.reduce((t, o) => t + Number(o.tutar), 0) ?? 0;
  const urunOzet = Object.entries((veri?.odenen ?? []).reduce<Record<string, { adet: number; tutar: number }>>((m, o) => {
    m[o.urun] ??= { adet: 0, tutar: 0 }; m[o.urun].adet++; m[o.urun].tutar += Number(o.tutar); return m;
  }, {})).sort((a, b) => b[1].tutar - a[1].tutar);

  const disaAktar = async () => {
    const { data } = await sorgu(true);
    csvIndir(`satislar-${bas}-${son}.csv`, ((data ?? []) as Odeme[]).map((o) => ({
      "Sipariş": o.siparis_no, "Ürün": veri?.urunAd[o.urun]?.ad ?? o.urun, "Tutar (TL)": String(o.tutar).replace(".", ","),
      "Net (TL)": (Number(o.tutar) * (1 - (veri?.kom ?? 0) / 100)).toFixed(2).replace(".", ","), "Durum": o.durum, "Kod": o.kod ?? "",
      "Shopier no": o.shopier_odeme_no ?? "", "Kullanıcı": o.profiller?.ad ?? "", "Kullanıcı no": o.user_id ?? "silinmiş",
      "Oluşturuldu": tarih(o.olusturuldu), "Ödendi": tarih(o.odendi),
    })));
  };

  return (
    <>
      <div className="baslik-satir"><h1>Satışlar</h1><button className="dugme ince" onClick={disaAktar}>⬇ Excel (CSV)</button></div>
      <Sekmeler deger={durum} degis={(d) => { setSayfa(0); setDurum(d); }}
        secenekler={[["odendi", "Ödenenler"], ["bekliyor", "Bekleyenler"], ["iptal", "İptal"], ["basarisiz", "Başarısız"], ["", "Hepsi"]]} />
      <div className="satir" style={{ marginTop: 12 }}>
        <label className="satir-ic">Başlangıç <input type="date" value={bas} onChange={(e) => { setSayfa(0); setBas(e.target.value); }} /></label>
        <label className="satir-ic">Bitiş <input type="date" value={son} onChange={(e) => { setSayfa(0); setSon(e.target.value); }} /></label>
        {[7, 30, 90].map((g) => <button key={g} className="chip-dugme" onClick={() => { setSayfa(0); setBas(gunBasi(g)); setSon(new Date().toISOString().slice(0, 10)); }}>{g} gün</button>)}
        <input className="ara" placeholder="Sipariş no ara" value={ara} onChange={(e) => { setSayfa(0); setAra(e.target.value); }} />
      </div>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && yukleniyor && <Yukleniyor />}
      {veri && (
        <>
          <div className="kartlar">
            <Istatistik vurgu etiket="Brüt ciro" deger={tl(brut)} />
            <Istatistik etiket={`Net ciro${veri.kom ? ` (%${veri.kom})` : ""}`} deger={tl(brut * (1 - veri.kom / 100))} alt={veri.kom ? `Komisyon ${tl(brut * veri.kom / 100)}` : "komisyon girilmedi"} />
            <Istatistik etiket="Ödenen satış" deger={sayi(veri.odenen.length)} />
            <Istatistik etiket="Ortalama sepet" deger={tl(veri.odenen.length ? brut / veri.odenen.length : 0)} />
            {urunOzet.slice(0, 4).map(([u, v]) => <Istatistik key={u} etiket={veri.urunAd[u]?.ad ?? u} deger={`${v.adet} adet`} alt={tl(v.tutar)} />)}
          </div>
          {durum === "bekliyor" && <div className="uyari sari">Parası Shopier'e geldiği halde burada bekleyen sipariş varsa Shopier panelinden kontrol edip <b>Elle onayla</b> ile kullanıcıya hakkını tanımlayabilirsin.</div>}
          {veri.liste.length === 0 ? <Bos>Bu aralıkta kayıt yok.</Bos> : (
            <div className="tablo-kap">
              <table className="tablo">
                <thead><tr><th>Sipariş</th><th>Ürün</th><th className="sag">Tutar</th><th>Durum</th><th>Kullanıcı</th><th>Tarih</th><th /></tr></thead>
                <tbody>{veri.liste.map((o) => (
                  <tr key={o.id}>
                    <td data-e="Sipariş"><code>{o.siparis_no}</code>{o.kod && <div className="kucuk altin">Kod: {o.kod}</div>}</td>
                    <td data-e="Ürün">{veri.urunAd[o.urun]?.ad ?? (o.urun.startsWith("mistik_") ? <a onClick={() => git("mistik")}>Cadı Mağazası ürünü</a> : o.urun)}</td>
                    <td data-e="Tutar" className="sag"><b>{tl(o.tutar)}</b></td>
                    <td data-e="Durum"><Durum d={o.durum} />{o.shopier_odeme_no === "elle" && <span className="chip mor">Elle</span>}</td>
                    <td data-e="Kullanıcı">{o.user_id ? <a onClick={() => git(`kullanici/${o.user_id}`)}>{o.profiller?.ad ?? "İsimsiz"}</a> : <span className="soluk">silinmiş hesap</span>}</td>
                    <td data-e="Tarih" className="soluk">{tarih(o.odendi ?? o.olusturuldu)}</td>
                    <td>{tam && o.durum !== "odendi" && <button className="dugme ince" onClick={() => setOnayla(o)}>Elle onayla</button>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <Sayfalama sayfa={sayfa} toplam={veri.toplam} degis={setSayfa} boyut={BOYUT} />
        </>
      )}
      {onayla && <IslemPenceresi sayiYok baslik="Siparişi elle onayla" onay="Ödendi olarak işaretle"
        aciklama={<>“{onayla.siparis_no}” ödendi sayılır ve kullanıcıya ürünü ({veri?.urunAd[onayla.urun]?.ad ?? onayla.urun}) tanımlanır. Bunu yalnızca parası Shopier'e geldiyse yap.</>}
        kapat={() => setOnayla(null)} uygula={async (_, sebep) => {
          const ok = await rpc<boolean>("yonetim_odeme_onayla", { siparis: onayla.siparis_no, sebep });
          if (!ok) throw new Error("Sipariş onaylanamadı (zaten ödenmiş olabilir).");
          yenile();
        }} />}
    </>
  );
}
