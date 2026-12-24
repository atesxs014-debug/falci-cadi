// app.json'un üstüne yalnızca Google Play derlemesine özel farkları ekler.
// PLAY_SURUMU=1: uygulama içinde kartla Altın satışı kapalıdır (Google Play dijital içerikte yalnız Shopier'e izin vermez).
// SURUM_KODU: Play'e her yüklemede artması gereken sürüm numarası (versionCode).
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, ...(process.env.SURUM_KODU ? { versionCode: Number(process.env.SURUM_KODU) } : {}) },
  extra: { ...config.extra, playSurumu: process.env.PLAY_SURUMU === "1" },
});
