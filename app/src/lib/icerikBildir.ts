import { Alert } from "react-native";
import { supabase } from "./supabase";

/** Uygunsuz fal yorumunu ya da sohbet yanıtını destek ekibine bildirir (Google Play'in yapay zekâ içeriği kuralı gereği). */
export function icerikBildir(yer: "fal" | "sohbet", no: string, icerik: string) {
  const gonder = async (sebep: string) => {
    const { data } = await supabase.auth.getSession();
    const kullanici = data.session?.user.id;
    if (!kullanici) return;
    const { error } = await supabase.from("destek_talepleri").insert({
      user_id: kullanici, konu: `İçerik bildirimi: ${sebep}`, mesaj: `${yer} ${no}\n\n${icerik.slice(0, 1500)}`, siparis_no: null,
    });
    Alert.alert("Bildirim", error ? "Gönderilemedi, tekrar dener misin?" : "Teşekkürler, bildirimini aldık ve inceleyeceğiz.");
  };
  Alert.alert("Bu içeriği bildir", "Neyi bildirmek istiyorsun?", [
    { text: "Rahatsız edici ya da uygunsuz", onPress: () => gonder("uygunsuz") },
    { text: "Zararlı ya da yanıltıcı", onPress: () => gonder("zararlı") },
    { text: "Vazgeç", style: "cancel" },
  ]);
}
