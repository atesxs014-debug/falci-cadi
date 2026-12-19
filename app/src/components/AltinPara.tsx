import { LinearGradient } from "expo-linear-gradient";
import { Text } from "react-native";
import { yazi } from "@/lib/tema";

/** Altın para simgesi. */
export function AltinPara({ boyut = 22 }: { boyut?: number }) {
  return (
    <LinearGradient colors={["#fff1b8", "#e0a733", "#9b6a12"]} style={{ width: boyut, height: boyut, borderRadius: boyut / 2, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#ffe2a0" }}>
      <Text style={{ color: "#6b4508", fontFamily: yazi.siyah, fontSize: boyut * 0.5, lineHeight: boyut * 0.62 }}>✦</Text>
    </LinearGradient>
  );
}
