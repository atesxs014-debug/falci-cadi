import { falLinki, kisaLink, uygulamaLinki } from "./sabit";
import type { Fal } from "./supabase";
import { TUR_BILGI } from "./turler";

/** Paylaşılan fal linkinden gelen arkadaş davet kodu; kayıt ekranında kendiliğinden doldurulur. */
export const BEKLEYEN_DAVET = "bekleyen_davet_kodu";

/** Paylaşılan linkin uzun hâli: fal kodu varsa falın sayfası, yoksa davet kodlu indirme sayfası. */
export const paylasimLinki = (kod: string | null, davetKodu?: string) => (kod ? falLinki(kod) : uygulamaLinki(davetKodu));

/** Yorumun ilk bir iki cümlesi: merak uyandıracak kadar, hepsini vermeden. */
export function kisaYorum(yorum: string | null | undefined, sinir = 170) {
  // Başlıkları at; ilk paragraf genelde selam + niyetin tekrarı olduğundan, birden çok paragraf varsa atla
  // (web sayfasındaki paylasilan_fal ile aynı mantık).
  const paragraflar = (yorum ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !p.startsWith("#"));
  const secilen = paragraflar.length > 2 ? paragraflar.slice(1) : paragraflar;
  const duz = secilen.join(" ").replace(/[#*_>]+/g, "").replace(/\s+/g, " ").trim();
  if (duz.length <= sinir) return duz;
  const kes = duz.slice(0, sinir);
  const nokta = Math.max(kes.lastIndexOf(". "), kes.lastIndexOf("! "), kes.lastIndexOf("? "));
  return nokta > 60 ? kes.slice(0, nokta + 1) : kes.replace(/\s\S*$/, "") + "…";
}

/**
 * Dışarıya gidecek mesaj: kısa ve tek linkli. Fal sayfası paylaşanın davet kodunu da gösterdiği için
 * ayrıca "uygulamayı indir" linki eklenmez. Link "https://" olmadan yazılır (WhatsApp, Telegram, iMessage
 * yine tıklanabilir yapar), böylece mesajda daha kısa görünür. `link` verilirse (is.gd kısa linki) o yazılır.
 */
export function paylasimMetni(fal: Fal, kod: string | null, davetKodu?: string, davetliAltin = 100, link?: string | null) {
  const tur = TUR_BILGI[fal.tur].ad;
  const satirlar = [
    `🔮 Cadının Fısıltısı ${tur.toLocaleLowerCase("tr")} falıma baktı…`,
    fal.ozet ? `✨ “${fal.ozet}”` : null,
    `👉 ${kisaLink(link || paylasimLinki(kod, davetKodu))}`,
    davetKodu ? `🎁 Davet kodum ${davetKodu}, ilk falında sana ${davetliAltin} Altın hediye!` : null,
  ];
  return satirlar.filter(Boolean).join("\n");
}
