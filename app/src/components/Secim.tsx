import { useState } from "react";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { renk, yazi } from "@/lib/tema";
import { Ikon, type IkonAdi } from "./Ikon";
import { s } from "./Ui";

/** Açılır liste: dokununca alttan seçenekler açılır. */
export function Secim({ etiket, deger, secenekler, onSec, ikon, ikonRenk = renk.lila, yerTutucu = "Seç" }: {
  etiket: string; deger: string | null; secenekler: readonly string[]; onSec: (d: string) => void; ikon: IkonAdi; ikonRenk?: string; yerTutucu?: string;
}) {
  const [acik, setAcik] = useState(false);
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={s.etiket}>{etiket}</Text>
      <Pressable onPress={() => setAcik(true)} accessibilityRole="button" accessibilityLabel={`${etiket}: ${deger ?? "seçilmedi"}`} style={[s.girdi, { flexDirection: "row", alignItems: "center", gap: 10 }]}>
        <Ikon ad={ikon} boyut={18} renk={ikonRenk} />
        <Text style={{ flex: 1, color: deger ? renk.metin : renk.cokSoluk, fontFamily: deger ? yazi.kalin : yazi.normal, fontSize: 14 }}>{deger ?? yerTutucu}</Text>
        <Text style={{ color: renk.cokSoluk }}>▾</Text>
      </Pressable>
      <Modal visible={acik} transparent animationType="slide" onRequestClose={() => setAcik(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={() => setAcik(false)} />
        <View style={{ maxHeight: "60%", backgroundColor: renk.kart, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: 30 }}>
          <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 15, padding: 16 }}>{etiket}</Text>
          <FlatList data={secenekler as string[]} keyExtractor={(x) => x} renderItem={({ item }) => (
            <Pressable onPress={() => { onSec(item); setAcik(false); }} style={{ paddingVertical: 13, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.05)" }}>
              <Text style={{ color: item === deger ? renk.altin : renk.metin, fontFamily: yazi.orta, fontSize: 15 }}>{item}</Text>
            </Pressable>
          )} />
        </View>
      </Modal>
    </View>
  );
}
