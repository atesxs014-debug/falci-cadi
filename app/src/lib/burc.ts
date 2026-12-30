// Doğum bilgilerinden güneş, ay ve yükselen burcunu yaklaşık hesaplar (fal amaçlı, astronomik kesinlik iddiası yok).
export const BURCLAR = ["Koç", "Boğa", "İkizler", "Yengeç", "Aslan", "Başak", "Terazi", "Akrep", "Yay", "Oğlak", "Kova", "Balık"] as const;
export const BURC_SEMBOL: Record<string, string> = {
  Koç: "♈\uFE0E", Boğa: "♉\uFE0E", İkizler: "♊\uFE0E", Yengeç: "♋\uFE0E", Aslan: "♌\uFE0E", Başak: "♍\uFE0E",
  Terazi: "♎\uFE0E", Akrep: "♏\uFE0E", Yay: "♐\uFE0E", Oğlak: "♑\uFE0E", Kova: "♒\uFE0E", Balık: "♓\uFE0E",
};

/** 81 il (alfabetik; listede bu sırayla görünür) ve il merkezinin [enlem, boylam] değeri. */
export const SEHIRLER: Record<string, [number, number]> = {
  Adana: [37, 35.32], Adıyaman: [37.76, 38.28], Afyonkarahisar: [38.76, 30.54], Ağrı: [39.72, 43.05],
  Aksaray: [38.37, 34.03], Amasya: [40.65, 35.83], Ankara: [39.93, 32.86], Antalya: [36.9, 30.7],
  Ardahan: [41.11, 42.7], Artvin: [41.18, 41.82], Aydın: [37.85, 27.85], Balıkesir: [39.65, 27.88],
  Bartın: [41.64, 32.34], Batman: [37.88, 41.13], Bayburt: [40.26, 40.23], Bilecik: [40.14, 29.98],
  Bingöl: [38.88, 40.5], Bitlis: [38.4, 42.11], Bolu: [40.74, 31.61], Burdur: [37.72, 30.29],
  Bursa: [40.19, 29.06], Çanakkale: [40.15, 26.41], Çankırı: [40.6, 33.62], Çorum: [40.55, 34.95],
  Denizli: [37.77, 29.09], Diyarbakır: [37.91, 40.24], Düzce: [40.84, 31.16], Edirne: [41.68, 26.56],
  Elazığ: [38.67, 39.22], Erzincan: [39.75, 39.49], Erzurum: [39.9, 41.27], Eskişehir: [39.78, 30.52],
  Gaziantep: [37.07, 37.38], Giresun: [40.91, 38.39], Gümüşhane: [40.46, 39.48], Hakkari: [37.58, 43.74],
  Hatay: [36.2, 36.16], Iğdır: [39.92, 44.05], Isparta: [37.76, 30.56], İstanbul: [41.01, 28.98],
  İzmir: [38.42, 27.14], Kahramanmaraş: [37.58, 36.94], Karabük: [41.2, 32.63], Karaman: [37.18, 33.22],
  Kars: [40.6, 43.1], Kastamonu: [41.38, 33.78], Kayseri: [38.73, 35.48], Kırıkkale: [39.85, 33.52],
  Kırklareli: [41.74, 27.22], Kırşehir: [39.15, 34.16], Kilis: [36.72, 37.12], Kocaeli: [40.77, 29.92],
  Konya: [37.87, 32.48], Kütahya: [39.42, 29.98], Malatya: [38.35, 38.31], Manisa: [38.61, 27.43],
  Mardin: [37.31, 40.74], Mersin: [36.81, 34.64], Muğla: [37.22, 28.36], Muş: [38.73, 41.49],
  Nevşehir: [38.62, 34.71], Niğde: [37.97, 34.68], Ordu: [40.98, 37.88], Osmaniye: [37.07, 36.25],
  Rize: [41.02, 40.52], Sakarya: [40.78, 30.4], Samsun: [41.29, 36.33], Siirt: [37.93, 41.94],
  Sinop: [42.03, 35.15], Sivas: [39.75, 37.02], Şanlıurfa: [37.16, 38.79], Şırnak: [37.52, 42.46],
  Tekirdağ: [40.98, 27.51], Tokat: [40.31, 36.55], Trabzon: [41, 39.72], Tunceli: [39.11, 39.55],
  Uşak: [38.68, 29.41], Van: [38.49, 43.38], Yalova: [40.65, 29.27], Yozgat: [39.82, 34.81],
  Zonguldak: [41.45, 31.79],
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

