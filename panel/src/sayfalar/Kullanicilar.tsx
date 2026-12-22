import { useState } from "react";
import { Bos, Durum, HataKutu, IslemPenceresi, Istatistik, Kopyala, Modal, Sayfalama, Sekmeler, usePanel, useVeri, Yukleniyor } from "../ortak";
import { git, hataMetni, ODEME_TURU_AD, once, rpc, sayi, supabase, tarih, tl, TUR_AD } from "../supabase";
import { FalDetay } from "./Fallar";
import { IslemSatiri } from "./Yoneticiler";

type Satir = { id: string; ad: string | null; eposta: string | null; davet_kodu: string; fal_hakki: number; sirdas_bitis: string | null;
  harcama: number; fal_sayisi: number; son_giris: string | null; olusturuldu: string; engelli: boolean; yonetici: boolean };

const FILTRELER: [string, string][] = [["", "Hepsi"], ["odeyen", "Ödeme yapan"], ["sirdas", "Sırdaş"], ["hakli", "Fal hakkı olan"],
  ["davetli", "Davetle gelen"], ["pasif", "14 gündür girmeyen"], ["bildirim", "Bildirim izni veren"], ["engelli", "Engelli"]];
const SIRALAR: [string, string][] = [["yeni", "En yeni"], ["harcama", "En çok harcayan"], ["fal", "En çok fal"], ["hak", "En çok hak"], ["son_giris", "Son giriş"]];

export const sirdasAktif = (s: string | null) => !!s && new Date(s) > new Date();

export function Kullanicilar() {
  const [ara, setAra] = useState(""); const [aranan, setAranan] = useState("");
  const [filtre, setFiltre] = useState(""); const [sirala, setSirala] = useState("yeni"); const [sayfa, setSayfa] = useState(0);
  const { veri, hata, yukleniyor } = useVeri(() => rpc<{ toplam: number; liste: Satir[] }>("yonetim_kullanicilar", { ara: aranan, filtre, sirala, sayfa }),
    [aranan, filtre, sirala, sayfa]);
  return (
    <>
      <div className="baslik-satir"><h1>Kullanıcılar</h1>{veri && <span className="soluk">{sayi(veri.toplam)} kişi</span>}</div>
      <form className="satir" onSubmit={(e) => { e.preventDefault(); setSayfa(0); setAranan(ara.trim()); }}>
        <input className="ara" placeholder="Ad, e-posta, davet kodu veya kullanıcı no" value={ara} onChange={(e) => setAra(e.target.value)} />
        <button className="dugme">Ara</button>
        <select value={sirala} onChange={(e) => { setSayfa(0); setSirala(e.target.value); }}>
          {SIRALAR.map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
      </form>
      <div className="filtreler">{FILTRELER.map(([k, a]) => (
        <button key={k} className={`chip-dugme ${filtre === k ? "secili" : ""}`} onClick={() => { setSayfa(0); setFiltre(k); }}>{a}</button>
      ))}</div>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && yukleniyor && <Yukleniyor />}
      {veri && veri.liste.length === 0 && <Bos>Bu aramaya uyan kullanıcı yok.</Bos>}
      {veri && veri.liste.length > 0 && (
        <div className="tablo-kap">
          <table className="tablo tiklanir">
            <thead><tr><th>Kullanıcı</th><th className="sag">Fal hakkı</th><th className="sag">Harcama</th><th className="sag">Fal</th><th>Son giriş</th><th>Kayıt</th></tr></thead>
            <tbody>{veri.liste.map((k) => (
              <tr key={k.id} onClick={() => git(`kullanici/${k.id}`)}>
                <td data-e="Kullanıcı">
                  <div className="kisi">
                    <span className="avatar">{(k.ad ?? k.eposta ?? "?").slice(0, 1).toUpperCase()}</span>
                    <div>
                      <b>{k.ad ?? <span className="soluk">İsimsiz</span>}</b>
                      {sirdasAktif(k.sirdas_bitis) && <span className="chip altin">Sırdaş</span>}
                      {k.engelli && <span className="chip kirmizi">Engelli</span>}
                      {k.yonetici && <span className="chip mor">Yönetici</span>}
                      <div className="soluk kucuk">{k.eposta ?? k.davet_kodu}</div>
                    </div>
                  </div>
                </td>
                <td data-e="Fal hakkı" className="sag"><b>{k.fal_hakki}</b></td>
                <td data-e="Harcama" className="sag">{Number(k.harcama) ? <span className="altin">{tl(k.harcama)}</span> : <span className="soluk">—</span>}</td>
                <td data-e="Fal" className="sag">{k.fal_sayisi}</td>
                <td data-e="Son giriş">{k.son_giris ? new Date(k.son_giris).toLocaleDateString("tr-TR") : "—"}</td>
                <td data-e="Kayıt" className="soluk">{tarih(k.olusturuldu)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {veri && <Sayfalama sayfa={sayfa} toplam={veri.toplam} degis={setSayfa} />}
    </>
  );
}

type Detay = {
  profil: Record<string, unknown> & { id: string; ad: string | null; fal_hakki: number; mesaj_hakki?: number; altin?: number; sirdas_bitis: string | null; engelli: boolean; engel_sebebi: string | null;
    davet_kodu: string; seri_gun: number; son_giris: string | null; olusturuldu: string; bildirim_var: boolean; bildirim_izni: boolean;
    bildirim_fal: boolean; bildirim_kampanya: boolean; bildirim_telefon: boolean | null; bildirim_son_bakis: string | null };
  hesap: { eposta: string | null; telefon: string | null; son_oturum: string | null; saglayici: string | null } | null;
  yonetici: boolean;
  davet_eden: { id: string; ad: string | null; davet_kodu: string } | null;
  davet_ettikleri: { id: string; ad: string | null; olusturuldu: string; odul: boolean }[];
  istatistik: { fal: number; harcama: number; reklam: number; reklam_bekleyen: number; sohbet: number; son_sohbet: string | null };
  fallar: { id: string; tur: string; durum: string; odeme_turu: string; cikti: boolean | null; ozet: string | null; olusturuldu: string }[];
  odemeler: { id: string; siparis_no: string; urun: string; tutar: number; durum: string; olusturuldu: string }[];
  destek: { id: number; konu: string; durum: string; olusturuldu: string }[];
  islemler: { id: number; islem: string; detay: Record<string, unknown>; olusturuldu: string }[];
};

type Pencere = null | "hak" | "mesaj" | "altin" | "sirdas" | "engel" | "sil" | "bildirim";

export function KullaniciDetay({ id }: { id: string }) {
  const { tam } = usePanel();
  const [sekme, setSekme] = useState<"fal" | "odeme" | "sohbet" | "davet" | "destek" | "islem">("fal");
  const [pencere, setPencere] = useState<Pencere>(null);
  const [fal, setFal] = useState<string | null>(null);
  const { veri, hata, yenile } = useVeri(() => rpc<Detay>("yonetim_kullanici", { uid: id }), [id]);
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  if (!veri.profil) return <Bos>Kullanıcı bulunamadı (silinmiş olabilir). <a onClick={() => git("kullanicilar")}>Listeye dön</a></Bos>;
  const p = veri.profil, s = veri.istatistik;
  const sirdas = sirdasAktif(p.sirdas_bitis);
  const bilgi: [string, React.ReactNode][] = [
    ["E-posta", veri.hesap?.eposta ? <Kopyala metin={veri.hesap.eposta} /> : "—"],
    ["Kullanıcı no", <Kopyala metin={p.id}>{p.id.slice(0, 8)}…</Kopyala>],
    ["Davet kodu", <Kopyala metin={p.davet_kodu} />],
    ["Doğum", [p.dogum_tarihi && new Date(String(p.dogum_tarihi)).toLocaleDateString("tr-TR"), p.dogum_saati, p.dogum_yeri].filter(Boolean).join(" · ") || "—"],
    ["Burç", [p.gunes_burcu, p.yukselen && `yükselen ${p.yukselen}`, p.ay_burcu && `ay ${p.ay_burcu}`].filter(Boolean).join(" · ") || "—"],
    ["Cinsiyet / ilişki", [p.cinsiyet, p.iliski].filter(Boolean).join(" · ") || "—"],
    ["Kayıt", tarih(p.olusturuldu)],
    ["Son oturum", veri.hesap?.son_oturum ? `${tarih(veri.hesap.son_oturum)} (${once(veri.hesap.son_oturum)})` : "—"],
    ["Giriş serisi", `${p.seri_gun} gün`],
    ["Davet eden", veri.davet_eden ? <a onClick={() => git(`kullanici/${veri.davet_eden!.id}`)}>{veri.davet_eden.ad ?? veri.davet_eden.davet_kodu}</a> : "—"],
    ["Bildirim", <BildirimDurumu p={p} />],
    ["Giriş yöntemi", veri.hesap?.saglayici ?? "—"],
  ];
  const kapat = () => setPencere(null);
  const islem = async (ad: string, args: Record<string, unknown>) => { await rpc(ad, args); yenile(); };

  return (
    <>
      <a className="geri" onClick={() => history.length > 1 ? history.back() : git("kullanicilar")}>‹ Kullanıcılar</a>
      <div className="profil-ust">
        <span className="avatar buyuk">{(p.ad ?? veri.hesap?.eposta ?? "?").slice(0, 1).toUpperCase()}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ margin: 0 }}>{p.ad ?? "İsimsiz"}</h1>
          <div className="satir" style={{ margin: "6px 0 0" }}>
            {sirdas && <span className="chip altin">Sırdaş · {new Date(p.sirdas_bitis!).toLocaleDateString("tr-TR")}’e kadar</span>}
            {p.engelli && <span className="chip kirmizi">Engelli{p.engel_sebebi ? ` · ${p.engel_sebebi}` : ""}</span>}
            {veri.yonetici && <span className="chip mor">Yönetici</span>}
            {p.tekrar_kayit === true && <span className="chip sari" title="Daha önce silinmiş bir hesapla aynı kişi">Tekrar kayıt</span>}
          </div>
        </div>
      </div>
      {tam && (
        <div className="islem-dugmeleri">
          <button className="dugme" onClick={() => setPencere("hak")}>＋ Fal hakkı</button>
          <button className="dugme ince" onClick={() => setPencere("mesaj")}>＋ Mesaj hakkı</button>
          <button className="dugme ince" onClick={() => setPencere("altin")}>✦ Altın</button>
          <button className="dugme ince" onClick={() => setPencere("sirdas")}>✦ Sırdaş günü</button>
          <button className="dugme ince" onClick={() => setPencere("bildirim")}>🔔 Bildirim gönder</button>
          <button className="dugme ince" onClick={() => setPencere("engel")}>{p.engelli ? "Engeli kaldır" : "Engelle"}</button>
          {!veri.yonetici && <button className="dugme ince tehlike" onClick={() => setPencere("sil")}>Hesabı sil</button>}
        </div>
      )}

      <div className="kartlar">
        <Istatistik vurgu etiket="Altın" deger={String(p.altin ?? 0)} />
        <Istatistik etiket="Fal hakkı" deger={p.fal_hakki} />
        {p.mesaj_hakki != null && <Istatistik etiket="Mesaj hakkı" deger={String(p.mesaj_hakki)} />}
        <Istatistik etiket="Toplam harcama" deger={tl(s.harcama)} />
        <Istatistik etiket="Bakılan fal" deger={s.fal} />
        <Istatistik etiket="İzlenen reklam" deger={s.reklam} alt={s.reklam_bekleyen ? `${s.reklam_bekleyen} kullanılmamış` : undefined} />
        <Istatistik etiket="Sohbet mesajı" deger={s.sohbet} alt={s.son_sohbet ? `son: ${once(s.son_sohbet)}` : undefined} />
        <Istatistik etiket="Davet ettiği" deger={veri.davet_ettikleri.length} />
      </div>

      <div className="kart bilgi-izgara">{bilgi.map(([k, v]) => <div key={k}><span className="soluk">{k}</span><div>{v}</div></div>)}</div>

      <Sekmeler deger={sekme} degis={setSekme} secenekler={[
        ["fal", `Fallar (${veri.fallar.length})`], ["odeme", `Ödemeler (${veri.odemeler.length})`], ["sohbet", "Sohbet"],
        ["davet", `Davet (${veri.davet_ettikleri.length})`], ["destek", `Destek (${veri.destek.length})`], ["islem", "İşlem kaydı"]]} />

      {sekme === "fal" && (veri.fallar.length === 0 ? <Bos>Henüz fal yok.</Bos> : (
        <div className="liste">{veri.fallar.map((f) => (
          <div key={f.id} className="liste-satir tiklanir" onClick={() => setFal(f.id)}>
            <div><b>{TUR_AD[f.tur] ?? f.tur}</b> <span className="soluk kucuk">{ODEME_TURU_AD[f.odeme_turu]}</span>
              <div className="soluk kucuk tek-satir">{f.ozet ?? "—"}</div></div>
            <div className="sag">
              <Durum d={f.durum} />{f.cikti === true && <span className="chip yesil">Çıktı</span>}{f.cikti === false && <span className="chip soluk">Çıkmadı</span>}
              <div className="soluk kucuk">{tarih(f.olusturuldu)}</div>
            </div>
          </div>
        ))}</div>
      ))}
      {sekme === "odeme" && (veri.odemeler.length === 0 ? <Bos>Ödeme yok.</Bos> : (
        <div className="liste">{veri.odemeler.map((o) => (
          <div key={o.id} className="liste-satir">
            <div><b>{tl(o.tutar)}</b> <span className="soluk">{o.urun}</span><div className="soluk kucuk">{o.siparis_no}</div></div>
            <div className="sag"><Durum d={o.durum} /><div className="soluk kucuk">{tarih(o.olusturuldu)}</div></div>
          </div>
        ))}</div>
      ))}
      {sekme === "sohbet" && <SohbetGecmisi uid={id} />}
      {sekme === "davet" && (veri.davet_ettikleri.length === 0 ? <Bos>Kimseyi davet etmemiş.</Bos> : (
        <div className="liste">{veri.davet_ettikleri.map((d) => (
          <div key={d.id} className="liste-satir tiklanir" onClick={() => git(`kullanici/${d.id}`)}>
            <div><b>{d.ad ?? "İsimsiz"}</b><div className="soluk kucuk">{tarih(d.olusturuldu)}</div></div>
            <div className="sag">{d.odul ? <span className="chip yesil">Ödül verildi</span> : <span className="chip soluk">İlk falını bekliyor</span>}</div>
          </div>
        ))}</div>
      ))}
      {sekme === "destek" && (veri.destek.length === 0 ? <Bos>Destek talebi yok.</Bos> : (
        <div className="liste">{veri.destek.map((d) => (
          <div key={d.id} className="liste-satir tiklanir" onClick={() => git(`destek/${d.id}`)}>
            <div><b>#{d.id} {d.konu}</b><div className="soluk kucuk">{tarih(d.olusturuldu)}</div></div><Durum d={d.durum} />
          </div>
        ))}</div>
      ))}
      {sekme === "islem" && (veri.islemler.length === 0 ? <Bos>Bu kullanıcıya yönetici işlemi yapılmamış.</Bos> : (
        <div className="liste">{veri.islemler.map((i) => <IslemSatiri key={i.id} i={i} />)}</div>
      ))}

      {fal && <FalDetay id={fal} kapat={() => setFal(null)} degisti={yenile} />}
      {pencere === "hak" && <IslemPenceresi baslik="Fal hakkı ekle / düş" sayiEtiketi="Adet (eksi sayı hak düşer)" hizli={[1, 3, 5, 10, -1]}
        aciklama={`Şu an ${p.fal_hakki} hakkı var.`} kapat={kapat} uygula={(n, sebep) => islem("yonetim_hak_ver", { uid: id, adet: n, sebep })} />}
      {pencere === "mesaj" && <IslemPenceresi baslik="Sohbet mesaj hakkı ekle / düş" sayiEtiketi="Adet (eksi sayı düşer)" varsayilan={10} hizli={[5, 10, 30, 100, -10]}
        aciklama={`Şu an ${p.mesaj_hakki ?? 0} mesaj hakkı var.`} kapat={kapat} uygula={(n, sebep) => islem("yonetim_mesaj_ver", { uid: id, adet: n, sebep })} />}
      {pencere === "altin" && <IslemPenceresi baslik="Altın ekle / düş" sayiEtiketi="Altın (eksi sayı düşer)" varsayilan={100} hizli={[50, 100, 250, 500, -100]}
        aciklama={`Şu an ${p.altin ?? 0} Altın var. Kullanıcı Mağazadaki hareketlerinde "Hediye Altın" olarak görür.`} kapat={kapat} uygula={(n, sebep) => islem("yonetim_altin_ver", { uid: id, adet: n, sebep })} />}
      {pencere === "sirdas" && <IslemPenceresi baslik="Sırdaş üyeliği" sayiEtiketi="Gün (eksi sayı düşer, 0 üyeliği bitirir)" varsayilan={30} hizli={[7, 30, 365, 0]}
        aciklama={sirdas ? `Üyelik ${new Date(p.sirdas_bitis!).toLocaleDateString("tr-TR")} tarihine kadar.` : "Şu an Sırdaş değil."}
        kapat={kapat} uygula={(n, sebep) => islem("yonetim_sirdas_ver", { uid: id, gun: n, sebep })} />}
      {pencere === "engel" && <IslemPenceresi sayiYok tehlike={!p.engelli} baslik={p.engelli ? "Engeli kaldır" : "Kullanıcıyı engelle"} onay={p.engelli ? "Engeli kaldır" : "Engelle"}
        aciklama={p.engelli ? "Kullanıcı tekrar giriş yapabilecek." : "Kullanıcının oturumu kapanır ve tekrar giriş yapamaz. Verileri silinmez, istediğin zaman geri açabilirsin."}
        kapat={kapat} uygula={(_, sebep) => islem("yonetim_engelle", { uid: id, engel: !p.engelli, sebep })} />}
      {pencere === "sil" && <HesapSil id={id} ad={p.ad ?? veri.hesap?.eposta ?? "bu kullanıcı"} kapat={kapat} />}
      {pencere === "bildirim" && <KisiyeBildirim p={p} kapat={kapat} />}
    </>
  );
}

function SohbetGecmisi({ uid }: { uid: string }) {
  const [mesajlar, setMesajlar] = useState<{ id: number; rol: string; icerik: string; olusturuldu: string }[]>([]);
  const [bitti, setBitti] = useState(false);
  const { hata, yukleniyor } = useVeri(async () => {
    const m = await rpc<typeof mesajlar>("yonetim_sohbet", { uid });
    setMesajlar(m); setBitti(m.length < 100);
  }, [uid]);
  const dahaEski = async () => {
    const m = await rpc<typeof mesajlar>("yonetim_sohbet", { uid, p_once: mesajlar[0]?.olusturuldu });
    setMesajlar([...m, ...mesajlar]); setBitti(m.length < 100);
  };
  if (hata) return <HataKutu mesaj={hata} />;
  if (yukleniyor && !mesajlar.length) return <Yukleniyor />;
  if (!mesajlar.length) return <Bos>Cadıyla hiç konuşmamış.</Bos>;
  return (
    <div className="sohbet">
      {!bitti && <button className="dugme ince" onClick={dahaEski}>Daha eski mesajlar</button>}
      {mesajlar.map((m, i) => {
        const gun = new Date(m.olusturuldu).toLocaleDateString("tr-TR");
        const oncekiGun = i > 0 && new Date(mesajlar[i - 1].olusturuldu).toLocaleDateString("tr-TR");
        return (
          <div key={m.id}>
            {gun !== oncekiGun && <div className="sohbet-gun">{gun}</div>}
            <div className={`balon ${m.rol === "user" ? "kullanici" : "cadi"}`}>
              {m.icerik}<span className="saat">{new Date(m.olusturuldu).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function HesapSil({ id, ad, kapat }: { id: string; ad: string; kapat: () => void }) {
  const [yazi, setYazi] = useState(""); const [sebep, setSebep] = useState(""); const [bekle, setBekle] = useState(false); const [hata, setHata] = useState("");
  return (
    <Modal baslik="Hesabı kalıcı olarak sil" kapat={kapat}>
      <div className="dikey">
        <p style={{ margin: 0 }}><b>{ad}</b> hesabı, falları, fotoğrafları, sohbetleri ve kalan hakları kalıcı olarak silinir. Ödeme kayıtları muhasebe için kişisiz olarak kalır. <b className="kirmizi">Bu işlem geri alınamaz.</b></p>
        <label>Sebep (isteğe bağlı)<input value={sebep} onChange={(e) => setSebep(e.target.value)} /></label>
        <label>Onaylamak için <b>SİL</b> yaz<input value={yazi} onChange={(e) => setYazi(e.target.value)} /></label>
        {hata && <span className="kirmizi">{hata}</span>}
        <div className="satir sag">
          <button className="dugme ince" onClick={kapat}>Vazgeç</button>
          <button className="dugme tehlike" disabled={bekle || yazi.trim().toLocaleUpperCase("tr") !== "SİL"} onClick={async () => {
            setBekle(true); setHata("");
            const { data, error } = await supabase.functions.invoke("hesap-sil", { body: { uid: id, sebep } });
            setBekle(false);
            if (error || !data?.silindi) {
              let m = error?.message ?? "Silinemedi";
              try { m = (await (error as { context?: Response }).context?.json())?.hata ?? m; } catch { /* */ }
              return setHata(hataMetni(m));
            }
            git("kullanicilar");
          }}>{bekle ? "Siliniyor…" : "Kalıcı olarak sil"}</button>
        </div>
      </div>
    </Modal>
  );
}

function BildirimDurumu({ p }: { p: Detay["profil"] }) {
  if (!(p.bildirim_fal || p.bildirim_izni || p.bildirim_kampanya)) return <span className="soluk">Kapalı</span>;
  if (p.bildirim_telefon || p.bildirim_var) return <span className="yesil">Açık</span>;
  return <span className="soluk">{p.bildirim_telefon === false ? "Telefon izni kapalı" : "Uygulaması eski sürüm"}</span>;
}

/** Bildirimin bu kişiye nasıl ulaşacağını (ya da neden ulaşmayacağını) anlatır. */
function ulasmaNotu(p: Detay["profil"]): string {
  if (p.engelli) return "Bu kullanıcı engelli, bildirim gönderilemez.";
  if (!(p.bildirim_fal || p.bildirim_izni || p.bildirim_kampanya)) return "Bu kullanıcı uygulamada bütün bildirimleri kapatmış, bildirim gönderilemez.";
  if (p.bildirim_var) return "";
  if (!p.bildirim_son_bakis) return "Bu kullanıcının uygulaması henüz eski sürüm. Bildirim bekletilir, 7 gün içinde yeni sürümü açarsa görür.";
  if (p.bildirim_telefon === false) return "Telefonunda bildirim izni kapalı. Mesajı uygulamayı açınca ekranda görür.";
  return "Uygulama açıksa yarım dakika içinde görünür. Kapalıysa telefonun arka plan kontrolünde ya da uygulama açılınca gelir.";
}

function KisiyeBildirim({ p, kapat }: { p: Detay["profil"]; kapat: () => void }) {
  const uid = p.id, not = ulasmaNotu(p);
  const [baslik, setBaslik] = useState(""); const [metin, setMetin] = useState(""); const [sonuc, setSonuc] = useState(""); const [bekle, setBekle] = useState(false);
  const { veri: kitle } = useVeri(() => rpc<number>("yonetim_bildirim_kitle", { hedef: "kisi", p_uid: uid }), [uid]);
  return (
    <Modal baslik="Bu kişiye bildirim" kapat={kapat}>
      <div className="dikey">
        {not && <div className="uyari sari">{not}</div>}
        <input placeholder="Başlık" value={baslik} onChange={(e) => setBaslik(e.target.value)} maxLength={60} />
        <textarea rows={3} placeholder="Metin" value={metin} onChange={(e) => setMetin(e.target.value)} maxLength={200} />
        {sonuc && <span className="altin">{sonuc}</span>}
        <div className="satir sag">
          <button className="dugme ince" onClick={kapat}>Kapat</button>
          <button className="dugme" disabled={bekle || !kitle || !baslik.trim() || !metin.trim()} onClick={async () => {
            setBekle(true);
            try { await rpc("yonetim_bildirim", { p_baslik: baslik, p_metin: metin, p_hedef: "kisi", p_uid: uid }); setSonuc("Gönderildi ✓"); }
            catch (e) { setSonuc((e as Error).message); } finally { setBekle(false); }
          }}>Gönder</button>
        </div>
      </div>
    </Modal>
  );
}
