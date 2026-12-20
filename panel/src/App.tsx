import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { PanelBaglam, type Rol } from "./ortak";
import { Ayarlar } from "./sayfalar/Ayarlar";
import { Bildirim } from "./sayfalar/Bildirim";
import { Destek } from "./sayfalar/Destek";
import { Fallar } from "./sayfalar/Fallar";
import { GenelBakis } from "./sayfalar/GenelBakis";
import { Kazanc } from "./sayfalar/Kazanc";
import { Kodlar } from "./sayfalar/Kodlar";
import { Mistik } from "./sayfalar/Mistik";
import { KullaniciDetay, Kullanicilar } from "./sayfalar/Kullanicilar";
import { ReklamDavet } from "./sayfalar/ReklamDavet";
import { Satislar } from "./sayfalar/Satislar";
import { ROL_AD, Yoneticiler } from "./sayfalar/Yoneticiler";
import { rpc, supabase } from "./supabase";

type Menu = { yol: string; ad: string; ikon: string; rozet?: "destek" | "satis" | "hatali_fal" };
const MENU: Menu[] = [
  { yol: "genel", ad: "Genel Bakış", ikon: "◈" },
  { yol: "kullanicilar", ad: "Kullanıcılar", ikon: "☺" },
  { yol: "fallar", ad: "Fallar", ikon: "☕", rozet: "hatali_fal" },
  { yol: "satislar", ad: "Satışlar", ikon: "₺", rozet: "satis" },
  { yol: "mistik", ad: "Mistik Ürünler", ikon: "🕯" },
  { yol: "destek", ad: "Destek", ikon: "✉", rozet: "destek" },
  { yol: "bildirim", ad: "Bildirimler", ikon: "🔔" },
  { yol: "kodlar", ad: "Kampanya Kodları", ikon: "🎟" },
  { yol: "reklam", ad: "Reklam ve Davet", ikon: "▶" },
  { yol: "kazanc", ad: "Altın Kazanma", ikon: "✦" },
  { yol: "ayarlar", ad: "Fiyatlar ve Ayarlar", ikon: "⚙" },
  { yol: "yoneticiler", ad: "Yöneticiler", ikon: "♛" },
];

const SON_SATIS = "panel.sonSatisGoruldu";

function useHash() {
  const [h, setH] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const d = () => { setH(location.hash.slice(1)); window.scrollTo(0, 0); };
    addEventListener("hashchange", d);
    return () => removeEventListener("hashchange", d);
  }, []);
  return h;
}

export function App() {
  const [oturum, setOturum] = useState<Session | null | undefined>(undefined);
  const [rol, setRol] = useState<Rol | null | undefined>(undefined);
  const [menuAcik, setMenuAcik] = useState(false);
  const [rozet, setRozet] = useState<{ destek: number; satis: number; hatali_fal: number }>({ destek: 0, satis: 0, hatali_fal: 0 });
  const hash = useHash();
  const [yol, param] = [hash.split("/")[0] || "genel", hash.split("/").slice(1).join("/")];

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setOturum(data.session));
    const { data } = supabase.auth.onAuthStateChange((_, s) => setOturum(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!oturum) return setRol(undefined);
    rpc<Rol | null>("yonetici_rol").then((r) => setRol(r ?? null)).catch(() =>
      // Eski veritabanı sürümü: rol fonksiyonu yoksa yönetici kontrolüne düş.
      supabase.rpc("yonetici_mi").then(({ data }) => setRol(data ? "tam" : null)));
  }, [oturum?.user.id]);

  const yenileRozet = useCallback(() => {
    if (!rol) return;
    rpc<{ destek: number; satis: number; hatali_fal: number; son_satis: string | null }>("yonetim_rozetler", { son_satis: localStorage.getItem(SON_SATIS) })
      .then((r) => setRozet(r)).catch(() => {});
  }, [rol]);
  useEffect(() => {
    yenileRozet();
    const t = setInterval(yenileRozet, 60_000);
    return () => clearInterval(t);
  }, [yenileRozet]);
  useEffect(() => {
    if (yol === "satislar") { localStorage.setItem(SON_SATIS, new Date().toISOString()); setRozet((r) => ({ ...r, satis: 0 })); }
    setMenuAcik(false);
  }, [yol]);
  useEffect(() => {
    const toplam = rozet.destek + rozet.satis;
    document.title = `${toplam ? `(${toplam}) ` : ""}Falcı Cadı · Yönetim`;
  }, [rozet]);

  if (oturum === undefined) return null;
  if (!oturum) return <Giris />;
  if (rol === undefined) return <div className="giris"><span className="donen altin">✦</span></div>;
  if (rol === null) return (
    <div className="giris"><h2>Yetkin yok</h2><p className="soluk">{oturum.user.email} yönetici listesinde değil.</p>
      <button className="dugme" onClick={() => supabase.auth.signOut()}>Çıkış</button></div>
  );

  let sayfa: ReactNode;
  switch (yol) {
    case "kullanicilar": sayfa = <Kullanicilar />; break;
    case "kullanici": sayfa = <KullaniciDetay id={param} />; break;
    case "fallar": sayfa = <Fallar durumIlk={param} />; break;
    case "satislar": sayfa = <Satislar durumIlk={param === "hepsi" ? "" : param || "odendi"} />; break;
    case "mistik": sayfa = <Mistik sekmeIlk={param} />; break;
    case "destek": sayfa = <Destek odakId={Number(param) || undefined} />; break;
    case "bildirim": sayfa = <Bildirim />; break;
    case "kodlar": sayfa = <Kodlar />; break;
    case "reklam": sayfa = <ReklamDavet />; break;
    case "kazanc": sayfa = <Kazanc />; break;
    case "ayarlar": sayfa = <Ayarlar />; break;
    case "yoneticiler": sayfa = <Yoneticiler />; break;
    default: sayfa = <GenelBakis />;
  }
  const aktif = yol === "kullanici" ? "kullanicilar" : yol;
  const toplamRozet = rozet.destek + rozet.satis;

  return (
    <PanelBaglam.Provider value={{ rol, tam: rol === "tam", uid: oturum.user.id, yenileRozet }}>
      <div className="yerlesim">
        <header className="ust-cubuk">
          <button className="menu-dugme" onClick={() => setMenuAcik(true)} aria-label="Menü">☰{toplamRozet > 0 && <i className="rozet-nokta" />}</button>
          <span className="logo">✦ Falcı Cadı</span>
          <span />
        </header>
        {menuAcik && <div className="menu-arka" onClick={() => setMenuAcik(false)} />}
        <nav className={menuAcik ? "acik" : ""}>
          <div className="logo">✦ Falcı Cadı <small>Yönetim</small></div>
          {MENU.map((m) => (
            <a key={m.yol} href={`#${m.yol}`} className={aktif === m.yol ? "secili" : ""} onClick={() => setMenuAcik(false)}>
              <span className="ikon">{m.ikon}</span>{m.ad}
              {m.rozet && rozet[m.rozet] > 0 && <span className={`rozet ${m.rozet === "hatali_fal" ? "kirmizi-zemin" : ""}`}>{rozet[m.rozet]}</span>}
            </a>
          ))}
          <div className="nav-alt">
            <div className="soluk kucuk tek-satir">{oturum.user.email}</div>
            <div className="kucuk altin">{ROL_AD[rol]}</div>
            <button className="dugme ince" onClick={() => supabase.auth.signOut()}>Çıkış</button>
          </div>
        </nav>
        <main key={hash}>{sayfa}</main>
      </div>
    </PanelBaglam.Provider>
  );
}

function Giris() {
  const [eposta, setEposta] = useState(""); const [sifre, setSifre] = useState(""); const [hata, setHata] = useState(""); const [bekle, setBekle] = useState(false);
  return (
    <form className="giris" onSubmit={async (e) => {
      e.preventDefault(); setBekle(true);
      const { error } = await supabase.auth.signInWithPassword({ email: eposta.trim(), password: sifre });
      setBekle(false);
      setHata(error ? (error.message.includes("banned") ? "Bu hesap engellenmiş" : "E-posta veya şifre hatalı") : "");
    }}>
      <div className="logo buyuk">✦</div>
      <h2>Falcı Cadı · Yönetim</h2>
      <input placeholder="E-posta" type="email" autoComplete="username" value={eposta} onChange={(e) => setEposta(e.target.value)} />
      <input placeholder="Şifre" type="password" autoComplete="current-password" value={sifre} onChange={(e) => setSifre(e.target.value)} />
      {hata && <span className="kirmizi">{hata}</span>}
      <button className="dugme" disabled={bekle}>{bekle ? "…" : "Giriş"}</button>
    </form>
  );
}
