import { useEffect, useState } from "react";
import { supabase } from "../supabase";

type Durum = { bot: string | null; bagli: boolean; kisi: string | null; link: string | null };

async function cagir(govde: Record<string, unknown>): Promise<Durum> {
  const { data, error } = await supabase.functions.invoke("telegram", { body: govde });
  if (error) {
    const yanit = (error as { context?: Response }).context;
    const c = await yanit?.json?.().catch(() => null);
    throw new Error(c?.hata ?? "Bağlantı kurulamadı, tekrar dene.");
  }
  return data as Durum;
}

/** Destek mesajlarının Telegram'a düşmesi için kurulum ve durum kutusu (yalnız tam yetkili). */
export function TelegramKutusu() {
  const [d, setD] = useState<Durum | null>(null);
  const [acik, setAcik] = useState(false);
  const [token, setToken] = useState("");
  const [sohbet, setSohbet] = useState("");
  const [bekle, setBekle] = useState(false);
  const [mesaj, setMesaj] = useState<{ hata?: boolean; yazi: string } | null>(null);
  useEffect(() => { cagir({ islem: "durum" }).then(setD).catch((h) => setMesaj({ hata: true, yazi: (h as Error).message })); }, []);

  const yap = async (govde: Record<string, unknown>, basari?: string) => {
    setBekle(true); setMesaj(null);
    try { setD(await cagir(govde)); setToken(""); setSohbet(""); setAcik(false); if (basari) setMesaj({ yazi: basari }); }
    catch (h) { setMesaj({ hata: true, yazi: (h as Error).message }); }
    setBekle(false);
  };
  const kaldir = () => confirm("Telegram bağlantısı kaldırılsın mı? Destek mesajları yalnızca panelde görünür.") && yap({ islem: "kaldir" }, "Bağlantı kaldırıldı.");

  return (
    <div className="kart dikey" style={{ marginBottom: 14 }}>
      <div className="satir" style={{ justifyContent: "space-between", margin: 0 }}>
        <b>Telegram bildirimi</b>
        {d?.bagli ? <span className="yesil kucuk">● Bağlı</span>
          : d && !acik && !d.bot ? <button className="dugme ince" onClick={() => setAcik(true)}>Kur</button> : null}
      </div>
      {d?.bagli && !acik && (
        <>
          <div className="soluk kucuk">Yeni destek mesajları @{d.bot} botundan <b>{d.kisi}</b> sohbetine düşüyor.</div>
          <div className="satir" style={{ margin: 0 }}>
            <button className="dugme ince" disabled={bekle} onClick={() => yap({ islem: "dene" }, "Deneme mesajı gönderildi ✓")}>Deneme gönder</button>
            <button className="dugme ince" disabled={bekle} onClick={() => setAcik(true)}>Değiştir</button>
            <button className="dugme ince" disabled={bekle} onClick={kaldir}>Bağlantıyı kaldır</button>
          </div>
        </>
      )}
      {d && acik && (
        <form className="dikey" onSubmit={(e) => { e.preventDefault(); yap({ islem: "kur", token, sohbet }, sohbet.trim() ? "Bağlandı ✓ Telegram'ına bir mesaj gönderdik." : undefined); }}>
          <label>Bot token
            <input autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={d.bot ? `@${d.bot} kayıtlı, değişmeyecekse boş bırak` : "123456:ABC…"} value={token} onChange={(e) => setToken(e.target.value)} />
            <span className="soluk kucuk">Telegram'da <a className="altin" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>'ın verdiği anahtar.</span>
          </label>
          <label>Chat ID
            <input autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="123456789" value={sohbet} onChange={(e) => setSohbet(e.target.value)} />
            <span className="soluk kucuk">Önce botunu açıp <b>Başlat</b>'a bas, yoksa bot sana yazamaz. Chat ID'ni bilmiyorsan boş bırak, sonraki adımda kendimiz buluruz.</span>
          </label>
          <div className="satir" style={{ margin: 0 }}>
            <button className="dugme" disabled={bekle || (!token.trim() && !(d.bot && sohbet.trim()))}>{bekle ? "…" : "Kaydet"}</button>
            {d.bot && <button type="button" className="dugme ince" onClick={() => setAcik(false)}>Vazgeç</button>}
          </div>
        </form>
      )}
      {d && !d.bagli && d.bot && !acik && (
        <>
          <div className="soluk kucuk">Botu aç ve <b>Başlat</b>'a bas. Sonra buraya dönüp “Bağla”ya dokun.</div>
          <div className="satir" style={{ margin: 0 }}>
            {d.link && <a className="dugme ince" href={d.link} target="_blank" rel="noreferrer">@{d.bot} botunu aç</a>}
            <button className="dugme" disabled={bekle} onClick={() => yap({ islem: "bagla" }, "Bağlandı ✓ Telegram'ına bir mesaj gönderdik.")}>{bekle ? "…" : "Bağla"}</button>
            <button className="dugme ince" disabled={bekle} onClick={() => setAcik(true)}>Chat ID yaz</button>
            <button className="dugme ince" disabled={bekle} onClick={kaldir}>Vazgeç</button>
          </div>
        </>
      )}
      {mesaj && <span className={`kucuk ${mesaj.hata ? "kirmizi" : "altin"}`}>{mesaj.yazi}</span>}
    </div>
  );
}
