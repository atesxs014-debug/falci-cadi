import Constants from "expo-constants";
import { Platform } from "react-native";
import { AdEventType, RewardedAd, RewardedAdEventType, TestIds } from "react-native-google-mobile-ads";

const ek = (Constants.expoConfig?.extra ?? {}) as { admobRewardedAndroid?: string; admobRewardedIos?: string };
const birim = __DEV__ ? TestIds.REWARDED : (Platform.OS === "ios" ? ek.admobRewardedIos : ek.admobRewardedAndroid) || TestIds.REWARDED;

/**
 * Ödüllü reklam gösterir. Ödül, AdMob'un sunucumuza gönderdiği doğrulamayla (reklam-dogrula) kaydedilir;
 * burada dönen "izlendi" yalnızca arayüzü güncellemek içindir.
 */
export function odulluReklamGoster(kullaniciNo: string): Promise<"izlendi" | "yarida" | "yok"> {
  return new Promise((coz) => {
    const reklam = RewardedAd.createForAdRequest(birim, {
      requestNonPersonalizedAdsOnly: false,
      serverSideVerificationOptions: { userId: kullaniciNo },
    });
    let odul = false;
    const kapat: (() => void)[] = [];
    const bitir = (s: "izlendi" | "yarida" | "yok") => { kapat.forEach((f) => f()); coz(s); };
    kapat.push(reklam.addAdEventListener(RewardedAdEventType.LOADED, () => reklam.show()));
    kapat.push(reklam.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { odul = true; }));
    kapat.push(reklam.addAdEventListener(AdEventType.CLOSED, () => bitir(odul ? "izlendi" : "yarida")));
    kapat.push(reklam.addAdEventListener(AdEventType.ERROR, () => bitir("yok")));
    reklam.load();
  });
}
