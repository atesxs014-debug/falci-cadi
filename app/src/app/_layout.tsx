import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { router, Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import mobileAds from "react-native-google-mobile-ads";
import { Dugme, Ekran, T, Yukleniyor } from "@/components/Ui";
import { arkaplanKur } from "@/lib/arkaplan";
import { bildirimleriTazele, panelBildirimleriniGoster } from "@/lib/bildirim";
import { OturumSaglayici, useOturum } from "@/lib/oturum";
import { supabase } from "@/lib/supabase";
import { renk } from "@/lib/tema";

/** Oturum açık ama profil okunamıyor: sonsuza dek dönen bir ekran yerine ne olduğunu söyler. */
function BaglantiYok() {
  const { yenile } = useOturum();
  const [bekle, setBekle] = useState(false);
  return (
    <Ekran>
      <View style={{ flex: 1, justifyContent: "center", gap: 14 }}>
        <T tur="baslik" style={{ textAlign: "center" }}>Bağlanamadık</T>
        <T tur="soluk" style={{ textAlign: "center" }}>İnternet bağlantını kontrol et. Bağlantı gelince kendiliğinden açılır.</T>
        <Dugme yazi="Tekrar Dene" yukleniyor={bekle} onPress={async () => { setBekle(true); await yenile(); setBekle(false); }} />
        <Dugme yazi="Çıkış Yap" tur="cizgi" onPress={() => supabase.auth.signOut({ scope: "local" })} />
      </View>
    </Ekran>
  );
}

function Gezinti() {
  const { oturum, profil, hazir, profilHatasi } = useOturum();
  const sifrede = usePathname() === "/sifre";
  const girisli = !!oturum;
  const onayli = !!profil?.yas_onay;
  const tanisti = !!profil?.dogum_tarihi;
  const icerde = hazir && girisli && onayli && tanisti;
  // Kapalı bir ekrana düşen kullanıcının gideceği yer. Verilmezse expo-router alfabetik ilk açık ekranı seçer
  // ("sifre", "tanisma"dan önce gelir) ve yeni kullanıcı onaydan sonra Yeni Şifre ekranında takılır.
  const siradaki = !girisli ? "/giris" : !onayli ? "/onay" : !tanisti ? "/tanisma" : "/";

  // Bildirime dokunulunca ilgili ekranı aç. useLastNotificationResponse, uygulama kapalıyken
  // dokunulan bildirimi de verir; ekranlar (giriş/onay kontrolü) hazır olana kadar beklenir.
  const sonYanit = Notifications.useLastNotificationResponse();
  const acilan = useRef<string | null>(null);
  useEffect(() => {
    if (!icerde || !sonYanit || sonYanit.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const kimlik = `${sonYanit.notification.request.identifier}@${sonYanit.notification.date}`;
    if (acilan.current === kimlik) return;
    acilan.current = kimlik;
    const url = sonYanit.notification.request.content.data?.url;
    if (typeof url === "string" && url !== "/") setTimeout(() => router.push(url as never), 0);
    Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
  }, [icerde, sonYanit]);

  // Açılışta bildirim kanalını, günlük hatırlatmayı ve push anahtarını tazele.
  const profilNo = profil?.id;
  useEffect(() => {
    if (profil) bildirimleriTazele(profil);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profilNo]);

  // Panelden gönderilen bildirimler: açılışta, uygulamaya dönünce ve açıkken yarım dakikada bir bakılır.
  useEffect(() => {
    if (!icerde) return;
    arkaplanKur();
    const bak = () => { if (AppState.currentState === "active") panelBildirimleriniGoster().catch((e) => console.warn("Panel bildirimleri okunamadı", e)); };
    bak();
    const sayac = setInterval(bak, 30_000);
    const abone = AppState.addEventListener("change", bak);
    return () => { clearInterval(sayac); abone.remove(); };
  }, [icerde, profilNo]);

  if (hazir && oturum && !profil && !sifrede && profilHatasi) return <BaglantiYok />;
  if (!hazir || (oturum && !profil && !sifrede)) return <Yukleniyor />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: renk.arka }, animation: "fade" }}>
      <Stack.Protected guard={!girisli} redirectTo={siradaki}>
        <Stack.Screen name="giris" />
      </Stack.Protected>
      <Stack.Protected guard={girisli && !onayli} redirectTo={siradaki}>
        <Stack.Screen name="onay" />
      </Stack.Protected>
      <Stack.Protected guard={girisli && onayli && !tanisti} redirectTo={siradaki}>
        <Stack.Screen name="tanisma" />
      </Stack.Protected>
      <Stack.Protected guard={girisli && onayli && tanisti} redirectTo={siradaki}>
        <Stack.Screen name="(sekmeler)" />
        <Stack.Screen name="fal/kahve" />
        <Stack.Screen name="fal/tarot" />
        <Stack.Screen name="fal/ruya" />
        <Stack.Screen name="fal/el" />
        <Stack.Screen name="fal/ask" />
        <Stack.Screen name="fal/yildizname" />
        <Stack.Screen name="fal/[id]" />
        <Stack.Screen name="paylas/[id]" options={{ presentation: "modal" }} />
        <Stack.Screen name="reklam" />
        <Stack.Screen name="magaza" />
        <Stack.Screen name="urun/[id]" />
        <Stack.Screen name="kazan" />
        <Stack.Screen name="anket/[id]" />
        <Stack.Screen name="degerlendir/[id]" />
        <Stack.Screen name="odeme" />
        {/* Kart bilgisi girilirken yanlışlıkla kaydırıp çıkılmasın. */}
        <Stack.Screen name="odeme-sayfasi" options={{ gestureEnabled: false }} />
        <Stack.Screen name="odeme-sonuc" />
        <Stack.Screen name="premium" options={{ presentation: "modal" }} />
        <Stack.Screen name="destek" />
        <Stack.Screen name="profil-duzenle" />
      </Stack.Protected>
      {/* Paylaşılan fal linki: girişli ya da girişsiz herkes görebilir. */}
      <Stack.Screen name="f/[kod]" />
      {/* E-postadaki şifre sıfırlama bağlantısı burayı açar. */}
      <Stack.Screen name="sifre" />
    </Stack>
  );
}

export default function Kok() {
  const [fontlar] = useFonts({ CinzelTR_700Bold: require("../../assets/fontlar/CinzelTR_700Bold.ttf"), Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold });
  useEffect(() => { mobileAds().initialize(); }, []);
  if (!fontlar) return <Yukleniyor />;
  return (
    <OturumSaglayici>
      <StatusBar style="light" />
      <Gezinti />
    </OturumSaglayici>
  );
}
