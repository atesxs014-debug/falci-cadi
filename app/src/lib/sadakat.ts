import { supabase } from "./supabase";

/** Alana indirim: kendi aldığın `adet1` üründe %`yuzde1`, `adet2` üründe %`yuzde2`; adet2'den sonra sayım baştan başlar. */
export type SadakatDurumu = { acik: boolean; adet1: number; yuzde1: number; adet2: number; yuzde2: number; alinan: number; hak1: number; hak2: number };

/** Sunucuda kurulu değilse ya da okunamazsa null; ekranlar bölümü göstermez. */
export async function sadakatDurumu(): Promise<SadakatDurumu | null> {
  const { data, error } = await supabase.rpc("sadakat_durumu");
  return error ? null : (data as SadakatDurumu);
}

/** Şimdi kullanılabilecek en yüksek indirim yüzdesi (yoksa 0). Kazanılmış hak, sistem kapatılsa da geçer. */
export const sadakatHakki = (d: SadakatDurumu | null) => (!d ? 0 : d.hak2 > 0 ? d.yuzde2 : d.hak1 > 0 ? d.yuzde1 : 0);
