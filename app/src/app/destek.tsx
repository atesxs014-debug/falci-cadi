import { useEffect, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Baslik, Dugme, Ekran, Kart, s, T } from "@/components/Ui";
import { useOturum } from "@/lib/oturum";
import { KARTLA_ALTIN } from "@/lib/sabit";
import { supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

const SSS: [string, string][] = [
  ...(KARTLA_ALTIN ? [["Ödeme yaptım ama Altınım gelmedi", "Shopier onayı genelde birkaç saniye sürer. 10 dakika içinde gelmezse aşağıdan sipariş numaranla bize yaz, hemen yükleyelim."] as [string, string]] : []),
  ["Reklam izledim ama sayılmadı", "Reklamın sonuna kadar izlenmesi gerekir. Sayılması birkaç saniye sürebilir; sayfayı kapatıp açmayı dene."],
  ["Ücretsiz fal hakkım ne zaman yenilenir?", "Reklamla ücretsiz fal hakkı, son kullanımından 8 saat sonra yenilenir. Reklam sayfasında geri sayımı görebilirsin."],
  ["Altınla ne yapabilirim?", "Mağazadan fal hakkı, sohbet mesajı ya da Sırdaş üyeliği alabilir, Cadı Mağazası ürünlerinde indirim olarak kullanabilirsin. Altın nakde çevrilmez."],
  ["Sırdaş üyeliğimi nasıl iptal ederim?", "Sırdaş üyeliği Altınla bir kez alınır, süresi bitince yenilenmez; iptal etmen gerekmez."],
  ["Fotoğraflarım nerede saklanıyor?", "Fotoğrafların yalnızca falın yorumlanması için kullanılır ve şifreli sunucularda saklanır. Hesabını sildiğinde hepsi silinir."],
];

type Talep = { id: number; konu: string; durum: string; yanit: string | null; olusturuldu: string };

export default function Destek() {
  const { profil } = useOturum();
  const [acik, setAcik] = useState<number | null>(0);
  const [talepler, setTalepler] = useState<Talep[]>([]);
  const [form, setForm] = useState(false);
  const [konu, setKonu] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [siparis, setSiparis] = useState("");

  const getir = () => profil && supabase.from("destek_talepleri").select("*").eq("user_id", profil.id).order("olusturuldu", { ascending: false })
    .then(({ data }) => setTalepler((data as Talep[]) ?? []));
  useEffect(() => { getir(); }, [profil]);

  const gonder = async () => {
    if (!profil) return;
    const { error } = await supabase.from("destek_talepleri").insert({ user_id: profil.id, konu, mesaj, siparis_no: siparis || null });
    if (error) return Alert.alert("Destek", "Gönderilemedi, tekrar dener misin?");
    setForm(false); setKonu(""); setMesaj(""); setSiparis("");
    Alert.alert("Destek", "Mesajını aldık, en kısa sürede dönüş yapacağız.");
    getir();
  };

  const durumRenk: Record<string, string> = { acik: renk.altin, yanitlandi: renk.yesil, kapandi: renk.cokSoluk };
  const durumAd: Record<string, string> = { acik: "Açık", yanitlandi: "Yanıtlandı", kapandi: "Kapandı" };

  return (
    <Ekran>
      <Baslik ust="YARDIM" baslik="Destek" />
      <T tur="kalin" style={{ marginBottom: 6 }}>Sık sorulan sorular</T>
      <Kart style={{ paddingVertical: 2 }}>
        {SSS.map(([s_, c], i) => (
          <Pressable key={s_} onPress={() => setAcik(acik === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: acik === i }} style={{ paddingVertical: 11, borderBottomWidth: i < SSS.length - 1 ? 1 : 0, borderBottomColor: "rgba(255,255,255,0.06)" }}>
            <View style={{ flexDirection: "row" }}>
              <T tur="kalin" style={{ flex: 1, fontSize: 13 }}>{s_}</T>
              <Text style={{ color: renk.altin, fontSize: 18 }}>{acik === i ? "−" : "+"}</Text>
            </View>
            {acik === i && <T tur="soluk" style={{ marginTop: 6, lineHeight: 18 }}>{c}</T>}
          </Pressable>
        ))}
      </Kart>
      {talepler.length > 0 && <T tur="kalin" style={{ marginTop: 14, marginBottom: 6 }}>Taleplerim</T>}
      {talepler.map((t) => (
        <Kart key={t.id} style={{ marginBottom: 8, padding: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <T tur="kalin" style={{ fontSize: 13 }}>{t.konu}</T>
              <T tur="soluk" style={{ fontSize: 12 }}>#{t.id} · {new Date(t.olusturuldu).toLocaleDateString("tr-TR")}</T>
            </View>
            <View style={{ borderWidth: 1, borderColor: durumRenk[t.durum], borderRadius: 20, paddingHorizontal: 9, paddingVertical: 2 }}>
              <Text style={{ color: durumRenk[t.durum], fontSize: 12, fontFamily: yazi.cokKalin }}>{durumAd[t.durum]}</Text>
            </View>
          </View>
          {t.yanit && <T style={{ marginTop: 8, fontSize: 13 }}>↪ {t.yanit}</T>}
        </Kart>
      ))}
      {form ? (
        <View style={{ marginTop: 10, gap: 8 }}>
          <TextInput style={s.girdi} placeholder="Konu" placeholderTextColor={renk.cokSoluk} value={konu} onChangeText={setKonu} />
          <TextInput style={s.girdi} placeholder="Sipariş no (varsa)" placeholderTextColor={renk.cokSoluk} value={siparis} onChangeText={setSiparis} autoCapitalize="characters" />
          <TextInput style={[s.girdi, { height: 110, textAlignVertical: "top" }]} multiline placeholder="Mesajın" placeholderTextColor={renk.cokSoluk} value={mesaj} onChangeText={setMesaj} />
          <Dugme yazi="Gönder" onPress={gonder} devreDisi={!konu.trim() || mesaj.trim().length < 5} />
        </View>
      ) : (
        <Dugme yazi="Bize Yaz" ikon="zarf" style={{ marginTop: 10 }} onPress={() => setForm(true)} />
      )}
    </Ekran>
  );
}
