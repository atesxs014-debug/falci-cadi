import { useState } from "react";
import { Bos, Durum, HataKutu, IslemPenceresi, Modal, Sayfalama, usePanel, useVeri, Yukleniyor } from "../ortak";
import { git, ODEME_TURU_AD, rpc, supabase, tarih, TUR_AD } from "../supabase";

type Satir = { id: string; user_id: string; ad: string | null; tur: string; durum: string; odeme_turu: string; cikti: boolean | null;
  ozet: string | null; olusturuldu: string; paylasim_goruntulenme: number | null; iade: boolean };

export function Fallar({ durumIlk = "" }: { durumIlk?: string }) {
  const [tur, setTur] = useState(""); const [durum, setDurum] = useState(durumIlk); const [odeme, setOdeme] = useState(""); const [sayfa, setSayfa] = useState(0);
  const [secili, setSecili] = useState<string | null>(null);
  const { veri, hata, yukleniyor, yenile } = useVeri(() => rpc<{ toplam: number; liste: Satir[] }>("yonetim_fallar",
    { p_tur: tur, p_durum: durum, p_odeme: odeme, p_sayfa: sayfa }), [tur, durum, odeme, sayfa]);
  const sifirla = <T,>(f: (v: T) => void) => (v: T) => { setSayfa(0); f(v); };
  return (
    <>
      <div className="baslik-satir"><h1>Fallar</h1>{veri && <span className="soluk">{veri.toplam} fal</span>}</div>
      <div className="satir">
        <select value={tur} onChange={(e) => sifirla(setTur)(e.target.value)}>
          <option value="">Tüm türler</option>{Object.entries(TUR_AD).map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
        <select value={durum} onChange={(e) => sifirla(setDurum)(e.target.value)}>
          <option value="">Tüm durumlar</option><option value="hazir">Hazır</option><option value="hazirlaniyor">Hazırlanıyor</option><option value="hata">Hata</option>
        </select>
        <select value={odeme} onChange={(e) => sifirla(setOdeme)(e.target.value)}>
          <option value="">Tüm ödeme türleri</option>{Object.entries(ODEME_TURU_AD).map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
      </div>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && yukleniyor && <Yukleniyor />}
      {veri && veri.liste.length === 0 && <Bos>Bu filtreye uyan fal yok.</Bos>}
      {veri && veri.liste.length > 0 && (
        <div className="tablo-kap">
          <table className="tablo tiklanir">
            <thead><tr><th>Tür</th><th>Kullanıcı</th><th>Özet</th><th>Ödeme</th><th>Durum</th><th>Tarih</th></tr></thead>
            <tbody>{veri.liste.map((f) => (
              <tr key={f.id} onClick={() => setSecili(f.id)}>
                <td data-e="Tür"><b>{TUR_AD[f.tur] ?? f.tur}</b></td>
                <td data-e="Kullanıcı">{f.ad ?? <span className="soluk">İsimsiz</span>}</td>
                <td data-e="Özet" className="soluk tek-satir" style={{ maxWidth: 320 }}>{f.ozet ?? "—"}</td>
                <td data-e="Ödeme">{ODEME_TURU_AD[f.odeme_turu] ?? f.odeme_turu}</td>
                <td data-e="Durum"><Durum d={f.durum} />{f.iade && <span className="chip mor">İade</span>}
                  {f.cikti === true && <span className="chip yesil">Çıktı</span>}</td>
                <td data-e="Tarih" className="soluk">{tarih(f.olusturuldu)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {veri && <Sayfalama sayfa={sayfa} toplam={veri.toplam} degis={setSayfa} />}
      {secili && <FalDetay id={secili} kapat={() => setSecili(null)} degisti={yenile} />}
    </>
  );
}

type Fal = { id: string; user_id: string; tur: string; girdi: Record<string, unknown>; fotograflar: string[]; durum: string; yorum: string | null;
  ozet: string | null; puanlar: Record<string, number> | null; semboller: string[] | null; ses_yolu: string | null; odeme_turu: string;
  cikti: boolean | null; olusturuldu: string; hazir_olma_zamani: string; paylasim_kodu: string | null; paylasim_goruntulenme: number | null };

const GIRDI_AD: Record<string, string> = { niyet: "Niyet", soru: "Soru", ruya: "Rüya", kartlar: "Kartlar", acilim: "Açılım", partner_ad: "Partner adı",
  partner_dogum: "Partner doğum", el: "El", konu: "Konu", ad: "Ad", anne_adi: "Anne adı", duygu: "Duygu" };

function girdiDeger(v: unknown): string {
  if (v == null) return "—";
  if (Array.isArray(v)) return v.map((x) => (typeof x === "object" && x ? (x as Record<string, unknown>).ad ?? (x as Record<string, unknown>).isim ?? JSON.stringify(x) : String(x))
    + (typeof x === "object" && x && (x as Record<string, unknown>).ters ? " (ters)" : "")).join(", ");
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).map(([k, x]) => `${k}: ${girdiDeger(x)}`).join(" · ");
  return String(v);
}

export function FalDetay({ id, kapat, degisti }: { id: string; kapat: () => void; degisti?: () => void }) {
  const { tam } = usePanel();
  const [iade, setIade] = useState(false);
  const { veri, hata, yenile } = useVeri(async () => {
    const { data, error } = await supabase.from("fallar").select("*").eq("id", id).single();
    if (error) throw error;
    const f = data as Fal;
    const fotolar = f.fotograflar?.length
      ? (await supabase.storage.from("fotograflar").createSignedUrls(f.fotograflar, 3600)).data?.map((x) => x.signedUrl).filter(Boolean) ?? []
      : [];
    const ses = f.ses_yolu ? (await supabase.storage.from("sesler").createSignedUrl(f.ses_yolu, 3600)).data?.signedUrl : null;
    const { data: iadeler } = await supabase.from("yonetici_islemleri").select("id").eq("islem", "iade").eq("detay->>fal", id).limit(1);
    const { data: kisi } = await supabase.from("profiller").select("ad").eq("id", f.user_id).maybeSingle();
    return { f, fotolar: fotolar as string[], ses, iadeEdildi: !!iadeler?.length, ad: kisi?.ad as string | null };
  }, [id]);

  return (
    <Modal genis kapat={kapat} baslik={veri ? `${TUR_AD[veri.f.tur] ?? veri.f.tur} falı` : "Fal"}>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && !hata && <Yukleniyor />}
      {veri && (() => {
        const f = veri.f;
        const girdiler = Object.entries(f.girdi ?? {}).filter(([, v]) => v != null && v !== "");
        return (
          <div className="dikey">
            <div className="satir" style={{ margin: 0 }}>
              <Durum d={f.durum} /><span className="chip soluk">{ODEME_TURU_AD[f.odeme_turu]}</span>
              {f.cikti === true && <span className="chip yesil">Kullanıcı: çıktı</span>}{f.cikti === false && <span className="chip soluk">Kullanıcı: çıkmadı</span>}
              {veri.iadeEdildi && <span className="chip mor">Hak iade edildi</span>}
              {f.paylasim_kodu && <span className="chip soluk">Paylaşıldı · {f.paylasim_goruntulenme ?? 0} görüntülenme</span>}
            </div>
            <div className="soluk">
              <a onClick={() => { kapat(); git(`kullanici/${f.user_id}`); }}>{veri.ad ?? "Kullanıcı"}</a> · {tarih(f.olusturuldu)}
            </div>
            {girdiler.length > 0 && (
              <div className="kart bilgi-izgara">{girdiler.map(([k, v]) => (
                <div key={k} style={k === "ruya" ? { gridColumn: "1 / -1" } : undefined}><span className="soluk">{GIRDI_AD[k] ?? k}</span><div style={{ whiteSpace: "pre-wrap" }}>{girdiDeger(v)}</div></div>
              ))}</div>
            )}
            {veri.fotolar.length > 0 && (
              <div className="fotolar">{veri.fotolar.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" /></a>)}</div>
            )}
            {veri.ses && <audio controls src={veri.ses} style={{ width: "100%" }} />}
            {f.ozet && <div className="uyari altin">“{f.ozet}”</div>}
            {f.puanlar && Object.keys(f.puanlar).length > 0 && (
              <div className="satir" style={{ margin: 0 }}>{Object.entries(f.puanlar).map(([k, n]) => <span key={k} className="chip soluk">{k}: {n}</span>)}</div>
            )}
            {f.semboller?.length ? <div className="soluk">Semboller: {f.semboller.join(", ")}</div> : null}
            <div className="yorum">{f.yorum ?? <span className="soluk">{f.durum === "hata" ? "Yorum üretilemedi; hak otomatik iade edildi." : "Yorum henüz hazır değil."}</span>}</div>
            {tam && f.durum !== "hata" && !veri.iadeEdildi && (
              <div className="satir sag" style={{ margin: 0 }}><button className="dugme ince" onClick={() => setIade(true)}>Hak iade et</button></div>
            )}
          </div>
        );
      })()}
      {iade && veri && <IslemPenceresi sayiYok baslik="Fal hakkı iade et" onay="1 hak iade et"
        aciklama="Kullanıcıya 1 fal hakkı geri verilir. Aynı fal için bir kez yapılabilir."
        kapat={() => setIade(false)} uygula={async (_, sebep) => { await rpc("yonetim_fal_iade", { p_fal: veri.f.id, sebep }); yenile(); degisti?.(); }} />}
    </Modal>
  );
}
