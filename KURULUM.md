# Cadının Fısıltısı — Kurulum Rehberi

Bu rehber, kodu çalışır hâle getirip mağazaya göndermek için gereken adımları sırayla anlatır.
Toplam süre: hesaplar hazırsa yaklaşık 1 gün; mağaza onayları ayrıca 1–7 gün sürer.

## 0. Klasörler

| Klasör | Ne |
|---|---|
| `app/` | Mobil uygulama (Expo / React Native, Android + iOS) |
| `supabase/` | Veritabanı (migrations) ve sunucu fonksiyonları (functions) |
| `panel/` | Yönetim paneli (web, Vite + React) |
| `yasal/` | KVKK, kullanım koşulları, mesafeli satış, gizlilik taslakları |
| `fncheck/` | Sunucu fonksiyonlarının tür kontrolü için yardımcı (yayına çıkmaz) |

Bilgisayarında **Node.js 22+** ve **Git** kurulu olmalı.

## 1. Açman gereken hesaplar ve aylık maliyet fikri

| Hizmet | Ne için | Ücret |
|---|---|---|
| [Supabase](https://supabase.com) | Veritabanı, giriş, dosya, sunucu fonksiyonları | Başlangıçta ücretsiz, büyüyünce Pro $25/ay |
| [Anthropic Console](https://console.anthropic.com) | Fal ve sohbet yorumları (Claude Opus 5.5) | Kullandıkça. Bir fal yaklaşık 3–6 bin token ≈ birkaç cent |
| [Shopier](https://www.shopier.com) | Kartla ödeme | Satış başına komisyon |
| [Google AdMob](https://admob.google.com) | Ödüllü reklamlar | Ücretsiz, gelir getirir |
| [ElevenLabs](https://elevenlabs.io) | Sesli yorum | Aylık paket, $5'tan başlar |
| SMS sağlayıcı (Netgsm) | Telefonla giriş kodu | SMS başına |
| [Expo / EAS](https://expo.dev) | Uygulamayı derleyip mağazaya göndermek | Ücretsiz plan yeterli |
| Google Play Console | Android mağazası | Tek seferlik $25 |
| Apple Developer | iOS mağazası, Apple ile giriş | Yıllık $99 |
| Alan adı `falcicadi.app` | Yasal metinlerin yayını | Yıllık ~$15 |

## 2. Supabase

```bash
npm i -g supabase
supabase login
supabase link --project-ref PROJE_ID        # supabase.com'da yeni proje açınca verilen kimlik
supabase db push                             # supabase/migrations içindeki tabloları kurar
```

Bölge olarak **Frankfurt (eu-central-1)** seç; KVKK metninde de bu bölge yazmalı.

### Gizli anahtarlar (secrets)

```bash
supabase secrets set \
  ANTHROPIC_API_KEY=sk-ant-... \
  SHOPIER_PAT=... \
  ELEVENLABS_API_KEY=... \
  ELEVENLABS_SES_ID=... \
  ADMOB_REKLAM_BIRIMLERI=ca-app-pub-XXX/111,ca-app-pub-XXX/222   # Android ve iOS ödüllü reklam birimleri
# isteğe bağlı: SHOPIER_WEBSITE_INDEX=1  ELEVENLABS_MODEL=eleven_multilingual_v2
```

`SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` Supabase tarafından otomatik verilir.

### Fonksiyonları yayınla

```bash
supabase functions deploy
```

`supabase/config.toml` dosyası Shopier, AdMob ve günlük fısıltı uç noktalarının giriş istemeden çalışmasını ayarlar; bunlar kendi imzalarıyla doğrulanır.

### Kendini yönetici yap

Uygulamadan veya Supabase panelinden (Authentication → Users → Add user, e-posta + şifre) bir hesap aç, sonra SQL Editor'de:

```sql
insert into yoneticiler (user_id) select id from auth.users where email = 'senin@epostan.com';
```

## 3. Giriş yöntemleri (Supabase → Authentication → Sign In / Providers)

Uygulama giriş ekranındaki düğmeleri Supabase'de **açık olan** sağlayıcılara göre kendisi gösterir
(`/auth/v1/settings`). Supabase'de bir yöntemi açınca yeni sürüm derlemeye gerek yok. `app.json → extra.girisYontemleri` yalnızca bu bilgi okunamazsa kullanılır.

- **Email**: açık kalsın (yönetim paneli ve e-posta ile giriş).
- **Phone (Netgsm)**: SMS kodları `sms-gonder` fonksiyonu (Supabase "Send SMS" kancası) ile Netgsm'den gider.
  1. Netgsm'de SMS paketi (giriş kodları için tercihen **OTP SMS** paketi) ve onaylı gönderici adı (başlık) al. Panelde API yetkili bir alt kullanıcı aç, IP kısıtlaması koyma.
  2. Supabase → Edge Functions → Secrets: `NETGSM_KULLANICI`, `NETGSM_SIFRE`, `NETGSM_BASLIK` (OTP paketi varsa `NETGSM_OTP=1`).
  3. Authentication → Hooks → **Send SMS** → HTTPS → URL `https://htktygkmkhtzkjbrkvqt.supabase.co/functions/v1/sms-gonder` → "Generate secret", çıkan `v1,whsec_…` değerini `SEND_SMS_HOOK_SECRET` secret'ı olarak ekle.
  4. Providers → **Phone**'u aç (kanca açıkken oradaki SMS sağlayıcı bilgileri kullanılmaz). Numara uygulamada `05xx…` yazılsa da `+905xx…` biçimine çevrilir.
- **Google**:
  1. [Google Cloud Console](https://console.cloud.google.com) → yeni proje → **Google Auth Platform / OAuth consent screen**: uygulama adı "Cadının Fısıltısı", kullanıcı türü **External**, destek e-postası. Kapsamlar: `email`, `profile`, `openid` (doğrulama gerektirmez). Yayın durumunu **In production** yap, yoksa yalnız test kullanıcıları girebilir.
  2. **Clients / Credentials → Create OAuth client ID** → tür **Web application**. *Authorized redirect URIs*: `https://htktygkmkhtzkjbrkvqt.supabase.co/auth/v1/callback`
  3. Çıkan **Client ID** ve **Client Secret**'ı Supabase → Providers → Google'a yapıştır, aç.
- **Apple**: Apple Developer hesabı (yıllık $99) gerekir: Services ID + Sign in with Apple anahtarı. iOS'ta App Store'a çıkarken Google ile giriş varsa Apple ile giriş de **zorunludur** (Yönerge 4.8). Hesap yokken Apple düğmesi görünmez.
- Authentication → URL Configuration → **Redirect URLs** listesine ekle: `falcicadi://**` (Google/Apple girişi uygulamaya buradan döner).

## 4. Shopier

Bütün kartlı ödemeler Shopier'den geçer; alıcı uygulamadan çıkmaz.

1. Shopier panelinde **Hesap Yönetimi → Kişisel Erişim Anahtarı** oluştur, Supabase secret'larına `SHOPIER_PAT` adıyla ekle.
2. `shopier-kurulum` fonksiyonunu bir kez çağır; `order.created` bildirimini kaydeder.
3. Küçük bir gerçek ödeme yapıp Altının geldiğini doğrula.

Akış: `odeme-baslat` siparişe özel tek kullanımlık ürün açar → uygulamadaki `odeme-sayfasi` ekranı Shopier'in ödeme formunu (`/s/shipping/<mağaza adı>`) gösterir → `shopier-webhook` ödemeyi tamamlar → ekran sonuca kendiliğinden geçer. Bildirim gecikirse `odeme-kontrol`, uygulama kapalıysa `shopier-temizlik` Shopier'e doğrudan sorar. Mağaza adı API'den okunur; gerekirse `SHOPIER_MAGAZA_ADI` secret'ı ile verilir.

## 5. AdMob

1. AdMob'da Android ve iOS için birer uygulama ve birer **Ödüllü (Rewarded)** reklam birimi oluştur.
2. `app/app.json` içinde:
   - `react-native-google-mobile-ads` eklentisindeki `androidAppId` / `iosAppId` değerlerini kendi uygulama kimliklerinle değiştir (şu an Google'ın **test** kimlikleri var).
   - `extra.admobRewardedAndroid` / `extra.admobRewardedIos` alanlarına reklam birimi kimliklerini yaz.
3. Her reklam biriminde **Sunucu tarafı doğrulama (SSV)** aç, adres:
   `https://htktygkmkhtzkjbrkvqt.supabase.co/functions/v1/reklam-dogrula`
   Reklam ödülü yalnızca bu doğrulama gelince ve yalnızca `ADMOB_REKLAM_BIRIMLERI` içindeki birimlerden gelirse sayılır; böylece hile yapılamaz.

## 6. ElevenLabs (sesli yorum)

Voice Library'den Türkçe konuşabilen, sıcak bir kadın sesi seç ya da kendi sesini oluştur; **Voice ID**'yi `ELEVENLABS_SES_ID` olarak kaydet. Ticari kullanım için ücretli plan gerekir.

## 7. Mobil uygulama

```bash
cd app
npm install
```

`app/app.json` → `extra` bölümünü doldur:

```json
"supabaseUrl": "https://htktygkmkhtzkjbrkvqt.supabase.co",
"supabaseAnonKey": "Supabase → Project Settings → API → anon key",
"eas": { "projectId": "eas init komutunun verdiği kimlik" }
```

Telefonda denemek için (reklam ve bildirim modülleri Expo Go'da çalışmaz, geliştirme sürümü gerekir):

```bash
npm i -g eas-cli
eas login
eas init
eas build --profile development --platform android   # çıkan APK'yı telefona kur
npx expo start --dev-client
```

Mağaza sürümü:

```bash
eas build --platform android      # Google Play için .aab
# ya da EAS olmadan, Android SDK kurulu bir makinede (kartla Altın satışı kapalı Play sürümü):
app/araclar/play-aab.sh <artan sürüm kodu> <yükleme anahtarı klasörü>
eas build --platform ios          # App Store için
eas submit --platform android
eas submit --platform ios
```

Bildirimlerin çalışması için EAS'ta Android FCM anahtarı ve iOS push sertifikası tanımlanmalı (`eas credentials`).

## 8. Yönetim paneli

```bash
cd panel
cp .env.example .env      # Supabase adresi ve anon key'i yaz
npm install
npm run dev               # bilgisayarda açmak için
npm run build             # dist/ klasörünü Netlify, Vercel veya Cloudflare Pages'e yükle
```

Panelde: grafikli genel bakış (brüt/net ciro, önceki döneme göre değişim, aylık hedef, saat yoğunluğu), kullanıcı arama ve detay (fal geçmişi, fotoğraflar, sohbet, ödemeler, fal hakkı/Sırdaş günü verme, engelleme, hesap silme), tüm fallar ve hak iadesi, satışlar (tarih filtresi, CSV, takılan siparişi elle onay), destek (hazır yanıtlar), gruplara/tek kişiye anında veya zamanlanmış bildirim ve geçmişi, kampanya kodları (bedava fal / yüzde indirim), reklam ve davet istatistikleri, form tabanlı ayarlar ve fiyat paketleri (eski değere dönme), yönetici rolleri (tam / destek / izleyici) ve işlem kaydı. Menüdeki rozetler açık destek, yeni satış ve hatalı falları gösterir. Telefonda menü üstteki ☰ düğmesinden açılır. Shopier komisyon oranını ve aylık hedefi Ayarlar → Panel bölümüne gir.

### Panel güvenliği

Yönetici hesabında Supabase **iki adımlı doğrulamayı (MFA)** aç ve güçlü bir şifre kullan. Bu hesap ele geçirilirse fiyatlar ve fal hakları değiştirilebilir.

## 9. Yasal metinler

`yasal/` klasöründeki taslakları avukata kontrol ettir, köşeli parantezli yerleri doldur ve `falcicadi.app` sitesinde şu adreslerde yayınla: `/kvkk`, `/acik-riza`, `/kosullar`, `/mesafeli-satis`, `/gizlilik`. Ayrıca:

- Şahıs şirketi veya limited şirket ile vergi kaydı (Shopier de bunu ister).
- VERBİS kaydı gerekip gerekmediğini muhasebecine/avukatına sor.
- Yurt dışına veri aktarımı (Anthropic, ElevenLabs, Supabase) için KVKK m. 9 kapsamında standart sözleşme veya açık rıza yolunu netleştir.

## 10. Mağaza kuralları (dikkat)

- **Google Play:** Türkiye'de dijital ürünlerin Google Play Faturalandırma dışında (ör. Shopier) satılmasına, Google'ın duyurusuna göre **31 Aralık 2026'dan itibaren** belirli şartlar ve hizmet ücretiyle izin veriliyor. Göndermeden önce Play Console'da Türkiye için "alternatif faturalandırma / harici bağlantı" programına kaydol ve güncel şartları oku.
- **App Store:** Apple'ın Türkiye için dijital ürünlerde harici ödemeye izni ayrı kontrol edilmeli. İzin yoksa iOS'ta Apple uygulama içi satın alma eklemek gerekir (bu kodda yok).
- Her iki mağazada da yaş sınırı 18+, kategori "Eğlence", açıklamada "eğlence amaçlıdır" ifadesi kullan.
- Gizlilik formlarında (Play "Data safety", App Store "Privacy Nutrition Label") toplanan verileri `yasal/gizlilik.md` ile uyumlu doldur.

## 11. Yayından önce kontrol listesi

- [ ] Shopier'de gerçek küçük bir ödeme, hakkın gelmesi, panelde satışın görünmesi
- [ ] 3 reklam izleyip ücretsiz fal, 8 saat kuralının işlemesi
- [ ] Her fal türünden birer deneme, sesli dinleme, paylaşım kartı
- [ ] Sohbette 5 mesaj sınırı ve Sırdaş üyelikte sınırsız sohbet
- [ ] Bildirim izni, sabah 09:00 günlük fal bildirimi, "falın hazır" bildirimi
- [ ] Hesap silme
- [ ] AdMob test kimliklerinin gerçek kimliklerle değiştirilmesi

## Yorum motoru hakkında

Kartla ödenen paranın karşıladığı fallar **Claude Sonnet 5.5**; reklamla ya da bedava açılan fallar, sohbet ve günün fısıltısı **Claude Haiku 5.5** ile hazırlanır (Supabase secret `FAL_MODELI` / `UCUZ_FAL_MODELI` / `SOHBET_MODELI` ile değiştirilebilir) (`supabase/functions/_shared/cadi.ts`). Güvenlik sınıflandırıcısı bir isteği reddederse, istek otomatik olarak uygun bir yedek modele yönlendirilir (`fallbacks: "default"`); böylece kullanıcı boş yorum görmez. Hata olursa kullanıcının hakkı iade edilir.

## Fal paylaşım sitesi (web/)

Paylaşılan fal linkleri (`{site}/{kod}`, eski biçim `{site}/f/{kod}` de çalışır) ve uygulama indirme sayfası (`{site}/?davet=CADI-XXXX`) `web/` klasöründeki statik sitedir.
Supabase'in kendi alan adı HTML sayfası sunmadığı için ayrı bir yerde yayınlanmalı:

1. Şu an Cloudflare Workers'ta yayında: https://falci-cadi.299ates.workers.dev (Workers → falci-cadi → Domains → workers.dev açık olmalı).
   Güncellemek için depo kökünde `npx wrangler deploy` (ayar `wrangler.jsonc`). Alternatif: Cloudflare Pages, output directory `web`.
   (Kökteki `worker.js` kısa fal linklerini `fal.html`'e yönlendirir; Vercel kullanılırsa `web/vercel.json` aynı işi yapar.)
2. Çıkan adresi (ör. `https://falci-cadi.pages.dev` veya kendi alan adın) `app/app.json` → `extra.paylasimAdresi` alanına yaz ve uygulamayı yeniden derle.
3. Uygulama mağazalara çıkınca `web/ayar.js` içindeki `googlePlay` / `appStore` linklerini doldur.

Link telefonda açılınca önce uygulamayı açmayı dener (`falcicadi://f/{kod}` → uygulamadaki `f/[kod]` ekranı); uygulama yüklü değilse
1,5 sn sonra telefona göre Google Play / App Store'a gider (linkler `web/ayar.js`'te). Mağaza linki yoksa ya da bilgisayardaysa fal sayfası görünür.
Mağazalara çıkınca daha pürüzsüz geçiş için Universal Links (iOS, Apple Team ID gerekir) ve Android App Links (imza SHA-256 gerekir) eklenebilir.

Yönetim paneli aynı sitede: https://falci-cadi.299ates.workers.dev/panel/ (yönetici e-posta + şifreyle girer).
Panelde değişiklik yapınca: `cd panel && npm ci && npm run build` (çıktı `web/panel/`), sonra depo kökünde `npx wrangler deploy`.

Veritabanı tarafı: `fallar.paylasim_kodu`, `fal_paylasim_ac` (sahibi kod alır) ve `paylasilan_fal` (herkes, yalnız özet + kısa alıntı + puanlar) — migration `20261219000000_fal_paylasim.sql`.
