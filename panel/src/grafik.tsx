import { useEffect, useRef, useState, type ReactNode } from "react";
import { gunAy, sayi } from "./supabase";

function useGenislik() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const g = new ResizeObserver(([e]) => setW(Math.max(200, e.contentRect.width)));
    g.observe(ref.current);
    return () => g.disconnect();
  }, []);
  return [ref, w] as const;
}

const yuvarla = (n: number) => {
  if (n <= 5) return 5;
  const k = 10 ** Math.floor(Math.log10(n));
  return Math.ceil(n / k) * k;
};

/** Zaman serisi: sütun grafik + üzerine gelince ipucu. Tek seri, tek eksen. */
export function GunlukGrafik({ veri, bicim = sayi, yukseklik = 190, renk = "var(--altin)" }: {
  veri: { gun: string; deger: number }[]; bicim?: (n: number) => string; yukseklik?: number; renk?: string;
}) {
  const [ref, w] = useGenislik();
  const [secili, setSecili] = useState<number | null>(null);
  const sol = 44, alt = 22, ust = 10;
  const enCok = yuvarla(Math.max(0, ...veri.map((v) => v.deger)));
  const h = yukseklik - alt - ust;
  const adim = (w - sol) / Math.max(1, veri.length);
  const bosluk = Math.min(4, adim * 0.25);
  const etiketAdim = Math.ceil(veri.length / Math.max(1, Math.floor((w - sol) / 56)));
  const s = secili != null ? veri[secili] : null;
  return (
    <div ref={ref} className="grafik" onMouseLeave={() => setSecili(null)}>
      <svg width={w} height={yukseklik} role="img">
        {[0, 0.5, 1].map((o) => (
          <g key={o}>
            <line x1={sol} x2={w} y1={ust + h * (1 - o)} y2={ust + h * (1 - o)} className="izgara" />
            <text x={sol - 6} y={ust + h * (1 - o) + 4} textAnchor="end" className="eksen">{bicim(enCok * o).replace(" ₺", "")}</text>
          </g>
        ))}
        {veri.map((v, i) => {
          const bh = enCok ? (h * v.deger) / enCok : 0;
          const x = sol + i * adim + bosluk / 2;
          return (
            <g key={v.gun} onMouseEnter={() => setSecili(i)} onClick={() => setSecili(i)}>
              <rect x={sol + i * adim} y={ust} width={adim} height={h} fill="transparent" />
              <rect x={x} y={ust + h - Math.max(bh, v.deger ? 2 : 0)} width={Math.max(1, adim - bosluk)} height={Math.max(bh, v.deger ? 2 : 0)}
                rx={Math.min(4, (adim - bosluk) / 2)} fill={renk} opacity={secili == null || secili === i ? 1 : 0.45} />
              {i % etiketAdim === 0 && <text x={sol + i * adim + adim / 2} y={yukseklik - 6} textAnchor="middle" className="eksen">{gunAy(v.gun)}</text>}
            </g>
          );
        })}
      </svg>
      {s && (
        <div className="ipucu" style={{ left: Math.min(w - 130, Math.max(0, sol + secili! * adim + adim / 2 - 60)) }}>
          <div className="soluk">{new Date(s.gun).toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "long" })}</div>
          <b>{bicim(s.deger)}</b>
        </div>
      )}
    </div>
  );
}

/** Yatay çubuk listesi (kategori karşılaştırma). */
export function CubukListe({ satirlar, bicim = sayi, bos = "Veri yok" }: {
  satirlar: { ad: ReactNode; deger: number; alt?: ReactNode }[]; bicim?: (n: number) => string; bos?: string;
}) {
  const enCok = Math.max(1, ...satirlar.map((s) => s.deger));
  const toplam = satirlar.reduce((t, s) => t + s.deger, 0) || 1;
  if (!satirlar.length) return <p className="soluk">{bos}</p>;
  return (
    <div className="cubuk-liste">
      {satirlar.map((s, i) => (
        <div key={i} className="cubuk-satir" title={`%${Math.round((100 * s.deger) / toplam)}`}>
          <span className="cubuk-ad">{s.ad}</span>
          <div className="cubuk-yol"><div style={{ width: `${(100 * s.deger) / enCok}%` }} /></div>
          <span className="cubuk-deger">{bicim(s.deger)}{s.alt && <small className="soluk"> {s.alt}</small>}</span>
        </div>
      ))}
    </div>
  );
}

/** 24 saatlik yoğunluk şeridi. */
export function SaatIsi({ saatler }: { saatler: number[] }) {
  const enCok = Math.max(1, ...saatler);
  return (
    <div className="saatler">
      {saatler.map((n, h) => (
        <div key={h} title={`${String(h).padStart(2, "0")}:00 · ${n} fal`}>
          <div className="saat-kutu" style={{ opacity: n ? 0.15 + (0.85 * n) / enCok : 0.06 }} />
          {h % 3 === 0 && <span>{String(h).padStart(2, "0")}</span>}
        </div>
      ))}
    </div>
  );
}

/** Önceki döneme göre değişim rozeti. */
export function Degisim({ simdi, onceki }: { simdi: number; onceki: number }) {
  if (!onceki && !simdi) return null;
  if (!onceki) return <span className="degisim yesil">yeni</span>;
  const y = Math.round((100 * (simdi - onceki)) / onceki);
  return <span className={`degisim ${y > 0 ? "yesil" : y < 0 ? "kirmizi" : "soluk"}`}>{y > 0 ? "▲" : y < 0 ? "▼" : "•"} %{Math.abs(y)}</span>;
}
