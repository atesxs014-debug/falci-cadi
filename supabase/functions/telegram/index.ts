// Yeni destek taleplerini yöneticinin Telegram'ına düşürür.
// 1) Veritabanı tetikleyicisi: x-temizlik-anahtari başlığı + { talep } → mesajı gönderir.
// 2) Yönetim paneli (tam yetkili): { islem: "durum" | "kur" | "bagla" | "dene" | "kaldir" }.
// Bot anahtarı gizli_ayarlar'da durur; panele geri gönderilmez, günlüğe yazılmaz.
import { cors, esit, hata, json, kullanici, yonetici } from "../_shared/ortak.ts";

const PANEL = "https://falci-cadi.299ates.workers.dev/panel/";
const BAGLANDI = "✅ Bağlandı. Yeni destek mesajları artık buraya düşecek.";
type Db = ReturnType<typeof yonetici>;
type Talep = { id: number; konu: string; mesaj: string; siparis_no: string | null };
type Guncelleme = { message?: { text?: string; chat: { id: number; title?: string; first_name?: string } } };

class TelegramHatasi extends Error {
  constructor(public kod: number, mesaj: string, public bekle = 0) { super(mesaj); }
}

async function telegram<T>(token: string, yontem: string, govde: unknown = {}): Promise<T> {
  let y: Response;
  try {
    y = await fetch(`https://api.telegram.org/bot${token}/${yontem}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(govde), signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new TelegramHatasi(0, "Telegram'a ulaşılamadı"); // asıl hata adresi (ve anahtarı) içerebilir
  }
  const c = await y.json().catch(() => ({}));
  if (!c.ok) throw new TelegramHatasi(y.status, c.description ?? `HTTP ${y.status}`, c.parameters?.retry_after ?? 0);
  return c.result as T;
}

async function oku(db: Db): Promise<Record<string, string>> {
  const { data, error } = await db.from("gizli_ayarlar").select("anahtar, deger").like("anahtar", "telegram_%");
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((x) => [x.anahtar, x.deger]));
}
async function yaz(db: Db, degerler: Record<string, string>) {
  const { error } = await db.from("gizli_ayarlar").upsert(Object.entries(degerler).map(([anahtar, deger]) => ({ anahtar, deger })));
  if (error) throw error;
}
async function sil(db: Db, anahtarlar: string[]) {
  const { error } = await db.from("gizli_ayarlar").delete().in("anahtar", anahtarlar);
  if (error) throw error;
}

/** Geçici hatalarda (bağlantı, 429, 5xx) iki kez daha dener. */
async function gonder<T>(token: string, govde: unknown): Promise<T> {
  for (let deneme = 1; ; deneme++) {
    try { return await telegram<T>(token, "sendMessage", govde); } catch (h) {
      const t = h as TelegramHatasi;
      if (deneme === 3 || !(t.kod === 0 || t.kod === 429 || t.kod >= 500)) throw h;
      await new Promise((r) => setTimeout(r, Math.min(t.bekle || deneme * 2, 20) * 1000));
    }
  }
}

function talepMetni(t: Talep): string {
  // İçerik bildirimlerinde falın/sohbetin metni kişiye özeldir: yalnız numarası gider, tamamı panelde.
  const mesaj = t.konu.startsWith("İçerik bildirimi") ? t.mesaj.split("\n")[0] : t.mesaj;
  const kisa = mesaj.length > 3000 ? `${mesaj.slice(0, 3000)}… (devamı panelde)` : mesaj;
  return [`✉️ Yeni destek mesajı #${t.id}`, `Konu: ${t.konu.slice(0, 300)}`, t.siparis_no && `Sipariş: ${t.siparis_no.slice(0, 100)}`, "", kisa]
    .filter((x) => typeof x === "string").join("\n");
}

const durum = (a: Record<string, string>) => ({
  bot: a.telegram_bot ?? null,
  bagli: !!(a.telegram_token && a.telegram_sohbet),
  kisi: a.telegram_kisi ?? null,
  link: a.telegram_bot && a.telegram_kod ? `https://t.me/${a.telegram_bot}?start=${a.telegram_kod}` : null,
});

async function tetikle(db: Db, talepId: unknown) {
  const a = await oku(db);
  if (!a.telegram_token || !a.telegram_sohbet) return json({ gonderildi: false, sebep: "bagli degil" });
  const { data: t } = await db.from("destek_talepleri").select("id, konu, mesaj, siparis_no").eq("id", Number(talepId)).maybeSingle();
  if (!t) return hata("talep yok", 404);
  await gonder(a.telegram_token, {
    chat_id: a.telegram_sohbet, text: talepMetni(t as Talep), link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[{ text: "Panelde yanıtla", url: `${PANEL}#destek/${t.id}` }]] },
  });
  return json({ gonderildi: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = yonetici();
  try {
    const govde = (await req.json().catch(() => ({}))) as { talep?: number; islem?: string; token?: string; sohbet?: string };

    const gelen = req.headers.get("x-temizlik-anahtari");
    if (gelen) {
      const { data: k } = await db.from("gizli_ayarlar").select("deger").eq("anahtar", "temizlik_anahtari").maybeSingle();
      if (!k?.deger || !esit(gelen, k.deger)) return hata("yetkisiz", 401);
      return await tetikle(db, govde.talep);
    }

    const k = await kullanici(req);
    if (!k) return hata("Giriş yapmalısın", 401);
    const { data: y } = await db.from("yoneticiler").select("rol").eq("user_id", k.id).maybeSingle();
    if (y?.rol !== "tam") return hata("Yetkin yok", 403);
    const kaydet = (islem: string) => db.from("yonetici_islemleri").insert({ yonetici: k.id, islem, detay: {} });
    const a = await oku(db);

    switch (govde.islem) {
      case "durum": return json(durum(a));
      case "kur": {
        const token = govde.token?.trim() || a.telegram_token || ""; // boşsa kayıtlı anahtar kullanılır
        const sohbet = govde.sohbet?.trim() ?? "";
        if (!/^\d{5,}:[\w-]{30,}$/.test(token)) return hata("Bu bir bot anahtarına benzemiyor. BotFather'ın verdiği satırın tamamını yapıştır.");
        let bot: { username: string };
        try { bot = await telegram(token, "getMe"); } catch (h) {
          return hata((h as TelegramHatasi).kod === 0 ? "Telegram'a ulaşılamadı, tekrar dene." : "Telegram bu anahtarı kabul etmedi. BotFather'dan yeniden kopyala.");
        }
        if (sohbet) {
          // Chat ID elle girildiyse önce mesaj gönderilir; ulaşırsa kaydedilir.
          if (!/^-?\d{3,}$/.test(sohbet)) return hata("Chat ID yalnızca rakamlardan oluşur (gruplarda başında - olur).");
          if (sohbet === token.split(":")[0]) return hata("Bu, botun kendi numarası. Buraya senin chat ID'n gelmeli.");
          let m: { chat: { title?: string; first_name?: string } };
          try { m = await gonder(token, { chat_id: sohbet, text: BAGLANDI }); } catch (h) {
            if (![400, 403].includes((h as TelegramHatasi).kod)) throw h;
            return hata(`Bu chat ID'ye mesaj gidemedi. Telegram'da @${bot.username} botunu açıp Başlat'a bas, chat ID'yi kontrol edip tekrar kaydet.`);
          }
          await yaz(db, { telegram_token: token, telegram_bot: bot.username, telegram_sohbet: sohbet, telegram_kisi: m.chat.title ?? m.chat.first_name ?? "Telegram" });
          await sil(db, ["telegram_kod"]);
          await kaydet("telegram_bagla");
          return json(durum(await oku(db)));
        }
        await sil(db, ["telegram_sohbet", "telegram_kisi"]);
        await yaz(db, { telegram_token: token, telegram_bot: bot.username, telegram_kod: crypto.randomUUID().replaceAll("-", "") });
        await kaydet("telegram_kur");
        return json(durum(await oku(db)));
      }
      case "bagla": {
        if (!a.telegram_token || !a.telegram_kod) return hata("Önce bot anahtarını gir.");
        // Yalnızca panelde üretilen tek kullanımlık kodla gelen sohbet bağlanır; botu bulan başkası mesajları alamaz.
        const gelenler = await telegram<Guncelleme[]>(a.telegram_token, "getUpdates", { limit: 100, allowed_updates: ["message"] });
        const m = gelenler.map((g) => g.message).reverse().find((x) => x?.text?.startsWith("/start") && x.text.trim().split(/\s+/)[1] === a.telegram_kod);
        if (!m) return hata("Henüz görünmüyor. Telegram'da botu açıp Başlat'a bastıktan sonra tekrar dene.");
        await gonder(a.telegram_token, { chat_id: m.chat.id, text: BAGLANDI });
        await yaz(db, { telegram_sohbet: String(m.chat.id), telegram_kisi: m.chat.title ?? m.chat.first_name ?? "Telegram" });
        await sil(db, ["telegram_kod"]);
        await kaydet("telegram_bagla");
        return json(durum(await oku(db)));
      }
      case "dene":
        if (!a.telegram_token || !a.telegram_sohbet) return hata("Telegram bağlı değil.");
        await gonder(a.telegram_token, { chat_id: a.telegram_sohbet, text: "🔔 Deneme mesajı: destek bildirimleri çalışıyor." });
        return json(durum(a));
      case "kaldir":
        await sil(db, ["telegram_token", "telegram_bot", "telegram_kod", "telegram_sohbet", "telegram_kisi"]);
        await kaydet("telegram_kaldir");
        return json(durum({}));
      default: return hata("Bilinmeyen işlem");
    }
  } catch (h) {
    if (h instanceof TelegramHatasi) {
      console.warn("telegram", h.kod, h.message);
      if (h.kod === 409) return hata("Bu bot başka bir yerde kullanılıyor. BotFather'dan yeni bir bot aç.");
      if (h.kod === 403) return hata("Bot engellenmiş. Telegram'da botu açıp engeli kaldır.");
      if (h.kod === 401) return hata("Bot anahtarı artık geçersiz. Bağlantıyı kaldırıp yeni anahtarla kur.");
      return hata("Telegram isteği başarısız oldu, tekrar dene.", 502);
    }
    console.error("telegram", h);
    return hata("Bir sorun oldu, tekrar dene.", 500);
  }
});
