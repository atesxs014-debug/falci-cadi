import { useState } from "react";
import { Bos, HataKutu, Kopyala, Modal, Sekmeler, usePanel, useVeri, Yukleniyor } from "../ortak";
import { git, rpc, supabase, tarih, tl } from "../supabase";

type Urun = { id: number; ad: string; aciklama: string | null; fiyat: number; gorsel: string | null; stok: number | null; aktif: boolean; sira: number; olusturuldu: string;
  /** 20261223000000_cadi_magazasi ile gelir */ kategori?: string | null; eski_fiyat?: number | null; gorseller?: string[] | null };
type Siparis = { id: string; siparis_no: string; user_id: string | null; tutar: number; liste_fiyati: number | null; altin_indirim: number; oneri_indirim?: number; sadakat_indirim?: number; oneren_id?: string | null; durum: string;
  odendi: string | null; olusturuldu: string; kargo_durum: string | null; kargo_firma: string | null; kargo_takip: string | null;
  teslimat: Record<string, unknown> | null; mistik_urunler: { ad: string } | null; profiller: { ad: string | null } | null };
type SadakatAyar = { acik: boolean; adet1: number; yuzde1: number; adet2: number; yuzde2: number };
type OneriAyar = { acik: boolean; adet: number; yuzde: number };
type OneriVeri = { ayar: OneriAyar | null; satis: number; indirim: number;
  kisiler: { id: string; ad: string | null; davet_kodu: string; satis: number; iade: number; kullanilan: number; hak: number }[] };
type MistikAyar = { altin_max_yuzde: number; acik: boolean };

const KARGO: [string, string][] = [["hazirlaniyor", "Hazırlanıyor"], ["kargoda", "Kargoda"], ["teslim", "Teslim edildi"], ["iade", "İade"]];
const KARGO_AD = Object.fromEntries(KARGO);
const KARGO_RENK: Record<string, string> = { hazirlaniyor: "sari", kargoda: "mor", teslim: "yesil", iade: "soluk" };

/** Shopier'den gelen alıcı/teslimat nesnesini okunur satırlara çevirir. */
function duzYaz(v: unknown, on = ""): [string, string][] {
  if (v === null || v === undefined || v === "") return [];
  if (typeof v !== "object") return [[on, String(v)]];
  return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) => duzYaz(x, on ? `${on} › ${k}` : k));
}

export function Mistik({ sekmeIlk }: { sekmeIlk?: string }) {
  const [sekme, setSekme] = useState<"siparis" | "urun" | "oneri">(sekmeIlk === "urun" || sekmeIlk === "oneri" ? sekmeIlk : "siparis");
  return (
    <>
      <div className="baslik-satir"><h1>Cadı Mağazası</h1>
        <Sekmeler deger={sekme} degis={(s) => { setSekme(s); history.replaceState(null, "", `#mistik/${s}`); }} secenekler={[["siparis", "Siparişler"], ["urun", "Ürünler ve Ayar"], ["oneri", "Öneri Satışları"]]} />
      </div>
      {sekme === "siparis" ? <Siparisler /> : sekme === "urun" ? <Urunler /> : <Oneri />}
    </>
  );
}

function Siparisler() {
  const { tam } = usePanel();
  const [kargo, setKargo] = useState("hazirlaniyor");
  const [ac, setAc] = useState<Siparis | null>(null);
  const { veri, hata, yenile } = useVeri(async () => {
    let q = supabase.from("odemeler").select("*, mistik_urunler(ad), profiller(ad)").not("mistik_urun_id", "is", null)
      .eq("durum", "odendi").order("odendi", { ascending: false }).limit(300);
    if (kargo) q = q.eq("kargo_durum", kargo);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as Siparis[];
  }, [kargo]);

  return (
    <>
      <p className="soluk">Ödemesi alınmış ürün siparişleri. Alıcının adresi Shopier ödeme sayfasında alınır; burada görünmüyorsa aynı siparişi Shopier panelinde bul. Kargoya verince takip numarasını gir, kullanıcı uygulamada görür.</p>
      <Sekmeler deger={kargo} degis={setKargo} secenekler={[...KARGO, ["", "Hepsi"]]} />
      <div style={{ height: 12 }} />
      {hata && <HataKutu mesaj={hata} />}
      {!veri && !hata && <Yukleniyor />}
      {veri && veri.length === 0 && <Bos>Bu durumda sipariş yok.</Bos>}
      {veri && veri.length > 0 && (
        <div className="tablo-kap">
          <table className="tablo">
            <thead><tr><th>Sipariş</th><th>Ürün</th><th className="sag">Kartla</th><th className="sag">Altın</th><th>Kargo</th><th>Kullanıcı</th><th>Tarih</th><th /></tr></thead>
            <tbody>{veri.map((o) => (
              <tr key={o.id}>
                <td data-e="Sipariş"><Kopyala metin={o.siparis_no}><code>{o.siparis_no}</code></Kopyala></td>
                <td data-e="Ürün">{o.mistik_urunler?.ad ?? "silinmiş ürün"}</td>
                <td data-e="Kartla" className="sag"><b>{tl(o.tutar)}</b></td>
                <td data-e="Altın" className="sag">{o.altin_indirim ? <span className="altin">{o.altin_indirim}</span> : <span className="soluk">—</span>}</td>
                <td data-e="Kargo"><span className={`chip ${KARGO_RENK[o.kargo_durum ?? "hazirlaniyor"]}`}>{KARGO_AD[o.kargo_durum ?? "hazirlaniyor"]}</span>
                  {o.kargo_takip && <div className="kucuk soluk">{o.kargo_firma} {o.kargo_takip}</div>}</td>
                <td data-e="Kullanıcı">{o.user_id ? <a onClick={() => git(`kullanici/${o.user_id}`)}>{o.profiller?.ad ?? "İsimsiz"}</a> : <span className="soluk">silinmiş hesap</span>}</td>
                <td data-e="Tarih" className="soluk">{tarih(o.odendi ?? o.olusturuldu)}</td>
                <td><button className="dugme ince" onClick={() => setAc(o)}>{tam ? "Aç / Kargola" : "Aç"}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {ac && <SiparisPenceresi o={ac} tam={tam} kapat={() => setAc(null)} kaydedildi={() => { setAc(null); yenile(); }} />}
    </>
  );
}

function SiparisPenceresi({ o, tam, kapat, kaydedildi }: { o: Siparis; tam: boolean; kapat: () => void; kaydedildi: () => void }) {
  const [durum, setDurum] = useState(o.kargo_durum ?? "hazirlaniyor");
  const [firma, setFirma] = useState(o.kargo_firma ?? "");
  const [takip, setTakip] = useState(o.kargo_takip ?? "");
  const [hata, setHata] = useState(""); const [bekle, setBekle] = useState(false);
  const bilgi = duzYaz(o.teslimat);
  return (
    <Modal baslik={`Sipariş ${o.siparis_no}`} kapat={kapat} genis>
      <div className="dikey">
        <div><b>{o.mistik_urunler?.ad}</b> · liste {tl(o.liste_fiyati ?? o.tutar)} · kartla {tl(o.tutar)}{o.altin_indirim ? ` · ${o.altin_indirim} Altın indirim` : ""}{Number(o.oneri_indirim) ? ` · ${tl(o.oneri_indirim)} öneri indirimi` : ""}{Number(o.sadakat_indirim) ? ` · ${tl(o.sadakat_indirim)} müşteri indirimi` : ""}
          {o.oneren_id && <> · <a onClick={() => git(`kullanici/${o.oneren_id}`)}>öneren kişi</a></>}</div>
        <div className="kart" style={{ margin: 0 }}>
          <div className="soluk kucuk" style={{ marginBottom: 6 }}>Alıcı ve teslimat (Shopier'den)</div>
          {bilgi.length === 0 ? <span className="soluk">Bilgi gelmedi. Adresi Shopier panelinde bu siparişin ödemesinden bak.</span>
            : bilgi.map(([k, v]) => <div key={k} className="kucuk"><span className="soluk">{k}:</span> {v}</div>)}
        </div>
        {tam && (
          <form className="dikey" onSubmit={async (e) => {
            e.preventDefault(); setBekle(true); setHata("");
            try { await rpc("yonetim_siparis_kargo", { p_siparis: o.siparis_no, p_durum: durum, p_firma: firma, p_takip: takip }); kaydedildi(); }
            catch (h) { setHata((h as Error).message); } finally { setBekle(false); }
          }}>
            <Sekmeler deger={durum} degis={setDurum} secenekler={KARGO} />
            <label>Kargo firması<input value={firma} onChange={(e) => setFirma(e.target.value)} placeholder="ör. Yurtiçi Kargo" /></label>
            <label>Takip numarası<input value={takip} onChange={(e) => setTakip(e.target.value)} /></label>
            {durum === "iade" && <div className="uyari sari">İade parasını Shopier panelinden geri ödemeyi unutma. Kullanılan Altın kendiliğinden geri yüklenmez; istersen Kullanıcılar sayfasından Altın ekle. Ürün öneriyle satıldıysa önerenin satışından düşer.</div>}
            {hata && <span className="kirmizi">{hata}</span>}
            <div className="satir sag"><button type="button" className="dugme ince" onClick={kapat}>Vazgeç</button><button className="dugme" disabled={bekle}>Kaydet</button></div>
          </form>
        )}
      </div>
    </Modal>
  );
}

/** Alana indirim: müşterinin kendi aldığı ürün sayısına göre iki kademe. */
function Sadakat() {
  const { tam } = usePanel();
  const [form, setForm] = useState<SadakatAyar | null>(null);
  const [kayitHata, setKayitHata] = useState("");
  const { veri, hata, yenile } = useVeri(async () => {
    const { data, error } = await supabase.from("ayarlar").select("deger").eq("anahtar", "sadakat").maybeSingle();
    if (error) throw error;
    return { acik: false, adet1: 5, yuzde1: 10, adet2: 10, yuzde2: 20, ...(data?.deger ?? {}) } as SadakatAyar;
  }, []);
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return null;
  const f = form ?? veri;
  const tam1 = (n: number, a: number, b: number) => Number.isInteger(n) && n >= a && n <= b;
  const gecerli = tam1(f.adet1, 1, 999) && tam1(f.adet2, 2, 1000) && f.adet1 < f.adet2 && tam1(f.yuzde1, 1, 50) && tam1(f.yuzde2, 1, 50);
  const kaydet = async (a: SadakatAyar) => {
    setKayitHata("");
    const { error } = await supabase.from("ayarlar").upsert({ anahtar: "sadakat", deger: a, guncellendi: new Date().toISOString() });
    if (error) setKayitHata(error.message); else { setForm(null); yenile(); }
  };
  const kutu = (alan: "adet1" | "yuzde1" | "adet2" | "yuzde2") => (
    <input type="number" aria-label={alan} min={1} value={f[alan] || ""} style={{ width: 70 }} onChange={(e) => setForm({ ...f, [alan]: Number(e.target.value) })} />);
  return (
    <div className="kart dikey">
      <div><b>Alana indirim {veri.acik ? <span className="chip yesil">Açık</span> : <span className="chip soluk">Kapalı</span>}</b>
        <div className="soluk kucuk">{veri.adet1} ürün alan müşteri sonraki bir üründe %{veri.yuzde1}, {veri.adet2} ürün alan sonraki bir üründe %{veri.yuzde2} indirim kazanır; {veri.adet2} üründen sonra sayım baştan başlar. Altın indirimi ayrıca eklenir.</div></div>
      {tam && (
        <div className="satir" style={{ margin: 0 }}>
          <span className="satir-ic">{kutu("adet1")} ürüne %{kutu("yuzde1")}</span>
          <span className="satir-ic">{kutu("adet2")} ürüne %{kutu("yuzde2")}</span>
          {form ? <button className="dugme" disabled={!gecerli} onClick={() => kaydet(f)}>Kaydet</button>
            : <button className="dugme ince" onClick={() => kaydet({ ...veri, acik: !veri.acik })}>{veri.acik ? "Kapat" : "Aç"}</button>}
        </div>
      )}
      {form && <span className="soluk kucuk">{gecerli ? "Ürün sayısını değiştirirsen müşterilerin kazandığı haklar yeniden hesaplanır." : "İkinci ürün sayısı birinciden büyük, indirimler 1 ile 50 arasında olmalı."}</span>}
      {kayitHata && <span className="kirmizi">{kayitHata}</span>}
    </div>
  );
}

/** Öneri indirimi: kişinin kendi koduyla satılan her N üründe bir kez %Y indirim. Tek kademeli; üye getirmeye ödül yok. */
function Oneri() {
  const { tam } = usePanel();
  const { veri, hata, yenile } = useVeri(() => rpc<OneriVeri>("yonetim_oneri"), []);
  const [form, setForm] = useState<OneriAyar | null>(null);
  const [kayitHata, setKayitHata] = useState(""); const [bekle, setBekle] = useState(false);
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  const ayar: OneriAyar = { acik: false, adet: 10, yuzde: 10, ...(veri.ayar ?? {}) };
  const f = form ?? ayar;
  const gecerli = Number.isInteger(f.adet) && f.adet >= 1 && f.adet <= 1000 && Number.isInteger(f.yuzde) && f.yuzde >= 1 && f.yuzde <= 50;
  const kaydet = async (a: OneriAyar) => {
    setBekle(true); setKayitHata("");
    try { await rpc("yonetim_oneri_ayar", { p_acik: a.acik, p_adet: a.adet, p_yuzde: a.yuzde }); setForm(null); yenile(); }
    catch (h) { setKayitHata((h as Error).message); } finally { setBekle(false); }
  };
  return (
    <>
      <div className="kart dikey">
        <div><b>Öneri indirimi {ayar.acik ? <span className="chip yesil">Açık</span> : <span className="chip soluk">Kapalı</span>}</b>
          <div className="soluk kucuk">Kullanıcının koduyla satılan her {ayar.adet} üründe, kullanıcı bir ürünü %{ayar.yuzde} indirimli alır. Para ödenmez, üye getirmeye ödül verilmez, iade edilen ürün sayılmaz.</div></div>
        {!ayar.acik && <div className="uyari sari">Açmadan önce Ticaret Bakanlığı'na ya da bir avukata sor: satış karşılığı ödül veren sistemler “doğrudan satış” sayılırsa yetki belgesi ve sermaye şirketi gerekir (6502 m.47/A).</div>}
        {tam && (
          <div className="satir" style={{ margin: 0 }}>
            <label className="satir-ic">Her<input type="number" min={1} max={1000} value={f.adet || ""} style={{ width: 80 }} onChange={(e) => setForm({ ...f, adet: Number(e.target.value) })} />satışta</label>
            <label className="satir-ic">%<input type="number" min={1} max={50} value={f.yuzde || ""} style={{ width: 70 }} onChange={(e) => setForm({ ...f, yuzde: Number(e.target.value) })} />indirim</label>
            {form && <button className="dugme" disabled={bekle || !gecerli} onClick={() => kaydet(f)}>Kaydet</button>}
            {!form && <button className="dugme ince" disabled={bekle} onClick={() => kaydet({ ...ayar, acik: !ayar.acik })}>{ayar.acik ? "Kapat" : "Aç"}</button>}
          </div>
        )}
        {form && <span className="soluk kucuk">{gecerli ? "Satış sayısını değiştirirsen herkesin kazandığı hak yeni sayıya göre yeniden hesaplanır." : "Satış 1 ile 1000, indirim 1 ile 50 arasında olmalı."}</span>}
        {kayitHata && <span className="kirmizi">{kayitHata}</span>}
      </div>
      <p className="soluk">Öneriyle satılan ürün: <b>{veri.satis}</b> · verilen öneri indirimi: <b>{tl(veri.indirim)}</b></p>
      {veri.kisiler.length === 0 ? <Bos>Henüz öneri koduyla satış yok.</Bos> : (
        <div className="tablo-kap"><table className="tablo">
          <thead><tr><th>Kullanıcı</th><th>Kod</th><th className="sag">Satış</th><th className="sag">İade</th><th className="sag">Kullanılan indirim</th><th className="sag">Kalan hak</th></tr></thead>
          <tbody>{veri.kisiler.map((k) => (
            <tr key={k.id}>
              <td data-e="Kullanıcı"><a onClick={() => git(`kullanici/${k.id}`)}>{k.ad ?? "İsimsiz"}</a></td>
              <td data-e="Kod"><code>{k.davet_kodu}</code></td>
              <td data-e="Satış" className="sag"><b>{k.satis}</b></td><td data-e="İade" className="sag">{k.iade}</td>
              <td data-e="Kullanılan indirim" className="sag">{k.kullanilan}</td><td data-e="Kalan hak" className="sag altin">{k.hak}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

function Urunler() {
  const { tam } = usePanel();
  const [duzenle, setDuzenle] = useState<Partial<Urun> | null>(null);
  const { veri, hata, yenile } = useVeri(async () => {
    const [u, a] = await Promise.all([
      supabase.from("mistik_urunler").select("*").order("sira").order("id"),
      supabase.from("ayarlar").select("deger").eq("anahtar", "mistik").maybeSingle(),
    ]);
    if (u.error) throw u.error;
    return { urunler: (u.data ?? []) as Urun[], ayar: { altin_max_yuzde: 20, acik: true, ...(a.data?.deger ?? {}) } as MistikAyar };
  }, []);
  const ayarKaydet = async (deger: MistikAyar) => {
    const { error } = await supabase.from("ayarlar").upsert({ anahtar: "mistik", deger, guncellendi: new Date().toISOString() });
    if (error) alert(error.message); else yenile();
  };
  const kaydet = async (u: Partial<Urun>) => {
    const satir: Record<string, unknown> = { ad: u.ad?.trim(), aciklama: u.aciklama?.trim() || null, fiyat: Number(u.fiyat), gorsel: u.gorsel?.trim() || null,
      stok: u.stok === null || u.stok === undefined || (u.stok as unknown) === "" ? null : Number(u.stok), aktif: u.aktif ?? true, sira: Number(u.sira) || 0 };
    // Mağaza alanları: yalnızca doldurulduysa ya da üründe zaten varsa gönderilir (migration kurulmadan da kayıt çalışsın).
    if (u.kategori !== undefined) satir.kategori = u.kategori?.trim() || null;
    if (u.eski_fiyat !== undefined) satir.eski_fiyat = u.eski_fiyat ? Number(u.eski_fiyat) : null;
    if (u.gorseller !== undefined) satir.gorseller = (u.gorseller ?? []).map((g) => g.trim()).filter(Boolean);
    const { error } = u.id ? await supabase.from("mistik_urunler").update(satir).eq("id", u.id) : await supabase.from("mistik_urunler").insert(satir);
    if (error) throw new Error(error.message);
    yenile();
  };

  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  return (
    <>
      <div className="kart">
        <div className="satir" style={{ margin: 0, justifyContent: "space-between" }}>
          <div>
            <b>Satış {veri.ayar.acik ? <span className="chip yesil">Açık</span> : <span className="chip soluk">Kapalı</span>}</b>
            <div className="soluk kucuk">Altınla en fazla fiyatın %{veri.ayar.altin_max_yuzde}'si indirim (1 Altın = 1 ₺). Kargo fiyata dahil. Altın nakde çevrilmez.</div>
          </div>
          {tam && (
            <div className="satir" style={{ margin: 0 }}>
              <label className="satir-ic">En fazla %<input type="number" min={0} max={50} defaultValue={veri.ayar.altin_max_yuzde} style={{ width: 70 }}
                onBlur={(e) => { const y = Math.max(0, Math.min(50, Number(e.target.value) || 0)); if (y !== veri.ayar.altin_max_yuzde) ayarKaydet({ ...veri.ayar, altin_max_yuzde: y }); }} /></label>
              <button className="dugme ince" onClick={() => ayarKaydet({ ...veri.ayar, acik: !veri.ayar.acik })}>{veri.ayar.acik ? "Satışı kapat" : "Satışı aç"}</button>
              <button className="dugme" onClick={() => setDuzenle({ aktif: true, sira: veri.urunler.length })}>＋ Yeni ürün</button>
            </div>
          )}
        </div>
      </div>
      <Sadakat />
      {veri.urunler.length === 0 ? <Bos>Cadı Mağazası'nda henüz ürün yok. “Yeni ürün” ile tütsü, tarot destesi, taş gibi ürünleri ekle.</Bos> : (
        <div className="tablo-kap">
          <table className="tablo">
            <thead><tr><th /><th>Ürün</th><th className="sag">Fiyat</th><th className="sag">En çok Altın</th><th className="sag">Stok</th><th>Durum</th><th /></tr></thead>
            <tbody>{veri.urunler.map((u) => (
              <tr key={u.id}>
                <td>{u.gorsel ? <img src={u.gorsel} alt="" style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 8 }} /> : <span className="soluk">✦</span>}</td>
                <td data-e="Ürün"><b>{u.ad}</b>{u.kategori && <span className="chip soluk" style={{ marginLeft: 6 }}>{u.kategori}</span>}{u.aciklama && <div className="soluk kucuk tek-satir" style={{ maxWidth: 320 }}>{u.aciklama}</div>}</td>
                <td data-e="Fiyat" className="sag">{tl(u.fiyat)}{u.eski_fiyat && Number(u.eski_fiyat) > Number(u.fiyat) && <div className="soluk kucuk" style={{ textDecoration: "line-through" }}>{tl(u.eski_fiyat)}</div>}</td>
                <td data-e="En çok Altın" className="sag altin">{Math.min(Math.floor((u.fiyat * veri.ayar.altin_max_yuzde) / 100), Math.floor(u.fiyat) - 1)}</td>
                <td data-e="Stok" className="sag">{u.stok === null ? <span className="soluk">takipsiz</span> : u.stok === 0 ? <span className="kirmizi">tükendi</span> : u.stok}</td>
                <td data-e="Durum">{u.aktif ? <span className="chip yesil">Satışta</span> : <span className="chip soluk">Gizli</span>}</td>
                <td>{tam && <div className="satir" style={{ margin: 0 }}>
                  <button className="dugme ince" onClick={() => setDuzenle(u)}>Düzenle</button>
                  <button className="dugme ince" onClick={() => kaydet({ ...u, aktif: !u.aktif }).catch((h) => alert(h.message))}>{u.aktif ? "Gizle" : "Yayınla"}</button>
                </div>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {duzenle && <UrunFormu ilk={duzenle} kapat={() => setDuzenle(null)} kaydet={kaydet}
        kategoriler={[...new Set(veri.urunler.map((x) => x.kategori?.trim()).filter((k): k is string => !!k))]} />}
    </>
  );
}

function UrunFormu({ ilk, kapat, kaydet, kategoriler }: { ilk: Partial<Urun>; kapat: () => void; kaydet: (u: Partial<Urun>) => Promise<void>; kategoriler: string[] }) {
  const [u, setU] = useState(ilk); const [hata, setHata] = useState(""); const [bekle, setBekle] = useState(false);
  const d = (alan: keyof Urun, v: unknown) => setU({ ...u, [alan]: v });
  const gorselGecerli = !u.gorsel || /^https:\/\//.test(u.gorsel);
  const ekGorseller = (u.gorseller ?? []).join("\n");
  const ekGecerli = (u.gorseller ?? []).every((g) => !g.trim() || /^https:\/\//.test(g.trim()));
  return (
    <Modal baslik={ilk.id ? "Ürünü düzenle" : "Cadı Mağazası'na yeni ürün"} kapat={kapat}>
      <form className="dikey" onSubmit={async (e) => {
        e.preventDefault(); setBekle(true); setHata("");
        try { await kaydet(u); kapat(); } catch (h) { setHata((h as Error).message); } finally { setBekle(false); }
      }}>
        <label>Ürün adı<input value={u.ad ?? ""} onChange={(e) => d("ad", e.target.value)} placeholder="ör. Adaçayı tütsüsü" /></label>
        <label>Açıklama<textarea rows={4} value={u.aciklama ?? ""} onChange={(e) => d("aciklama", e.target.value)} placeholder="İçerik, boyut, ne işe yarar…" /></label>
        <label>Fiyat (₺, kargo dahil)<input type="number" min={1} step="0.01" value={u.fiyat ?? ""} onChange={(e) => d("fiyat", e.target.value)} /></label>
        <label>Kategori (uygulamada filtre olarak görünür)<input list="kategoriler" value={u.kategori ?? ""} onChange={(e) => d("kategori", e.target.value)} placeholder="ör. Tütsü, Tarot, Taş, Mum" maxLength={40} /></label>
        <datalist id="kategoriler">{kategoriler.map((k) => <option key={k} value={k} />)}</datalist>
        <label className="satir-ic"><input type="checkbox" checked={!!u.eski_fiyat} onChange={(e) => d("eski_fiyat", e.target.checked ? 1 : null)} /> İndirimli göster (üstü çizili önceki fiyat + indirim rozeti)</label>
        {!!u.eski_fiyat && <span className="soluk kucuk">Yasa gereği (Fiyat Etiketi Yönetmeliği m.11) önceki fiyat, indirimden önceki 30 günde uygulanan <b>en düşük</b> fiyattır; sistem bunu fiyat geçmişinden kendisi yazar. Son 30 günde bundan yüksek bir fiyatla satılmadıysa indirim gösterilmez. Yeni eklenen üründe indirim gösterilemez: önce normal fiyatla sat, sonra fiyatı düşür.</span>}
        <label>Ana görsel adresi (https://…)<input value={u.gorsel ?? ""} onChange={(e) => d("gorsel", e.target.value)} placeholder="https://…/urun.jpg" /></label>
        {!gorselGecerli && <span className="kirmizi kucuk">Görsel adresi https:// ile başlamalı.</span>}
        {u.gorsel && gorselGecerli && <img src={u.gorsel} alt="" style={{ width: 120, height: 120, objectFit: "cover", borderRadius: 12 }} />}
        <label>Ek görseller (her satıra bir https:// adresi, uygulamada kaydırılarak görünür)<textarea rows={3} value={ekGorseller} onChange={(e) => d("gorseller", e.target.value.split("\n"))} placeholder={"https://…/urun-2.jpg\nhttps://…/urun-3.jpg"} /></label>
        {!ekGecerli && <span className="kirmizi kucuk">Her ek görsel https:// ile başlamalı.</span>}
        <label>Stok (boş = takip etme · gerçek adedi yaz: 5 ve altı uygulamada "son N adet" diye görünür, sahte azlık yasaktır)<input type="number" min={0} value={u.stok ?? ""} onChange={(e) => d("stok", e.target.value === "" ? null : Number(e.target.value))} /></label>
        <label>Sıra (küçük olan önce görünür)<input type="number" value={u.sira ?? 0} onChange={(e) => d("sira", Number(e.target.value))} /></label>
        <label className="satir-ic"><input type="checkbox" checked={u.aktif ?? true} onChange={(e) => d("aktif", e.target.checked)} /> Uygulamada satışta</label>
        {hata && <span className="kirmizi">{hata}</span>}
        <div className="satir sag">
          <button type="button" className="dugme ince" onClick={kapat}>Vazgeç</button>
          <button className="dugme" disabled={bekle || !u.ad || (u.ad?.trim().length ?? 0) < 2 || !(Number(u.fiyat) >= 1) || !gorselGecerli || !ekGecerli}>Kaydet</button>
        </div>
      </form>
    </Modal>
  );
}
