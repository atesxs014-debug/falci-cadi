import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import Constants from "expo-constants";
import { Alert, Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Dugme, Ekran, s, T } from "@/components/Ui";
import { BELGE_ADRESI, DESTEK_EPOSTA } from "@/lib/sabit";
import { supabase } from "@/lib/supabase";
import { renk, yazi } from "@/lib/tema";

WebBrowser.maybeCompleteAuthSession();

const ek = (Constants.expoConfig?.extra ?? {}) as { girisYontemleri?: string[]; supabaseUrl: string; supabaseAnonKey: string };
// Yedek liste (app.json → extra.girisYontemleri). Asıl liste Supabase'de açık olan sağlayıcılardan okunur,
// böylece Supabase panelinde Google/Telefon açılınca yeni sürüm derlemeden düğmeler görünür.
const yedekYontemler: string[] = ek.girisYontemleri ?? ["eposta"];

async function acikYontemler(): Promise<string[]> {
  const r = await fetch(`${ek.supabaseUrl}/auth/v1/settings`, { headers: { apikey: ek.supabaseAnonKey } });
  if (!r.ok) throw new Error(String(r.status));
  const d = (await r.json()) as { external?: Record<string, boolean> };
  const x = d.external ?? {};
  return [x.email && "eposta", x.phone && "telefon", x.google && "google", x.apple && "apple"].filter(Boolean) as string[];
}

/** 05xx…, 5xx…, 905xx… ya da +90… yazımlarını +905xxxxxxxxx biçimine çevirir. */
function telefonDuzelt(girdi: string): string | null {
  const ham = girdi.trim();
  let r = ham.replace(/\D/g, "");
  if (ham.startsWith("+")) return r.length >= 10 && r.length <= 15 ? "+" + r : null;
  if (r.startsWith("00")) r = r.slice(2);
  else if (r.startsWith("0")) r = "90" + r.slice(1);
  else if (r.length === 10 && r.startsWith("5")) r = "90" + r;
  if (r.startsWith("90")) return r.length === 12 ? "+" + r : null;
  return r.length >= 10 && r.length <= 15 ? "+" + r : null;
}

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

const link = { color: renk.altin, fontFamily: yazi.kalin, textDecorationLine: "underline" as const };

export default function Giris() {
  const [asama, setAsama] = useState<"secim" | "telefon" | "kod" | "eposta">("secim");
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const [tel, setTel] = useState("+90");
  const [kod, setKod] = useState("");
  const [bekle, setBekle] = useState(false);
  const [yontemler, setYontemler] = useState<string[]>(yedekYontemler);
  const [sayac, setSayac] = useState(0);
  const acik = (y: string) => yontemler.includes(y);
  const numara = telefonDuzelt(tel);

  useEffect(() => {
    acikYontemler().then((l) => l.length && setYontemler(l)).catch(() => {});
  }, []);

  useEffect(() => {
    if (sayac <= 0) return;
    const z = setTimeout(() => setSayac((x) => x - 1), 1000);
    return () => clearTimeout(z);
  }, [sayac]);

  const kodGonder = async () => {
    if (!numara) throw new Error("Numarayı 05xx xxx xx xx biçiminde yaz");
    const { error } = await supabase.auth.signInWithOtp({ phone: numara });
    if (error) throw new Error(/rate|seconds|limit/i.test(error.message) ? "Biraz bekleyip tekrar dene" : "Kod gönderilemedi, numarayı kontrol et");
    setKod("");
    setSayac(60);
    setAsama("kod");
  };

  const calistir = async (f: () => Promise<void>) => {
    setBekle(true);
    try { await f(); } catch (e) { Alert.alert("Giriş", (e as Error).message ?? "Bir sorun oluştu"); } finally { setBekle(false); }
  };

  const sifreUnuttum = async () => {
    const adres = eposta.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(adres)) throw new Error("Önce yukarıya e-posta adresini yaz, sonra “Şifremi unuttum”a bas.");
    const { error } = await supabase.auth.resetPasswordForEmail(adres, { redirectTo: Linking.createURL("sifre") });
    if (error) throw new Error(/rate|seconds|limit/i.test(error.message) ? "Çok sık denedin, biraz bekleyip tekrar dene." : `E-posta gönderilemedi. ${DESTEK_EPOSTA} adresine yaz, yardımcı olalım.`);
    Alert.alert("E-postana bak", "Bu adresle bir hesabın varsa şifre yenileme bağlantısı gönderdik. Bağlantıya bu telefondan dokun; gelmediyse istenmeyen klasörüne de bak.");
  };

  return (
    <Ekran>
      <View style={{ alignItems: "center", marginTop: 24 }}>
        <Image source={require("../../assets/logo.png")} style={{ width: 230, height: 230 }} accessibilityLabel="Cadının Fısıltısı logosu" />
        <T tur="baslik" style={{ fontSize: 28, color: renk.altin, marginTop: 8 }}>Falcı Cadı</T>
        <T style={{ fontFamily: yazi.kalin, fontSize: 11, letterSpacing: 3, color: renk.lila, marginTop: 4 }}>FALIN FISILDIYOR</T>
        <T tur="soluk" style={{ textAlign: "center", marginVertical: 18, marginHorizontal: 16, fontSize: 13 }}>
          Fincanın, kartların ve yıldızların sana söylediklerini Cadı Falı’dan dinle.
        </T>
      </View>

      {asama === "secim" && (
        <View style={{ gap: 10 }}>
          {acik("eposta") && <Dugme yazi="E-posta ile Devam Et" ikon="zarf" onPress={() => setAsama("eposta")} />}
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
          <Pressable onPress={() => calistir(sifreUnuttum)} disabled={bekle} hitSlop={8} accessibilityRole="button">
            <T tur="altin" style={{ textAlign: "center", fontSize: 13 }}>Şifremi unuttum</T>
          </Pressable>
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
          <TextInput style={s.girdi} value={tel} onChangeText={setTel} keyboardType="phone-pad" autoComplete="tel" placeholder="05xx xxx xx xx" placeholderTextColor={renk.cokSoluk} />
          <Dugme yazi="Kod Gönder" yukleniyor={bekle} devreDisi={!numara} onPress={() => calistir(kodGonder)} />
          <Dugme yazi="Geri" tur="cizgi" onPress={() => setAsama("secim")} />
        </View>
      )}

      {asama === "kod" && (
        <View style={{ gap: 10 }}>
          <T style={s.etiket}>{numara} numarasına gelen 6 haneli kod</T>
          <TextInput style={[s.girdi, { letterSpacing: 8, fontSize: 20, textAlign: "center" }]} value={kod} onChangeText={(x) => setKod(x.replace(/\D/g, ""))} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} autoFocus />
          <Dugme yazi="Giriş Yap" yukleniyor={bekle} devreDisi={kod.length < 6} onPress={() => calistir(async () => {
            const { error } = await supabase.auth.verifyOtp({ phone: numara!, token: kod, type: "sms" });
            if (error) throw new Error("Kod hatalı ya da süresi doldu");
          })} />
          <Dugme yazi={sayac > 0 ? `Kodu Tekrar Gönder (${sayac})` : "Kodu Tekrar Gönder"} tur="cizgi" devreDisi={bekle || sayac > 0} onPress={() => calistir(kodGonder)} />
          <Dugme yazi="Numarayı Değiştir" tur="cizgi" onPress={() => setAsama("telefon")} />
        </View>
      )}

      <T tur="soluk" style={{ textAlign: "center", fontSize: 12, marginTop: 18 }}>
        Devam ederek <Text style={link} onPress={() => WebBrowser.openBrowserAsync(`${BELGE_ADRESI}/kosullar`)}>Kullanım Koşulları</Text>’nı kabul etmiş olursun. <Text style={link} onPress={() => WebBrowser.openBrowserAsync(`${BELGE_ADRESI}/kvkk`)}>KVKK Aydınlatma Metni</Text>’ni buradan okuyabilirsin.
      </T>
    </Ekran>
  );
}
