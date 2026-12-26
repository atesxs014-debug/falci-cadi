import { useState } from "react";
import { Bos, Durum, HataKutu, usePanel, useVeri } from "../ortak";
import { rpc, supabase, tarih } from "../supabase";

const HEDEFLER: [string, string][] = [["hepsi", "Herkes"], ["sirdas", "Sırdaş üyeleri"], ["sirdas_degil", "Sırdaş olmayanlar"],
  ["pasif", "7 gündür girmeyenler"], ["hakli", "Kullanılmamış fal hakkı olanlar"], ["odemeyen", "Hiç ödeme yapmamışlar"], ["kisi", "Tek bir kişi"]];
const HEDEF_AD = Object.fromEntries(HEDEFLER);

type Kayit = { id: number; baslik: string; metin: string; hedef: string; hedef_uid: string | null; zaman: string; durum: string;
  gonderilen: number | null; teslim: number; olusturuldu: string; profiller: { ad: string | null } | null };

export function Bildirim() {
  const { tam } = usePanel();
  const [baslik, setBaslik] = useState(""); const [metin, setMetin] = useState("");
  const [hedef, setHedef] = useState("hepsi"); const [kisi, setKisi] = useState<{ id: string; ad: string } | null>(null); const [kisiAra, setKisiAra] = useState("");
  const [planla, setPlanla] = useState(false); const [zaman, setZaman] = useState("");
  const [sonuc, setSonuc] = useState(""); const [bekle, setBekle] = useState(false);

  const { veri: kitle } = useVeri(() => hedef === "kisi" && !kisi ? Promise.resolve(0) : rpc<number>("yonetim_bildirim_kitle", { hedef, p_uid: kisi?.id ?? null }), [hedef, kisi?.id]);
  const { veri: adaylar } = useVeri(async () => {
    if (hedef !== "kisi" || kisiAra.trim().length < 2) return [];
    const r = await rpc<{ liste: { id: string; ad: string | null; eposta: string | null }[] }>("yonetim_kullanicilar", { ara: kisiAra.trim(), filtre: "", sirala: "yeni", sayfa: 0 });
    return r.liste.slice(0, 6);
  }, [hedef, kisiAra]);
  const { veri: gecmis, hata, yenile } = useVeri(async () => {
    const { data, error } = await supabase.from("bildirimler").select("*, profiller(ad)").order("zaman", { ascending: false }).limit(100);
    if (error) throw error;
    return (data ?? []) as Kayit[];
  }, []);

  const gonder = async () => {
    const z = planla && zaman ? new Date(zaman) : null;
    if (z && z < new Date()) return setSonuc("Geçmiş bir zaman seçtin.");
    const kime = hedef === "kisi" ? kisi?.ad : HEDEF_AD[hedef];
    if (!confirm(`${z ? `${z.toLocaleString("tr-TR")} tarihinde` : "Şimdi"} "${kime}" grubuna (${kitle ?? 0} kişi) gönderilsin mi?`)) return;
    setBekle(true); setSonuc("");
    try {
      const r = await rpc<{ gonderilen: number; planli: boolean }>("yonetim_bildirim", { p_baslik: baslik, p_metin: metin, p_hedef: hedef, p_uid: kisi?.id ?? null, p_zaman: z?.toISOString() ?? null });
      setSonuc(r.planli ? "Zamanlandı ✓" : `${r.gonderilen} kişiye gönderildi ✓`);
      setBaslik(""); setMetin(""); yenile();
    } catch (e) { setSonuc((e as Error).message); } finally { setBekle(false); }
  };

  return (
    <>
      <div className="baslik-satir"><h1>Bildirimler</h1></div>
      {tam && (
        <div className="iki-kolon">
          <div className="kart dikey">
            <h3 style={{ margin: 0 }}>Yeni bildirim</h3>
            <label>Kime
              <select value={hedef} onChange={(e) => { setHedef(e.target.value); setKisi(null); }}>
                {HEDEFLER.map(([k, a]) => <option key={k} value={k}>{a}</option>)}
              </select>
            </label>
            {hedef === "kisi" && (kisi ? (
              <div className="satir" style={{ margin: 0 }}><span className="chip altin">{kisi.ad}</span><button className="dugme ince" onClick={() => setKisi(null)}>Değiştir</button></div>
            ) : (
              <div>
                <input placeholder="Ad veya e-posta ile ara" value={kisiAra} onChange={(e) => setKisiAra(e.target.value)} style={{ width: "100%" }} />
                {adaylar?.map((a) => <div key={a.id} className="aday" onClick={() => setKisi({ id: a.id, ad: a.ad ?? a.eposta ?? "İsimsiz" })}>{a.ad ?? "İsimsiz"} <span className="soluk kucuk">{a.eposta}</span></div>)}
              </div>
            ))}
            <div className="soluk kucuk"><b className="altin">{kitle ?? "…"}</b> kişiye gönderilir{hedef === "kisi" ? "" : " (kampanya bildirimine onay verenler)"}. Uygulaması kapalı olanlara telefonun arka plan kontrolünde ya da uygulama açılınca gelir.</div>
            <label>Başlık<input placeholder="ör. Dolunay gecesi!" value={baslik} onChange={(e) => setBaslik(e.target.value)} maxLength={60} /></label>
            <label>Metin<textarea rows={3} placeholder="ör. Cadı bu gece kartlarını senin için açtı 🔮" value={metin} onChange={(e) => setMetin(e.target.value)} maxLength={200} /></label>
            <div className="satir" style={{ margin: 0 }}>
              <label className="satir-ic"><input type="checkbox" checked={planla} onChange={(e) => setPlanla(e.target.checked)} /> İleri bir zamana kur</label>
              {planla && <input type="datetime-local" value={zaman} onChange={(e) => setZaman(e.target.value)} />}
            </div>
            <button className="dugme" disabled={bekle || !baslik.trim() || !metin.trim() || !kitle || (planla && !zaman)} onClick={gonder}>
              {bekle ? "Gönderiliyor…" : planla ? "Zamanla" : "Şimdi gönder"}
            </button>
            {sonuc && <span className="altin">{sonuc}</span>}
          </div>
          <div className="kart">
            <h3>Önizleme</h3>
            <div className="telefon">
              <div className="bildirim-onizleme">
                <div className="soluk kucuk">CADININ FISILTISI · şimdi</div>
                <b>{baslik || "Başlık"}</b>
                <div>{metin || "Bildirim metni burada görünecek."}</div>
              </div>
            </div>
          </div>
        </div>
      )}
      <h3 className="bolum">Geçmiş ve planlananlar</h3>
      {hata && <HataKutu mesaj={hata} />}
      {gecmis && gecmis.length === 0 && <Bos>Henüz bildirim gönderilmedi.</Bos>}
      {gecmis && gecmis.length > 0 && (
        <div className="liste">{gecmis.map((b) => (
          <div key={b.id} className="liste-satir">
            <div style={{ minWidth: 0 }}>
              <b>{b.baslik}</b><div className="soluk kucuk tek-satir">{b.metin}</div>
              <div className="kucuk">{b.hedef === "kisi" ? `Kişi: ${b.profiller?.ad ?? "—"}` : HEDEF_AD[b.hedef] ?? b.hedef}</div>
            </div>
            <div className="sag">
              <Durum d={b.durum} />
              <div className="soluk kucuk">{tarih(b.zaman)}{b.gonderilen != null && ` · ${b.gonderilen} kişi, ${b.teslim} telefona ulaştı`}</div>
              {tam && b.durum === "planli" && <button className="dugme ince" style={{ marginTop: 6 }} onClick={async () => { await rpc("yonetim_bildirim_iptal", { p_id: b.id }); yenile(); }}>İptal et</button>}
            </div>
          </div>
        ))}</div>
      )}
    </>
  );
}
