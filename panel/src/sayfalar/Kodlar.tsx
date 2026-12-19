import { useState } from "react";
import { Bos, HataKutu, Kopyala, Modal, usePanel, useVeri, Yukleniyor } from "../ortak";
import { rpc, supabase, tarih } from "../supabase";

type Kod = { kod: string; tur: "fal" | "indirim"; fal_adet: number; yuzde: number; max_kullanim: number | null; kullanim: number;
  bitis: string | null; aktif: boolean; aciklama: string | null; olusturuldu: string };

const rastgele = () => "CADI" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => "ABCDEFGHJKLMNPRSTUVYZ23456789"[b % 29]).join("");

export function Kodlar() {
  const { tam } = usePanel();
  const [duzenle, setDuzenle] = useState<Partial<Kod> | null>(null);
  const { veri, hata, yenile } = useVeri(async () => {
    const { data, error } = await supabase.from("kodlar").select("*").order("olusturuldu", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Kod[];
  }, []);
  const gecerli = (k: Kod) => k.aktif && (!k.bitis || new Date(k.bitis) > new Date()) && (!k.max_kullanim || k.kullanim < k.max_kullanim);
  const kaydet = (k: Partial<Kod>) => rpc("yonetim_kod_kaydet", {
    p_kod: k.kod, p_tur: k.tur, p_fal: k.fal_adet ?? 0, p_yuzde: k.yuzde ?? 0, p_max: k.max_kullanim || null,
    p_bitis: k.bitis || null, p_aktif: k.aktif ?? true, p_aciklama: k.aciklama || null,
  });
  return (
    <>
      <div className="baslik-satir">
        <h1>Kampanya Kodları</h1>
        {tam && <button className="dugme" onClick={() => setDuzenle({ kod: rastgele(), tur: "fal", fal_adet: 1, yuzde: 20, aktif: true })}>＋ Yeni kod</button>}
      </div>
      <p className="soluk">Bedava fal kodu: kullanıcı uygulamada kodu girince fal hakkı hesabına eklenir. İndirim kodu: ödeme ekranında girilince fiyattan yüzde düşer. Her kullanıcı bir kodu bir kez kullanabilir.</p>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && !hata && <Yukleniyor />}
      {veri && veri.length === 0 && <Bos>Henüz kod yok.</Bos>}
      {veri && veri.length > 0 && (
        <div className="kod-izgara">{veri.map((k) => (
          <div key={k.kod} className={`kart kod ${gecerli(k) ? "" : "pasif"}`}>
            <div className="satir" style={{ justifyContent: "space-between", margin: 0 }}>
              <Kopyala metin={k.kod}><b className="altin kod-ad">{k.kod}</b></Kopyala>
              <span className={`chip ${gecerli(k) ? "yesil" : "soluk"}`}>{gecerli(k) ? "Geçerli" : !k.aktif ? "Kapalı" : "Bitti"}</span>
            </div>
            <div className="kod-deger">{k.tur === "fal" ? `${k.fal_adet} bedava fal` : `%${k.yuzde} indirim`}</div>
            {k.aciklama && <div className="soluk kucuk">{k.aciklama}</div>}
            <div className="ilerleme ince" style={{ margin: "10px 0 6px" }}><div style={{ width: k.max_kullanim ? `${Math.min(100, (100 * k.kullanim) / k.max_kullanim)}%` : "0%" }} /></div>
            <div className="soluk kucuk">{k.kullanim} kullanım{k.max_kullanim ? ` / ${k.max_kullanim}` : " · sınırsız"}{k.bitis && ` · son gün ${new Date(k.bitis).toLocaleDateString("tr-TR")}`}</div>
            {tam && (
              <div className="satir" style={{ margin: "10px 0 0" }}>
                <button className="dugme ince" onClick={() => setDuzenle({ ...k, bitis: k.bitis?.slice(0, 10) ?? null })}>Düzenle</button>
                <button className="dugme ince" onClick={async () => { await kaydet({ ...k, aktif: !k.aktif }); yenile(); }}>{k.aktif ? "Kapat" : "Aç"}</button>
                <button className="dugme ince tehlike" onClick={async () => { if (confirm(`${k.kod} silinsin mi?`)) { await rpc("yonetim_kod_sil", { p_kod: k.kod }); yenile(); } }}>Sil</button>
              </div>
            )}
            <div className="soluk kucuk" style={{ marginTop: 6 }}>{tarih(k.olusturuldu)}</div>
          </div>
        ))}</div>
      )}
      {duzenle && <KodFormu ilk={duzenle} kapat={() => setDuzenle(null)} kaydet={async (k) => { await kaydet(k); yenile(); }} />}
    </>
  );
}

function KodFormu({ ilk, kapat, kaydet }: { ilk: Partial<Kod>; kapat: () => void; kaydet: (k: Partial<Kod>) => Promise<void> }) {
  const [k, setK] = useState(ilk); const [hata, setHata] = useState(""); const [bekle, setBekle] = useState(false);
  const d = (alan: keyof Kod, v: unknown) => setK({ ...k, [alan]: v });
  return (
    <Modal baslik={ilk.olusturuldu ? "Kodu düzenle" : "Yeni kampanya kodu"} kapat={kapat}>
      <form className="dikey" onSubmit={async (e) => {
        e.preventDefault(); setBekle(true); setHata("");
        try { await kaydet({ ...k, bitis: k.bitis ? new Date(k.bitis + "T23:59:59").toISOString() : null }); kapat(); }
        catch (h) { setHata((h as Error).message); } finally { setBekle(false); }
      }}>
        <label>Kod
          <div className="satir" style={{ margin: 0 }}>
            <input value={k.kod ?? ""} disabled={!!ilk.olusturuldu} onChange={(e) => d("kod", e.target.value.toUpperCase().replace(/\s/g, ""))} style={{ flex: 1 }} />
            {!ilk.olusturuldu && <button type="button" className="dugme ince" onClick={() => d("kod", rastgele())}>Rastgele</button>}
          </div>
        </label>
        <div className="sekmeler">
          <button type="button" className={k.tur === "fal" ? "secili" : ""} onClick={() => d("tur", "fal")}>Bedava fal</button>
          <button type="button" className={k.tur === "indirim" ? "secili" : ""} onClick={() => d("tur", "indirim")}>Yüzde indirim</button>
        </div>
        {k.tur === "fal"
          ? <label>Kaç fal hakkı verilsin<input type="number" min={1} max={100} value={k.fal_adet ?? 1} onChange={(e) => d("fal_adet", Number(e.target.value))} /></label>
          : <label>İndirim yüzdesi (%)<input type="number" min={1} max={90} value={k.yuzde ?? 20} onChange={(e) => d("yuzde", Number(e.target.value))} /></label>}
        <label>En fazla kaç kişi kullanabilir (boş = sınırsız)<input type="number" min={1} value={k.max_kullanim ?? ""} onChange={(e) => d("max_kullanim", e.target.value ? Number(e.target.value) : null)} /></label>
        <label>Son kullanma günü (boş = süresiz)<input type="date" value={k.bitis ?? ""} onChange={(e) => d("bitis", e.target.value || null)} /></label>
        <label>Not (yalnızca sen görürsün)<input value={k.aciklama ?? ""} onChange={(e) => d("aciklama", e.target.value)} placeholder="ör. Instagram çekilişi" /></label>
        {hata && <span className="kirmizi">{hata}</span>}
        <div className="satir sag">
          <button type="button" className="dugme ince" onClick={kapat}>Vazgeç</button>
          <button className="dugme" disabled={bekle || !k.kod || k.kod.length < 3}>Kaydet</button>
        </div>
      </form>
    </Modal>
  );
}
