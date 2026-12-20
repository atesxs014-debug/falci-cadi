import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "./supabase";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function bildirimIzniAl(kullaniciNo: string): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("varsayilan", { name: "Fısıltılar", importance: Notifications.AndroidImportance.HIGH });
  }
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") return false;
  let token: string | null = null;
  if (Device.isDevice) {
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    try {
      token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
    } catch { /* geliştirme ortamında push token alınamayabilir */ }
  }
  await supabase.from("profiller").update({ bildirim_izni: true, bildirim_token: token }).eq("id", kullaniciNo);
  await gunlukFisiltiKur();
  return true;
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
    content: { title: "Günün fısıltısı hazır ✨", body: "Cadı Falı bugün senin için ne fısıldıyor? Gel bak." },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 9, minute: 0 },
  });
}

/** Fal hazır olduğunda yerel bildirim gönderir (uygulama kapalı olsa bile). */
export async function falHazirBildirimi(falNo: string, zaman: string, tur: string) {
  const tarih = new Date(zaman);
  if (tarih.getTime() < Date.now() + 5000) return;
  // Bildirim izni yoksa (iOS'ta reddedildiyse) planlama hata fırlatır; fal yine de açılmalı.
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;
    await Notifications.scheduleNotificationAsync({
      identifier: `fal-${falNo}`,
      content: { title: "Falın hazır! ☕", body: tur === "el" ? "Cadı Falı avucundaki çizgileri okudu…" : "Cadı Falı fincanında bir şeyler gördü…", data: { url: `/fal/${falNo}` } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: tarih },
    });
  } catch (e) {
    console.warn("Fal bildirimi planlanamadı", e);
  }
}
