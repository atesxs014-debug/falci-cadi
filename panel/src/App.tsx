import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { Ayarlar, Bildirim, Destek, GenelBakis, Kullanicilar, Satislar } from "./sayfalar";

const SAYFALAR = { genel: ["Genel Bakış", GenelBakis], kullanici: ["Kullanıcılar", Kullanicilar], satis: ["Satışlar", Satislar],
  destek: ["Destek", Destek], bildirim: ["Bildirim Gönder", Bildirim], ayar: ["Fiyatlar ve Ayarlar", Ayarlar] } as const;
type Anahtar = keyof typeof SAYFALAR;

export function App() {
  const [oturum, setOturum] = useState<Session | null | undefined>(undefined);
  const [yonetici, setYonetici] = useState<boolean | null>(null);
  const [sayfa, setSayfa] = useState<Anahtar>("genel");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setOturum(data.session));
    const { data } = supabase.auth.onAuthStateChange((_, s) => setOturum(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!oturum) return setYonetici(null);
    supabase.rpc("yonetici_mi").then(({ data }) => setYonetici(!!data));
  }, [oturum]);

  if (oturum === undefined) return null;
  if (!oturum) return <Giris />;
  if (yonetici === false) return (
    <div className="giris"><h2>Yetkin yok</h2><p className="soluk">Bu hesap yönetici listesinde değil.</p>
      <button className="dugme" onClick={() => supabase.auth.signOut()}>Çıkış</button></div>
  );
  const [, Bilesen] = SAYFALAR[sayfa];
  return (
    <div className="yerlesim">
      <nav>
        <div className="logo">✦ Falcı Cadı</div>
        {(Object.keys(SAYFALAR) as Anahtar[]).map((k) => (
          <button key={k} className={k === sayfa ? "secili" : ""} onClick={() => setSayfa(k)}>{SAYFALAR[k][0]}</button>
        ))}
        <button onClick={() => supabase.auth.signOut()}>Çıkış</button>
      </nav>
      <main>{yonetici && <Bilesen />}</main>
    </div>
  );
}

function Giris() {
  const [eposta, setEposta] = useState(""); const [sifre, setSifre] = useState(""); const [hata, setHata] = useState("");
  return (
    <form className="giris" onSubmit={async (e) => {
      e.preventDefault();
      const { error } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
      setHata(error ? "E-posta veya şifre hatalı" : "");
    }}>
      <h2>Yönetim Paneli</h2>
      <input placeholder="E-posta" value={eposta} onChange={(e) => setEposta(e.target.value)} />
      <input placeholder="Şifre" type="password" value={sifre} onChange={(e) => setSifre(e.target.value)} />
      {hata && <span className="kirmizi">{hata}</span>}
      <button className="dugme">Giriş</button>
    </form>
  );
}
