import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { supabase, type Profil, type Urun } from "./supabase";

type Ayarlar = {
  urunler: Record<string, Urun>;
  reklam: { gereken_reklam: number; bekleme_saat: number; /** 1: gerçek reklam yoksa test reklamı göster */ test_reklam?: number };
  sohbet: { gunluk_ucretsiz_mesaj?: number; reklam_mesaj?: number; gunluk_reklam_siniri?: number };
  seri: { odul_gunu: number };
  davet?: { davetci_altin?: number; davetli_altin?: number; max_odul?: number };
  mistik?: { altin_max_yuzde?: number; acik?: boolean };
  /** Sesli yorum (ElevenLabs): acik=1 olunca uygulamada görünür. */
  ses?: { acik?: number };
  kazan?: { reklam_altin?: number; anket_altin?: number; degerlendirme_altin?: number; degerlendirme_min_harf?: number };
};

type Durum = {
  oturum: Session | null;
  profil: Profil | null;
  ayarlar: Ayarlar | null;
  hazir: boolean;
  yenile: () => Promise<void>;
  /** Oturum var ama profil bir türlü okunamadı (ör. internet yok). */
  profilHatasi: boolean;
  seriHediye: boolean;
};

const Baglam = createContext<Durum>({ oturum: null, profil: null, ayarlar: null, hazir: false, yenile: async () => {}, profilHatasi: false, seriHediye: false });

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [oturum, setOturum] = useState<Session | null>(null);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [ayarlar, setAyarlar] = useState<Ayarlar | null>(null);
  const [hazir, setHazir] = useState(false);
  const [seriHediye, setSeriHediye] = useState(false);
  const [profilHatasi, setProfilHatasi] = useState(false);

  const yenile = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setProfil(null); return; }
    const { data } = await supabase.from("profiller").select("*").eq("id", session.user.id).single();
    // Bağlantı bir an kesilirse eldeki profil korunur; silinseydi uygulama yükleniyor ekranında takılırdı.
    if (data) setProfil(data as Profil);
    setProfilHatasi(!data);
  }, []);

  // Günlük giriş serisi. Ödülü hangi çağrı aldıysa kutlama ondan gösterilir.
  const girisKaydet = useCallback(async () => {
    const { data } = await supabase.rpc("giris_kaydet");
    if ((data as { hediye?: boolean } | null)?.hediye) setSeriHediye(true);
    await yenile();
  }, [yenile]);

  // Fiyatlar ve kurallar: açılışta, giriş yapınca ve uygulamaya dönünce okunur; okunamazsa birkaç kez yeniden denenir.
  const kullaniciNo = oturum?.user.id;
  useEffect(() => {
    let iptal = false, zaman: ReturnType<typeof setTimeout> | undefined;
    const oku = async (deneme = 0) => {
      clearTimeout(zaman);
      const { data } = await supabase.from("ayarlar").select("anahtar, deger");
      if (iptal) return;
      if (data?.length) setAyarlar(Object.fromEntries(data.map((r) => [r.anahtar, r.deger])) as Ayarlar);
      else if (deneme < 4) zaman = setTimeout(() => oku(deneme + 1), 2000 * (deneme + 1));
    };
    oku();
    const abone = AppState.addEventListener("change", (d) => { if (d === "active") oku(); });
    return () => { iptal = true; clearTimeout(zaman); abone.remove(); };
  }, [kullaniciNo]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setOturum(data.session);
      if (data.session) await girisKaydet();
      setHazir(true);
    });
    const { data: dinleyici } = supabase.auth.onAuthStateChange((_olay, yeni) => {
      setOturum(yeni);
      // Supabase bu işlev içinde beklenmesin diye sonraki adıma bırakılır.
      if (yeni) setTimeout(girisKaydet, 0);
      else { setProfil(null); setProfilHatasi(false); }
    });
    return () => dinleyici.subscription.unsubscribe();
  }, [girisKaydet]);

  // Uygulama kapatılmadan ertesi gün açılırsa da seri işlesin.
  useEffect(() => {
    if (!kullaniciNo) return;
    const abone = AppState.addEventListener("change", (d) => { if (d === "active") girisKaydet(); });
    return () => abone.remove();
  }, [kullaniciNo, girisKaydet]);

  // Profil okunamadıysa bağlantı gelene kadar arada bir yeniden dene.
  useEffect(() => {
    if (!profilHatasi || !kullaniciNo) return;
    const t = setInterval(yenile, 5000);
    return () => clearInterval(t);
  }, [profilHatasi, kullaniciNo, yenile]);

  return <Baglam.Provider value={{ oturum, profil, ayarlar, hazir, yenile, profilHatasi, seriHediye }}>{children}</Baglam.Provider>;
}

export const useOturum = () => useContext(Baglam);
