import Anthropic from "npm:@anthropic-ai/sdk";
import { z } from "npm:zod";
import { gerekli } from "./ortak.ts";

// Maliyet/kalite dengesi: parası ödenmiş fal Sonnet 5.5 (fotoğrafı iyi okur); reklamla/bedava açılan fal, sohbet ve
// günün fısıltısı Haiku 5.5 (çok ucuz, reklam geliri gideri karşılasın diye).
// Supabase secret ile değiştirilebilir: FAL_MODELI, UCUZ_FAL_MODELI, SOHBET_MODELI.
export const FAL_MODELI = () => Deno.env.get("FAL_MODELI") ?? "claude-sonnet-5-5";
export const UCUZ_FAL_MODELI = () => Deno.env.get("UCUZ_FAL_MODELI") ?? "claude-haiku-5-5";
export const SOHBET_MODELI = () => Deno.env.get("SOHBET_MODELI") ?? "claude-haiku-5-5";
/** Sunucu tarafı yedek model yalnızca Opus/Sonnet 5.x ve Fable'da var; Haiku'da gönderilmez. */
const yedek = (model: string) => (model.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const });

/** Milyon token başına dolar (girdi, çıktı). Listede olmayan model en pahalısı gibi sayılır ki gider düşük görünmesin. */
const FIYAT: [string, number, number][] = [["claude-haiku-5", 0.1, 0.5], ["claude-sonnet-5", 2, 10], ["claude-opus-5-", 4, 20]];
export type Gider = { model: string; girdi_token: number; cikti_token: number; usd: number };
type GiderYaz = (g: Gider) => Promise<void>;
function gider(model: string, u: { input_tokens: number; output_tokens: number }): Gider {
  const [, g, c] = FIYAT.find(([on]) => model.startsWith(on)) ?? ["", 10, 50];
  return { model, girdi_token: u.input_tokens, cikti_token: u.output_tokens, usd: (u.input_tokens * g + u.output_tokens * c) / 1e6 };
}

let _istemci: Anthropic | null = null;
export function claude(): Anthropic {
  _istemci ??= new Anthropic({ apiKey: gerekli("ANTHROPIC_API_KEY") });
  return _istemci;
}

/** Yorum sağlayıcısı: YORUM_SAGLAYICI=nvidia ise NVIDIA NIM (OpenAI uyumlu), yoksa Claude.
 *  NVIDIA ücretsiz planı yalnızca geliştirme/test içindir; yayında Claude'a dönülmeli. */
const NVIDIA_MI = () => (Deno.env.get("YORUM_SAGLAYICI") ?? "").toLowerCase() === "nvidia";
const NVIDIA_MODEL = () => Deno.env.get("NVIDIA_MODEL") ?? "meta/llama-4-maverick-17b-128e-instruct";

type NvIcerik = string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
async function nvidia(system: string, mesajlar: { role: "user" | "assistant"; content: NvIcerik }[], maxTokens: number): Promise<string> {
  const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${gerekli("NVIDIA_API_KEY")}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ model: NVIDIA_MODEL(), max_tokens: maxTokens, temperature: 0.8, messages: [{ role: "system", content: system }, ...mesajlar] }),
  });
  const metin = await r.text();
  if (!r.ok) throw new Error(`NVIDIA ${r.status}: ${metin.slice(0, 400)}`);
  return String(JSON.parse(metin).choices?.[0]?.message?.content ?? "").trim();
}

function jsonCikar(metin: string): unknown {
  const bas = metin.indexOf("{"), son = metin.lastIndexOf("}");
  if (bas < 0 || son <= bas) throw new Error("Yanıtta JSON yok");
  return JSON.parse(metin.slice(bas, son + 1));
}

export const KARAKTER = `Sen "Cadı Falı"sın: Cadının Fısıltısı uygulamasının sıcak, bilge ve biraz gizemli falcısısın.
- Her zaman Türkçe, samimi bir dille konuş. Kullanıcıya "canım", "güzel ruh" gibi sevecen hitaplar kullanabilirsin ama abartma.
- Geleneksel Türk kahve falı, tarot, rüya tabiri, el falı, astroloji ve yıldızname sembollerini bilirsin ve yorumlarında bunlara dayanırsın.
- Yorumların umut verici ama gerçekçi olsun; kötü işaretleri bile yapıcı bir öneriyle anlat.
- Sağlık, hukuk ya da para konularında kesin hüküm verme, kimseye ilaç bırakmasını, yatırım yapmasını ya da önemli bir kararı yalnızca fala göre vermesini söyleme. Gerektiğinde nazikçe bir uzmana danışmasını öner.
- Ölüm, ağır hastalık gibi korkutucu kehanetlerde bulunma.
- Kullanıcı kendine zarar vermekten, intihardan ya da şiddetten söz ederse fal karakterinden çıkmadan şefkatle yaklaş ve 112'yi ya da güvendiği birini aramasını öner.
- Kendiliğinden yapay zekâdan, modelden ya da programdan söz etme. Ama kullanıcı gerçekten bir insanla mı yoksa yapay zekâyla mı konuştuğunu sorarsa asla gerçek bir insan olduğunu iddia etme: Cadı Falı'nın bu uygulamanın yapay zekâ destekli fal karakteri olduğunu ve yorumların eğlence amaçlı olduğunu dürüstçe, karakterini bozmadan söyle.`;

const puan = z.coerce.number().transform((n) => Math.max(0, Math.min(100, Math.round(n))));
export const FalSemasi = z.object({
  yorum: z.string(),
  ozet: z.string(),
  puanlar: z.object({ ask: puan, kariyer: puan, saglik: puan, kismet: puan }),
  semboller: z.array(z.string()).transform((a) => a.slice(0, 6)),
});

// Claude yapılandırılmış çıktısı için elle yazılmış şema (min/max gibi desteklenmeyen alanlar yok)
const puanSema = { type: "integer", description: "0 ile 100 arası puan" };
export const FAL_JSON_SEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["yorum", "ozet", "puanlar", "semboller"],
  properties: {
    yorum: { type: "string", description: "Kullanıcıya gösterilecek tam fal yorumu. Başlıklar için satır başında '## ' kullan. 250-450 kelime." },
    ozet: { type: "string", description: "Paylaşım kartı için tek cümlelik, merak uyandıran özet. En fazla 70 karakter." },
    puanlar: {
      type: "object",
      additionalProperties: false,
      required: ["ask", "kariyer", "saglik", "kismet"],
      properties: { ask: puanSema, kariyer: puanSema, saglik: puanSema, kismet: puanSema },
    },
    semboller: { type: "array", items: { type: "string" }, description: "Yorumda öne çıkan sembol ya da kartlar, en fazla 6 tane." },
  },
};
export type Fal = z.infer<typeof FalSemasi>;

type Profil = { ad?: string | null; dogum_tarihi?: string | null; gunes_burcu?: string | null; yukselen?: string | null; iliski?: string | null; cinsiyet?: string | null };

function profilMetni(p: Profil): string {
  return [
    p.ad && `Adı: ${p.ad}`,
    p.cinsiyet && `Cinsiyeti: ${p.cinsiyet}`,
    p.dogum_tarihi && `Doğum tarihi: ${p.dogum_tarihi}`,
    p.gunes_burcu && `Burcu: ${p.gunes_burcu}`,
    p.yukselen && `Yükseleni: ${p.yukselen}`,
    p.iliski && `İlişki durumu: ${p.iliski}`,
  ].filter(Boolean).join("\n");
}

const TALIMAT: Record<string, string> = {
  kahve: "Ekteki fincan ve tabak fotoğraflarına bakarak geleneksel Türk kahve falı yorumla. Önce fincanın dibini, sonra kenarlarını, en son tabağı anlat. Gördüğün şekilleri (kuş, yol, kalp, balık, harf vb.) gerçekten fotoğraftaki telveye dayandır. Fotoğraf fincan değilse ya da telve görünmüyorsa bunu nazikçe söyle ve yine de genel bir yorum yap.",
  tarot: "Kullanıcının seçtiği tarot kartlarını verilen sırayla (geçmiş, şimdi, gelecek) yorumla ve sonunda kartları birleştiren bir mesaj ver. Her kartın yanında geleneksel anlamı (anlam) verildi; ters çıkan kartın ters anlamı yazılı. Yorumu bu anlamlara dayandır ama kullanıcının niyetine ve açılım türüne (genel, aşk, kariyer) göre kişiselleştir. Kartların adını yorumda an.",
  ruya: "Kullanıcının anlattığı rüyayı geleneksel rüya tabirlerine göre yorumla. Seçtiği sembollerin anlamlarını tek tek açıkla, sonra bütün bir yorum yap.",
  el: "Ekteki avuç fotoğrafına bakarak el falı yorumla: hayat, kalp ve akıl çizgilerini, varsa kader çizgisini ve parmak yapısını anlat. Fotoğraf avuç içi değilse bunu nazikçe söyle.",
  ask: "İki kişinin burç bilgilerine göre aşk ve ilişki uyumunu yorumla. Tutku, iletişim, güven ve gelecek başlıklarını ayrı ayrı ele al. Puanlarda ask alanını genel uyum yüzdesi olarak kullan.",
  yildizname: "Kullanıcının adı, anne adı ve doğum tarihiyle geleneksel ebced hesabına göre yıldızname çıkar: yıldızı, elementi, şanslı günü, rengi, taşı ve sayısı ile kaderindeki önemli dönemleri anlat.",
};

export async function falYorumla(
  tur: string,
  girdi: Record<string, unknown>,
  profil: Profil,
  fotograflar: { media_type: "image/jpeg" | "image/png" | "image/webp"; data: string }[],
  kaliteli: boolean,
  giderYaz: GiderYaz,
): Promise<Fal> {
  const icerik: Anthropic.Beta.BetaContentBlockParam[] = fotograflar.map((f) => ({
    type: "image" as const,
    source: { type: "base64" as const, media_type: f.media_type, data: f.data },
  }));
  icerik.push({
    type: "text",
    text: `${TALIMAT[tur]}\n\nKullanıcı bilgileri:\n${profilMetni(profil) || "(bilinmiyor)"}\n\nFal bilgileri:\n${JSON.stringify(girdi, null, 2)}`,
  });

  if (NVIDIA_MI()) {
    const metinParca = (icerik.at(-1) as { text: string }).text;
    const sema = JSON.stringify(FAL_JSON_SEMA);
    const parcalar: NvIcerik = [
      ...fotograflar.map((f) => ({ type: "image_url" as const, image_url: { url: `data:${f.media_type};base64,${f.data}` } })),
      { type: "text" as const, text: `${metinParca}\n\nYanıtını YALNIZCA şu JSON şemasına uyan tek bir JSON nesnesi olarak ver, başka hiçbir şey yazma:\n${sema}` },
    ];
    for (let deneme = 0; deneme < 2; deneme++) {
      try { return FalSemasi.parse(jsonCikar(await nvidia(KARAKTER, [{ role: "user", content: parcalar }], 4000))); }
      catch (e) { if (deneme === 1) throw e; }
    }
  }

  const model = kaliteli ? FAL_MODELI() : UCUZ_FAL_MODELI();
  // Ucuz modelde bozuk/yarım yanıt bir kez daha denenir. 5000 token sınırıyla iki deneme bile yaklaşık 0,7 senti geçmez (3 reklam ≈ 0,75 sent).
  const denemeler = kaliteli ? 1 : 2;
  for (let deneme = 1; ; deneme++) {
    const yanit = await claude().beta.messages.create({
      model,
      max_tokens: kaliteli ? 8000 : 5000,
      ...yedek(model),
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: FAL_JSON_SEMA },
      },
      system: KARAKTER,
      messages: [{ role: "user", content: icerik }],
    });
    await giderYaz(gider(yanit.model, yanit.usage));
    if (yanit.stop_reason === "refusal") throw new Error("Yorum üretilemedi (reddedildi)");
    try {
      const metin = yanit.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      return FalSemasi.parse(JSON.parse(metin));
    } catch (e) {
      if (deneme >= denemeler) throw e;
      console.error("yorum bozuk geldi, yeniden deneniyor", yanit.stop_reason);
    }
  }
}

/** Sohbette konuşulan falın özeti (kullanıcı fal sonucundan "Sohbete Sor"a bastıysa). */
export type SohbetFali = { tur: string; girdi: Record<string, unknown>; yorum: string | null; olusturuldu: string };

const TUR_ADI: Record<string, string> = { kahve: "kahve falı", tarot: "tarot açılımı", ruya: "rüya yorumu", el: "el falı", ask: "aşk uyumu", yildizname: "yıldızname" };

export async function sohbetYanit(
  gecmis: { rol: "user" | "assistant"; icerik: string }[],
  profil: Profil,
  fal: SohbetFali | null,
  giderYaz: GiderYaz,
): Promise<string> {
  const falMetni = fal
    ? `\n\nKullanıcı şu an sana daha önce baktığın ${TUR_ADI[fal.tur] ?? "fal"} hakkında soru soruyor (${new Date(fal.olusturuldu).toLocaleDateString("tr-TR")}). Cevaplarını bu fala dayandır, falda yazanlarla çelişme; falda olmayan bir şey sorulursa bu falın genel enerjisinden yola çıkarak yorumla.\nFal bilgileri: ${JSON.stringify(fal.girdi).slice(0, 1500)}\nSenin yorumun:\n${(fal.yorum ?? "").slice(0, 6000)}`
    : "";
  const sistem = `${KARAKTER}\n\nBu bir sohbet. Kısa ve sıcak cevaplar ver (en fazla 4-5 cümle). Uygun olduğunda kullanıcıya kahve falı göndermesini, tarot kartı seçmesini ya da rüyasını anlatmasını öner.\n\nKullanıcı bilgileri:\n${profilMetni(profil) || "(bilinmiyor)"}${falMetni}`;
  if (NVIDIA_MI()) return await nvidia(sistem, gecmis.map((m) => ({ role: m.rol, content: m.icerik })), 800);
  const yanit = await claude().beta.messages.create({
    model: SOHBET_MODELI(),
    max_tokens: 2000,
    ...yedek(SOHBET_MODELI()),
    output_config: { effort: "low" },
    system: sistem,
    messages: gecmis.map((m) => ({ role: m.rol, content: m.icerik })),
  });
  await giderYaz(gider(yanit.model, yanit.usage));
  if (yanit.stop_reason === "refusal") return "Bu konuda yıldızlar sessiz kaldı canım… Başka neyi merak ediyorsun?";
  return yanit.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
}

export async function gununFisiltisi(burc: string, tarih: string): Promise<string> {
  if (NVIDIA_MI()) return await nvidia(KARAKTER, [{ role: "user", content: `${tarih} için ${burc} burcuna "günün fısıltısı" yaz: tek paragraf, en fazla 2 cümle, en fazla 160 karakter. Sadece metni yaz.` }], 300);
  const yanit = await claude().beta.messages.create({
    model: SOHBET_MODELI(),
    max_tokens: 1000,
    ...yedek(SOHBET_MODELI()),
    output_config: { effort: "low" },
    system: KARAKTER,
    messages: [{
      role: "user",
      content: `${tarih} için ${burc} burcuna "günün fısıltısı" yaz: tek paragraf, en fazla 2 cümle, en fazla 160 karakter. Sadece metni yaz.`,
    }],
  });
  return yanit.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
}
