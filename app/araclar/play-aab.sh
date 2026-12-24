#!/usr/bin/env bash
# Google Play için imzalı AAB üretir: araclar/play-aab.sh <sürüm kodu> <anahtar klasörü>
# Anahtar klasöründe falci-cadi-yukleme.jks ve anahtar.properties (sifre=…, takma_ad=…) olmalı; ikisi de depoya KONMAZ.
# Sürüm kodu Play'e her yüklemede öncekinden büyük olmalı. ANDROID_HOME (Android SDK) gerekir.
set -euo pipefail
kod="${1:?sürüm kodu gerekli}"; anahtar="$(cd "${2:?anahtar klasörü gerekli}" && pwd)"
cd "$(dirname "$0")/.."
sifre="$(sed -n 's/^sifre=//p' "$anahtar/anahtar.properties")"
takma="$(sed -n 's/^takma_ad=//p' "$anahtar/anahtar.properties")"
export PLAY_SURUMU=1 SURUM_KODU="$kod"
# prebuild package.json'daki komutları değiştirir; eski hâline döndürülür.
cp package.json /tmp/falci-package.json
npx expo prebuild -p android --clean --no-install
cp /tmp/falci-package.json package.json
cd android
./gradlew bundleRelease --console=plain \
  -Pandroid.injected.signing.store.file="$anahtar/falci-cadi-yukleme.jks" \
  -Pandroid.injected.signing.store.password="$sifre" \
  -Pandroid.injected.signing.key.alias="$takma" \
  -Pandroid.injected.signing.key.password="$sifre"
echo "Hazır: $PWD/app/build/outputs/bundle/release/app-release.aab"
