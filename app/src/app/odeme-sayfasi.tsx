import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, KeyboardAvoidingView, Linking, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ikon } from "@/components/Ikon";
import { Dugme, T } from "@/components/Ui";
import { odemeDurumu, odemeOturumu } from "@/lib/odeme";
import { supabase } from "@/lib/supabase";
import { renk } from "@/lib/tema";

const alanAdi = (url: string) => /^https:\/\/([^/?#:]+)/i.exec(url)?.[1]?.replace(/^www\./, "") ?? null;

/**
 * Shopier ödeme formu uygulamanın içinde, kendi çerçevemizde açılır. Kart bilgisi yalnızca Shopier/banka sayfasına
 * yazılır; uygulama sayfanın içeriğine dokunmaz ve okumaz. Ödeme onaylanınca sonuç ekranına kendiliğinden geçilir.
 */
export default function OdemeSayfasi() {
  const { siparis } = useLocalSearchParams<{ siparis: string }>();
  const kenar = useSafeAreaInsets();
  const web = useRef<WebView<object>>(null);
  const bitti = useRef(false);
  const geriVar = useRef(false);
  const [oturum] = useState(() => odemeOturumu(siparis));
  // Doğrudan ödeme formu açılamazsa Shopier'in ürün sayfasına düşülür; oradan da aynı sipariş ödenir.
  const [formla, setFormla] = useState(!!oturum?.form);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hataVar, setHataVar] = useState(false);
  const [deneme, setDeneme] = useState(0);
  const [alan, setAlan] = useState("shopier.com");

  const sonuca = useCallback((kapatti: boolean) => {
    if (bitti.current) return;
    bitti.current = true;
    router.replace(`/odeme-sonuc?siparis=${siparis}${kapatti ? "&kapatti=1" : ""}`);
  }, [siparis]);

  useEffect(() => {
    if (!oturum) { sonuca(false); return; }
    let say = 0;
    const t = setInterval(async () => {
      const { data } = await supabase.from("odemeler").select("durum").eq("siparis_no", siparis).maybeSingle();
      if (data?.durum === "odendi") sonuca(false);
      // Bildirim gecikirse yarım dakikada bir Shopier'e doğrudan sorulur.
      else if (++say % 15 === 0 && (await odemeDurumu(siparis)) === "odendi") sonuca(false);
    }, 2000);
    return () => clearInterval(t);
  }, [oturum, siparis, sonuca]);

  const kapat = useCallback(() => {
    Alert.alert("Ödemeden çıkılsın mı?", "Ödemeyi tamamladıysan çıkabilirsin, onay gelince hesabına eklenir. Tamamlamadıysan kartından para çekilmez.", [
      { text: "Ödemeye Devam Et", style: "cancel" },
      { text: "Çık", style: "destructive", onPress: () => sonuca(true) },
    ]);
  }, [sonuca]);

  useEffect(() => {
    const a = BackHandler.addEventListener("hardwareBackPress", () => {
      if (geriVar.current) web.current?.goBack(); else kapat();
      return true;
    });
    return () => a.remove();
  }, [kapat]);

  // Aynı nesne kalsın; ekran yeniden çizilince form ikinci kez gönderilmesin.
  const kaynak = useMemo(() => (formla && oturum?.form
    ? { uri: oturum.form.adres, method: "POST" as const, body: oturum.form.govde, headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    : { uri: oturum?.adres ?? "about:blank" }), [formla, oturum]);

  if (!oturum) return <View style={{ flex: 1, backgroundColor: renk.arka }} />;

  const yenidenDene = () => { setHataVar(false); setYukleniyor(true); setDeneme((x) => x + 1); };
  const urunSayfasi = () => { setFormla(false); yenidenDene(); };

  return (
    <View style={{ flex: 1, backgroundColor: renk.arka, paddingTop: kenar.top }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
        <Pressable onPress={kapat} hitSlop={10} accessibilityRole="button" accessibilityLabel="Ödemeden çık"><Ikon ad="kapat" boyut={22} renk="#fff" /></Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <T tur="kalin" style={{ fontSize: 15 }}>Güvenli Ödeme</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Ikon ad="kilit" boyut={11} renk={renk.yesil} /><T tur="soluk" style={{ fontSize: 12 }}>{alan}</T>
          </View>
        </View>
        <View style={{ width: 22 }}>{yukleniyor && <ActivityIndicator color={renk.altin} size="small" />}</View>
      </View>

      {/* Android'de klavye kart alanlarını kapatmasın; iOS'ta WebView bunu kendisi yapar. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS === "android"}>
        <View style={{ flex: 1, backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden" }}>
          <WebView
            key={`${formla}-${deneme}`}
            ref={web}
            source={kaynak}
            style={{ flex: 1, marginBottom: formla ? 0 : kenar.bottom }}
            // 3D Secure bankanın kendi sayfasında açılır; yeni pencere isterse aynı ekranda kalsın.
            setSupportMultipleWindows={false}
            thirdPartyCookiesEnabled
            sharedCookiesEnabled
            allowsBackForwardNavigationGestures
            onShouldStartLoadWithRequest={(r) => {
              if (/^(https:|about:)/i.test(r.url)) return true;
              // Banka uygulaması, telefon gibi bağlantılar dışarıda açılır; şifresiz http yüklenmez.
              if (!/^(http|javascript|file|data|blob|falcicadi):/i.test(r.url)) Linking.openURL(r.url).catch(() => {});
              return false;
            }}
            onNavigationStateChange={(n) => { geriVar.current = n.canGoBack; const a = alanAdi(n.url); if (a) setAlan(a); }}
            onLoadStart={() => setYukleniyor(true)}
            onLoadEnd={() => setYukleniyor(false)}
            onError={() => { setYukleniyor(false); setHataVar(true); }}
            onHttpError={({ nativeEvent: h }) => { if (formla && oturum.form && h.url === oturum.form.adres) urunSayfasi(); }}
          />
          {hataVar && (
            <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: renk.arka, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 }}>
              <T tur="kalin" style={{ fontSize: 16 }}>Ödeme sayfası açılamadı</T>
              <T tur="soluk" style={{ textAlign: "center" }}>İnternet bağlantını kontrol edip yeniden dene.</T>
              <Dugme yazi="Yeniden Dene" onPress={yenidenDene} />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
      {formla && !hataVar && (
        <Pressable onPress={urunSayfasi} hitSlop={6} style={{ paddingTop: 8, paddingBottom: kenar.bottom + 8, alignItems: "center" }}>
          <T tur="soluk" style={{ fontSize: 12 }}>Sayfa düzgün açılmadı mı? <T tur="altin" style={{ fontSize: 12 }}>Diğer ödeme sayfasını aç</T></T>
        </Pressable>
      )}
    </View>
  );
}
