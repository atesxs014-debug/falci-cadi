import { useEffect, useState } from "react";
import { supabase, tarih, tl, TUR_AD } from "./supabase";

type Ozet = {
  bugun_ciro: number; bugun_fal: number; bugun_reklam: number; aktif_sirdas: number; toplam_kullanici: number;
  davetle_gelen_hafta: number; cikti_orani: number | null; gunluk_ciro: { gun: string; tutar: number }[];
  tur_dagilimi: Record<string, number> | null;
};

const Kart = ({ etiket, deger }: { etiket: string; deger: React.ReactNode }) => (
  <div className="kart"><div className="etiket">{etiket}</div><div className="deger">{deger}</div></div>
);

export function GenelBakis() {
  const [gun, setGun] = useState(14);
  const [o, setO] = useState<Ozet | null>(null);
  const [hata, setHata] = useState("");
  useEffect(() => {
    supabase.rpc("yonetim_ozet", { gun }).then(({ data, error }) => (error ? setHata(error.message) : setO(data as Ozet)));
  }, [gun]);
  if (hata) return <p className="kirmizi">{hata}</p>;
  if (!o) return <p className="soluk">Yükleniyor…</p>;
  const enCok = Math.max(1, ...o.gunluk_ciro.map((g) => Number(g.tutar)));
  const turlar = Object.entries(o.tur_dagilimi ?? {}).sort((a, b) => b[1] - a[1]);
  const turToplam = turlar.reduce((t, [, n]) => t + n, 0) || 1;
  return (
    <>
      <h1>Genel Bakış</h1>
      <div className="kartlar">
        <Kart etiket="Bugünkü ciro" deger={<span className="altin">{tl(o.bugun_ciro)}</span>} />
        <Kart etiket="Bugün bakılan fal" deger={o.bugun_fal} />
        <Kart etiket="Bugün izlenen reklam" deger={o.bugun_reklam} />
        <Kart etiket="Aktif Sırdaş üyesi" deger={o.aktif_sirdas} />
        <Kart etiket="Toplam kullanıcı" deger={o.toplam_kullanici} />
        <Kart etiket="Davetle gelen (7 gün)" deger={o.davetle_gelen_hafta} />
        <Kart etiket="“Çıktı” diyenler" deger={o.cikti_orani == null ? "—" : `%${o.cikti_orani}`} />
      </div>
      <div className="satir"><h2 style={{ margin: 0 }}>Günlük ciro</h2>
        <select value={gun} onChange={(e) => setGun(Number(e.target.value))}>
          {[7, 14, 30].map((g) => <option key={g} value={g}>Son {g} gün</option>)}
        </select>
      </div>
      <div className="kart" style={{ paddingBottom: 30 }}>
        <div className="cubuklar">
          {o.gunluk_ciro.map((g) => (
            <div key={g.gun} title={`${g.gun}: ${tl(g.tutar)}`} style={{ height: `${(100 * Number(g.tutar)) / enCok}%` }}>
              <span>{new Date(g.gun).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" })}</span>
            </div>
          ))}
        </div>
      </div>
      <h2 style={{ marginTop: 24 }}>Fal türleri (son {gun} gün)</h2>
      <div className="kart">
        {turlar.length === 0 && <span className="soluk">Henüz fal yok</span>}
        {turlar.map(([t, n]) => (
          <div key={t} className="satir" style={{ marginBottom: 8 }}>
            <span style={{ width: 100 }}>{TUR_AD[t] ?? t}</span>
            <div style={{ flex: 1, background: "#120824", borderRadius: 6, height: 10 }}>
              <div style={{ width: `${(100 * n) / turToplam}%`, background: "var(--altin)", height: 10, borderRadius: 6 }} />
            </div>
            <span className="soluk" style={{ width: 50, textAlign: "right" }}>{n}</span>
          </div>
        ))}
      </div>
    </>
  );
}

type Profil = { id: string; ad: string | null; davet_kodu: string; fal_hakki: number; sirdas_bitis: string | null; seri_gun: number; olusturuldu: string; gunes_burcu: string | null };

export function Kullanicilar() {
  const [ara, setAra] = useState("");
  const [liste, setListe] = useState<Profil[]>([]);
  const getir = async () => {
    let q = supabase.from("profiller").select("id, ad, davet_kodu, fal_hakki, sirdas_bitis, seri_gun, olusturuldu, gunes_burcu")
      .order("olusturuldu", { ascending: false }).limit(100);
    const a = ara.trim();
    if (a) q = /^[0-9a-f-]{36}$/i.test(a) ? q.eq("id", a) : q.or(`ad.ilike.%${a.replace(/[%,()]/g, "")}%,davet_kodu.ilike.%${a.replace(/[%,()]/g, "")}%`);
    const { data } = await q; setListe((data as Profil[]) ?? []);
  };
  useEffect(() => { getir(); }, []);
  const hakEkle = async (p: Profil) => {
    const adet = Number(prompt(`${p.ad ?? p.davet_kodu} için kaç fal hakkı eklensin? (eksi sayı düşer)`, "1"));
    if (!adet) return;
    const { data, error } = await supabase.rpc("yonetici_hak_ekle", { uid: p.id, adet });
    if (error || data == null) return alert("Eklenemedi");
    getir();
  };
  return (
    <>
      <h1>Kullanıcılar</h1>
      <form className="satir" onSubmit={(e) => { e.preventDefault(); getir(); }}>
        <input placeholder="Ad, davet kodu veya kullanıcı id" value={ara} onChange={(e) => setAra(e.target.value)} style={{ width: 320 }} />
        <button className="dugme">Ara</button>
      </form>
      <table>
        <thead><tr><th>Ad</th><th>Davet kodu</th><th>Burç</th><th>Fal hakkı</th><th>Sırdaş</th><th>Seri</th><th>Kayıt</th><th></th></tr></thead>
        <tbody>
          {liste.map((p) => (
            <tr key={p.id}>
              <td>{p.ad ?? <span className="soluk">—</span>}<div className="soluk" style={{ fontSize: 11 }}>{p.id}</div></td>
              <td>{p.davet_kodu}</td><td>{p.gunes_burcu ?? "—"}</td><td>{p.fal_hakki}</td>
              <td>{p.sirdas_bitis && new Date(p.sirdas_bitis) > new Date() ? <span className="altin">{new Date(p.sirdas_bitis).toLocaleDateString("tr-TR")}’e kadar</span> : "—"}</td>
              <td>{p.seri_gun}</td><td>{tarih(p.olusturuldu)}</td>
              <td><button className="dugme ince" onClick={() => hakEkle(p)}>Hak ekle</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

type Odeme = { id: string; siparis_no: string; user_id: string | null; urun: string; tutar: number; durum: string; shopier_odeme_no: string | null; olusturuldu: string };

export function Satislar() {
  const [durum, setDurum] = useState("odendi");
  const [liste, setListe] = useState<Odeme[]>([]);
  useEffect(() => {
    let q = supabase.from("odemeler").select("*").order("olusturuldu", { ascending: false }).limit(200);
    if (durum) q = q.eq("durum", durum);
    q.then(({ data }) => setListe((data as Odeme[]) ?? []));
  }, [durum]);
  const toplam = liste.filter((o) => o.durum === "odendi").reduce((t, o) => t + Number(o.tutar), 0);
  const renk: Record<string, string> = { odendi: "yesil", basarisiz: "kirmizi", bekliyor: "soluk" };
  return (
    <>
      <h1>Satışlar</h1>
      <div className="satir">
        <select value={durum} onChange={(e) => setDurum(e.target.value)}>
          <option value="odendi">Ödenenler</option><option value="bekliyor">Bekleyenler</option>
          <option value="basarisiz">Başarısız</option><option value="">Hepsi</option>
        </select>
        <span className="soluk">Listelenen ödenmiş toplam: <b className="altin">{tl(toplam)}</b></span>
      </div>
      <table>
        <thead><tr><th>Sipariş</th><th>Ürün</th><th>Tutar</th><th>Durum</th><th>Shopier no</th><th>Kullanıcı</th><th>Tarih</th></tr></thead>
        <tbody>{liste.map((o) => (
          <tr key={o.id}><td>{o.siparis_no}</td><td>{o.urun}</td><td>{tl(o.tutar)}</td>
            <td className={renk[o.durum]}>{o.durum}</td><td>{o.shopier_odeme_no ?? "—"}</td>
            <td className="soluk" style={{ fontSize: 11 }}>{o.user_id ?? "silinmiş hesap"}</td><td>{tarih(o.olusturuldu)}</td></tr>
        ))}</tbody>
      </table>
    </>
  );
}

type Talep = { id: number; user_id: string; konu: string; mesaj: string; siparis_no: string | null; durum: string; yanit: string | null; olusturuldu: string };

export function Destek() {
  const [durum, setDurum] = useState("acik");
  const [liste, setListe] = useState<Talep[]>([]);
  const [yanitlar, setYanitlar] = useState<Record<number, string>>({});
  const getir = () => {
    let q = supabase.from("destek_talepleri").select("*").order("olusturuldu", { ascending: false }).limit(100);
    if (durum) q = q.eq("durum", durum);
    q.then(({ data }) => setListe((data as Talep[]) ?? []));
  };
  useEffect(getir, [durum]);
  const guncelle = async (t: Talep, yeni: Partial<Talep>) => {
    const { error } = await supabase.from("destek_talepleri").update(yeni).eq("id", t.id);
    if (error) alert(error.message); else getir();
  };
  return (
    <>
      <h1>Destek</h1>
      <div className="satir">
        <select value={durum} onChange={(e) => setDurum(e.target.value)}>
          <option value="acik">Açık</option><option value="yanitlandi">Yanıtlandı</option><option value="kapandi">Kapandı</option><option value="">Hepsi</option>
        </select>
      </div>
      {liste.length === 0 && <p className="soluk">Talep yok.</p>}
      {liste.map((t) => (
        <div key={t.id} className="kart" style={{ marginBottom: 12 }}>
          <div className="satir" style={{ justifyContent: "space-between", marginBottom: 6 }}>
            <b>#{t.id} · {t.konu}</b><span className="soluk">{tarih(t.olusturuldu)} · {t.durum}</span>
          </div>
          {t.siparis_no && <div className="altin" style={{ marginBottom: 6 }}>Sipariş: {t.siparis_no}</div>}
          <p style={{ whiteSpace: "pre-wrap", marginTop: 0 }}>{t.mesaj}</p>
          <div className="soluk" style={{ fontSize: 11, marginBottom: 8 }}>Kullanıcı: {t.user_id}</div>
          {t.yanit && <p className="yesil">↪ {t.yanit}</p>}
          <textarea rows={2} placeholder="Yanıt yaz…" value={yanitlar[t.id] ?? ""} onChange={(e) => setYanitlar({ ...yanitlar, [t.id]: e.target.value })} />
          <div className="satir" style={{ marginTop: 8, marginBottom: 0 }}>
            <button className="dugme" disabled={!yanitlar[t.id]?.trim()} onClick={() => guncelle(t, { yanit: yanitlar[t.id].trim(), durum: "yanitlandi" })}>Yanıtla</button>
            {t.durum !== "kapandi" && <button className="dugme ince" onClick={() => guncelle(t, { durum: "kapandi" })}>Kapat</button>}
          </div>
        </div>
      ))}
    </>
  );
}

export function Bildirim() {
  const [baslik, setBaslik] = useState(""); const [metin, setMetin] = useState(""); const [sonuc, setSonuc] = useState("");
  const [bekle, setBekle] = useState(false);
  const gonder = async () => {
    if (!confirm("Bildirim, bildirim izni veren tüm kullanıcılara gidecek. Emin misin?")) return;
    setBekle(true);
    const { data, error } = await supabase.functions.invoke("bildirim-gonder", { body: { baslik, metin } });
    setBekle(false);
    setSonuc(error ? "Gönderilemedi: " + error.message : `${data.gonderilen} kişiye gönderildi.`);
  };
  return (
    <>
      <h1>Bildirim Gönder</h1>
      <div className="kart" style={{ maxWidth: 520, display: "flex", flexDirection: "column", gap: 10 }}>
        <input placeholder="Başlık (ör. Dolunay gecesi!)" value={baslik} onChange={(e) => setBaslik(e.target.value)} />
        <textarea rows={4} placeholder="Metin" value={metin} onChange={(e) => setMetin(e.target.value)} />
        <button className="dugme" disabled={bekle || !baslik.trim() || !metin.trim()} onClick={gonder}>{bekle ? "Gönderiliyor…" : "Herkese Gönder"}</button>
        {sonuc && <span className="altin">{sonuc}</span>}
      </div>
    </>
  );
}

const AYAR_ACIKLAMA: Record<string, string> = {
  urunler: "Satılan paketler. fiyat TL, fal = verilecek fal hakkı, mesaj = verilecek sohbet mesajı, gun = Sırdaş üyelik süresi.",
  reklam: "gereken_reklam: ücretsiz fal için izlenecek reklam sayısı. bekleme_saat: iki reklamlı fal arası süre.",
  sohbet: "gunluk_ucretsiz_mesaj: Sırdaş olmayanların 24 saatteki ücretsiz mesajı (0 = yok). reklam_mesaj: 1 reklamla kazanılan mesaj. gunluk_reklam_siniri: 24 saatte en fazla kaç sohbet reklamı.",
  seri: "odul_gunu: kaç gün üst üste girişte hediye fal verilsin.",
  davet: "odul_fal: davet eden ve davet edilene verilecek fal hakkı.",
  bekleme: "Fincan/el falında yorum gelmeden önceki bekleme süresi (dakika).",
};

export function Ayarlar() {
  const [ayarlar, setAyarlar] = useState<{ anahtar: string; deger: unknown }[]>([]);
  const [metin, setMetin] = useState<Record<string, string>>({});
  const [mesaj, setMesaj] = useState<Record<string, string>>({});
  useEffect(() => {
    supabase.from("ayarlar").select("anahtar, deger").order("anahtar").then(({ data }) => {
      setAyarlar(data ?? []);
      setMetin(Object.fromEntries((data ?? []).map((a) => [a.anahtar, JSON.stringify(a.deger, null, 2)])));
    });
  }, []);
  const kaydet = async (k: string) => {
    let deger: unknown;
    try { deger = JSON.parse(metin[k]); } catch { return setMesaj({ ...mesaj, [k]: "Geçersiz JSON" }); }
    const { error } = await supabase.from("ayarlar").update({ deger, guncellendi: new Date().toISOString() }).eq("anahtar", k);
    setMesaj({ ...mesaj, [k]: error ? error.message : "Kaydedildi ✓" });
  };
  return (
    <>
      <h1>Fiyatlar ve Ayarlar</h1>
      <p className="soluk">Değişiklikler uygulamada hemen geçerli olur. Fiyat değiştirirsen Shopier tarafında ek işlem gerekmez.</p>
      {ayarlar.map((a) => (
        <div key={a.anahtar} className="kart" style={{ marginBottom: 14 }}>
          <b className="altin">{a.anahtar}</b>
          <p className="soluk" style={{ marginTop: 4 }}>{AYAR_ACIKLAMA[a.anahtar]}</p>
          <textarea rows={Math.min(14, (metin[a.anahtar] ?? "").split("\n").length + 1)} style={{ fontFamily: "monospace" }}
            value={metin[a.anahtar] ?? ""} onChange={(e) => setMetin({ ...metin, [a.anahtar]: e.target.value })} />
          <div className="satir" style={{ marginTop: 8, marginBottom: 0 }}>
            <button className="dugme" onClick={() => kaydet(a.anahtar)}>Kaydet</button><span>{mesaj[a.anahtar]}</span>
          </div>
        </div>
      ))}
    </>
  );
}
