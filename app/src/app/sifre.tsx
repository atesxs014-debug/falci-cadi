import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, TextInput } from "react-native";
import { Baslik, Dugme, Ekran, Kart, s, T, Yukleniyor } from "@/components/Ui";
import { supabase } from "@/lib/supabase";
import { renk } from "@/lib/tema";

/** Şifre sıfırlama e-postasındaki bağlantı (falcicadi://sifre?code=…) bu ekranı açar. */
export default function Sifre() {
  const { code, error, error_code } = useLocalSearchParams<{ code?: string; error?: string; error_code?: string }>();
  const baglantidan = !!(code || error || error_code);
  const [durum, setDurum] = useState<"bekle" | "hazir" | "gecersiz">("bekle");
  const [sifre, setSifre] = useState("");
  const [tekrar, setTekrar] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);

  useEffect(() => {
    if (!code) { setDurum("gecersiz"); return; }
    supabase.auth.exchangeCodeForSession(code).then(({ error }) => setDurum(error ? "gecersiz" : "hazir"));
  }, [code]);

  const kaydet = async () => {
    if (sifre !== tekrar) return Alert.alert("Şifre", "İki şifre aynı değil.");
    setKaydediliyor(true);
    const { error } = await supabase.auth.updateUser({ password: sifre });
    setKaydediliyor(false);
    if (error) return Alert.alert("Şifre", /different|same/i.test(error.message) ? "Yeni şifren eskisinden farklı olmalı." : /weak|pwned|password/i.test(error.message) ? "Bu şifre çok kolay, daha güçlü bir şifre seç." : "Şifre kaydedilemedi, tekrar dener misin?");
    Alert.alert("Hazır ✦", "Yeni şifren kaydedildi.");
    router.replace("/");
  };

  // E-postadaki bağlantıyla gelinmediyse bu ekranın işi yok.
  if (!baglantidan) return <Redirect href="/" />;
  if (durum === "bekle") return <Yukleniyor />;
  return (
    <Ekran>
      <Baslik ust="HESABIM" baslik="Yeni Şifre" />
      {durum === "gecersiz" ? (
        <Kart style={{ gap: 10 }}>
          <T tur="kalin">Bu bağlantı kullanılamıyor</T>
          <T tur="soluk">Süresi dolmuş, daha önce kullanılmış ya da başka bir telefondan istenmiş olabilir. Giriş ekranında yeniden “Şifremi unuttum”a bas.</T>
          <Dugme yazi="Girişe Dön" onPress={() => router.replace("/")} />
        </Kart>
      ) : (
        <>
          <T style={s.etiket}>Yeni şifren (en az 6 karakter)</T>
          <TextInput style={[s.girdi, { marginBottom: 10 }]} value={sifre} onChangeText={setSifre} secureTextEntry autoCapitalize="none" autoComplete="new-password" placeholder="••••••" placeholderTextColor={renk.cokSoluk} />
          <T style={s.etiket}>Yeni şifren, bir kez daha</T>
          <TextInput style={s.girdi} value={tekrar} onChangeText={setTekrar} secureTextEntry autoCapitalize="none" autoComplete="new-password" placeholder="••••••" placeholderTextColor={renk.cokSoluk} />
          <Dugme yazi="Şifremi Kaydet" style={{ marginTop: 16 }} onPress={kaydet} yukleniyor={kaydediliyor} devreDisi={sifre.length < 6 || tekrar.length < 6} />
        </>
      )}
    </Ekran>
  );
}
