import type { IkonAdi } from "@/components/Ikon";
import type { FalTuru } from "./supabase";
import { renk } from "./tema";

export const TUR_BILGI: Record<FalTuru, { ad: string; renk: string; ikon: IkonAdi }> = {
  kahve: { ad: "Kahve Falı", renk: renk.altin, ikon: "fincan" },
  tarot: { ad: "Tarot", renk: renk.lila, ikon: "tarot" },
  ruya: { ad: "Rüya Yorumu", renk: renk.mavi, ikon: "ay" },
  el: { ad: "El Falı", renk: renk.turuncu, ikon: "el" },
  ask: { ad: "Aşk Uyumu", renk: renk.pembe, ikon: "kalp" },
  yildizname: { ad: "Yıldızname", renk: renk.sari, ikon: "yildiz" },
};

