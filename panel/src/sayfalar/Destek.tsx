import { useEffect, useState } from "react";
import { Bos, Durum, HataKutu, Sekmeler, usePanel, useVeri, Yukleniyor } from "../ortak";
import { git, supabase, tarih } from "../supabase";
import { TelegramKutusu } from "./TelegramKutusu";

type Talep = { id: number; user_id: string; konu: string; mesaj: string; siparis_no: string | null; durum: string; yanit: string | null;
  olusturuldu: string; profiller: { ad: string | null; fal_hakki: number } | null };

const HAZIR = [
  "Merhaba, ödemen onaylandı ve fal hakkın hesabına tanımlandı. İyi fallar dileriz ✨",
  "Merhaba, yaşadığın sorun için özür dileriz. Hesabına 1 fal hakkı hediye ettik.",
  "Merhaba, sipariş numaranı ve ödeme dekontunu paylaşır mısın? Hemen kontrol edelim.",
  "Merhaba, uygulamayı güncelleyip tekrar dener misin? Sorun devam ederse bize yaz.",
];

export function Destek({ odakId }: { odakId?: number }) {
  const { rol, tam } = usePanel();
  const yazabilir = rol === "tam" || rol === "destek";
  const [durum, setDurum] = useState(odakId ? "" : "acik");
  const [yanitlar, setYanitlar] = useState<Record<number, string>>({});
  const { veri, hata, yukleniyor, yenile } = useVeri(async () => {
    let q = supabase.from("destek_talepleri").select("*, profiller(ad, fal_hakki)").order("olusturuldu", { ascending: false }).limit(200);
    if (durum) q = q.eq("durum", durum);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as Talep[];
  }, [durum]);
  useEffect(() => {
    if (odakId && veri) document.getElementById(`talep-${odakId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [odakId, veri]);
  const guncelle = async (t: Talep, yeni: Partial<Talep>) => {
    const { error } = await supabase.from("destek_talepleri").update(yeni).eq("id", t.id);
    if (error) alert(error.message); else { setYanitlar({ ...yanitlar, [t.id]: "" }); yenile(); }
  };
  return (
    <>
      <div className="baslik-satir"><h1>Destek</h1></div>
      {tam && <TelegramKutusu />}
      <Sekmeler deger={durum} degis={setDurum} secenekler={[["acik", "Açık"], ["yanitlandi", "Yanıtlandı"], ["kapandi", "Kapandı"], ["", "Hepsi"]]} />
      <div style={{ height: 14 }} />
      {hata && <HataKutu mesaj={hata} />}
      {!veri && yukleniyor && <Yukleniyor />}
      {veri && veri.length === 0 && <Bos>{durum === "acik" ? "Açık talep yok 🎉" : "Talep yok."}</Bos>}
      {veri?.map((t) => (
        <div key={t.id} id={`talep-${t.id}`} className={`kart talep ${odakId === t.id ? "odak" : ""}`}>
          <div className="satir" style={{ justifyContent: "space-between", marginBottom: 6 }}>
            <b>#{t.id} · {t.konu}</b><span><Durum d={t.durum} /> <span className="soluk kucuk">{tarih(t.olusturuldu)}</span></span>
          </div>
          <div className="soluk kucuk" style={{ marginBottom: 8 }}>
            <a onClick={() => git(`kullanici/${t.user_id}`)}>{t.profiller?.ad ?? "İsimsiz kullanıcı"}</a>
            {t.profiller && <> · {t.profiller.fal_hakki} fal hakkı</>}
            {t.siparis_no && <> · Sipariş: <a onClick={() => git("satislar/hepsi")} className="altin">{t.siparis_no}</a></>}
          </div>
          <p style={{ whiteSpace: "pre-wrap", marginTop: 0 }}>{t.mesaj}</p>
          {t.yanit && <div className="yanit">↪ {t.yanit}</div>}
          {yazabilir && t.durum !== "kapandi" && (
            <>
              <div className="filtreler" style={{ margin: "10px 0 6px" }}>
                {HAZIR.map((h, i) => <button key={i} className="chip-dugme" title={h} onClick={() => setYanitlar({ ...yanitlar, [t.id]: h })}>Hazır yanıt {i + 1}</button>)}
              </div>
              <textarea rows={3} placeholder="Yanıt yaz…" value={yanitlar[t.id] ?? ""} onChange={(e) => setYanitlar({ ...yanitlar, [t.id]: e.target.value })} />
              <div className="satir" style={{ marginTop: 8, marginBottom: 0 }}>
                <button className="dugme" disabled={!yanitlar[t.id]?.trim()} onClick={() => guncelle(t, { yanit: yanitlar[t.id].trim(), durum: "yanitlandi" })}>Yanıtla</button>
                <button className="dugme ince" onClick={() => guncelle(t, { durum: "kapandi" })}>Kapat</button>
              </div>
            </>
          )}
          {yazabilir && t.durum === "kapandi" && <button className="dugme ince" onClick={() => guncelle(t, { durum: "acik" })}>Yeniden aç</button>}
        </div>
      ))}
    </>
  );
}
