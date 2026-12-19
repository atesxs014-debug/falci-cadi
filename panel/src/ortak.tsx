import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DURUM_AD } from "./supabase";

export type Rol = "tam" | "destek" | "izleyici";
export const PanelBaglam = createContext<{ rol: Rol; tam: boolean; uid: string; yenileRozet: () => void }>({
  rol: "izleyici", tam: false, uid: "", yenileRozet: () => {},
});
export const usePanel = () => useContext(PanelBaglam);

/** Asenkron veri yükleme: [veri, hata, yükleniyor, yenile] */
export function useVeri<T>(yukle: () => Promise<T>, bagimlilik: unknown[]) {
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const yenile = useCallback(() => {
    setYukleniyor(true);
    yukle().then((v) => { setVeri(v); setHata(""); }).catch((e) => setHata(String(e.message ?? e))).finally(() => setYukleniyor(false));
  }, bagimlilik);
  useEffect(yenile, [yenile]);
  return { veri, hata, yukleniyor, yenile };
}

export const Yukleniyor = () => <div className="yukleniyor"><span className="donen">✦</span> Yükleniyor…</div>;
export const HataKutu = ({ mesaj }: { mesaj: string }) => <div className="uyari kirmizi">⚠ {mesaj}</div>;
export const Bos = ({ children }: { children: ReactNode }) => <div className="bos">{children}</div>;

export function Durum({ d }: { d: string }) {
  const renk: Record<string, string> = {
    odendi: "yesil", hazir: "yesil", yanitlandi: "yesil", gonderildi: "yesil",
    bekliyor: "sari", hazirlaniyor: "sari", acik: "sari", planli: "sari",
    basarisiz: "kirmizi", hata: "kirmizi", iptal: "soluk", kapandi: "soluk",
  };
  return <span className={`chip ${renk[d] ?? "soluk"}`}>{DURUM_AD[d] ?? d}</span>;
}

export function Istatistik({ etiket, deger, alt, vurgu }: { etiket: string; deger: ReactNode; alt?: ReactNode; vurgu?: boolean }) {
  return (
    <div className={`kart ist ${vurgu ? "vurgu" : ""}`}>
      <div className="etiket">{etiket}</div>
      <div className="deger">{deger}</div>
      {alt && <div className="alt">{alt}</div>}
    </div>
  );
}

export function Modal({ baslik, kapat, children, genis }: { baslik: ReactNode; kapat: () => void; children: ReactNode; genis?: boolean }) {
  useEffect(() => {
    const t = (e: KeyboardEvent) => e.key === "Escape" && kapat();
    addEventListener("keydown", t);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", t); document.body.style.overflow = ""; };
  }, [kapat]);
  return (
    <div className="modal-arka" onMouseDown={(e) => e.target === e.currentTarget && kapat()}>
      <div className={`modal ${genis ? "genis" : ""}`}>
        <div className="modal-ust"><h2>{baslik}</h2><button className="kapat" onClick={kapat} aria-label="Kapat">✕</button></div>
        <div className="modal-ic">{children}</div>
      </div>
    </div>
  );
}

/** Sayı + isteğe bağlı sebep isteyen küçük işlem penceresi. */
export function IslemPenceresi({ baslik, aciklama, sayiEtiketi, varsayilan = 1, hizli, sayiYok, tehlike, onay = "Uygula", kapat, uygula }: {
  baslik: string; aciklama?: ReactNode; sayiEtiketi?: string; varsayilan?: number; hizli?: number[]; sayiYok?: boolean; tehlike?: boolean;
  onay?: string; kapat: () => void; uygula: (sayi: number, sebep: string) => Promise<unknown>;
}) {
  const [sayi, setSayi] = useState(String(varsayilan));
  const [sebep, setSebep] = useState("");
  const [bekle, setBekle] = useState(false);
  const [hata, setHata] = useState("");
  return (
    <Modal baslik={baslik} kapat={kapat}>
      <form className="dikey" onSubmit={async (e) => {
        e.preventDefault(); setBekle(true); setHata("");
        try { await uygula(Number(sayi), sebep.trim()); kapat(); } catch (h) { setHata(String((h as Error).message)); } finally { setBekle(false); }
      }}>
        {aciklama && <p className="soluk" style={{ margin: 0 }}>{aciklama}</p>}
        {!sayiYok && (
          <label>{sayiEtiketi}
            <input type="number" value={sayi} onChange={(e) => setSayi(e.target.value)} autoFocus />
            {hizli && <div className="satir" style={{ margin: "8px 0 0" }}>{hizli.map((h) => (
              <button type="button" key={h} className={`dugme ince ${Number(sayi) === h ? "secili" : ""}`} onClick={() => setSayi(String(h))}>{h > 0 ? `+${h}` : h}</button>
            ))}</div>}
          </label>
        )}
        <label>Sebep (isteğe bağlı)<input value={sebep} onChange={(e) => setSebep(e.target.value)} placeholder="ör. ödemesi takıldı, kampanya hediyesi" /></label>
        {hata && <span className="kirmizi">{hata}</span>}
        <div className="satir sag">
          <button type="button" className="dugme ince" onClick={kapat}>Vazgeç</button>
          <button className={`dugme ${tehlike ? "tehlike" : ""}`} disabled={bekle || (!sayiYok && !Number(sayi) && Number(sayi) !== 0)}>{bekle ? "…" : onay}</button>
        </div>
      </form>
    </Modal>
  );
}

export function Sekmeler<T extends string>({ secenekler, deger, degis }: { secenekler: [T, ReactNode][]; deger: T; degis: (d: T) => void }) {
  return (
    <div className="sekmeler">
      {secenekler.map(([k, ad]) => <button key={k} className={k === deger ? "secili" : ""} onClick={() => degis(k)}>{ad}</button>)}
    </div>
  );
}

export function Sayfalama({ sayfa, toplam, degis, boyut = 50 }: { sayfa: number; toplam: number; degis: (s: number) => void; boyut?: number }) {
  const son = Math.max(0, Math.ceil(toplam / boyut) - 1);
  if (son === 0) return null;
  return (
    <div className="satir sayfalama">
      <button className="dugme ince" disabled={sayfa === 0} onClick={() => degis(sayfa - 1)}>‹ Önceki</button>
      <span className="soluk">{sayfa + 1} / {son + 1}</span>
      <button className="dugme ince" disabled={sayfa >= son} onClick={() => degis(sayfa + 1)}>Sonraki ›</button>
    </div>
  );
}

export function Kopyala({ metin, children }: { metin: string; children?: ReactNode }) {
  const [tamam, setTamam] = useState(false);
  return (
    <button className="kopyala" title="Kopyala" onClick={(e) => {
      e.stopPropagation(); navigator.clipboard?.writeText(metin); setTamam(true); setTimeout(() => setTamam(false), 1200);
    }}>{children ?? metin}{" "}<span className="soluk">{tamam ? "✓" : "⧉"}</span></button>
  );
}
