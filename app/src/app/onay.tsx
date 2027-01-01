import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Cadi } from "@/components/Cadi";
import { Ikon } from "@/components/Ikon";
import { Dugme, Ekran, Kart, T } from "@/components/Ui";
import { bildirimleriAc, type BildirimTuru } from "@/lib/bildirim";
import { useOturum } from "@/lib/oturum";
import { supabase } from "@/lib/supabase";
import { BELGE_ADRESI } from "@/lib/sabit";
import { renk, yazi } from "@/lib/tema";



function Kutu({ secili, onPress, children }: { secili: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: secili }} style={{ flexDirection: "row", gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" }}>
      <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: secili ? renk.altin : "transparent", borderWidth: secili ? 0 : 1.5, borderColor: renk.mor }}>
        {secili && <Ikon ad="tik" boyut={14} renk={renk.yazi} />}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

export default function Onay() {
  const { profil, yenile } = useOturum();
  const [yas, setYas] = useState(false);
  const [kvkk, setKvkk] = useState(false);
  const [kosul, setKosul] = useState(false);
  const [bildirim, setBildirim] = useState(false);
  const [kampanya, setKampanya] = useState(false);
  const [reklam, setReklam] = useState(false);
  const [bekle, setBekle] = useState(false);
  const link = (yol: string) => () => WebBrowser.openBrowserAsync(`${BELGE_ADRESI}/${yol}`);
  const metin = { color: renk.metin, fontFamily: yazi.normal, fontSize: 13, lineHeight: 18 };
  const altin = { color: renk.altin, fontFamily: yazi.cokKalin };

  return (
    <Ekran>
      <View style={{ alignItems: "center", marginTop: 10 }}>
        <Cadi genislik={160} />
        <T tur="baslik" style={{ fontSize: 24, color: renk.altin }}>Cadının Fısıltısı</T>
        <T tur="soluk" style={{ marginTop: 4 }}>Hoş geldin güzel ruh, başlamadan önce…</T>
      </View>
      <Kart style={{ marginTop: 16, paddingVertical: 4 }}>
        <Kutu secili={yas} onPress={() => setYas(!yas)}><Text style={[metin, { fontFamily: yazi.cokKalin }]}>18 yaşından büyüğüm.</Text></Kutu>
        <Kutu secili={kvkk} onPress={() => setKvkk(!kvkk)}>
          <Text style={metin}><Text style={altin} onPress={link("kvkk")}>KVKK Aydınlatma Metni</Text>’ni okudum. Fotoğraflarımın, mesajlarımın ve doğum bilgilerimin fal yorumu için yurt dışındaki hizmet sağlayıcılara aktarılmasına <Text style={altin} onPress={link("acik-riza")}>açık rıza</Text> veriyorum.</Text>
        </Kutu>
        <Kutu secili={kosul} onPress={() => setKosul(!kosul)}>
          <Text style={metin}><Text style={altin} onPress={link("kosullar")}>Kullanım Koşulları</Text>’nı ve <Text style={altin} onPress={link("mesafeli-satis")}>Mesafeli Satış Sözleşmesi</Text>’ni kabul ediyorum.</Text>
        </Kutu>
        <Kutu secili={bildirim} onPress={() => setBildirim(!bildirim)}>
          <Text style={metin}>Her sabah “Günün fısıltısı” bildirimi almak istiyorum. <Text style={{ color: renk.cokSoluk }}>(isteğe bağlı)</Text></Text>
        </Kutu>
        <Kutu secili={kampanya} onPress={() => setKampanya(!kampanya)}>
          <Text style={metin}>Kampanya, indirim ve duyurular hakkında bildirim yoluyla ticari elektronik ileti almayı kabul ediyorum. <Text style={{ color: renk.cokSoluk }}>(isteğe bağlı, Profil &gt; Bildirimler’den her an geri alınabilir)</Text></Text>
        </Kutu>
        <Kutu secili={reklam} onPress={() => setReklam(!reklam)}>
          <Text style={metin}>Reklam kimliğimin, ilgi alanıma göre reklam gösterilmesi için Google AdMob ile işlenmesine <Text style={altin} onPress={link("acik-riza")}>açık rıza</Text> veriyorum. <Text style={{ color: renk.cokSoluk }}>(isteğe bağlı; vermezsen genel reklamlar gösterilir, Profil’den geri alınabilir)</Text></Text>
        </Kutu>
      </Kart>
      <Kart style={{ marginTop: 10, flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 10 }}>
        <Ikon ad="isilti" boyut={18} renk={renk.altin} />
        <T tur="soluk" style={{ flex: 1, fontSize: 12 }}>Fallar ve yorumlar eğlence amaçlıdır; kesinlik içermez.</T>
      </Kart>
      <Dugme yazi="Devam Et" style={{ marginTop: 16 }} devreDisi={!(yas && kvkk && kosul)} yukleniyor={bekle} onPress={async () => {
        if (!profil) return;
        setBekle(true);
        const simdi = new Date().toISOString();
        const { error } = await supabase.from("profiller").update({ yas_onay: true, kvkk_onay_at: simdi, ...(reklam ? { kisisel_reklam_izni: true, kisisel_reklam_at: simdi } : {}) }).eq("id", profil.id);
        if (error) { setBekle(false); Alert.alert("Cadı Falı", "Onayın kaydedilemedi. İnternet bağlantını kontrol edip tekrar dener misin?"); return; }
        // "Falım hazır" bildirimi varsayılan açıktır; izin ilk fal gönderilirken istenir.
        const secilen: BildirimTuru[] = [...(bildirim ? ["bildirim_izni" as const] : []), ...(kampanya ? ["bildirim_kampanya" as const] : [])];
        await bildirimleriAc(profil.id, secilen);
        await yenile();
        setBekle(false);
      }} />
    </Ekran>
  );
}
