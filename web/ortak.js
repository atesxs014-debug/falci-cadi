// İki sayfanın ortak parçaları: mağaza düğmeleri ve davet kodu kutusu.
(function () {
  const A = window.FALCI_AYAR;
  const el = (etiket, sinif, yazi) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi != null) e.textContent = yazi; return e; };

  function magazaDugmeleri(kutu) {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua), android = /Android/i.test(ua);
    const liste = [
      { ad: "Google Play'den indir", url: A.googlePlay, oncelik: android },
      { ad: "App Store'dan indir", url: A.appStore, oncelik: ios },
    ].sort((a, b) => Number(b.oncelik) - Number(a.oncelik));
    liste.forEach((m, i) => {
      const a = el("a", "dugme " + (i === 0 ? "dolu" : "cizgi") + (m.url ? "" : " pasif"), m.url ? m.ad : m.ad.replace(/'(den|dan) indir/, " · Yakında"));
      if (m.url) { a.href = m.url; a.rel = "noopener"; }
      kutu.appendChild(a);
    });
  }

  function davetKutusu(kutu, kod, oneri) {
    if (!kod) return;
    kutu.appendChild(el("p", "alt-yazi", oneri
      ? "Cadı Mağazası'nda ürünü alırken bu öneri kodunu yaz. Ödeyeceğin tutar değişmez, satış sana önerene yazılır 🕯"
      : "Uygulamaya girerken bu davet kodunu yaz, ilk falında ikinize de Altın hediye 🎁"));
    const satir = el("div", "davet");
    satir.appendChild(el("div", "kod", kod));
    const b = el("button", "dugme cizgi kopyala", "Kopyala");
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(kod); b.textContent = "Kopyalandı ✓"; } catch { b.textContent = kod; }
    };
    satir.appendChild(b);
    kutu.appendChild(satir);
  }

  /**
   * Telefonda link açılınca: önce uygulamayı açmayı dener (falcicadi://yol);
   * uygulama yüklü değilse ~1,5 sn sonra telefona göre Google Play / App Store'a gider.
   * Mağaza linki henüz yoksa ya da bilgisayardaysa sayfa olduğu gibi kalır.
   */
  function uygulamayaYonlendir(yol) {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua), android = /Android/i.test(ua);
    if (!ios && !android) return;
    const magaza = ios ? A.appStore : A.googlePlay;
    let gitti = false;
    const birak = () => { if (document.hidden) gitti = true; };
    document.addEventListener("visibilitychange", birak);
    window.addEventListener("pagehide", () => { gitti = true; });
    location.href = A.sema + "://" + yol;
    setTimeout(() => {
      document.removeEventListener("visibilitychange", birak);
      if (!gitti && !document.hidden && magaza) location.href = magaza;
    }, 1500);
  }

  function uygulamadaAcDugmesi(kutu, yol) {
    const a = el("a", "dugme dolu", "Uygulamada aç");
    a.href = A.sema + "://" + yol;
    kutu.appendChild(a);
  }

  window.FALCI = { el, magazaDugmeleri, davetKutusu, uygulamayaYonlendir, uygulamadaAcDugmesi };
})();
