import { Text, TextInput } from "react-native";
import { SAAT_HATASI, saatCoz, saatYaz, TARIH_HATASI, tarihCoz, tarihYaz } from "@/lib/girdi";
import { renk, yazi } from "@/lib/tema";
import { s } from "./Ui";

export function Hata({ children }: { children: string }) {
  return <Text accessibilityLiveRegion="polite" style={{ color: renk.kirmizi, fontFamily: yazi.orta, fontSize: 12, marginTop: 4, marginLeft: 4 }}>{children}</Text>;
}

/** Doğum tarihi ve saati. Yalnız rakam yazılır, nokta ve iki nokta kendiliğinden gelir. goster: eksikleri de hata olarak göster. */
export function DogumGirdisi({ tarih, setTarih, saat, setSaat, goster }: {
  tarih: string; setTarih: (d: string) => void; saat: string; setSaat: (d: string) => void; goster: boolean;
}) {
  const tarihHatali = !tarihCoz(tarih) && (goster || tarih.length >= 10);
  const saatHatali = !!saat && !saatCoz(saat) && (goster || saat.length >= 5);
  const hata = { borderColor: renk.kirmizi };
  return (
    <>
      <Text style={s.etiket}>Doğum tarihin (gün, ay, yıl)</Text>
      <TextInput style={[s.girdi, tarihHatali && hata]} value={tarih} onChangeText={(y) => setTarih(tarihYaz(y, tarih))} placeholder="14.10.2000"
        accessibilityLabel="Doğum tarihin" keyboardType="number-pad" placeholderTextColor={renk.cokSoluk} />
      {tarihHatali && <Hata>{TARIH_HATASI}</Hata>}
      <Text style={[s.etiket, { marginTop: 10 }]}>Doğum saatin (isteğe bağlı)</Text>
      <TextInput style={[s.girdi, saatHatali && hata]} value={saat} onChangeText={(y) => setSaat(saatYaz(y, saat))} placeholder="09:30"
        accessibilityLabel="Doğum saatin" keyboardType="number-pad" placeholderTextColor={renk.cokSoluk} />
      {saatHatali && <Hata>{SAAT_HATASI}</Hata>}
    </>
  );
}
