import { useState } from "react";
import { Bos, HataKutu, Sayfalama, Sekmeler, usePanel, useVeri, Yukleniyor, type Rol } from "../ortak";
import { git, once, rpc, supabase, tarih } from "../supabase";

export const ROL_AD: Record<Rol, string> = { tam: "Tam yetki", destek: "Destek görevlisi", izleyici: "Sadece izleyici" };
const ROL_ACIKLAMA: Record<Rol, string> = {
  tam: "Her şeyi görür ve değiştirir.",
  destek: "Her şeyi görür, yalnızca destek taleplerini yanıtlar.",
  izleyici: "Her şeyi görür, hiçbir şeyi değiştiremez.",
};

const ISLEM_AD: Record<string, string> = {
  hak: "Fal hakkı", mesaj: "Mesaj hakkı", altin: "Altın", sirdas: "Sırdaş", iade: "Hak iadesi", odeme_onay: "Sipariş elle onay", ayar: "Ayar değişikliği", destek: "Destek",
  engelle: "Engelleme", engel_kaldir: "Engel kaldırma", hesap_sil: "Hesap silme", telegram_kur: "Telegram anahtarı girildi", telegram_bagla: "Telegram bağlandı", telegram_kaldir: "Telegram kaldırıldı", bildirim: "Bildirim", kod: "Kampanya kodu", kod_sil: "Kod silme",
  yonetici_ekle: "Yönetici ekleme", yonetici_cikar: "Yönetici çıkarma",
};

type Islem = { id: number; islem: string; detay: Record<string, unknown>; olusturuldu: string; yonetici?: string | null; hedef?: string | null };

function ozetle(i: Islem): string {
  const d = i.detay ?? {};
  const s = d.sebep ? ` · “${d.sebep}”` : "";
  switch (i.islem) {
    case "hak": return `${Number(d.adet) > 0 ? "+" : ""}${d.adet} fal hakkı (yeni: ${d.yeni})${s}`;
    case "mesaj": return `${Number(d.adet) > 0 ? "+" : ""}${d.adet} mesaj hakkı (yeni: ${d.yeni})${s}`;
    case "sirdas": return `${Number(d.gun) === 0 ? "Üyelik bitirildi" : `${Number(d.gun) > 0 ? "+" : ""}${d.gun} gün Sırdaş`}${s}`;
    case "iade": return `1 hak iade edildi${s}`;
    case "odeme_onay": return `${d.siparis}${s}`;
    case "ayar": return `${d.anahtar}`;
    case "destek": return `#${d.talep} → ${d.durum}${d.yanit ? `: ${String(d.yanit).slice(0, 60)}` : ""}`;
    case "bildirim": return `“${d.baslik}” → ${d.hedef}${d.zaman ? ` (${tarih(String(d.zaman))})` : ""}`;
    case "kod": return `${d.kod} (${d.tur === "fal" ? `${d.fal} fal` : `%${d.yuzde}`}${d.aktif === false ? ", kapalı" : ""})`;
    case "kod_sil": return String(d.kod);
    case "yonetici_ekle": return `${d.eposta} · ${ROL_AD[d.rol as Rol] ?? d.rol}`;
    default: return s.replace(" · ", "");
  }
}

export function IslemSatiri({ i, kim }: { i: Islem; kim?: string }) {
  return (
    <div className="liste-satir">
      <div style={{ minWidth: 0 }}>
        <b>{ISLEM_AD[i.islem] ?? i.islem}</b> <span className="kucuk">{ozetle(i)}</span>
        <div className="soluk kucuk">{kim && <>{kim} · </>}{i.hedef && <a onClick={() => git(`kullanici/${i.hedef}`)}>kullanıcıya git</a>}</div>
      </div>
      <span className="soluk kucuk" title={tarih(i.olusturuldu)}>{once(i.olusturuldu)}</span>
    </div>
  );
}

type Yonetici = { id: string; eposta: string | null; son_oturum: string | null; rol: Rol; ben: boolean };

export function Yoneticiler() {
  const [sekme, setSekme] = useState<"yonetici" | "kayit">("yonetici");
  return (
    <>
      <div className="baslik-satir"><h1>Yöneticiler</h1></div>
      <Sekmeler deger={sekme} degis={setSekme} secenekler={[["yonetici", "Yöneticiler ve roller"], ["kayit", "İşlem kaydı"]]} />
      <div style={{ height: 14 }} />
      {sekme === "yonetici" ? <YoneticiListesi /> : <IslemKaydi />}
    </>
  );
}

function YoneticiListesi() {
  const { tam } = usePanel();
  const [eposta, setEposta] = useState(""); const [rol, setRol] = useState<Rol>("destek"); const [mesaj, setMesaj] = useState("");
  const { veri, hata, yenile } = useVeri(() => rpc<Yonetici[]>("yonetim_yoneticiler"), []);
  const ekle = async (e: string, r: Rol) => {
    setMesaj("");
    try { await rpc("yonetim_yonetici_ekle", { eposta: e, p_rol: r }); setEposta(""); setMesaj("Kaydedildi ✓"); yenile(); }
    catch (h) { setMesaj((h as Error).message); }
  };
  if (hata) return <HataKutu mesaj={hata} />;
  if (!veri) return <Yukleniyor />;
  return (
    <>
      <div className="liste">{veri.map((y) => (
        <div key={y.id} className="liste-satir">
          <div><b>{y.eposta}</b>{y.ben && <span className="chip altin">Sen</span>}<div className="soluk kucuk">Son giriş: {once(y.son_oturum)}</div></div>
          <div className="satir" style={{ margin: 0 }}>
            {tam && !y.ben ? (
              <>
                <select value={y.rol} onChange={(e) => ekle(y.eposta ?? "", e.target.value as Rol)}>
                  {(Object.keys(ROL_AD) as Rol[]).map((r) => <option key={r} value={r}>{ROL_AD[r]}</option>)}
                </select>
                <button className="dugme ince tehlike" onClick={async () => {
                  if (!confirm(`${y.eposta} yöneticilikten çıkarılsın mı?`)) return;
                  try { await rpc("yonetim_yonetici_cikar", { uid: y.id }); yenile(); } catch (h) { setMesaj((h as Error).message); }
                }}>Çıkar</button>
              </>
            ) : <span className="chip mor">{ROL_AD[y.rol]}</span>}
          </div>
        </div>
      ))}</div>
      {tam && (
        <form className="kart dikey" style={{ marginTop: 16, maxWidth: 560 }} onSubmit={(e) => { e.preventDefault(); ekle(eposta, rol); }}>
          <h3 style={{ margin: 0 }}>Yönetici ekle</h3>
          <span className="soluk kucuk">Kişinin önce uygulamada veya panelde e-postasıyla hesap açmış olması gerekir.</span>
          <input type="email" placeholder="E-posta" value={eposta} onChange={(e) => setEposta(e.target.value)} />
          <div className="dikey" style={{ gap: 6 }}>{(Object.keys(ROL_AD) as Rol[]).map((r) => (
            <label key={r} className="secim"><input type="radio" checked={rol === r} onChange={() => setRol(r)} />
              <span><b>{ROL_AD[r]}</b> <span className="soluk kucuk">{ROL_ACIKLAMA[r]}</span></span></label>
          ))}</div>
          <button className="dugme" disabled={!eposta.includes("@")}>Ekle</button>
        </form>
      )}
      {mesaj && <p className="altin">{mesaj}</p>}
    </>
  );
}

function IslemKaydi() {
  const [tur, setTur] = useState(""); const [sayfa, setSayfa] = useState(0);
  const { veri, hata } = useVeri(async () => {
    let q = supabase.from("yonetici_islemleri").select("*", { count: "exact" }).order("olusturuldu", { ascending: false }).range(sayfa * 50, sayfa * 50 + 49);
    if (tur) q = q.eq("islem", tur);
    const [{ data, count, error }, yon] = await Promise.all([q, rpc<Yonetici[]>("yonetim_yoneticiler")]);
    if (error) throw error;
    return { liste: (data ?? []) as Islem[], toplam: count ?? 0, kim: Object.fromEntries(yon.map((y) => [y.id, y.eposta ?? "?"])) as Record<string, string> };
  }, [tur, sayfa]);
  return (
    <>
      <div className="satir">
        <select value={tur} onChange={(e) => { setSayfa(0); setTur(e.target.value); }}>
          <option value="">Tüm işlemler</option>{Object.entries(ISLEM_AD).map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
      </div>
      {hata && <HataKutu mesaj={hata} />}
      {!veri && !hata && <Yukleniyor />}
      {veri && veri.liste.length === 0 && <Bos>Kayıt yok.</Bos>}
      {veri && <div className="liste">{veri.liste.map((i) => <IslemSatiri key={i.id} i={i} kim={i.yonetici ? veri.kim[i.yonetici] ?? "silinmiş yönetici" : "sistem"} />)}</div>}
      {veri && <Sayfalama sayfa={sayfa} toplam={veri.toplam} degis={setSayfa} />}
    </>
  );
}
