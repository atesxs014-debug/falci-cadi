// Doğum bilgilerinden güneş, ay ve yükselen burcunu yaklaşık hesaplar (fal amaçlı, astronomik kesinlik iddiası yok).
export const BURCLAR = ["Koç", "Boğa", "İkizler", "Yengeç", "Aslan", "Başak", "Terazi", "Akrep", "Yay", "Oğlak", "Kova", "Balık"] as const;
export const BURC_SEMBOL: Record<string, string> = {
  Koç: "♈\uFE0E", Boğa: "♉\uFE0E", İkizler: "♊\uFE0E", Yengeç: "♋\uFE0E", Aslan: "♌\uFE0E", Başak: "♍\uFE0E",
  Terazi: "♎\uFE0E", Akrep: "♏\uFE0E", Yay: "♐\uFE0E", Oğlak: "♑\uFE0E", Kova: "♒\uFE0E", Balık: "♓\uFE0E",
};

export const SEHIRLER: Record<string, [number, number]> = {
  İstanbul: [41.01, 28.98], Ankara: [39.93, 32.86], İzmir: [38.42, 27.14], Bursa: [40.19, 29.06],
  Antalya: [36.9, 30.7], Adana: [37.0, 35.32], Konya: [37.87, 32.48], Gaziantep: [37.07, 37.38],
  Şanlıurfa: [37.16, 38.79], Kocaeli: [40.77, 29.92], Mersin: [36.81, 34.64], Diyarbakır: [37.91, 40.24],
  Kayseri: [38.73, 35.48], Eskişehir: [39.78, 30.52], Samsun: [41.29, 36.33], Trabzon: [41.0, 39.72],
  Erzurum: [39.9, 41.27], Van: [38.49, 43.38], Malatya: [38.35, 38.31], Denizli: [37.77, 29.09],
  Sakarya: [40.78, 30.4], Tekirdağ: [40.98, 27.51], Muğla: [37.22, 28.36], Aydın: [37.85, 27.85],
  Manisa: [38.61, 27.43], Hatay: [36.2, 36.16], Balıkesir: [39.65, 27.88], Kahramanmaraş: [37.58, 36.94],
  "Yurt dışı": [41.01, 28.98],
};

const rad = (d: number) => (d * Math.PI) / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;
const burcAdi = (boylam: number) => BURCLAR[Math.floor(norm(boylam) / 30)];

export function gunesBurcu(tarih: Date): string {
  const a = tarih.getMonth() + 1, g = tarih.getDate();
  const sinir: [number, number, string][] = [
    [1, 20, "Oğlak"], [2, 19, "Kova"], [3, 21, "Balık"], [4, 20, "Koç"], [5, 21, "Boğa"], [6, 21, "İkizler"],
    [7, 23, "Yengeç"], [8, 23, "Aslan"], [9, 23, "Başak"], [10, 23, "Terazi"], [11, 22, "Akrep"], [12, 22, "Yay"],
  ];
  const [, gun, onceki] = sinir[a - 1];
  if (g < gun) return onceki;
  return sinir[a % 12][2];
}

/** Türkiye saatiyle (UTC+3) verilen doğum anının J2000'den bu yana gün sayısı. */
function j2000Gun(tarih: Date, saat: string | null): number {
  const [s, d] = (saat ?? "12:00").split(":").map(Number);
  const utc = Date.UTC(tarih.getFullYear(), tarih.getMonth(), tarih.getDate(), (s || 0) - 3, d || 0);
  return (utc - Date.UTC(2000, 0, 1, 12)) / 86400000;
}

export function ayBurcu(tarih: Date, saat: string | null): string {
  const d = j2000Gun(tarih, saat);
  const L = 218.316 + 13.176396 * d;
  const M = 134.963 + 13.064993 * d;
  const F = 93.272 + 13.22935 * d;
  const D = 297.85 + 12.190749 * d;
  return burcAdi(L + 6.289 * Math.sin(rad(M)) + 1.274 * Math.sin(rad(2 * D - M)) + 0.658 * Math.sin(rad(2 * D)) - 0.114 * Math.sin(rad(2 * F)));
}

export function yukselen(tarih: Date, saat: string | null, sehir: string | null): string | null {
  if (!saat) return null;
  const [enlem, boylam] = SEHIRLER[sehir ?? ""] ?? SEHIRLER["İstanbul"];
  const d = j2000Gun(tarih, saat);
  const lst = norm(280.46061837 + 360.98564736629 * d + boylam); // yerel yıldız zamanı (derece)
  const e = rad(23.4393);
  const asc = Math.atan2(Math.cos(rad(lst)), -(Math.sin(rad(lst)) * Math.cos(e) + Math.tan(rad(enlem)) * Math.sin(e)));
  return burcAdi((asc * 180) / Math.PI);
}

export function tarihCoz(metin: string): Date | null {
  const m = metin.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return null;
  const t = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (t.getDate() !== Number(m[1]) || t.getFullYear() < 1920 || t > new Date()) return null;
  return t;
}

