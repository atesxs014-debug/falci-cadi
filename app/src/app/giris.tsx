import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import Constants from "expo-constants";
import { Alert, Platform, TextInput, View } from "react-native";
import { Cadi } from "@/components/Cadi";
import { Dugme, Ekran, s, T } from "@/components/Ui";
import { supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

WebBrowser.maybeCompleteAuthSession();

// app.json → extra.girisYontemleri: Supabase'de açılan yöntemler ("eposta", "telefon", "google", "apple")
const yontemler: string[] = ((Constants.expoConfig?.extra ?? {}) as { girisYontemleri?: string[] }).girisYontemleri ?? ["eposta"];
const acik = (y: string) => yontemler.includes(y);

async function sosyalGiris(saglayici: "google" | "apple") {
  const donus = Linking.createURL("giris");
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: saglayici, options: { redirectTo: donus, skipBrowserRedirect: true } });
  if (error || !data.url) throw new Error("Giriş başlatılamadı");
  const sonuc = await WebBrowser.openAuthSessionAsync(data.url, donus);
  if (sonuc.type !== "success") return;
  const kod = new URL(sonuc.url).searchParams.get("code");
  if (!kod) throw new Error("Giriş tamamlanamadı");
  const { error: e2 } = await supabase.auth.exchangeCodeForSession(kod);
  if (e2) throw e2;
}

export default function Giris() {
  const [asama, setAsama] = useState<"secim" | "telefon" | "kod" | "eposta">("secim");
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const [tel, setTel] = useState("+90");
  const [kod, setKod] = useState("");
  const [bekle, setBekle] = useState(false);

  const calistir = async (f: () => Promise<void>) => {
    setBekle(true);
    try { await f(); } catch (e) { Alert.alert("Giriş", (e as Error).message ?? "Bir sorun oluştu"); } finally { setBekle(false); }
  };

  return (
    <Ekran>
      <View style={{ alignItems: "center", marginTop: 24 }}>
        <Cadi genislik={190} />
        <T tur="baslik" style={{ fontSize: 28, color: renk.altin, marginTop: 8 }}>Falcı Cadı</T>
        <T style={{ fontFamily: yazi.kalin, fontSize: 10, letterSpacing: 3, color: renk.lila, marginTop: 4 }}>FALIN FISILDIYOR</T>
        <T tur="soluk" style={{ textAlign: "center", marginVertical: 18, marginHorizontal: 16, fontSize: 13 }}>
          Fincanın, kartların ve yıldızların sana söylediklerini Cadı Falı’dan dinle.
        </T>
      </View>

      {asama === "secim" && (
        <View style={{ gap: 10 }}>
          {acik("eposta") && <Dugme yazi="E-posta ile Devam Et" ikon="kilit" onPress={() => setAsama("eposta")} />}
          {acik("telefon") && <Dugme yazi="Telefon Numarasıyla Devam Et" tur={acik("eposta") ? "cizgi" : undefined} onPress={() => setAsama("telefon")} />}
          {acik("google") && <Dugme yazi="Google ile Devam Et" tur="cizgi" onPress={() => calistir(() => sosyalGiris("google"))} yukleniyor={bekle} />}
          {acik("apple") && Platform.OS === "ios" && <Dugme yazi="Apple ile Devam Et" tur="cizgi" onPress={() => calistir(() => sosyalGiris("apple"))} />}
        </View>
      )}

      {asama === "eposta" && (
        <View style={{ gap: 10 }}>
          <T style={s.etiket}>E-posta adresin</T>
          <TextInput style={s.girdi} value={eposta} onChangeText={setEposta} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="ornek@mail.com" placeholderTextColor={renk.cokSoluk} />
          <T style={s.etiket}>Şifre (en az 6 karakter)</T>
          <TextInput style={s.girdi} value={sifre} onChangeText={setSifre} secureTextEntry autoCapitalize="none" placeholder="••••••" placeholderTextColor={renk.cokSoluk} />
          <Dugme yazi="Giriş Yap" yukleniyor={bekle} devreDisi={!eposta.includes("@") || sifre.length < 6} onPress={() => calistir(async () => {
            const { error } = await supabase.auth.signInWithPassword({ email: eposta.trim().toLowerCase(), password: sifre });
            if (error) throw new Error(/confirm/i.test(error.message) ? "E-postana gelen bağlantıyla hesabını onayla" : "E-posta ya da şifre hatalı. Hesabın yoksa “Hesap Oluştur”a bas.");
          })} />
          <Dugme yazi="Hesap Oluştur" tur="cizgi" devreDisi={bekle || !eposta.includes("@") || sifre.length < 6} onPress={() => calistir(async () => {
            const { data, error } = await supabase.auth.signUp({ email: eposta.trim().toLowerCase(), password: sifre });
            if (error) throw new Error(/registered|exists/i.test(error.message) ? "Bu e-postayla zaten hesap var, “Giriş Yap”a bas." : /password/i.test(error.message) ? "Şifre en az 6 karakter olmalı" : "Hesap oluşturulamadı, tekrar dene");
            if (!data.session) Alert.alert("Neredeyse bitti", "E-postana gelen bağlantıyla hesabını onayla, sonra buradan giriş yap.");
          })} />
          <Dugme yazi="Geri" tur="cizgi" onPress={() => setAsama("secim")} />
        </View>
      )}

      {asama === "telefon" && (
        <View style={{ gap: 10 }}>
          <T style={s.etiket}>Telefon numaran</T>
          <TextInput style={s.girdi} value={tel} onChangeText={setTel} keyboardType="phone-pad" placeholder="+90 5xx xxx xx xx" placeholderTextColor={renk.cokSoluk} />
          <Dugme yazi="Kod Gönder" yukleniyor={bekle} onPress={() => calistir(async () => {
            const { error } = await supabase.auth.signInWithOtp({ phone: tel.replace(/\s/g, "") });
            if (error) throw new Error("Kod gönderilemedi, numarayı kontrol et");
            setAsama("kod");
          })} />
          <Dugme yazi="Geri" tur="cizgi" onPress={() => setAsama("secim")} />
        </View>
      )}

      {asama === "kod" && (
        <View style={{ gap: 10 }}>
          <T style={s.etiket}>{tel} numarasına gelen 6 haneli kod</T>
          <TextInput style={[s.girdi, { letterSpacing: 8, fontSize: 20, textAlign: "center" }]} value={kod} onChangeText={setKod} keyboardType="number-pad" maxLength={6} />
          <Dugme yazi="Giriş Yap" yukleniyor={bekle} devreDisi={kod.length < 6} onPress={() => calistir(async () => {
            const { error } = await supabase.auth.verifyOtp({ phone: tel.replace(/\s/g, ""), token: kod, type: "sms" });
            if (error) throw new Error("Kod hatalı ya da süresi doldu");
          })} />
        </View>
      )}

      <T tur="soluk" style={{ textAlign: "center", fontSize: 10.5, marginTop: 18 }}>
        Devam ederek Kullanım Koşulları ve KVKK Aydınlatma Metni’ni kabul etmiş olursun.
      </T>
    </Ekran>
  );
}
