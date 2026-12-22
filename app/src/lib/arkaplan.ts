import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { panelBildirimleriniGoster } from "./bildirim";

const GOREV = "panel-bildirimleri";

/**
 * Uygulama kapalıyken de panelden gelen bildirimlere bakılır. Zamanı telefon belirler: Android'de en sık
 * 15 dakikada bir, iPhone'da daha seyrek. Görev, uygulama ekransız uyandırıldığında da bulunabilsin diye
 * index.ts'ten (yönlendiriciden önce) tanımlanır.
 */
TaskManager.defineTask(GOREV, async () => {
  try {
    await panelBildirimleriniGoster(true);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (e) {
    console.warn("Arka plan bildirim kontrolü başarısız", e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function arkaplanKur() {
  try {
    await BackgroundTask.registerTaskAsync(GOREV, { minimumInterval: 15 });
  } catch (e) {
    console.warn("Arka plan görevi kurulamadı", e);
  }
}
