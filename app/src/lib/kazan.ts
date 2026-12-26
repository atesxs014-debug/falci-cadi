import { supabase } from "./supabase";
import { kisaLink } from "./sabit";

export type Gorev = { k: string; ad: string; aciklama: string; altin: number; tamam: boolean; alindi: boolean };
export type AnketOzet = { id: string; baslik: string; aciklama: string | null; altin: number; soru: number };
export type KazanDurumu = {
  reklam: { altin: number; sinir: number; bugun: number };
  gorevler: Gorev[];
  anketler: AnketOzet[];
  degerlendirme: { altin: number; sinir: number; bugun: number; min_harf: number; fallar: { id: string; tur: string; olusturuldu: string }[] };
  davet: { kod: string; davetci_altin: number; davetli_altin: number; davet_edilen: number; odullu: number; kod_girildi: boolean };
  toplam_kazanc: number;
};
export type KazancSonuc = { basarili: boolean; mesaj: string; altin?: number; kazanilan?: number };

export async function kazanDurumu(): Promise<KazanDurumu | null> {
  const { data, error } = await supabase.rpc("kazan_durumu");
  if (error) { console.warn(error.message); return null; }
  return data as KazanDurumu;
}

/** Davet paylaşım metni: ödül miktarları sunucudaki ayardan gelir. */
export const davetMetni = (kod: string, davetliAltin: number, link: string) =>
  `🔮 Cadının Fısıltısı'nda falıma baktırdım, çok tuttu! Davet kodum ${kod}: ilk falında sana ${davetliAltin} Altın hediye 🎁\n👉 ${kisaLink(link)}`;
