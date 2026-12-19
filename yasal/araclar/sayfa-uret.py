#!/usr/bin/env python3
"""yasal/*.md → web/<ad>.html (Cloudflare'de /gizlilik, /kosullar ... adresleri)."""
import html, json, re, sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
SAYFALAR = {"gizlilik": "gizlilik.md", "kosullar": "kullanim-kosullari.md", "kvkk": "kvkk-aydinlatma.md",
            "acik-riza": "acik-riza.md", "mesafeli-satis": "mesafeli-satis.md"}
bilgi = json.loads((KOK / "yasal/bilgiler.json").read_text(encoding="utf-8"))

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
  <nav class="yasal-menu"><a href="/gizlilik">Gizlilik</a> · <a href="/kosullar">Kullanım Koşulları</a> · <a href="/kvkk">KVKK</a> · <a href="/acik-riza">Açık Rıza</a> · <a href="/mesafeli-satis">Mesafeli Satış</a></nav>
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
    eksik += [f"{dosya}: {x}" for x in re.findall(r"\[[^\]\d][^\]]*\](?!\()", md)]
    baslik = re.search(r"^#\s+(.*)", md, re.M).group(1).replace("Falcı Cadı — ", "")
    (KOK / "web" / f"{ad}.html").write_text(SABLON.format(baslik=html.escape(baslik), icerik=cevir(md)), encoding="utf-8")
if eksik:
    print("Doldurulmamış yerler:", *eksik, sep="\n  ", file=sys.stderr)
print("Yazıldı:", ", ".join(f"web/{a}.html" for a in SAYFALAR))
