import type { IkonAdi } from "@/components/Ikon";
import type { FalTuru } from "./supabase";
import { renk } from "./tema";

export const TUR_BILGI: Record<FalTuru, { ad: string; renk: string; ikon: IkonAdi }> = {
  kahve: { ad: "Kahve Falı", renk: renk.altin, ikon: "yildiz" },
  tarot: { ad: "Tarot", renk: renk.lila, ikon: "yildiz" },
  ruya: { ad: "Rüya Yorumu", renk: "#a5b4fc", ikon: "ay" },
  el: { ad: "El Falı", renk: "#fdba74", ikon: "el" },
  ask: { ad: "Aşk Uyumu", renk: renk.pembe, ikon: "kalp" },
  yildizname: { ad: "Yıldızname", renk: "#fde68a", ikon: "yildiz" },
};

