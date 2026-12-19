import Constants from "expo-constants";
import { Platform } from "react-native";
import { fonksiyon } from "@/lib/supabase";
import { AdEventType, RewardedAd, RewardedAdEventType, TestIds } from "react-native-google-mobile-ads";

const ek = (Constants.expoConfig?.extra ?? {}) as { admobRewardedAndroid?: string; admobRewardedIos?: string };
const birim = __DEV__ ? TestIds.REWARDED : (Platform.OS === "ios" ? ek.admobRewardedIos : ek.admobRewardedAndroid) || TestIds.REWARDED;

/**
 * Ödüllü reklam gösterir. Ödül, AdMob'un sunucumuza gönderdiği doğrulamayla (reklam-dogrula) kaydedilir;
 * burada dönen "izlendi" yalnızca arayüzü güncellemek içindir.
 */
export function odulluReklamGoster(kullaniciNo: string, amac: "fal" | "sohbet" | "altin" = "fal"): Promise<"izlendi" | "yarida" | "yok"> {
  return new Promise((coz) => {
    // "s-" öneki sunucuya bu reklamın sohbet mesajı, "a-" öneki Altın için izlendiğini söyler.
    const nonce = `${amac === "sohbet" ? "s-" : amac === "altin" ? "a-" : ""}${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
    const reklam = RewardedAd.createForAdRequest(birim, {
      requestNonPersonalizedAdsOnly: false,
      serverSideVerificationOptions: { userId: kullaniciNo, customData: nonce },
    });
    let odul = false;
    const kapat: (() => void)[] = [];
    const bitir = (s: "izlendi" | "yarida" | "yok") => { kapat.forEach((f) => f()); coz(s); };
    kapat.push(reklam.addAdEventListener(RewardedAdEventType.LOADED, () => reklam.show()));
    kapat.push(reklam.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { odul = true; }));
    kapat.push(reklam.addAdEventListener(AdEventType.CLOSED, async () => {
      // Sunucu doğrulaması gecikirse diye ödülü uygulamadan da bildir (aynı nonce ile tekilleşir).
      if (odul) await fonksiyon("reklam-izle", { nonce }).catch(() => {});
      bitir(odul ? "izlendi" : "yarida");
    }));
    kapat.push(reklam.addAdEventListener(AdEventType.ERROR, () => bitir("yok")));
    reklam.load();
  });
}
