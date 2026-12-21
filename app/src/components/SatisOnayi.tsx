import * as WebBrowser from "expo-web-browser";
import { Pressable, Text, View } from "react-native";
import { Ikon } from "@/components/Ikon";
import { BELGE_ADRESI, SOZLESME_SURUMU } from "@/lib/sabit";
import { renk, yazi } from "@/lib/tema";

export type SatisOnayDurumu = { onBilgi: boolean; anlikIfa: boolean };

/** Ödeme düğmesinden hemen önce gösterilen zorunlu onaylar (Mesafeli Sözleşmeler Yönetmeliği m.5-6, m.15/1-ğ). */
export function SatisOnayi({ dijital, deger, degis }: { dijital: boolean; deger: SatisOnayDurumu; degis: (d: SatisOnayDurumu) => void }) {
  const ac = (yol: string) => () => WebBrowser.openBrowserAsync(`${BELGE_ADRESI}/${yol}`);
  const metin = { color: renk.metin, fontFamily: yazi.normal, fontSize: 12, lineHeight: 17 };
  const link = { color: renk.altin, fontFamily: yazi.cokKalin };
  return (
    <View style={{ marginTop: 14, gap: 4 }}>
      <Kutu secili={deger.onBilgi} onPress={() => degis({ ...deger, onBilgi: !deger.onBilgi })}>
        <Text style={metin}><Text style={link} onPress={ac("on-bilgilendirme")}>Ön Bilgilendirme Formu</Text>’nu ve <Text style={link} onPress={ac("mesafeli-satis")}>Mesafeli Satış Sözleşmesi</Text>’ni okudum, onaylıyorum.</Text>
      </Kutu>
      {dijital && (
        <Kutu secili={deger.anlikIfa} onPress={() => degis({ ...deger, anlikIfa: !deger.anlikIfa })}>
          <Text style={metin}>Altının ödeme onaylanır onaylanmaz hesabıma yüklenmesini istiyorum. Anında ifa edilen dijital hizmette cayma hakkı olmadığını biliyorum (kullanılmamış satın alınmış Altın için 14 günlük iade hakkım saklıdır).</Text>
        </Kutu>
      )}
    </View>
  );
}

export const satisOnayiTamam = (d: SatisOnayDurumu, dijital: boolean) => d.onBilgi && (!dijital || d.anlikIfa);
export const satisOnayiGovde = (d: SatisOnayDurumu, dijital: boolean) => ({ on_bilgi: d.onBilgi, anlik_ifa: dijital ? d.anlikIfa : null, surum: SOZLESME_SURUMU });

function Kutu({ secili, onPress, children }: { secili: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: secili }} style={{ flexDirection: "row", gap: 10, paddingVertical: 6 }}>
      <View style={{ width: 20, height: 20, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: secili ? renk.altin : "transparent", borderWidth: secili ? 0 : 1.5, borderColor: renk.mor, marginTop: 1 }}>
        {secili && <Ikon ad="tik" boyut={13} renk={renk.yazi} />}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}
