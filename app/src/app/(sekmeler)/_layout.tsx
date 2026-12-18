import { router, Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Cadi } from "@/components/Cadi";
import { Ikon, type IkonAdi } from "@/components/Ikon";
import { renk, yazi } from "@/lib/tema";

const SEKMELER: { ad: string; baslik: string; ikon: IkonAdi }[] = [
  { ad: "index", baslik: "Ana Sayfa", ikon: "ev" },
  { ad: "fallarim", baslik: "Fallarım", ikon: "kum" },
  { ad: "sohbet", baslik: "Sohbet", ikon: "kalp" },
  { ad: "profil", baslik: "Profil", ikon: "kisi" },
];

export default function Sekmeler() {
  const i = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigateToTab }) => {
        const aktif = state.routes[state.index]?.name;
        const dugme = (t: (typeof SEKMELER)[number]) => (
          <Pressable key={t.ad} onPress={() => { const r = state.routes.find((x) => x.name === t.ad); if (r) navigateToTab(r.key); }} style={{ alignItems: "center", gap: 3, flex: 1 }}>
            <Ikon ad={t.ikon} boyut={22} renk={aktif === t.ad ? renk.altin : renk.cokSoluk} />
            <Text style={{ fontSize: 10.5, fontFamily: yazi.orta, color: aktif === t.ad ? renk.altin : renk.cokSoluk }}>{t.baslik}</Text>
          </Pressable>
        );
        return (
          <View style={{ position: "absolute", left: 12, right: 12, bottom: i.bottom + 8, height: 66, borderRadius: 24, backgroundColor: "rgba(22,10,39,0.96)", borderWidth: 1, borderColor: "rgba(107,63,160,0.35)", flexDirection: "row", alignItems: "center" }}>
            {dugme(SEKMELER[0])}
            {dugme(SEKMELER[1])}
            <Pressable onPress={() => router.push("/fal/kahve")} style={{ width: 66, alignItems: "center" }}>
              <View style={{ width: 62, height: 62, marginTop: -34, borderRadius: 31, borderWidth: 3, borderColor: renk.altin, backgroundColor: "#1d0d33", overflow: "hidden", alignItems: "center", shadowColor: renk.mor, shadowOpacity: 0.8, shadowRadius: 12, elevation: 8 }}>
                <Cadi genislik={58} yuz />
              </View>
            </Pressable>
            {dugme(SEKMELER[2])}
            {dugme(SEKMELER[3])}
          </View>
        );
      }}
    >
      {SEKMELER.map((t) => <Tabs.Screen key={t.ad} name={t.ad} />)}
    </Tabs>
  );
}
