import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "./supabase";

const KANAL = "varsayilan";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/**
 * Android 8+ bildirimleri bir kanal olmadan göstermez (ya da sessiz varsayılan kanala düşer).
 * Android 13+ izin penceresi de kanal açılmadan çıkmaz. Bu yüzden her şeyden önce kanal kurulur.
 */
let kanalSozu: Promise<unknown> | null = null;
function kanalKur() {
  if (Platform.OS !== "android") return Promise.resolve();
  kanalSozu ??= Notifications.setNotificationChannelAsync(KANAL, {
    name: "Fısıltılar", importance: Notifications.AndroidImportance.HIGH, sound: "default", vibrationPattern: [0, 250, 150, 250],
  }).catch((e) => { kanalSozu = null; console.warn("Bildirim kanalı kurulamadı", e); });
  return kanalSozu;
}

/** İzin varsa true döner; hiç sorulmadıysa sorar, reddedildiyse sormaz. */
async function izinVarMi(sor: boolean): Promise<boolean> {
  await kanalKur();
  const mevcut = await Notifications.getPermissionsAsync();
  if (mevcut.granted || mevcut.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  if (!sor || !mevcut.canAskAgain) return false;
  const yeni = await Notifications.requestPermissionsAsync();
  return yeni.granted;
}

/** Uzak bildirim (panelden duyuru) için Expo push anahtarı. EAS proje kimliği yoksa alınamaz. */
async function pushAnahtari(): Promise<string | null> {
  if (!Device.isDevice) return null;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId
    || Constants.easConfig?.projectId;
  if (!projectId) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (e) {
    console.warn("Push anahtarı alınamadı", e);
    return null;
  }
}

/** Profil/onay ekranından: izni ister, günlük hatırlatmayı kurar, anahtarı kaydeder. */
export async function bildirimIzniAl(kullaniciNo: string): Promise<boolean> {
  const izin = await izinVarMi(true).catch(() => false);
  if (!izin) {
    await supabase.from("profiller").update({ bildirim_izni: false }).eq("id", kullaniciNo);
    return false;
  }
  const token = await pushAnahtari();
  await supabase.from("profiller").update({ bildirim_izni: true, ...(token ? { bildirim_token: token } : {}) }).eq("id", kullaniciNo);
  await gunlukFisiltiKur();
  return true;
}

/** Bildirimleri kapatır: günlük hatırlatma iptal edilir (fal hazır bildirimleri sürer). */
export async function bildirimKapat(kullaniciNo: string) {
  await Notifications.cancelScheduledNotificationAsync("gunluk-fisilti").catch(() => {});
  await supabase.from("profiller").update({ bildirim_izni: false }).eq("id", kullaniciNo);
}

/**
 * Uygulama açılışında: bildirim açıksa ve izin hâlâ varsa günlük hatırlatmayı yeniden kurar
 * (uygulama yeniden yüklenince planlı bildirimler silinir) ve push anahtarını tazeler.
 * İzin telefon ayarlarından kapatıldıysa profildeki anahtarı da kapatır.
 */
export async function bildirimleriTazele(kullaniciNo: string, acik: boolean, eskiToken: string | null) {
  try {
    await kanalKur();
    if (!acik) return;
    if (!(await izinVarMi(false))) {
      await supabase.from("profiller").update({ bildirim_izni: false }).eq("id", kullaniciNo);
      return;
    }
    await gunlukFisiltiKur();
    const token = await pushAnahtari();
    if (token && token !== eskiToken) await supabase.from("profiller").update({ bildirim_token: token }).eq("id", kullaniciNo);
  } catch (e) {
    console.warn("Bildirimler tazelenemedi", e);
  }
}

/** Her sabah 09:00'da "günün fısıltısı" hatırlatması. */
export async function gunlukFisiltiKur() {
  try { await gunlukFisiltiPlanla(); } catch (e) { console.warn("Günlük fısıltı bildirimi planlanamadı", e); }
}

async function gunlukFisiltiPlanla() {
  const planli = await Notifications.getAllScheduledNotificationsAsync();
  if (planli.some((p) => p.identifier === "gunluk-fisilti")) return;
  await Notifications.scheduleNotificationAsync({
    identifier: "gunluk-fisilti",
    content: { title: "Günün fısıltısı hazır ✨", body: "Cadı Falı bugün senin için ne fısıldıyor? Gel bak.", data: { url: "/" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 9, minute: 0, channelId: KANAL },
  });
}

const FAL_METNI: Record<string, string> = {
  kahve: "Cadı Falı fincanında bir şeyler gördü… ☕",
  el: "Cadı Falı avucundaki çizgileri okudu… ✋",
  tarot: "Kartların konuştu, Cadı Falı mesajını yazdı… 🃏",
  ruya: "Rüyanın sembolleri çözüldü… 🌙",
  ask: "Aşk uyumunuzun sırrı açığa çıktı… 💜",
  yildizname: "Yıldıznamen okundu, yıldızın ne diyor? ⭐",
};

/** Yorumun yazılması bir süre sürer; bildirim bu sürenin altında gitmesin. */
const EN_AZ_SURE = 90_000;

/**
 * "Falın hazır" bildirimi. Fal sunucuda oluşunca çağrılır, hazır olma anına planlanır
 * (uygulama kapalı olsa da gelir). Kullanıcı falı uygulamada açık görürse falBildirimiIptal ile kaldırılır.
 * İzin hiç sorulmadıysa burada sorulur: fal bekleyen biri için en anlamlı an budur.
 */
export async function falHazirBildirimi(falNo: string, zaman: string, tur: string) {
  try {
    if (!(await izinVarMi(true))) return;
    const tarih = new Date(Math.max(new Date(zaman).getTime(), Date.now() + EN_AZ_SURE));
    await Notifications.scheduleNotificationAsync({
      identifier: `fal-${falNo}`,
      content: { title: "Falın hazır! ✨", body: FAL_METNI[tur] ?? "Cadı Falı yorumunu yazdı, gel oku…", data: { url: `/fal/${falNo}` }, sound: "default" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: tarih, channelId: KANAL },
    });
  } catch (e) {
    // İzin yoksa ya da planlama başarısızsa fal yine de açılmalı.
    console.warn("Fal bildirimi planlanamadı", e);
  }
}

/** Kullanıcı hazır falı zaten uygulamada gördüyse (ya da fal başarısız olduysa) bekleyen bildirimi kaldırır. */
export function falBildirimiIptal(falNo: string) {
  Notifications.cancelScheduledNotificationAsync(`fal-${falNo}`).catch(() => {});
}
