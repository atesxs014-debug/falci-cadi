#!/usr/bin/env python3
"""yasal/*.md → web/<ad>.html (Cloudflare'de /gizlilik, /kosullar ... adresleri)."""
import html, json, re, sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
SAYFALAR = {"gizlilik": "gizlilik.md", "kosullar": "kullanim-kosullari.md", "kvkk": "kvkk-aydinlatma.md",
            "acik-riza": "acik-riza.md", "mesafeli-satis": "mesafeli-satis.md", "on-bilgilendirme": "on-bilgilendirme.md"}
bilgi = json.loads((KOK / "yasal/bilgiler.json").read_text(encoding="utf-8"))
s = bilgi.get("satici", {})
VARSAYILAN_ILETISIM = "uygulama içindeki Destek bölümü"

def kunye() -> str:
    """Satıcı künyesi: dolu alanlar sırayla, boşlar atlanır (6563 m.3, Mesafeli Sözleşmeler Yön. m.5)."""
    vergi = " ".join(x for x in [s.get("vergi_dairesi", "") and f"{s['vergi_dairesi']} V.D.", s.get("vergi_no", "")] if x)
    parcalar = [s.get("ad") or "Falcı Cadı",
                s.get("adres") and f"Adres: {s['adres']}",
                vergi and f"Vergi no: {vergi}",
                s.get("mersis") and f"MERSİS: {s['mersis']}",
                s.get("telefon") and f"Tel: {s['telefon']}",
                f"E-posta: {s['eposta']}" if s.get("eposta") else f"İletişim: {VARSAYILAN_ILETISIM}"]
    return " · ".join(p for p in parcalar if p)

def kisa_kunye() -> str:
    """Adres olmadan künye: site altı, gizlilik/KVKK/koşullar. Tam künye yalnız sözleşme ve ön bilgilendirmede."""
    return " · ".join(p for p in [s.get("ad") or "Falcı Cadı", s.get("telefon") and f"Tel: {s['telefon']}",
                                  f"E-posta: {s['eposta']}" if s.get("eposta") else f"İletişim: {VARSAYILAN_ILETISIM}"] if p)

TAM_KUNYE = {"mesafeli-satis", "on-bilgilendirme"}
YER = {"[SATICI_KUNYE_KISA]": kisa_kunye(), "[SATICI_AD]": s.get("ad") or "Falcı Cadı",
       "[SATICI_EPOSTA]": s.get("eposta") or VARSAYILAN_ILETISIM, "[SATICI_ADRES]": s.get("adres") or VARSAYILAN_ILETISIM,
       "[KARGO_GUN]": bilgi.get("kargo_gun", "3"), "[IADE_KARGO]": bilgi.get("iade_kargo", "Satıcı")}

def satir_ici(t: str) -> str:
    t = html.escape(t, quote=False)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*", r"<i>\1</i>", t)
    t = re.sub(r"\[(\d[\d.,]*)\]", r"\1", t)  # [3], [100] gibi sayılar
    return t

def cevir(md: str) -> str:
    cikti, liste, tablo, paragraf = [], None, [], []
    def bosalt():
        nonlocal liste, tablo, paragraf
        if paragraf: cikti.append("<p>" + "<br>".join(satir_ici(x) for x in paragraf) + "</p>"); paragraf = []
        if liste: cikti.append(f"<{liste[0]}>" + "".join(f"<li>{satir_ici(x)}</li>" for x in liste[1]) + f"</{liste[0]}>"); liste = None
        if tablo:
            satirlar = [[h.strip() for h in r.strip().strip("|").split("|")] for r in tablo if not re.match(r"^\|?\s*-", r.strip().strip("|").strip())]
            bas, *govde = satirlar
            cikti.append('<div class="tablo"><table><tr>' + "".join(f"<th>{satir_ici(h)}</th>" for h in bas) + "</tr>"
                         + "".join("<tr>" + "".join(f"<td>{satir_ici(h)}</td>" for h in r) + "</tr>" for r in govde) + "</table></div>")
            tablo = []
    for s in md.splitlines():
        if not s.strip(): bosalt(); continue
        if s.startswith("|"): tablo.append(s); continue
        m = re.match(r"^(#{1,3})\s+(.*)", s)
        if m: bosalt(); n = len(m.group(1)); cikti.append(f"<h{n}>{satir_ici(m.group(2))}</h{n}>"); continue
        m = re.match(r"^\s*(?:([-*])|(\d+)\.)\s+(.*)", s)
        if m:
            tur = "ul" if m.group(1) else "ol"
            if paragraf: bosalt()
            if not liste or liste[0] != tur: bosalt(); liste = (tur, [])
            liste[1].append(m.group(3)); continue
        if liste: bosalt()
        paragraf.append(s)
    bosalt()
    return "\n".join(cikti)

SABLON = """<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{baslik} · Falcı Cadı</title>
<link rel="icon" href="/favicon.png">
<link rel="stylesheet" href="/stil.css">
</head>
<body>
<main class="yasal">
  <a class="ust" href="/"><img src="/ikon.png" alt=""><div><div class="marka">Falcı Cadı</div></div></a>
  <article class="kart">
{icerik}
  </article>
  <nav class="yasal-menu"><a href="/gizlilik">Gizlilik</a> · <a href="/kosullar">Kullanım Koşulları</a> · <a href="/kvkk">KVKK</a> · <a href="/acik-riza">Açık Rıza</a> · <a href="/mesafeli-satis">Mesafeli Satış</a> · <a href="/on-bilgilendirme">Ön Bilgilendirme</a></nav>
  <p class="not">{kunye}</p>
</main>
</body>
</html>
"""

eksik = []
for ad, dosya in SAYFALAR.items():
    md = (KOK / "yasal" / dosya).read_text(encoding="utf-8")
    for eski, yeni in bilgi["yerine"].items():
        md = md.replace(eski, yeni)
    md = md.replace("[TARİH]", bilgi["tarih"])
    md = md.replace("[SATICI_KUNYE]", kunye() if ad in TAM_KUNYE else kisa_kunye())
    for eski, yeni in YER.items():
        md = md.replace(eski, yeni)
    eksik += [f"{dosya}: {x}" for x in re.findall(r"\[[^\]\d][^\]]*\](?!\()", md)]
    baslik = re.search(r"^#\s+(.*)", md, re.M).group(1).replace("Falcı Cadı — ", "")
    (KOK / "web" / f"{ad}.html").write_text(SABLON.format(baslik=html.escape(baslik), icerik=cevir(md), kunye=html.escape(kisa_kunye())), encoding="utf-8")
if eksik:
    print("Doldurulmamış yerler:", *eksik, sep="\n  ", file=sys.stderr)
print("Yazıldı:", ", ".join(f"web/{a}.html" for a in SAYFALAR))

# Ana sayfanın altındaki satıcı künyesi (<p class="not" id="kunye">) de güncellenir.
ana = KOK / "web/index.html"
icerik = ana.read_text(encoding="utf-8")
icerik = re.sub(r'(<p class="not" id="kunye">).*?(</p>)', lambda m: m.group(1) + html.escape(kisa_kunye()) + m.group(2), icerik)
ana.write_text(icerik, encoding="utf-8")
if not s.get("ad") or not s.get("adres") or not s.get("eposta"):
    print("UYARI: yasal/bilgiler.json 'satici' alanları eksik (ad, adres, e-posta zorunlu).", file=sys.stderr)
