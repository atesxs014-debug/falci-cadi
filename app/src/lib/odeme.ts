import { router } from "expo-router";
import { fonksiyon } from "./supabase";

export type OdemeOturumu = { siparis_no: string; adres: string; form?: { adres: string; govde: string } | null };

// Ödeme adresi bilerek ekran parametresiyle taşınmaz: dışarıdan bir falcicadi:// bağlantısı, ödeme ekranında
// sahte bir sayfa açamasın. Uygulama yeniden başlarsa oturum kaybolur, sonuç ekranı siparişi yine takip eder.
let oturum: OdemeOturumu | null = null;
export const odemeOturumu = (siparis?: string) => (oturum && oturum.siparis_no === siparis ? oturum : null);

/** Siparişi açar ve uygulama içindeki Shopier ödeme ekranına geçer. */
export async function odemeyeGit(govde: Record<string, unknown>): Promise<void> {
  oturum = await fonksiyon<OdemeOturumu>("odeme-baslat", govde);
  router.push(`/odeme-sayfasi?siparis=${oturum.siparis_no}`);
}

/** Sunucuya sorar; Shopier bildirimi gelmediyse sunucu Shopier'e doğrudan bakar. Bağlantı yoksa null. */
export async function odemeDurumu(siparis: string): Promise<string | null> {
  try { return (await fonksiyon<{ durum: string }>("odeme-kontrol", { siparis })).durum; } catch { return null; }
}
