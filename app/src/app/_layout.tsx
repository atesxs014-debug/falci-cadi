import { Cinzel_700Bold } from "@expo-google-fonts/cinzel";
import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import mobileAds from "react-native-google-mobile-ads";
import { Yukleniyor } from "@/components/Ui";
import { OturumSaglayici, useOturum } from "@/lib/oturum";
import { renk } from "@/lib/tema";

function Gezinti() {
  const { oturum, profil, hazir } = useOturum();
  useEffect(() => {
    const abone = Notifications.addNotificationResponseReceivedListener((y) => {
      const url = y.notification.request.content.data?.url;
      if (typeof url === "string") router.push(url as never);
    });
    return () => abone.remove();
  }, []);
  if (!hazir || (oturum && !profil)) return <Yukleniyor />;
  const girisli = !!oturum;
  const onayli = !!profil?.yas_onay;
  const tanisti = !!profil?.dogum_tarihi;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: renk.arka }, animation: "fade" }}>
      {/* Paylaşılan fal linki: girişli ya da girişsiz herkes görebilir. */}
      <Stack.Screen name="f/[kod]" />
      <Stack.Protected guard={!girisli}>
        <Stack.Screen name="giris" />
      </Stack.Protected>
      <Stack.Protected guard={girisli && !onayli}>
        <Stack.Screen name="onay" />
      </Stack.Protected>
      <Stack.Protected guard={girisli && onayli && !tanisti}>
        <Stack.Screen name="tanisma" />
      </Stack.Protected>
      <Stack.Protected guard={girisli && onayli && tanisti}>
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
        <Stack.Screen name="odeme-sonuc" />
        <Stack.Screen name="premium" options={{ presentation: "modal" }} />
        <Stack.Screen name="destek" />
        <Stack.Screen name="profil-duzenle" />
      </Stack.Protected>
    </Stack>
  );
}

export default function Kok() {
  const [fontlar] = useFonts({ Cinzel_700Bold, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold });
  useEffect(() => { mobileAds().initialize(); }, []);
  if (!fontlar) return <Yukleniyor />;
  return (
    <OturumSaglayici>
      <StatusBar style="light" />
      <Gezinti />
    </OturumSaglayici>
  );
}
