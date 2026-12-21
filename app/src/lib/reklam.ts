import Constants from "expo-constants";
import { Platform } from "react-native";
import { fonksiyon } from "@/lib/supabase";
import { AdEventType, RewardedAd, RewardedAdEventType, TestIds } from "react-native-google-mobile-ads";

const ek = (Constants.expoConfig?.extra ?? {}) as { admobRewardedAndroid?: string; admobRewardedIos?: string };
const gercekBirim = __DEV__ ? TestIds.REWARDED : (Platform.OS === "ios" ? ek.admobRewardedIos : ek.admobRewardedAndroid) || TestIds.REWARDED;

export type ReklamSonucu = "izlendi" | "yarida" | "yok";

/** Son başarısız yüklemenin AdMob hata kodu (ör. "googleMobileAds/no-fill"); uyarıda gösterilir. */
export let sonReklamHatasi = "";
/** Reklam izlendi ama sunucu ödülü vermediyse nedeni (ör. günlük sınır); boşsa sorun yok. */
export let odulHatasi = "";

/** Tek bir reklam birimiyle ödüllü reklamı yükleyip gösterir. */
function birimleGoster(birim: string, kullaniciNo: string, nonce: string, kisisel: boolean): Promise<ReklamSonucu> {
  return new Promise((coz) => {
    const reklam = RewardedAd.createForAdRequest(birim, {
      // KVKK: kişiselleştirilmiş reklam yalnızca kullanıcının ayrı izniyle.
      requestNonPersonalizedAdsOnly: !kisisel,
      serverSideVerificationOptions: { userId: kullaniciNo, customData: nonce },
    });
    let odul = false, bitti = false;
    const kapat: (() => void)[] = [];
    const bitir = (s: ReklamSonucu) => { if (bitti) return; bitti = true; clearTimeout(zaman); kapat.forEach((f) => f()); coz(s); };
    // Yükleme hiç dönmezse düğme sonsuza dek dönmesin.
    const zaman = setTimeout(() => { sonReklamHatasi = "zaman aşımı"; bitir("yok"); }, 30_000);
    kapat.push(reklam.addAdEventListener(RewardedAdEventType.LOADED, () => { clearTimeout(zaman); reklam.show().catch(() => bitir("yok")); }));
    kapat.push(reklam.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { odul = true; }));
    kapat.push(reklam.addAdEventListener(AdEventType.CLOSED, async () => {
      // Sunucu doğrulaması gecikirse diye ödülü uygulamadan da bildir (aynı nonce ile tekilleşir).
      if (odul) await fonksiyon("reklam-izle", { nonce, platform: Platform.OS }).catch((e: Error) => { odulHatasi = e.message; });
      bitir(odul ? "izlendi" : "yarida");
    }));
    kapat.push(reklam.addAdEventListener(AdEventType.ERROR, (e) => {
      const h = e as { code?: string; message?: string } | undefined;
      sonReklamHatasi = h?.code ?? h?.message ?? "bilinmeyen";
      console.warn("Ödüllü reklam yüklenemedi", birim, sonReklamHatasi);
      bitir("yok");
    }));
    reklam.load();
  });
}

/**
 * Ödüllü reklam gösterir. Ödül, AdMob'un sunucumuza gönderdiği doğrulamayla (reklam-dogrula) kaydedilir;
 * burada dönen "izlendi" yalnızca arayüzü güncellemek içindir.
 * testYedek: gerçek birim reklam bulamazsa (yeni AdMob hesabı onay beklerken) Google'ın test reklamı gösterilir.
 * Paneldeki "test reklamı" ayarıyla açılır; mağazaya çıkmadan önce kapatılmalı.
 */
export async function odulluReklamGoster(kullaniciNo: string, amac: "fal" | "sohbet" | "altin" = "fal", testYedek = false, kisisel = false): Promise<ReklamSonucu> {
  // "s-" öneki sunucuya bu reklamın sohbet mesajı, "a-" öneki Altın için izlendiğini söyler.
  const nonce = () => `${amac === "sohbet" ? "s-" : amac === "altin" ? "a-" : ""}${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  sonReklamHatasi = "";
  odulHatasi = "";
  let sonuc = await birimleGoster(gercekBirim, kullaniciNo, nonce(), kisisel);
  // Doluluk anlık olabilir: bir kez daha dene.
  if (sonuc === "yok") sonuc = await birimleGoster(gercekBirim, kullaniciNo, nonce(), kisisel);
  if (sonuc === "yok" && testYedek && gercekBirim !== TestIds.REWARDED) sonuc = await birimleGoster(TestIds.REWARDED, kullaniciNo, nonce(), kisisel);
  return sonuc;
}

/** Reklam izlendiği halde ödül gelmediyse gösterilecek metin. */
export const odulGelmediMetni = () => odulHatasi || "Ödülün henüz gelmedi, birkaç dakika içinde hesabına eklenir. Gelmezse Destek'ten bize yaz.";

/** "Reklam yok" uyarısının metni (hata kodu küçük harflerle altta). */
export const reklamYokMetni = () => `Şu an gösterilecek reklam yok, biraz sonra tekrar dene.${sonReklamHatasi ? `\n\n(${sonReklamHatasi})` : ""}`;
