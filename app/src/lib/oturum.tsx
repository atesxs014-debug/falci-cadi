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
  seriHediye: boolean;
};

const Baglam = createContext<Durum>({ oturum: null, profil: null, ayarlar: null, hazir: false, yenile: async () => {}, seriHediye: false });

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [oturum, setOturum] = useState<Session | null>(null);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [ayarlar, setAyarlar] = useState<Ayarlar | null>(null);
  const [hazir, setHazir] = useState(false);
  const [seriHediye, setSeriHediye] = useState(false);

  const yenile = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setProfil(null); return; }
    const { data } = await supabase.from("profiller").select("*").eq("id", session.user.id).single();
    setProfil(data as Profil | null);
  }, []);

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
      if (data.session) {
        const { data: s } = await supabase.rpc("giris_kaydet");
        if ((s as { hediye?: boolean } | null)?.hediye) setSeriHediye(true);
        await yenile();
      }
      setHazir(true);
    });
    const { data: dinleyici } = supabase.auth.onAuthStateChange((_olay, yeni) => {
      setOturum(yeni);
      if (yeni) {
        supabase.rpc("giris_kaydet").then(() => yenile());
      } else setProfil(null);
    });
    return () => dinleyici.subscription.unsubscribe();
  }, [yenile]);

  return <Baglam.Provider value={{ oturum, profil, ayarlar, hazir, yenile, seriHediye }}>{children}</Baglam.Provider>;
}

export const useOturum = () => useContext(Baglam);
