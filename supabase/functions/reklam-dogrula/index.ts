// AdMob ödüllü reklam "sunucu tarafı doğrulama" (SSV) adresi.
// AdMob panelinde ödüllü reklam biriminin SSV URL'si olarak bu fonksiyon girilir.
// İmza Google'ın açık anahtarlarıyla doğrulanır; böylece sahte "reklam izledim" istekleri sayılmaz.
import { gerekli, yonetici } from "../_shared/ortak.ts";

const ANAHTAR_ADRESI = "https://www.gstatic.com/admob/reward/verifier-keys.json";
/** Reklam birimi → platform (app.json'daki ödüllü birimler). */
const PLATFORM: Record<string, string> = { "3301640978": "android", "2090762970": "android", "1733408434": "ios" };
let onbellek: { zaman: number; anahtarlar: Map<string, CryptoKey> } | null = null;

function b64Cozum(s: string): Uint8Array<ArrayBuffer> {
  const temiz = s.replace(/-/g, "+").replace(/_/g, "/");
  const dolgulu = temiz + "=".repeat((4 - (temiz.length % 4)) % 4);
  return Uint8Array.from(atob(dolgulu), (c) => c.charCodeAt(0));
}

async function anahtarlar(): Promise<Map<string, CryptoKey>> {
  if (onbellek && Date.now() - onbellek.zaman < 12 * 3600_000) return onbellek.anahtarlar;
  const veri = (await (await fetch(ANAHTAR_ADRESI)).json()) as { keys: { keyId: number; base64: string }[] };
  const harita = new Map<string, CryptoKey>();
  for (const a of veri.keys) {
    harita.set(String(a.keyId), await crypto.subtle.importKey(
      "spki", b64Cozum(a.base64), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"],
    ));
  }
  onbellek = { zaman: Date.now(), anahtarlar: harita };
  return harita;
}

/** DER kodlu ECDSA imzasını WebCrypto'nun beklediği 64 baytlık r||s biçimine çevirir. */
function derdenHam(der: Uint8Array): Uint8Array<ArrayBuffer> {
  let i = 2;
  if (der[1] & 0x80) i += der[1] & 0x7f;
  const oku = () => {
    if (der[i++] !== 0x02) throw new Error("DER hatalı");
    const uz = der[i++];
    let deger = der.subarray(i, i + uz);
    i += uz;
    while (deger.length > 32 && deger[0] === 0) deger = deger.subarray(1);
    const sonuc = new Uint8Array(32);
    sonuc.set(deger, 32 - deger.length);
    return sonuc;
  };
  const r = oku(), s = oku();
  const ham = new Uint8Array(64);
  ham.set(r, 0);
  ham.set(s, 32);
  return ham;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const sorgu = url.search.slice(1);
  const imzaYeri = sorgu.indexOf("&signature=");
  if (imzaYeri < 0) return new Response("imza yok", { status: 400 });
  const imzali = sorgu.slice(0, imzaYeri);
  const p = url.searchParams;
  const anahtar = (await anahtarlar()).get(p.get("key_id") ?? "");
  if (!anahtar) return new Response("anahtar bulunamadı", { status: 400 });

  const gecerli = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" }, anahtar,
    derdenHam(b64Cozum(p.get("signature") ?? "")), new TextEncoder().encode(imzali),
  );
  if (!gecerli) return new Response("imza geçersiz", { status: 403 });

  const kullaniciNo = p.get("user_id");
  const islem = p.get("transaction_id");
  // AdMob, panelden yapılan doğrulama testinde user_id göndermez; o durumda 200 dönmek yeterli.
  if (!kullaniciNo || !islem) return new Response("ok");
  // Yalnızca bizim reklam birimlerimizden gelen ödüller sayılır (başka uygulamalar bu adrese ödül gönderemesin).
  const birimler = gerekli("ADMOB_REKLAM_BIRIMLERI").split(",").map((b) => b.trim().split("/").pop());
  if (!birimler.includes(p.get("ad_unit") ?? "")) {
    console.warn("tanınmayan reklam birimi", p.get("ad_unit"));
    return new Response("ok");
  }

  // Uygulama custom_data olarak bir nonce gönderir; reklam-izle de aynı nonce'u kullanır, böylece ödül iki kez sayılmaz.
  const nonce = p.get("custom_data");
  const db = yonetici();
  // Kaydı "Google doğruladı" diye işaretler; reklam-izle'deki güven kontrolü (reklam_guvenilir) buna bakar.
  const dogrulandi = () => db.from("reklam_izlemeleri").update({ dogrulandi: true, platform: PLATFORM[p.get("ad_unit") ?? ""] ?? null })
    .eq("islem_no", nonce ? `n:${nonce}` : islem).eq("user_id", kullaniciNo);
  if (nonce?.startsWith("a-")) {
    // Altın kazanmak için izlenen reklam (reklam-izle ile aynı nonce bir kez sayılır).
    const { data, error } = await db.rpc("altin_reklam_odulu", { uid: kullaniciNo, islem: `n:${nonce}` });
    if (error) { console.error(error); return new Response("kaydedilemedi", { status: 500 }); }
    if (data === -1) console.warn("altın reklam sınırı", kullaniciNo);
    await dogrulandi();
    return new Response("ok");
  }
  if (nonce?.startsWith("s-")) {
    // Sohbet için izlenen reklam: mesaj hakkı verilir (aynı nonce reklam-izle'den de gelse bir kez sayılır).
    const { data, error } = await db.rpc("sohbet_reklam_odulu", { uid: kullaniciNo, islem: `n:${nonce}` });
    if (error) { console.error(error); return new Response("kaydedilemedi", { status: 500 }); }
    if (data === -1) console.warn("sohbet reklam sınırı", kullaniciNo);
    await dogrulandi();
    return new Response("ok");
  }
  const { error } = await db.from("reklam_izlemeleri").insert({ user_id: kullaniciNo, islem_no: nonce ? `n:${nonce}` : islem });
  if (error && error.code !== "23505") { // 23505: aynı işlem daha önce kaydedilmiş
    console.error(error);
    return new Response("kaydedilemedi", { status: 500 });
  }
  await dogrulandi();
  return new Response("ok");
});
