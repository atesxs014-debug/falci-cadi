import { Text, View } from "react-native";
import { Ikon } from "@/components/Ikon";
import { Dugme, Kart, T } from "@/components/Ui";
import { oneriKalan, urunOner, type OneriDurumu } from "@/lib/oneri";
import { renk, yazi } from "@/lib/tema";

/** "Öner, indirim kazan" kartı: kod, ilerleme ve paylaşma. Yalnızca kişinin kendi koduyla yapılan satışlar sayılır. */
export function OneriKarti({ d, urun }: { d: OneriDurumu; urun?: { id: number; ad: string } }) {
  const biriken = d.satis % d.adet;
  if (!d.acik && d.hak < 1) return null;
  return (
    <Kart style={{ marginTop: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Ikon ad="hediye" boyut={22} renk={renk.altin} />
        <View style={{ flex: 1 }}>
          <T tur="kalin">Öner, %{d.yuzde} indirim kazan</T>
          {d.acik && <T tur="soluk" style={{ fontSize: 12 }}>Kodunla satılan her {d.adet} üründe, seçtiğin bir ürünü %{d.yuzde} indirimli alırsın.</T>}
        </View>
      </View>
      {d.hak > 0 && <T tur="altin" style={{ fontSize: 13, marginTop: 8 }}>{d.hak} indirim hakkın var. Ürün sayfasında kullanabilirsin ✦</T>}
      {d.acik && (
        <>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: d.adet, now: biriken }} style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.1)", marginTop: 12, overflow: "hidden" }}>
            <View style={{ width: `${(100 * biriken) / d.adet}%`, height: 8, backgroundColor: renk.altin }} />
          </View>
          <T tur="soluk" style={{ fontSize: 12, marginTop: 6 }}>Toplam {d.satis} satış · sonraki indirime {oneriKalan(d)} ürün kaldı</T>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
            <View style={{ flex: 1, borderWidth: 1.5, borderStyle: "dashed", borderColor: renk.altin, borderRadius: 16, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: yazi.baslik, letterSpacing: 2, color: renk.altin, fontSize: 16 }}>{d.kod}</Text>
            </View>
            <Dugme yazi={urun ? "Bu ürünü öner" : "Paylaş"} ikon="paylas" onPress={() => urunOner(d, urun)} />
          </View>
          <T tur="soluk" style={{ fontSize: 12, marginTop: 8 }}>Yalnızca senin kodunla ödenen ürünler sayılır, iade edilenler düşer. Nakde çevrilmez; katılmak ücretsizdir ve ürün alman gerekmez.</T>
        </>
      )}
    </Kart>
  );
}
