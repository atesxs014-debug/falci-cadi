// Doğum tarihi ve saati yazılırken ayraçları (nokta, iki nokta) kendiliğinden koyar.

/** parcalar: her bölümün hane sayısı ve ilk hanesinin en büyük değeri (aşarsa başına 0 konur: 9 → 09). */
function bicimle(metin: string, ayrac: string, parcalar: [hane: number, ilkEnBuyuk: number][]): string {
  const bolum: string[] = [""];
  for (const h of metin) {
    const i = bolum.length - 1;
    const [hane, ilk] = parcalar[i];
    const sonBolum = i === parcalar.length - 1;
    if (/\d/.test(h)) {
      if (bolum[i].length >= hane) break; // son bölüm dolu, fazlası yazılmaz
      bolum[i] += bolum[i] === "" && Number(h) > ilk ? `0${h}` : h;
    } else if (bolum[i] && !sonBolum) {
      bolum[i] = bolum[i].padStart(hane, "0"); // "1." → "01."
    }
    if (!sonBolum && bolum[i].length === hane) bolum.push("");
  }
  return bolum.join(ayrac);
}

const TARIH: [number, number][] = [[2, 3], [2, 1], [4, 9]];
const SAAT: [number, number][] = [[2, 2], [2, 9]];

/** Silerken ayraç geri eklenmez, yoksa kullanıcı noktayı silemez. */
const siliyor = (yeni: string, eski: string) => yeni.length < eski.length && eski.startsWith(yeni);

export const tarihYaz = (yeni: string, eski = "") => siliyor(yeni, eski) ? yeni : bicimle(yeni, ".", TARIH);
export const saatYaz = (yeni: string, eski = "") => siliyor(yeni, eski) ? yeni : bicimle(yeni, ":", SAAT);

/** 14.10.2000, 14/10/2000, 14102000 gibi yazımları kabul eder; olmayan ya da gelecekteki tarihte null. */
export function tarihCoz(metin: string): Date | null {
  const m = tarihYaz(metin.trim()).match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return null;
  const [gun, ay, yil] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(yil, ay - 1, gun);
  if (t.getDate() !== gun || t.getMonth() !== ay - 1 || yil < 1920 || t > new Date()) return null;
  return t;
}

/** Geçerliyse SS:DD, değilse null. */
export function saatCoz(metin: string): string | null {
  const m = saatYaz(metin.trim()).match(/^(\d{2}):(\d{2})$/);
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? m[0] : null;
}

/** Veritabanına yazılan biçim: YYYY-AA-GG (telefonun diline bağlı değil). */
export const tarihIso = (t: Date) =>
  `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

export const TARIH_HATASI = "Geçerli bir doğum tarihi yaz: gün, ay, yıl. Örnek: 14.10.2000";
export const SAAT_HATASI = "Saat 00:00 ile 23:59 arasında olmalı. Bilmiyorsan boş bırak.";
