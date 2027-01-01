import { View } from "react-native";
import { Ikon } from "@/components/Ikon";
import { Kart, T } from "@/components/Ui";
import { sadakatHakki, type SadakatDurumu } from "@/lib/sadakat";
import { renk } from "@/lib/tema";

/** "Aldıkça kazan": kaç ürün alındı, sıradaki indirime kaç kaldı. */
export function SadakatKarti({ d }: { d: SadakatDurumu }) {
  const hak = sadakatHakki(d);
  if (!d.acik && !hak) return null;
  const biriken = d.alinan % d.adet2;
  const sonraki = biriken < d.adet1 ? { kalan: d.adet1 - biriken, yuzde: d.yuzde1 } : { kalan: d.adet2 - biriken, yuzde: d.yuzde2 };
  return (
    <Kart style={{ marginTop: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Ikon ad="hediye" boyut={22} renk={renk.altin} />
        <View style={{ flex: 1 }}>
          <T tur="kalin">Aldıkça kazan</T>
          {d.acik && <T tur="soluk" style={{ fontSize: 12 }}>{d.adet1} ürün alana %{d.yuzde1}, {d.adet2} ürün alana %{d.yuzde2} indirim. Sonraki bir ürününde geçer.</T>}
        </View>
      </View>
      {hak > 0 && <T tur="altin" style={{ fontSize: 13, marginTop: 8 }}>%{hak} indirimin hazır, ürün sayfasında kullan ✦</T>}
      {d.acik && (
        <>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: d.adet2, now: biriken }} style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.1)", marginTop: 10, overflow: "hidden" }}>
            <View style={{ width: `${(100 * biriken) / d.adet2}%`, height: 8, backgroundColor: renk.altin }} />
          </View>
          <T tur="soluk" style={{ fontSize: 12, marginTop: 6 }}>{d.alinan} ürün aldın · %{sonraki.yuzde} için {sonraki.kalan} ürün kaldı</T>
        </>
      )}
    </Kart>
  );
}
