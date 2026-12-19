import { useState } from "react";
import { Bos, HataKutu, Istatistik, Modal, Sekmeler, usePanel, useVeri, Yukleniyor } from "../ortak";
import { git, rpc, sayi, supabase, tarih, TUR_AD } from "../supabase";

type Soru = { id: string; metin: string; tur: "tek" | "coklu" | "puan" | "metin"; secenekler?: string[]; zorunlu?: boolean };
type Anket = { id: string; baslik: string; aciklama: string | null; sorular: Soru[]; altin: number; aktif: boolean; bitis: string | null; olusturuldu: string };
type Ozet = { kaynak: Record<string, { altin: number; adet: number }>; kazanan_kisi: number; anketler: { id: string; cevap: number }[]; puan_ortalama: number | null };
type Degerlendirme = { id: number; user_id: string; tur: string; puan: number; yorum: string; durum: "yayinda" | "gizli"; odul: number; olusturuldu: string; profiller: { ad: string | null } | null };

const KAYNAK_AD: Record<string, string> = { reklam: "Reklam", anket: "Anket", gorev: "Görev", degerlendirme: "Değerlendirme", davet: "Davet" };
const TUR_SORU: Record<Soru["tur"], string> = { tek: "Tek seçim", coklu: "Çoklu seçim", puan: "1-5 yıldız", metin: "Yazı" };

export function Kazanc() {
  const [sekme, setSekme] = useState<"ozet" | "anket" | "degerlendirme">("ozet");
  return (
    <>
      <div className="baslik-satir"><h1>Altın Kazanma</h1>
        <Sekmeler deger={sekme} degis={setSekme} secenekler={[["ozet", "Özet"], ["anket", "Anketler"], ["degerlendirme", "Değerlendirmeler"]]} /></div>
      <p className="soluk">Kullanıcılar reklam izleyerek, anket doldurarak, görev yaparak ve arkadaş davet ederek Altın kazanır. Altın nakde çevrilmez. Ödül miktarları <a href="#ayarlar">Fiyatlar ve Ayarlar</a> sayfasında.</p>
      {sekme === "ozet" && <OzetSekme />}
      {sekme === "anket" && <AnketSekme />}
      {sekme === "degerlendirme" && <DegerlendirmeSekme />}
    </>
  );
}

function OzetSekme() {
  const [gun, setGun] = useState<"7" | "30" | "90">("30");
  const { veri, hata } = useVeri(() => rpc<Ozet>("yonetim_kazanc", { gun: Number(gun) }), [gun]);
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  const toplam = Object.values(veri.kaynak).reduce((t, k) => t + Number(k.altin), 0);
  return (
    <>
      <div className="satir"><Sekmeler deger={gun} degis={setGun} secenekler={[["7", "7 gün"], ["30", "30 gün"], ["90", "90 gün"]]} /></div>
      <div className="kartlar">
        <Istatistik vurgu etiket="Dağıtılan Altın" deger={sayi(toplam)} alt={`${sayi(veri.kazanan_kisi)} kişi kazandı`} />
        {Object.entries(KAYNAK_AD).map(([k, ad]) => (
          <Istatistik key={k} etiket={ad} deger={sayi(veri.kaynak[k]?.altin ?? 0)} alt={`${sayi(veri.kaynak[k]?.adet ?? 0)} kez`} />
        ))}
        <Istatistik etiket="Fal puan ortalaması" deger={veri.puan_ortalama ?? "—"} alt="kullanıcı değerlendirmeleri" />
      </div>
    </>
  );
}

function AnketSekme() {
  const { tam } = usePanel();
  const [duzenle, setDuzenle] = useState<Partial<Anket> | null>(null);
  const [sonuc, setSonuc] = useState<Anket | null>(null);
  const { veri, hata, yenile } = useVeri(async () => {
    const [a, o] = await Promise.all([
      supabase.from("anketler").select("*").order("olusturuldu", { ascending: false }),
      rpc<Ozet>("yonetim_kazanc", { gun: 3650 }),
    ]);
    if (a.error) throw a.error;
    return { anketler: (a.data ?? []) as Anket[], cevap: Object.fromEntries(o.anketler.map((x) => [x.id, x.cevap])) as Record<string, number> };
  }, []);
  const kaydet = async (a: Partial<Anket>) => {
    const govde = { baslik: a.baslik, aciklama: a.aciklama || null, sorular: a.sorular ?? [], altin: a.altin ?? 15, aktif: a.aktif ?? false, bitis: a.bitis || null };
    const { error } = a.id ? await supabase.from("anketler").update(govde).eq("id", a.id) : await supabase.from("anketler").insert(govde);
    if (error) throw new Error(error.message);
  };
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  return (
    <>
      {tam && <div className="satir"><button className="dugme" onClick={() => setDuzenle({ baslik: "", altin: 15, aktif: false, sorular: [{ id: "s1", metin: "", tur: "tek", secenekler: ["", ""] }] })}>＋ Yeni anket</button></div>}
      {veri.anketler.length === 0 && <Bos>Henüz anket yok. Açık anket yokken uygulamada "Şu an açık anket yok" yazar.</Bos>}
      <div className="liste">
        {veri.anketler.map((a) => (
          <div key={a.id} className="kart">
            <div className="satir" style={{ justifyContent: "space-between", margin: 0 }}>
              <b>{a.baslik}</b>
              <span className={`chip ${a.aktif ? "yesil" : "soluk"}`}>{a.aktif ? "Yayında" : "Taslak / kapalı"}</span>
            </div>
            <div className="soluk kucuk">{a.sorular.length} soru · {a.altin} Altın · {sayi(veri.cevap[a.id] ?? 0)} cevap{a.bitis ? ` · son ${new Date(a.bitis).toLocaleDateString("tr-TR")}` : ""} · {tarih(a.olusturuldu)}</div>
            <div className="satir" style={{ margin: "10px 0 0" }}>
              <button className="dugme ince" onClick={() => setSonuc(a)}>Sonuçlar</button>
              {tam && <>
                <button className="dugme ince" onClick={() => setDuzenle({ ...a, bitis: a.bitis?.slice(0, 10) ?? null })}>Düzenle</button>
                <button className="dugme ince" onClick={async () => { await kaydet({ ...a, aktif: !a.aktif }); yenile(); }}>{a.aktif ? "Kapat" : "Yayınla"}</button>
                <button className="dugme ince tehlike" onClick={async () => { if (confirm(`"${a.baslik}" ve tüm cevapları silinsin mi?`)) { await supabase.from("anketler").delete().eq("id", a.id); yenile(); } }}>Sil</button>
              </>}
            </div>
          </div>
        ))}
      </div>
      {duzenle && <AnketFormu ilk={duzenle} kapat={() => setDuzenle(null)} kaydet={async (a) => { await kaydet(a); yenile(); }} cevapVar={!!duzenle.id && (veri.cevap[duzenle.id] ?? 0) > 0} />}
      {sonuc && <AnketSonuc anket={sonuc} kapat={() => setSonuc(null)} />}
    </>
  );
}

function AnketFormu({ ilk, kapat, kaydet, cevapVar }: { ilk: Partial<Anket>; kapat: () => void; kaydet: (a: Partial<Anket>) => Promise<void>; cevapVar: boolean }) {
  const [a, setA] = useState(ilk); const [hata, setHata] = useState(""); const [bekle, setBekle] = useState(false);
  const sorular = a.sorular ?? [];
  const soruDegis = (i: number, s: Partial<Soru>) => setA({ ...a, sorular: sorular.map((q, j) => (j === i ? { ...q, ...s } : q)) });
  const yeniId = () => { let n = sorular.length + 1; while (sorular.some((q) => q.id === `s${n}`)) n++; return `s${n}`; };
  const gecerli = (a.baslik?.trim().length ?? 0) >= 3 && sorular.length > 0 && sorular.every((q) =>
    q.metin.trim() && (q.tur === "puan" || q.tur === "metin" || ((q.secenekler ?? []).filter((o) => o.trim()).length >= 2)));
  return (
    <Modal genis baslik={ilk.id ? "Anketi düzenle" : "Yeni anket"} kapat={kapat}>
      <form className="dikey" onSubmit={async (e) => {
        e.preventDefault(); setBekle(true); setHata("");
        const temiz = sorular.map((q) => ({ ...q, metin: q.metin.trim(), secenekler: q.tur === "tek" || q.tur === "coklu" ? (q.secenekler ?? []).map((o) => o.trim()).filter(Boolean) : undefined }));
        try { await kaydet({ ...a, sorular: temiz, bitis: a.bitis ? new Date(a.bitis + "T23:59:59").toISOString() : null }); kapat(); }
        catch (h) { setHata((h as Error).message); } finally { setBekle(false); }
      }}>
        {cevapVar && <div className="uyari">Bu ankete cevap gelmiş. Soruları değiştirirsen eski cevaplar yeni sorularla eşleşmeyebilir.</div>}
        <label>Başlık<input value={a.baslik ?? ""} onChange={(e) => setA({ ...a, baslik: e.target.value })} placeholder="ör. Hangi fal türlerini seviyorsun?" /></label>
        <label>Kısa açıklama (isteğe bağlı)<input value={a.aciklama ?? ""} onChange={(e) => setA({ ...a, aciklama: e.target.value })} /></label>
        <div className="satir" style={{ margin: 0 }}>
          <label style={{ flex: 1 }}>Ödül (Altın)<input type="number" min={0} max={1000} value={a.altin ?? 15} onChange={(e) => setA({ ...a, altin: Number(e.target.value) })} /></label>
          <label style={{ flex: 1 }}>Son gün (boş = süresiz)<input type="date" value={a.bitis ?? ""} onChange={(e) => setA({ ...a, bitis: e.target.value || null })} /></label>
        </div>
        <label className="satir" style={{ margin: 0 }}><input type="checkbox" checked={!!a.aktif} onChange={(e) => setA({ ...a, aktif: e.target.checked })} /> Uygulamada yayınla</label>
        <h3 style={{ margin: "8px 0 0" }}>Sorular</h3>
        {sorular.map((q, i) => (
          <div key={q.id} className="kart">
            <div className="satir" style={{ margin: 0 }}>
              <b>{i + 1}.</b>
              <input style={{ flex: 1 }} value={q.metin} onChange={(e) => soruDegis(i, { metin: e.target.value })} placeholder="Soru" />
              <select value={q.tur} onChange={(e) => soruDegis(i, { tur: e.target.value as Soru["tur"], secenekler: q.secenekler ?? ["", ""] })}>
                {Object.entries(TUR_SORU).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
              </select>
              <button type="button" className="dugme ince tehlike" onClick={() => setA({ ...a, sorular: sorular.filter((_, j) => j !== i) })}>✕</button>
            </div>
            {(q.tur === "tek" || q.tur === "coklu") && (
              <div className="dikey" style={{ marginTop: 8 }}>
                {(q.secenekler ?? []).map((o, k) => (
                  <div key={k} className="satir" style={{ margin: 0 }}>
                    <input style={{ flex: 1 }} value={o} placeholder={`Seçenek ${k + 1}`} onChange={(e) => soruDegis(i, { secenekler: (q.secenekler ?? []).map((x, m) => (m === k ? e.target.value : x)) })} />
                    <button type="button" className="dugme ince" onClick={() => soruDegis(i, { secenekler: (q.secenekler ?? []).filter((_, m) => m !== k) })}>−</button>
                  </div>
                ))}
                <button type="button" className="dugme ince" onClick={() => soruDegis(i, { secenekler: [...(q.secenekler ?? []), ""] })}>＋ Seçenek</button>
              </div>
            )}
            <label className="satir soluk kucuk" style={{ margin: "8px 0 0" }}><input type="checkbox" checked={q.zorunlu !== false} onChange={(e) => soruDegis(i, { zorunlu: e.target.checked })} /> Zorunlu</label>
          </div>
        ))}
        <button type="button" className="dugme ince" onClick={() => setA({ ...a, sorular: [...sorular, { id: yeniId(), metin: "", tur: "tek", secenekler: ["", ""] }] })}>＋ Soru ekle</button>
        {hata && <span className="kirmizi">{hata}</span>}
        <div className="satir sag">
          <button type="button" className="dugme ince" onClick={kapat}>Vazgeç</button>
          <button className="dugme" disabled={bekle || !gecerli}>Kaydet</button>
        </div>
      </form>
    </Modal>
  );
}

function AnketSonuc({ anket, kapat }: { anket: Anket; kapat: () => void }) {
  const { veri, hata } = useVeri(async () => {
    const { data, error } = await supabase.from("anket_cevaplari").select("cevaplar").eq("anket_id", anket.id).limit(5000);
    if (error) throw error;
    return (data ?? []).map((r) => r.cevaplar as Record<string, unknown>);
  }, [anket.id]);
  return (
    <Modal genis baslik={`Sonuçlar · ${anket.baslik}`} kapat={kapat}>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && !hata && <Yukleniyor />}
      {veri && <p className="soluk">{sayi(veri.length)} kişi cevapladı.</p>}
      {veri && anket.sorular.map((q, i) => {
        const cevaplar = veri.map((c) => c[q.id]).filter((c) => c !== undefined && c !== null);
        let govde;
        if (q.tur === "metin") {
          govde = <div className="liste">{cevaplar.slice(0, 200).map((c, k) => <div key={k} className="liste-satir">{String(c)}</div>)}</div>;
        } else {
          const secenekler = q.tur === "puan" ? ["1", "2", "3", "4", "5"] : q.secenekler ?? [];
          const say = (o: string) => cevaplar.filter((c) => (Array.isArray(c) ? c.map(String).includes(o) : String(c) === o)).length;
          govde = secenekler.map((o) => {
            const n = say(o), y = cevaplar.length ? Math.round((100 * n) / cevaplar.length) : 0;
            return (
              <div key={o} style={{ marginTop: 6 }}>
                <div className="satir" style={{ justifyContent: "space-between", margin: 0 }}><span>{q.tur === "puan" ? `${o} ★` : o}</span><span className="soluk">{n} · %{y}</span></div>
                <div className="ilerleme ince"><div style={{ width: `${y}%` }} /></div>
              </div>
            );
          });
        }
        return <div key={q.id} className="kart"><b>{i + 1}. {q.metin}</b><div className="soluk kucuk">{TUR_SORU[q.tur]} · {cevaplar.length} cevap</div>{govde}</div>;
      })}
    </Modal>
  );
}

function DegerlendirmeSekme() {
  const { tam } = usePanel();
  const [puan, setPuan] = useState<"" | "1" | "2" | "3" | "4" | "5">("");
  const { veri, hata, yenile } = useVeri(async () => {
    let q = supabase.from("degerlendirmeler").select("id, user_id, tur, puan, yorum, durum, odul, olusturuldu, profiller(ad)").order("olusturuldu", { ascending: false }).limit(200);
    if (puan) q = q.eq("puan", Number(puan));
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as unknown as Degerlendirme[];
  }, [puan]);
  const gizle = async (d: Degerlendirme) => {
    const geriAl = d.odul > 0 && confirm(`Verilen ${d.odul} Altın da geri alınsın mı? (Tamam = geri al, İptal = sadece gizle)`);
    await rpc("yonetim_degerlendirme_gizle", { p_id: d.id, p_geri_al: geriAl });
    yenile();
  };
  return (
    <>
      <p className="soluk">Kullanıcılar yalnızca kendi baktırdıkları falı değerlendirebilir. Ödül puandan bağımsızdır; düşük puanlı yorumları gizlemek için değil, yalnızca spam ya da uygunsuz içerik için "Gizle"yi kullan.</p>
      <div className="satir"><Sekmeler deger={puan} degis={setPuan} secenekler={[["", "Hepsi"], ["1", "1★"], ["2", "2★"], ["3", "3★"], ["4", "4★"], ["5", "5★"]]} /></div>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && !hata && <Yukleniyor />}
      {veri && veri.length === 0 && <Bos>Henüz değerlendirme yok.</Bos>}
      <div className="liste">
        {veri?.map((d) => (
          <div key={d.id} className="kart" style={{ opacity: d.durum === "gizli" ? 0.55 : 1 }}>
            <div className="satir" style={{ justifyContent: "space-between", margin: 0 }}>
              <span><span className="altin">{"★".repeat(d.puan)}</span><span className="soluk">{"★".repeat(5 - d.puan)}</span> · {TUR_AD[d.tur] ?? d.tur}</span>
              <span className="soluk kucuk">{tarih(d.olusturuldu)}</span>
            </div>
            <p style={{ margin: "8px 0" }}>{d.yorum}</p>
            <div className="satir" style={{ margin: 0, justifyContent: "space-between" }}>
              <a className="soluk kucuk" href={`#kullanici/${d.user_id}`} onClick={(e) => { e.preventDefault(); git(`kullanici/${d.user_id}`); }}>{d.profiller?.ad ?? "İsimsiz"} · {d.odul} Altın</a>
              {d.durum === "gizli" ? <span className="chip soluk">Gizlendi</span> : tam && <button className="dugme ince tehlike" onClick={() => gizle(d)}>Gizle</button>}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
