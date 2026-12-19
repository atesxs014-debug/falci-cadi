/**
 * 78 kartlık tarot destesi (22 büyük + 56 küçük arkana).
 * id uygulamadaki görselle eşleşir (app/assets/tarot/<id>.jpg).
 * Takımlar: k = Kupa, a = Asa, s = Kılıç, t = Tılsım.
 */
export type TarotKarti = { id: string; ad: string; duz: string; ters: string };

const B = (id: string, ad: string, duz: string, ters: string): TarotKarti => ({ id, ad, duz, ters });

export const TAROT_KARTLARI: TarotKarti[] = [
  // ---- Büyük Arkana ----
  B("b00", "Deli", "yeni başlangıç, cesaret, korkusuzca bilinmeyene adım atmak, özgürlük", "düşüncesizlik, gereksiz risk, saflık yüzünden kandırılmak"),
  B("b01", "Büyücü", "irade gücü, yetenek, istediğini gerçekleştirme gücü, yeni fırsat", "manipülasyon, yeteneği boşa harcamak, aldatıcı biri"),
  B("b02", "Azize", "sezgi, sırlar, iç ses, gizli bilgi, sabırla beklemek", "bastırılmış sezgi, ortaya çıkan sır, yüzeysellik"),
  B("b03", "İmparatoriçe", "bereket, annelik, aşk, güzellik, bolluk, doğurganlık", "bağımlılık, ihmal, yaratıcılıkta tıkanma"),
  B("b04", "İmparator", "otorite, düzen, güçlü bir erkek figürü, koruma, istikrar", "katılık, baskıcılık, kontrol kaybı"),
  B("b05", "Aziz", "gelenek, inanç, evlilik, akıl veren bir büyük, kurumlar", "kurallara başkaldırı, kalıpları kırmak, yanlış öğüt"),
  B("b06", "Aşıklar", "aşk, birlik, ruh eşi, önemli bir seçim, uyum", "uyumsuzluk, kararsızlık, ayrılık, yanlış seçim"),
  B("b07", "Savaş Arabası", "zafer, kararlılık, yolculuk, engelleri aşmak", "yön kaybı, kontrolsüzlük, engellenen ilerleme"),
  B("b08", "Güç", "iç güç, sabır, şefkat, korkuları yenmek", "özgüven eksikliği, öfke, kendinden şüphe"),
  B("b09", "Ermiş", "içe dönüş, yalnızlık, bilgelik arayışı, rehberlik", "aşırı yalnızlık, insanlardan kopmak, inziva"),
  B("b10", "Kader Çarkı", "şans, kader, beklenmedik dönüm noktası, kısmet açılması", "şanssız dönem, direnç, kontrol dışı değişim"),
  B("b11", "Adalet", "adalet, denge, doğru karar, hukuki konular, ektiğini biçmek", "haksızlık, dengesizlik, sorumluluktan kaçmak"),
  B("b12", "Asılan Adam", "bekleyiş, teslimiyet, farklı bakış açısı, fedakârlık", "boşuna fedakârlık, oyalanma, ataletten çıkamamak"),
  B("b13", "Ölüm", "bir dönemin kapanışı, köklü dönüşüm, yeniden doğuş", "değişime direnç, geçmişe takılı kalmak"),
  B("b14", "Denge", "ölçülülük, sabır, uyum, şifa, orta yolu bulmak", "aşırılık, sabırsızlık, uyumsuzluk"),
  B("b15", "Şeytan", "tutku, bağımlılık, maddiyat, kıskançlık, zincirler", "zincirleri kırmak, özgürleşmek, bağımlılıktan kurtulmak"),
  B("b16", "Yıkılan Kule", "ani sarsıntı, yıkım, gerçeğin ortaya çıkması, kurtuluş", "felaketten kıl payı kurtulmak, değişimi ertelemek"),
  B("b17", "Yıldız", "umut, ilham, iyileşme, dileklerin kabulü", "umutsuzluk, inanç kaybı, hayal kırıklığı"),
  B("b18", "Ay", "yanılsama, korkular, belirsizlik, sezgi, gizli düşmanlar", "sisin dağılması, gerçeğin açığa çıkması, korkuyu aşmak"),
  B("b19", "Güneş", "mutluluk, başarı, neşe, aydınlık, çocuk", "geçici bulut, ertelenen sevinç, aşırı iyimserlik"),
  B("b20", "Mahkeme", "uyanış, ikinci şans, geçmişle hesaplaşma, çağrı", "kendini yargılamak, pişmanlık, çağrıyı duymamak"),
  B("b21", "Dünya", "tamamlanma, başarı, yolculuk, bir döngünün mutlu sonu", "yarım kalan işler, son adımda takılmak"),

  // ---- Kupa (duygular, aşk) ----
  B("k01", "Kupa Ası", "yeni aşk, duygusal başlangıç, sevgi taşması, müjde", "duyguları bastırmak, karşılıksız sevgi"),
  B("k02", "Kupa İkilisi", "karşılıklı aşk, ortaklık, barışma, iki kalbin birleşmesi", "kırgınlık, dengesiz ilişki, ayrılık"),
  B("k03", "Kupa Üçlüsü", "kutlama, dostluk, düğün, sevinçli toplantı", "dedikodu, üçüncü kişi, aşırı eğlence"),
  B("k04", "Kupa Dörtlüsü", "doyumsuzluk, ilgisizlik, kaçırılan teklif, içe kapanma", "yeni fırsatı fark etmek, motivasyonun dönmesi"),
  B("k05", "Kupa Beşlisi", "kayıp, hayal kırıklığı, pişmanlık, geride kalanlara bakmak", "kabullenmek, iyileşme, ileriye bakmak"),
  B("k06", "Kupa Altılısı", "nostalji, çocukluk, geçmişten biri, masumiyet", "geçmişte yaşamak, eskiye takılı kalmak"),
  B("k07", "Kupa Yedilisi", "hayaller, seçenek bolluğu, kafa karışıklığı, yanılsama", "netleşme, gerçekçi seçim yapmak"),
  B("k08", "Kupa Sekizlisi", "terk etmek, daha derin anlam arayışı, yola çıkmak", "gitmekten korkmak, kararsızlık, geri dönüş"),
  B("k09", "Kupa Dokuzlusu", "dilek kartı, tatmin, dileklerin gerçekleşmesi", "kibir, maddi doyuma rağmen mutsuzluk"),
  B("k10", "Kupa Onlusu", "aile mutluluğu, huzurlu yuva, duygusal doyum", "aile içi gerginlik, bozulan uyum"),
  B("k11", "Kupa Uşağı", "duygusal haber, romantik teklif, hassas bir genç", "duygusal olgunlaşmamışlık, kırılganlık"),
  B("k12", "Kupa Şövalyesi", "romantik teklif, gönül adamı, davet, aşk haberi", "boş vaatler, havai biri, hayal kırıklığı"),
  B("k13", "Kupa Kraliçesi", "şefkatli kadın, sezgi, duygusal olgunluk", "aşırı duygusallık, kıskançlık, bağımlılık"),
  B("k14", "Kupa Kralı", "duygusal denge, anlayışlı erkek, sakin güç", "duygusal manipülasyon, ruh hali dalgalanması"),

  // ---- Asa (tutku, iş, enerji) ----
  B("a01", "Asa Ası", "yeni girişim, ilham, tutku kıvılcımı, yaratıcı başlangıç", "gecikme, ertelenen plan, enerji düşüklüğü"),
  B("a02", "Asa İkilisi", "gelecek planı, karar aşaması, ufku genişletmek", "planlama korkusu, konfor alanından çıkamamak"),
  B("a03", "Asa Üçlüsü", "genişleme, uzaktan gelecek haber, beklenen fırsatlar", "gecikmeler, beklentinin karşılanmaması"),
  B("a04", "Asa Dörtlüsü", "kutlama, yuva, düğün, huzurlu dönem, sevinç", "geçici huzursuzluk, ertelenen kutlama"),
  B("a05", "Asa Beşlisi", "rekabet, çekişme, fikir ayrılığı, mücadele", "çatışmadan kaçmak, uzlaşma"),
  B("a06", "Asa Altılısı", "zafer, takdir, başarı haberi, alkış", "takdir görmemek, kibir, ertelenen başarı"),
  B("a07", "Asa Yedilisi", "kendini savunmak, haklı mücadele, direnç", "pes etmek, yorgunluk, baskıya boyun eğmek"),
  B("a08", "Asa Sekizlisi", "hızlı gelişmeler, haber, seyahat, işlerin hızlanması", "gecikme, aceleden doğan hata"),
  B("a09", "Asa Dokuzlusu", "dayanıklılık, son bir çaba, temkin", "tükenmişlik, savunmacılık, inat"),
  B("a10", "Asa Onlusu", "ağır yük, aşırı sorumluluk, stres", "yükü bırakmak, görev dağıtmak"),
  B("a11", "Asa Uşağı", "heyecanlı haber, keşif, yeni fikir", "olgunlaşmamış plan, kötü haber"),
  B("a12", "Asa Şövalyesi", "tutku, macera, ani hareket, cesur biri", "aceleci davranış, öfke, yarım bırakmak"),
  B("a13", "Asa Kraliçesi", "kendinden emin kadın, çekicilik, enerji", "kıskançlık, bencillik, talepkârlık"),
  B("a14", "Asa Kralı", "lider, vizyon, girişimci erkek", "zorbalık, sabırsızlık, yüksek beklenti"),

  // ---- Kılıç (akıl, zorluk, karar) ----
  B("s01", "Kılıç Ası", "netlik, gerçeğin ortaya çıkması, zihinsel atılım", "kafa karışıklığı, yanlış karar, sert söz"),
  B("s02", "Kılıç İkilisi", "kararsızlık, çıkmaz, görmezden gelmek", "karar anı, gerçeği görmek"),
  B("s03", "Kılıç Üçlüsü", "kalp kırıklığı, acı, ayrılık, üzüntü", "iyileşme, affetmek, acının geçmesi"),
  B("s04", "Kılıç Dörtlüsü", "dinlenme, toparlanma, geri çekilme", "tükenmişlik, dinlenmeye direnç"),
  B("s05", "Kılıç Beşlisi", "çatışma, değersiz zafer, ihanet", "barışma isteği, geçmiş kavgayı bırakmak"),
  B("s06", "Kılıç Altılısı", "zorluklardan uzaklaşmak, geçiş, yolculuk", "geçmişten kaçamamak, yarım kalan değişim"),
  B("s07", "Kılıç Yedilisi", "gizli plan, hile, sinsi biri, strateji", "itiraf, yakalanmak, vicdan"),
  B("s08", "Kılıç Sekizlisi", "kısıtlanmış hissetmek, korku, çaresizlik", "özgürleşmek, yeni bakış açısı"),
  B("s09", "Kılıç Dokuzlusu", "kaygı, uykusuz geceler, endişe", "umudun dönmesi, korkunun azalması"),
  B("s10", "Kılıç Onlusu", "acı son, dibe vurmak, bir dönemin bitişi", "toparlanma, en kötüsünün geçmesi"),
  B("s11", "Kılıç Uşağı", "merak, gözlem, keskin zekâ, haber", "dedikodu, laf taşımak"),
  B("s12", "Kılıç Şövalyesi", "hızlı hareket, kararlılık, aceleci biri", "düşüncesizlik, öfke, kırıcı sözler"),
  B("s13", "Kılıç Kraliçesi", "bağımsız kadın, netlik, dürüstlük", "soğukluk, acımasızlık, kırgınlık"),
  B("s14", "Kılıç Kralı", "akıl, otorite, adil karar, mantık", "soğuk mantık, manipülasyon"),

  // ---- Tılsım (para, iş, maddiyat) ----
  B("t01", "Tılsım Ası", "yeni maddi fırsat, kazanç, bolluk başlangıcı", "kaçan fırsat, kötü yatırım"),
  B("t02", "Tılsım İkilisi", "denge kurmak, esneklik, para çevirmek", "dağınıklık, bütçe sorunu"),
  B("t03", "Tılsım Üçlüsü", "ekip çalışması, ustalık, takdir edilmek", "uyumsuz ekip, özensizlik"),
  B("t04", "Tılsım Dörtlüsü", "birikim, güvenlik, tutuculuk", "cimrilik, kaybetme korkusu"),
  B("t05", "Tılsım Beşlisi", "maddi sıkıntı, yalnızlık, dışlanmışlık", "zor günlerin bitmesi, yardım gelmesi"),
  B("t06", "Tılsım Altılısı", "cömertlik, yardım, paylaşım, alacak", "borç, dengesiz alışveriş"),
  B("t07", "Tılsım Yedilisi", "sabır, emeğin karşılığını beklemek", "sabırsızlık, sonuçsuz emek"),
  B("t08", "Tılsım Sekizlisi", "çalışkanlık, beceri, ustalaşma", "monotonluk, mükemmeliyetçilik"),
  B("t09", "Tılsım Dokuzlusu", "bolluk, bağımsızlık, rahat yaşam", "aşırı harcama, gösteriş"),
  B("t10", "Tılsım Onlusu", "aile serveti, miras, kalıcı refah", "aile içinde para meselesi"),
  B("t11", "Tılsım Uşağı", "öğrenme, yeni iş fırsatı, iyi haber", "dikkat dağınıklığı, tembellik"),
  B("t12", "Tılsım Şövalyesi", "güvenilirlik, sabır, istikrarlı ilerleme", "durgunluk, inatçılık"),
  B("t13", "Tılsım Kraliçesi", "bereketli kadın, pratik zekâ, şefkat", "dağınık ev hayatı, kıskançlık"),
  B("t14", "Tılsım Kralı", "zenginlik, başarılı iş adamı, güven", "açgözlülük, maddiyatçılık"),
];

