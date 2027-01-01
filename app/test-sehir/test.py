import re, subprocess, sys, time, xml.etree.ElementTree as ET, os
src = open("app/src/lib/burc.ts", encoding="utf8").read()
blok = re.search(r"SEHIRLER.*?= \{(.*?)\n\};", src, re.S)[1]
ILLER = [a or b for a, b in re.findall(r'(?:"([^"]+)"|([^\s:,\[\]"]+)): \[', blok)]
assert len(ILLER) == 82, len(ILLER)
os.makedirs("cikti", exist_ok=True)
def sh(c): return subprocess.run(["adb", "shell", c], capture_output=True, text=True, timeout=60).stdout
def cek(ad): open(f"cikti/{ad}.png", "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout)
def dok():
    for _ in range(6):
        sh("rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml")
        x = subprocess.run(["adb", "exec-out", "cat", "/sdcard/u.xml"], capture_output=True).stdout.decode("utf8", "replace")
        if x.startswith("<?xml"):
            return [(n.get("text"), n.get("content-desc"), [int(v) for v in re.findall(r"\d+", n.get("bounds"))], n.get("class")) for n in ET.fromstring(x).iter("node")]
        time.sleep(1)
    cek("dokum-hatasi"); sys.exit("ekran okunamadi")
def kapat_anr():
    for n in dok():
        if n[0] in ("Wait", "Bekle"): dokun(n)
def bul(f, sure=30):
    son = time.time() + sure
    while True:
        kapat_anr()
        for n in dok():
            if f(n) and n[2][3] > n[2][1]: return n
        if time.time() > son: cek("bulunamadi"); print([(n[0], n[1]) for n in dok() if n[0] or n[1]]); sys.exit("oge bulunamadi")
def dokun(n): x1, y1, x2, y2 = n[2]; sh(f"input tap {(x1+x2)//2} {(y1+y2)//2}"); time.sleep(1.5)
desc = lambda d: lambda n: (n[1] or "").startswith(d)
metin = lambda d: lambda n: n[0] == d
def klavye(): return "mInputShown=true" in sh("dumpsys input_method")
def klavye_kapat():
    time.sleep(2)
    for _ in range(3):
        if not klavye(): return
        sh("input keyevent 4"); time.sleep(1.5)
W, H = 720, 1280
def liste_testi(ad):
    dokun(bul(desc("Doğum yerin:"))); bul(metin("Adana")); cek(f"{ad}-1-liste")
    gor, durgun = [], 0
    while durgun < 3:
        once = len(gor)
        for n in dok():
            if n[0] in ILLER and n[2][3] > n[2][1] and n[2][0] >= 0 and n[2][1] > H * .25 and n[0] not in gor: gor.append(n[0])
        durgun = durgun + 1 if len(gor) == once else 0
        sh(f"input swipe {W//2} {int(H*.85)} {W//2} {int(H*.62)} 500"); time.sleep(.6)
    cek(f"{ad}-2-liste-sonu")
    print(ad, "gorunen:", len(gor), "eksik:", [i for i in ILLER if i not in gor], "sira dogru:", gor == ILLER)
    assert gor == ILLER
    for ara, il in [("ordu", "Ordu"), ("sanli", "Şanlıurfa"), ("zongul", "Zonguldak"), ("igdir", "Iğdır")]:
        kutular = [n for n in dok() if n[1] == "Doğum yerin ara"]
        if not kutular: dokun(bul(desc("Doğum yerin:")))
        dokun(bul(lambda n: n[1] == "Doğum yerin ara")); time.sleep(1.5); assert klavye(), "klavye acilmadi"
        sh(f"input text {ara}"); time.sleep(1)
        n = bul(lambda n: n[0] == il and "EditText" not in n[3]); cek(f"{ad}-3-klavye-{ara}")
        print(ad, ara, "->", n[0], n[2]); dokun(n); klavye_kapat()
        bul(lambda n: n[1] == f"Doğum yerin: {il}", 10); print(ad, il, "secildi")
sh(f"wm size {W}x{H}; wm density 320; settings put secure show_ime_with_hard_keyboard 1")
subprocess.run(["adb", "reverse", "tcp:9999", "tcp:9999"], check=True)
sh("monkey -p app.falcicadi -c android.intent.category.LAUNCHER 1"); time.sleep(20)
def asagi(f):
    for _ in range(8):
        for n in dok():
            if f(n) and n[2][3] - n[2][1] > 20 and n[2][3] < H - 40: return n
        sh(f"input swipe {W//2} 800 {W//2} 500 400"); time.sleep(.8)
    cek("bulunamadi"); print([(n[0], n[1], n[2]) for n in dok() if n[0] or n[1]]); sys.exit("asagida bulunamadi")
bul(desc("E-posta ile Devam Et"), 120); dokun(asagi(desc("E-posta ile Devam Et")))
dokun(asagi(lambda n: "ornek@mail.com" in (n[0] or ""))); sh("input text t@t.co"); klavye_kapat()
dokun(asagi(lambda n: "••" in (n[0] or ""))); sh("input text sifre123"); klavye_kapat()
dokun(asagi(desc("Giriş Yap"))); time.sleep(4)
cek("0-form"); dokun(bul(metin("Adın") if False else (lambda n: "EditText" in n[3]))); sh("input text Ates"); klavye_kapat()
dokun(asagi(desc("Doğum tarihin"))); sh("input text 14102000"); time.sleep(1); klavye_kapat()
asagi(desc("Doğum yerin:")); liste_testi("kayit")
dokun(asagi(desc("Devam Et"))); time.sleep(5); cek("kayit-4-sonra")
sh("am start -a android.intent.action.VIEW -d falcicadi://profil-duzenle app.falcicadi"); time.sleep(5)
bul(lambda n: n[1] == "Doğum yerin: Iğdır"); liste_testi("profil")
dokun(asagi(desc("Kaydet"))); time.sleep(3)
print("TAMAM")
