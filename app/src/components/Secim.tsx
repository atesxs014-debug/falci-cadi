import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from "react-native";
import { renk, yazi } from "@/lib/tema";
import { Ikon, type IkonAdi } from "./Ikon";
import { s } from "./Ui";

/** Aramada büyük/küçük harf ve Türkçe harf farkı gözetilmez: "sanli", "ŞANLI" → Şanlıurfa. */
const sade = (x: string) => x.replace(/[İIı]/g, "i").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Açılır liste: dokununca alttan seçenekler açılır. Uzun listelerde üstte arama kutusu çıkar. */
export function Secim({ etiket, deger, secenekler, onSec, ikon, ikonRenk = renk.lila, yerTutucu = "Seç" }: {
  etiket: string; deger: string | null; secenekler: readonly string[]; onSec: (d: string) => void; ikon: IkonAdi; ikonRenk?: string; yerTutucu?: string;
}) {
  const [acik, setAcik] = useState(false);
  const [ara, setAra] = useState("");
  const aramali = secenekler.length > 40;
  const gorunen = aramali && ara.trim() ? secenekler.filter((x) => sade(x).includes(sade(ara.trim()))) : secenekler;
  const kapat = () => { setAcik(false); setAra(""); };
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={s.etiket}>{etiket}</Text>
      <Pressable onPress={() => setAcik(true)} accessibilityRole="button" accessibilityLabel={`${etiket}: ${deger ?? "seçilmedi"}`} style={[s.girdi, { flexDirection: "row", alignItems: "center", gap: 10 }]}>
        <Ikon ad={ikon} boyut={18} renk={ikonRenk} />
        <Text style={{ flex: 1, color: deger ? renk.metin : renk.cokSoluk, fontFamily: deger ? yazi.kalin : yazi.normal, fontSize: 14 }}>{deger ?? yerTutucu}</Text>
        <Text style={{ color: renk.cokSoluk }}>▾</Text>
      </Pressable>
      <Modal visible={acik} transparent animationType="slide" onRequestClose={kapat}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={kapat} />
        <View style={{ ...(aramali ? { height: "75%" } : { maxHeight: "60%" }), backgroundColor: renk.kart, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: 30 }}>
          <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin, fontSize: 15, padding: 16 }}>{etiket}</Text>
          {aramali && (
            <TextInput style={[s.girdi, { marginHorizontal: 16, marginBottom: 10 }]} value={ara} onChangeText={setAra} placeholder="Ara" accessibilityLabel={`${etiket} ara`}
              autoCorrect={false} placeholderTextColor={renk.cokSoluk} />
          )}
          <FlatList keyboardShouldPersistTaps="handled" ListEmptyComponent={<Text style={{ color: renk.soluk, fontFamily: yazi.normal, padding: 18 }}>Sonuç bulunamadı.</Text>}
            data={gorunen as string[]} keyExtractor={(x) => x} renderItem={({ item }) => (
            <Pressable onPress={() => { onSec(item); kapat(); }} style={{ paddingVertical: 13, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.05)" }}>
              <Text style={{ color: item === deger ? renk.altin : renk.metin, fontFamily: yazi.orta, fontSize: 15 }}>{item}</Text>
            </Pressable>
          )} />
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
