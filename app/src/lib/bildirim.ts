import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Alert, Platform } from "react-native";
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

/** Profil > Bildirimler'deki anahtarlar (profiller tablosundaki sütunlar). */
export type BildirimTuru = "bildirim_fal" | "bildirim_izni" | "bildirim_kampanya";

/** Telefon ayarlarında Cadının Fısıltısı'na bildirim izni verilmiş mi (sormadan bakar). */
export async function telefonIzniVar(): Promise<boolean> {
  return izinVarMi(false).catch(() => false);
}

/**
 * Bir bildirim türünü açar ya da kapatır. Açarken telefon izni yoksa ister; izin verilmezse
 * hiçbir şey değişmez ve false döner (ekran kullanıcıyı telefon ayarlarına yönlendirir).
 */
export async function bildirimAyarla(kullaniciNo: string, tur: BildirimTuru, acik: boolean): Promise<boolean> {
  const simdi = new Date().toISOString();
  const kampanya = tur === "bildirim_kampanya"
    ? (acik ? { kampanya_onay_at: simdi } : { kampanya_ret_at: simdi })
    : {};
  if (!acik) {
    if (tur === "bildirim_izni") await Notifications.cancelScheduledNotificationAsync("gunluk-fisilti").catch(() => {});
    if (tur === "bildirim_fal") await bekleyenFalBildirimleriniIptal();
    await supabase.from("profiller").update({ [tur]: false, ...kampanya }).eq("id", kullaniciNo);
    return true;
  }
  if (!(await izinVarMi(true).catch(() => false))) return false;
  const token = await pushAnahtari();
  await supabase.from("profiller").update({ [tur]: true, ...kampanya, ...(token ? { bildirim_token: token } : {}) }).eq("id", kullaniciNo);
  if (tur === "bildirim_izni") await gunlukFisiltiKur();
  return true;
}

/** Kayıttaki onay ekranından: seçilen türleri tek seferde açar (tek izin penceresi). */
export async function bildirimleriAc(kullaniciNo: string, turler: BildirimTuru[]): Promise<boolean> {
  if (!turler.length) return true;
  if (!(await izinVarMi(true).catch(() => false))) return false;
  const token = await pushAnahtari();
  const simdi = new Date().toISOString();
  const alanlar: Record<string, unknown> = Object.fromEntries(turler.map((t) => [t, true]));
  if (turler.includes("bildirim_kampanya")) alanlar.kampanya_onay_at = simdi;
  if (token) alanlar.bildirim_token = token;
  await supabase.from("profiller").update(alanlar).eq("id", kullaniciNo);
  if (turler.includes("bildirim_izni")) await gunlukFisiltiKur();
  return true;
}

async function bekleyenFalBildirimleriniIptal() {
  const planli = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(planli.filter((p) => p.identifier.startsWith("fal-"))
    .map((p) => Notifications.cancelScheduledNotificationAsync(p.identifier).catch(() => {})));
}

/**
 * Uygulama açılışında: kanal kurulur; telefon izni varsa günlük hatırlatma (açıksa) yeniden kurulur
 * (uygulama güncellenince planlı bildirimler silinir) ve push anahtarı tazelenir. Kullanıcının
 * tercihleri telefon izni kapansa bile silinmez; Profil ekranı izin kapalıysa uyarı gösterir.
 */
export async function bildirimleriTazele(profil: { id: string; bildirim_izni: boolean; bildirim_fal: boolean; bildirim_kampanya: boolean; bildirim_token?: string | null }) {
  try {
    await kanalKur();
    if (!profil.bildirim_izni) await Notifications.cancelScheduledNotificationAsync("gunluk-fisilti").catch(() => {});
    if (!(profil.bildirim_izni || profil.bildirim_fal || profil.bildirim_kampanya)) return;
    if (!(await izinVarMi(false))) return;
    if (profil.bildirim_izni) await gunlukFisiltiKur();
    const token = await pushAnahtari();
    if (token && token !== profil.bildirim_token) await supabase.from("profiller").update({ bildirim_token: token }).eq("id", profil.id);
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
 * Kullanıcı Profil > Bildirimler'den "Falım hazır olunca" anahtarını kapattıysa (acik=false) hiç kurulmaz.
 */
export async function falHazirBildirimi(falNo: string, zaman: string, tur: string, acik = true) {
  if (!acik) return;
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

let bakiliyor = false;

/**
 * Yönetim panelinden gönderilen bekleyen bildirimleri sunucudan alıp telefonda gösterir.
 * Telefon izni kapalıysa uygulama açıkken pencere olarak gösterilir; arka planda ise bekletilir.
 */
export async function panelBildirimleriniGoster(arkaplanda = false) {
  if (bakiliyor) return;
  bakiliyor = true;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const izin = await izinVarMi(false);
    const { data, error } = await supabase.rpc("bildirimlerim", { p_izin: izin });
    if (error) throw error;
    const gosterilen: number[] = [];
    for (const b of (data ?? []) as { id: number; baslik: string; metin: string }[]) {
      if (izin) {
        // Kimlik sabit: teslim bilgisi sunucuya yazılamazsa sonraki denemede ikinci bir bildirim oluşmaz.
        await Notifications.scheduleNotificationAsync({
          identifier: `panel-${b.id}`,
          content: { title: b.baslik, body: b.metin, sound: "default", data: { url: "/" } },
          trigger: Platform.OS === "android" ? { channelId: KANAL } : null,
        });
      } else if (!arkaplanda) Alert.alert(b.baslik, b.metin);
      else continue;
      gosterilen.push(b.id);
    }
    if (gosterilen.length) {
      const { error: hata } = await supabase.rpc("bildirim_teslim", { p_idler: gosterilen });
      if (hata) throw hata;
    }
  } finally {
    bakiliyor = false;
  }
}
