// Supabase Auth "Send SMS" kancası: telefonla giriş kodunu Netgsm üzerinden gönderir.
// Supabase → Authentication → Hooks → Send SMS → HTTPS: .../functions/v1/sms-gonder
// Secrets: SEND_SMS_HOOK_SECRET (kancanın "v1,whsec_..." sırrı), NETGSM_KULLANICI, NETGSM_SIFRE, NETGSM_BASLIK
// İsteğe bağlı: NETGSM_OTP=1 → Netgsm OTP SMS paketi (/otp, hızlı, yalnız yurt içi), yoksa normal SMS (/send).
function gerekli(ad: string): string {
  const v = Deno.env.get(ad);
  if (!v) throw new Error(`${ad} ortam değişkeni eksik`);
  return v;
}

const yanit = (veri: unknown, status = 200) =>
  new Response(JSON.stringify(veri), { status, headers: { "Content-Type": "application/json" } });
const kancaHatasi = (mesaj: string, status = 500) => yanit({ error: { http_code: status, message: mesaj } }, status);

function base64Coz(s: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

/** Standard Webhooks imzası: base64(HMAC-SHA256(sır, "id.zaman.gövde")) */
async function imzaDogru(req: Request, govde: string): Promise<boolean> {
  const id = req.headers.get("webhook-id");
  const zaman = req.headers.get("webhook-timestamp");
  const imzalar = req.headers.get("webhook-signature");
  if (!id || !zaman || !imzalar) return false;
  if (Math.abs(Date.now() / 1000 - Number(zaman)) > 300) return false;
  const sir = gerekli("SEND_SMS_HOOK_SECRET").replace(/^v1,/, "").replace(/^whsec_/, "");
  const anahtar = await crypto.subtle.importKey("raw", base64Coz(sir), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const imza = new Uint8Array(await crypto.subtle.sign("HMAC", anahtar, new TextEncoder().encode(`${id}.${zaman}.${govde}`)));
  const beklenen = btoa(String.fromCharCode(...imza));
  return imzalar.split(" ").some((p) => p.split(",")[1] === beklenen);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return kancaHatasi("Yalnızca POST", 405);
  const govde = await req.text();
  try {
    if (!(await imzaDogru(req, govde))) return kancaHatasi("İmza geçersiz", 401);
  } catch (e) {
    return kancaHatasi((e as Error).message);
  }

  const { user, sms } = JSON.parse(govde) as { user?: { phone?: string }; sms?: { otp?: string } };
  const no = (user?.phone ?? "").replace(/\D/g, "");
  const kod = sms?.otp ?? "";
  if (!no || !/^\d{4,10}$/.test(kod)) return kancaHatasi("Eksik telefon ya da kod", 400);

  // Türkçe karakter yok: OTP paketi ve tek SMS boyu için.
  const mesaj = `Cadinin Fisiltisi giris kodun: ${kod}. Bu kodu kimseyle paylasma.`;
  const otp = Deno.env.get("NETGSM_OTP") === "1";
  try {
    const yetki = "Basic " + btoa(`${gerekli("NETGSM_KULLANICI")}:${gerekli("NETGSM_SIFRE")}`);
    const baslik = gerekli("NETGSM_BASLIK");
    const istek = otp
      ? { url: "https://api.netgsm.com.tr/sms/rest/v2/otp", veri: { msgheader: baslik, msg: mesaj, no } }
      : { url: "https://api.netgsm.com.tr/sms/rest/v2/send", veri: { msgheader: baslik, iysfilter: "0", messages: [{ msg: mesaj, no }] } };
    const r = await fetch(istek.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: yetki },
      body: JSON.stringify(istek.veri),
    });
    const metin = await r.text();
    let cevap: { code?: string; description?: string } = {};
    try { cevap = JSON.parse(metin); } catch { cevap = { code: metin.trim().slice(0, 2) }; }
    if (r.ok && cevap.code === "00") return yanit({});
    console.error("Netgsm hatası", r.status, metin.slice(0, 300));
    return kancaHatasi(`SMS gönderilemedi (Netgsm ${cevap.code ?? r.status})`, 502);
  } catch (e) {
    console.error("Netgsm isteği başarısız", e);
    return kancaHatasi(`SMS gönderilemedi: ${(e as Error).message}`, 502);
  }
});
