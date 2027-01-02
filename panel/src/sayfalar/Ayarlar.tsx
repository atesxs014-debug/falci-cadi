import { useEffect, useState } from "react";
import { HataKutu, Modal, usePanel, useVeri, Yukleniyor } from "../ortak";
import { supabase, tarih, tl } from "../supabase";

type Alan = { k: string; etiket: string; birim?: string; min?: number; max?: number; adim?: number; ipucu?: string };
type Bolum = { anahtar: string; baslik: string; aciklama: string; alanlar: Alan[] };

const BOLUMLER: Bolum[] = [
  { anahtar: "panel", baslik: "Panel", aciklama: "Yalnızca panelde kullanılır, uygulamayı etkilemez.", alanlar: [
    { k: "shopier_komisyon_yuzde", etiket: "Shopier komisyonu", birim: "%", min: 0, max: 50, adim: 0.01, ipucu: "Net ciro hesabı için. Shopier panelindeki oranı yaz." },
    { k: "reklam_bin_gelir_usd", etiket: "1000 reklam izlemesinin geliri", birim: "$", min: 0, max: 100, adim: 0.01, ipucu: "Reklam kârı hesabı için. AdMob'daki eBGBM (eCPM) değerini yaz." },
    { k: "aylik_hedef", etiket: "Aylık ciro hedefi", birim: "₺", min: 0, adim: 100 },
  ] },
  { anahtar: "reklam", baslik: "Reklamla ücretsiz fal", aciklama: "Ödüllü reklam izleyerek kazanılan fal.", alanlar: [
    { k: "gereken_reklam", etiket: "1 fal için izlenecek reklam", birim: "reklam", min: 1, max: 10 },
    { k: "bekleme_saat", etiket: "İki reklamlı fal arası bekleme", birim: "saat", min: 0, max: 72, ipucu: "Kullanılmayan reklamlar da bu süre sonunda sıfırlanır." },
    { k: "test_reklam", etiket: "Gerçek reklam yoksa test reklamı göster", birim: "1 açık / 0 kapalı", min: 0, max: 1, ipucu: "AdMob hesabı onay beklerken denemek için. Mağazaya çıkmadan önce 0 yap." },
  ] },
  { anahtar: "ses", baslik: "Sesli yorum", aciklama: "Cadı Falı'nın sesinden fal dinleme (Sırdaş'a özel). Açmadan önce Supabase'e ELEVENLABS_API_KEY ve ELEVENLABS_SES_ID girilmeli.", alanlar: [
    { k: "acik", etiket: "Sesli yorum", birim: "1 açık / 0 kapalı", min: 0, max: 1, ipucu: "0 iken uygulamada ses düğmesi ve Premium'daki 'Sesli yorumlar' maddesi gizlenir." },
  ] },
  { anahtar: "sohbet", baslik: "Cadıyla sohbet", aciklama: "Mesaj hakları ve sınırlar (24 saatte).", alanlar: [
    { k: "gunluk_ucretsiz_mesaj", etiket: "Herkese günlük ücretsiz mesaj", birim: "mesaj", min: 0, max: 100, ipucu: "0 = ücretsiz mesaj yok" },
    { k: "reklam_mesaj", etiket: "1 reklamla kazanılan mesaj", birim: "mesaj", min: 0, max: 50 },
    { k: "gunluk_reklam_siniri", etiket: "Günde en fazla sohbet reklamı", birim: "reklam", min: 0, max: 100 },
    { k: "sirdas_gunluk_sinir", etiket: "Sırdaş üyesinin günlük sınırı", birim: "mesaj", min: 0, max: 2000 },
  ] },
  { anahtar: "bekleme", baslik: "Yorum bekleme süresi", aciklama: "Fincan ve el falında yorumun gelmesi için beklenen süre.", alanlar: [
    { k: "min_dk", etiket: "En az", birim: "dakika", min: 0, max: 60 },
    { k: "max_dk", etiket: "En çok", birim: "dakika", min: 0, max: 120 },
    { k: "sirdas_dk", etiket: "Sırdaş üyeleri için", birim: "dakika", min: 0, max: 60 },
  ] },
  { anahtar: "seri", baslik: "Giriş serisi", aciklama: "Üst üste giriş yapana hediye fal.", alanlar: [
    { k: "odul_gunu", etiket: "Kaç gün üst üste girince hediye", birim: "gün", min: 1, max: 60 },
  ] },
  { anahtar: "davet", baslik: "Arkadaş daveti", aciklama: "Davet edilen kişi ilk falına bakınca ikisine de Altın verilir.", alanlar: [
    { k: "davetci_altin", etiket: "Davet edene", birim: "Altın", min: 0, max: 10000 },
    { k: "davetli_altin", etiket: "Davet edilene", birim: "Altın", min: 0, max: 10000 },
    { k: "max_odul", etiket: "Bir kişinin en fazla ödül sayısı", birim: "davet", min: 0, max: 1000 },
  ] },
  { anahtar: "kazan", baslik: "Altın kazanma", aciklama: "Reklam, anket, görev ve değerlendirme ödülleri. 0 yazılan görev uygulamada gizlenir.", alanlar: [
    { k: "reklam_altin", etiket: "1 reklam", birim: "Altın", min: 0, max: 1000 },
    { k: "reklam_gunluk", etiket: "Günde en fazla Altın reklamı", birim: "reklam", min: 0, max: 100 },
    { k: "degerlendirme_altin", etiket: "1 fal değerlendirmesi", birim: "Altın", min: 0, max: 1000 },
    { k: "degerlendirme_gunluk", etiket: "Günde en fazla ödüllü değerlendirme", birim: "adet", min: 0, max: 50 },
    { k: "degerlendirme_min_harf", etiket: "Değerlendirme en az", birim: "harf", min: 10, max: 500 },
    { k: "gorev_profil", etiket: "Görev: doğum bilgilerini tamamla", birim: "Altın", min: 0, max: 1000 },
    { k: "gorev_bildirim", etiket: "Görev: bildirimi aç", birim: "Altın", min: 0, max: 1000 },
    { k: "gorev_ilk_fal", etiket: "Görev: ilk fal", birim: "Altın", min: 0, max: 1000 },
    { k: "gorev_uc_tur", etiket: "Görev: 3 farklı fal türü", birim: "Altın", min: 0, max: 1000 },
    { k: "gorev_seri_7", etiket: "Görev: 7 gün seri", birim: "Altın", min: 0, max: 1000 },
  ] },
];

type AyarSatir = { anahtar: string; deger: Record<string, unknown>; guncellendi: string };
type Gecmis = { id: number; detay: { anahtar: string; eski: Record<string, unknown>; yeni: Record<string, unknown> }; olusturuldu: string };

async function kaydetAyar(anahtar: string, deger: unknown) {
  const { data, error } = await supabase.from("ayarlar").update({ deger, guncellendi: new Date().toISOString() }).eq("anahtar", anahtar).select("anahtar");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Kaydedilemedi (yetkin olmayabilir).");
}

export function Ayarlar() {
  const { veri, hata, yenile } = useVeri(async () => {
    const [a, g] = await Promise.all([
      supabase.from("ayarlar").select("*").order("anahtar"),
      supabase.from("yonetici_islemleri").select("id, detay, olusturuldu").eq("islem", "ayar").order("olusturuldu", { ascending: false }).limit(200),
    ]);
    if (a.error) throw a.error;
    return { ayarlar: Object.fromEntries(((a.data ?? []) as AyarSatir[]).map((x) => [x.anahtar, x])), gecmis: (g.data ?? []) as Gecmis[] };
  }, []);
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  const gecmisi = (k: string) => veri.gecmis.filter((g) => g.detay.anahtar === k);
  return (
    <>
      <div className="baslik-satir"><h1>Fiyatlar ve Ayarlar</h1></div>
      <p className="soluk">Değişiklikler uygulamada hemen geçerli olur. Her değişiklik kaydedilir; istersen eski değere tek tıkla dönebilirsin.</p>
      {veri.ayarlar.urunler && <Urunler satir={veri.ayarlar.urunler} gecmis={gecmisi("urunler")} yenile={yenile} />}
      <div className="ayar-izgara">
        {BOLUMLER.filter((b) => veri.ayarlar[b.anahtar]).map((b) => (
          <AyarFormu key={b.anahtar} bolum={b} satir={veri.ayarlar[b.anahtar]} gecmis={gecmisi(b.anahtar)} yenile={yenile} />
        ))}
      </div>
    </>
  );
}

function GecmisDugmesi({ anahtar, gecmis, yenile, bicim }: { anahtar: string; gecmis: Gecmis[]; yenile: () => void; bicim?: (d: Record<string, unknown>) => string }) {
  const { tam } = usePanel();
  const [acik, setAcik] = useState(false);
  if (!gecmis.length) return null;
  const goster = bicim ?? ((d: Record<string, unknown>) => Object.entries(d ?? {}).map(([k, v]) => `${k}: ${typeof v === "object" ? "…" : v}`).join(", "));
  return (
    <>
      <button className="dugme ince" type="button" onClick={() => setAcik(true)}>↺ Geçmiş ({gecmis.length})</button>
      {acik && (
        <Modal baslik="Değişiklik geçmişi" kapat={() => setAcik(false)}>
          <div className="liste">{gecmis.map((g) => (
            <div key={g.id} className="liste-satir" style={{ alignItems: "flex-start" }}>
              <div style={{ minWidth: 0 }}>
                <div className="soluk kucuk">{tarih(g.olusturuldu)}</div>
                <div className="kucuk"><span className="kirmizi">Eski:</span> {goster(g.detay.eski)}</div>
                <div className="kucuk"><span className="yesil">Yeni:</span> {goster(g.detay.yeni)}</div>
              </div>
              {tam && <button className="dugme ince" onClick={async () => {
                if (!confirm("Ayar bu değişiklikten önceki haline döndürülsün mü?")) return;
                await kaydetAyar(anahtar, g.detay.eski); setAcik(false); yenile();
              }}>Eski değere dön</button>}
            </div>
          ))}</div>
        </Modal>
      )}
    </>
  );
}

function AyarFormu({ bolum, satir, gecmis, yenile }: { bolum: Bolum; satir: AyarSatir; gecmis: Gecmis[]; yenile: () => void }) {
  const { tam } = usePanel();
  const [d, setD] = useState<Record<string, unknown>>(satir.deger);
  const [mesaj, setMesaj] = useState("");
  useEffect(() => setD(satir.deger), [satir.deger]);
  const degisti = JSON.stringify(d) !== JSON.stringify(satir.deger);
  return (
    <form className="kart dikey" onSubmit={async (e) => {
      e.preventDefault();
      try { await kaydetAyar(bolum.anahtar, Object.fromEntries(Object.entries(d).filter(([, v]) => v != null))); setMesaj("Kaydedildi ✓"); yenile(); } catch (h) { setMesaj((h as Error).message); }
    }}>
      <div><h3 style={{ margin: 0 }}>{bolum.baslik}</h3><div className="soluk kucuk">{bolum.aciklama}</div></div>
      {bolum.alanlar.map((a) => (
        <label key={a.k}>{a.etiket}
          <div className="birimli">
            <input type="number" disabled={!tam} min={a.min} max={a.max} step={a.adim ?? 1} value={String(d[a.k] ?? "")}
              onChange={(e) => { setMesaj(""); setD({ ...d, [a.k]: e.target.value === "" ? null : Number(e.target.value) }); }} />
            {a.birim && <span>{a.birim}</span>}
          </div>
          {a.ipucu && <span className="soluk kucuk">{a.ipucu}</span>}
        </label>
      ))}
      <div className="satir" style={{ margin: 0 }}>
        {tam && <button className="dugme" disabled={!degisti}>Kaydet</button>}
        {degisti && <button type="button" className="dugme ince" onClick={() => setD(satir.deger)}>Geri al</button>}
        <GecmisDugmesi anahtar={bolum.anahtar} gecmis={gecmis} yenile={yenile} />
        {mesaj && <span className="altin kucuk">{mesaj}</span>}
      </div>
      <div className="soluk kucuk">Son değişiklik: {tarih(satir.guncellendi)}</div>
    </form>
  );
}

type Urun = { ad: string; fiyat: number; fal?: number; gun?: number; mesaj?: number; altin?: number };
// Uygulama bu paketlere adıyla bağlı; silinemez.
const SABIT = ["fal_1", "sirdas_ay", "sirdas_yil", "altin_100"];

function Urunler({ satir, gecmis, yenile }: { satir: AyarSatir; gecmis: Gecmis[]; yenile: () => void }) {
  const { tam } = usePanel();
  const [u, setU] = useState<Record<string, Urun>>(satir.deger as Record<string, Urun>);
  const [mesaj, setMesaj] = useState("");
  useEffect(() => setU(satir.deger as Record<string, Urun>), [satir.deger]);
  const degisti = JSON.stringify(u) !== JSON.stringify(satir.deger);
  const falPaketleri = Object.entries(u).filter(([k]) => k.startsWith("fal_")).sort((a, b) => (a[1].fal ?? 0) - (b[1].fal ?? 0));
  const sirdas = Object.entries(u).filter(([k]) => k.startsWith("sirdas_"));
  const mesajPaketleri = Object.entries(u).filter(([k]) => k.startsWith("mesaj_")).sort((a, b) => (a[1].mesaj ?? 0) - (b[1].mesaj ?? 0));
  const altinPaketleri = Object.entries(u).filter(([k]) => k.startsWith("altin_")).sort((a, b) => a[1].fiyat - b[1].fiyat);
  const diger = Object.entries(u).filter(([k]) => !["fal_", "sirdas_", "mesaj_", "altin_"].some((o) => k.startsWith(o)));
  const guncelle = (k: string, alan: keyof Urun, v: string) => { setMesaj(""); setU({ ...u, [k]: { ...u[k], [alan]: alan === "ad" ? v : Number(v) } }); };
  const altinEkle = () => {
    let n = Math.max(0, ...altinPaketleri.map(([, p]) => p.fiyat)) * 2 || 100;
    while (u[`altin_${n}`]) n++;
    setU({ ...u, [`altin_${n}`]: { ad: `${n} Altın`, altin: n, fiyat: n } });
  };
  const ekle = (tur: "fal" | "mesaj") => {
    const liste = tur === "fal" ? falPaketleri : mesajPaketleri;
    let n = Math.max(0, ...liste.map(([, p]) => (tur === "fal" ? p.fal : p.mesaj) ?? 0)) + (tur === "fal" ? 5 : 50);
    while (u[`${tur}_${n}`]) n++;
    setU({ ...u, [`${tur}_${n}`]: tur === "fal" ? { ad: `${n} Fal`, fal: n, fiyat: n * 60 } : { ad: `${n} Mesaj`, mesaj: n, fiyat: Math.round(n * 1.8) } });
  };
  const sil = (k: string) => { const y = { ...u }; delete y[k]; setU(y); };
  const birimFiyat = (p: Urun) => (p.fal ? tl(Math.round((p.fiyat / p.fal) * 100) / 100) : "");
  const altinSatir = (k: string, p: Urun) => (
    <tr key={k}>
      <td data-e="Paket adı"><input disabled={!tam} value={p.ad} onChange={(e) => guncelle(k, "ad", e.target.value)} /></td>
      <td data-e="Kart fiyatı (₺)"><input disabled={!tam} type="number" min={1} className="kisa" value={p.fiyat} onChange={(e) => guncelle(k, "fiyat", e.target.value)} /></td>
      <td data-e="Verilen Altın"><input disabled={!tam} type="number" min={1} className="kisa" value={p.altin ?? ""} onChange={(e) => guncelle(k, "altin", e.target.value)} /></td>
      <td data-e="Bonus" className="soluk kucuk">{(p.altin ?? 0) > p.fiyat ? `+${(p.altin ?? 0) - p.fiyat} hediye` : "bonussuz"}</td>
      <td>{tam && !SABIT.includes(k) && <button className="dugme ince tehlike" onClick={() => sil(k)}>Sil</button>}</td>
    </tr>
  );
  const satirCiz = (k: string, p: Urun, tur: "fal" | "gun" | "mesaj") => (
    <tr key={k}>
      <td data-e="Paket adı"><input disabled={!tam} value={p.ad} onChange={(e) => guncelle(k, "ad", e.target.value)} /></td>
      <td data-e={{ fal: "Fal hakkı", gun: "Süre (gün)", mesaj: "Mesaj" }[tur]}><input disabled={!tam} type="number" min={1} className="kisa" value={p[tur] ?? ""} onChange={(e) => guncelle(k, tur, e.target.value)} /></td>
      <td data-e="Fiyat (Altın)"><input disabled={!tam} type="number" min={1} className="kisa" value={p.fiyat} onChange={(e) => guncelle(k, "fiyat", e.target.value)} /></td>
      <td data-e="Birim" className="soluk kucuk">{tur === "fal" ? `fal başı ${birimFiyat(p)}` : tur === "mesaj" ? (p.mesaj ? `mesaj başı ${tl(Math.round((p.fiyat / p.mesaj) * 100) / 100)}` : "") : p.gun ? `günlük ${tl(Math.round((p.fiyat / p.gun) * 100) / 100)}` : ""}</td>
      <td>{tam && !SABIT.includes(k) && <button className="dugme ince tehlike" onClick={() => sil(k)}>Sil</button>}</td>
    </tr>
  );
  return (
    <div className="kart dikey" style={{ marginBottom: 16 }}>
      <div><h3 style={{ margin: 0 }}>Fiyat paketleri</h3>
        <div className="soluk kucuk">Kullanıcı kartla (Shopier) yalnızca Altın yükler; fal, mesaj ve Sırdaş Mağazada Altınla alınır (1 Altın ≈ 1 ₺). 1 Fal, Sırdaş ve 100 Altın paketleri uygulamaya bağlı olduğundan silinemez, sadece düzenlenir.</div></div>
      <h4>Altın yükleme paketleri (kartla satılır)</h4>
      <div className="tablo-kap"><table className="tablo form-tablo">
        <thead><tr><th>Paket adı</th><th>Kart fiyatı (₺)</th><th>Verilen Altın</th><th /><th /></tr></thead>
        <tbody>{altinPaketleri.map(([k, p]) => altinSatir(k, p))}</tbody>
      </table></div>
      {tam && <div><button className="dugme ince" onClick={altinEkle}>＋ Altın paketi ekle</button></div>}
      <h4>Fal paketleri (Altınla alınır)</h4>
      <div className="tablo-kap"><table className="tablo form-tablo">
        <thead><tr><th>Paket adı</th><th>Fal hakkı</th><th>Fiyat (Altın)</th><th /><th /></tr></thead>
        <tbody>{falPaketleri.map(([k, p]) => satirCiz(k, p, "fal"))}</tbody>
      </table></div>
      {tam && <div><button className="dugme ince" onClick={() => ekle("fal")}>＋ Fal paketi ekle</button></div>}
      {mesajPaketleri.length > 0 && <>
        <h4>Sohbet mesaj paketleri (Altınla alınır)</h4>
        <div className="tablo-kap"><table className="tablo form-tablo">
          <thead><tr><th>Paket adı</th><th>Mesaj</th><th>Fiyat (Altın)</th><th /><th /></tr></thead>
          <tbody>{mesajPaketleri.map(([k, p]) => satirCiz(k, p, "mesaj"))}</tbody>
        </table></div>
      </>}
      {tam && <div><button className="dugme ince" onClick={() => ekle("mesaj")}>＋ Mesaj paketi ekle</button></div>}
      <h4>Cadının Sırdaşı üyelikleri (yalnızca kartla yüklenen Altınla alınır)</h4>
      <div className="tablo-kap"><table className="tablo form-tablo">
        <thead><tr><th>Paket adı</th><th>Süre (gün)</th><th>Fiyat (Altın)</th><th /><th /></tr></thead>
        <tbody>{sirdas.map(([k, p]) => satirCiz(k, p, "gun"))}</tbody>
      </table></div>
      {diger.length > 0 && <div className="soluk kucuk">Diğer paketler: {diger.map(([k, p]) => `${p.ad} (${tl(p.fiyat)})`).join(", ")}</div>}
      <div className="satir" style={{ margin: 0 }}>
        {tam && <button className="dugme" disabled={!degisti || [...falPaketleri, ...mesajPaketleri, ...altinPaketleri].some(([, p]) => !p.fiyat || !(p.fal || p.mesaj || p.altin) || !p.ad)} onClick={async () => {
          try { await kaydetAyar("urunler", u); setMesaj("Kaydedildi ✓"); yenile(); } catch (h) { setMesaj((h as Error).message); }
        }}>Kaydet</button>}
        {degisti && <button className="dugme ince" onClick={() => setU(satir.deger as Record<string, Urun>)}>Geri al</button>}
        <GecmisDugmesi anahtar="urunler" gecmis={gecmis} yenile={yenile}
          bicim={(d) => Object.entries((d ?? {}) as Record<string, Urun>).map(([k, p]) => `${p.ad} ${p.fiyat}${k.startsWith("altin_") ? "₺" : " Altın"}`).join(", ")} />
        {mesaj && <span className="altin kucuk">{mesaj}</span>}
      </div>
    </div>
  );
}
