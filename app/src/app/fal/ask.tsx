import { useState } from "react";
import { Text, View } from "react-native";
import { FalOdeme } from "@/components/FalOdeme";
import { Ikon } from "@/components/Ikon";
import { Secim } from "@/components/Secim";
import { Baslik, Ekran, Kart, T } from "@/components/Ui";
import { BURC_SEMBOL, BURCLAR } from "@/lib/burc";
import { useFalGonder } from "@/lib/fal";
import { useOturum } from "@/lib/oturum";
import { renk, yazi } from "@/lib/tema";

export default function AskUyumu() {
  const { profil } = useOturum();
  const [ben, setBen] = useState<string | null>(profil?.gunes_burcu ?? null);
  const [o, setO] = useState<string | null>(null);
  const [onunAdi, setOnunAdi] = useState<string | null>(null);
  const [iliski, setIliski] = useState<string | null>(null);
  const { gonder, gonderiliyor } = useFalGonder();

  const Kutu = ({ b, kim, r }: { b: string | null; kim: string; r: string }) => (
    <Kart style={{ flex: 1, alignItems: "center", borderColor: r + "77" }}>
      <T tur="soluk" style={{ fontSize: 12 }}>{kim}</T>
      <Text style={{ fontSize: 34, color: r, marginVertical: 4 }}>{b ? BURC_SEMBOL[b] : "?"}</Text>
      <T tur="kalin">{b ?? "Seçilmedi"}</T>
    </Kart>
  );

  return (
    <Ekran>
      <Baslik ust="AŞK & İLİŞKİ" baslik="Aşk Uyumu" />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <Kutu b={ben} kim="Sen" r={renk.pembeAcik} />
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: renk.pembe, alignItems: "center", justifyContent: "center" }}>
          <Ikon ad="kalp" boyut={22} renk="#fff" />
        </View>
        <Kutu b={o} kim={onunAdi ?? "O"} r={renk.lila} />
      </View>
      <Secim etiket="Senin burcun" deger={ben} secenekler={BURCLAR} onSec={setBen} ikon="isilti" ikonRenk={renk.pembeAcik} />
      <Secim etiket="Onun burcu" deger={o} secenekler={BURCLAR} onSec={setO} ikon="isilti" />
      <Secim etiket="Onun adının baş harfi (isteğe bağlı)" deger={onunAdi} secenekler={"ABCÇDEFGHIİJKLMNOÖPRSŞTUÜVYZ".split("")} onSec={setOnunAdi} ikon="kisi" />
      <Secim etiket="Aranızdaki ilişki" deger={iliski} secenekler={["Sevgiliyiz", "Evliyiz", "Hoşlanıyorum", "Eski sevgilim", "Yeni tanıştık"]} onSec={setIliski} ikon="kalp" ikonRenk={renk.pembe} />
      <T tur="soluk" style={{ textAlign: "center", marginTop: 4 }}>Tutku, iletişim, güven ve gelecek: <Text style={{ color: renk.altin, fontFamily: yazi.cokKalin }}>yüzdelerle</Text></T>
      <FalOdeme etiket="Uyumumuza Bak" hazir={!!ben && !!o} gonderiliyor={gonderiliyor}
        onGonder={(odeme) => gonder("ask", { benim_burcum: ben, onun_burcu: o, onun_bas_harfi: onunAdi, iliski }, [], odeme)} />
    </Ekran>
  );
}
