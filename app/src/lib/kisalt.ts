import AsyncStorage from "@react-native-async-storage/async-storage";

const ONEK = "kisa_link:";

/**
 * Paylaşım linkini is.gd ile kısaltır (ör. https://is.gd/abc123). Aynı link için bir kez istenir,
 * sonra telefonda saklanır. Servis yanıt vermezse, hata dönerse ya da süre dolarsa null döner;
 * çağıran taraf o zaman sitenin kendi linkini kullanır.
 */
export async function linkiKisalt(link: string, sureMs = 4000): Promise<string | null> {
  try {
    const kayitli = await AsyncStorage.getItem(ONEK + link);
    if (kayitli) return kayitli;
  } catch {}
  const iptal = new AbortController();
  const zamanlayici = setTimeout(() => iptal.abort(), sureMs);
  try {
    const yanit = await fetch(`https://is.gd/create.php?format=json&url=${encodeURIComponent(link)}`, { signal: iptal.signal });
    if (!yanit.ok) return null;
    const veri = (await yanit.json()) as { shorturl?: string };
    const kisa = veri.shorturl;
    if (!kisa || !/^https:\/\/is\.gd\/\w+$/.test(kisa)) return null;
    AsyncStorage.setItem(ONEK + link, kisa).catch(() => {});
    return kisa;
  } catch {
    return null;
  } finally {
    clearTimeout(zamanlayici);
  }
}
