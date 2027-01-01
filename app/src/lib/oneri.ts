import { Share } from "react-native";
import { kisaLink, uygulamaLinki } from "./sabit";
import { supabase } from "./supabase";

/** Öneri indirimi: kişinin koduyla satılan her `adet` üründe bir kez %`yuzde` indirim hakkı (tek kademeli, para ödenmez). */
export type OneriDurumu = { acik: boolean; adet: number; yuzde: number; kod: string; satis: number; kullanilan: number; hak: number };

/** Sunucuda kurulu değilse ya da okunamazsa null; ekranlar öneri bölümünü göstermez. */
export async function oneriDurumu(): Promise<OneriDurumu | null> {
  const { data, error } = await supabase.rpc("oneri_durumu");
  return error ? null : (data as OneriDurumu);
}

/** Bir sonraki indirime kaç satış kaldı (1…adet). */
export const oneriKalan = (d: OneriDurumu) => d.adet - (d.satis % d.adet);

/** Ürün linki: {site}/CADI-AB12?urun=12 uygulamada ürünü kod dolu olarak açar. Metin, önerenin kazancını açıkça söyler. */
export const urunOner = (d: OneriDurumu, urun?: { id: number; ad: string }) => Share.share({
  message: `🕯 Cadı Mağazası'ndan ${urun ? `${urun.ad} ürününü` : "bu ürünleri"} sana öneriyorum. Öneri kodum: ${d.kod}\n👉 ${kisaLink(uygulamaLinki(d.kod))}?urun=${urun?.id ?? ""}\n(Kodumla yapılan alışverişler bana indirim kazandırır.)`,
}).catch(() => {});
