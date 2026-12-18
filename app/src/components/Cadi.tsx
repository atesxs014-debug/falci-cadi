import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

/** Cadı Falı illüstrasyonu. `yuz` true olduğunda avatar için yüze yakın kırpılır. */
export function Cadi({ genislik = 180, yuz = false }: { genislik?: number; yuz?: boolean }) {
  const vb = yuz ? "40 0 120 150" : "0 0 200 230";
  const oran = yuz ? 150 / 120 : 230 / 200;
  return (
    <Svg width={genislik} height={genislik * oran} viewBox={vb}>
      <Defs>
        <RadialGradient id="ay" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#fff3c4" />
          <Stop offset="0.7" stopColor="#f0c35a" />
          <Stop offset="1" stopColor="#f0c35a" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="kure" cx="40%" cy="35%" r="65%">
          <Stop offset="0" stopColor="#f6e8ff" />
          <Stop offset="0.35" stopColor="#c07bff" />
          <Stop offset="0.8" stopColor="#5b1ea8" />
          <Stop offset="1" stopColor="#2a0b55" />
        </RadialGradient>
        <RadialGradient id="isik">
          <Stop offset="0" stopColor="#c07bff" stopOpacity="0.6" />
          <Stop offset="1" stopColor="#c07bff" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="sapka" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5a2a8f" />
          <Stop offset="1" stopColor="#2a1050" />
        </LinearGradient>
        <LinearGradient id="pelerin" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3d1a6b" />
          <Stop offset="1" stopColor="#170830" />
        </LinearGradient>
        <LinearGradient id="sac" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7a1f3d" />
          <Stop offset="1" stopColor="#3b0d22" />
        </LinearGradient>
      </Defs>
      <Circle cx="128" cy="70" r="62" fill="url(#ay)" opacity={0.9} />
      <Circle cx="128" cy="70" r="42" fill="#ffe7a0" opacity={0.55} />
      <Path d="M70 92 C40 140 38 190 30 230 L170 230 C162 190 160 140 130 92Z" fill="url(#sac)" />
      <Path d="M58 140 C50 180 40 210 30 230 L170 230 C160 210 150 180 142 140 C130 125 70 125 58 140Z" fill="url(#pelerin)" />
      <Ellipse cx="100" cy="108" rx="22" ry="27" fill="#f1d9e6" />
      <Path d="M78 102 C80 84 120 84 122 102 C116 92 84 92 78 102Z" fill="#5a1530" />
      <Path d="M88 108 q5 4 10 0 M102 108 q5 4 10 0" stroke="#3b0d22" strokeWidth={2} fill="none" strokeLinecap="round" />
      <Path d="M95 122 q5 4 10 0" stroke="#a8325c" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Circle cx="100" cy="99" r="2" fill="#d9a441" />
      <Path d="M45 88 C70 80 130 80 155 88 C140 96 60 96 45 88Z" fill="#2a1050" />
      <Path d="M66 86 C78 60 92 30 118 6 C112 30 120 55 134 86Z" fill="url(#sapka)" />
      <Path d="M68 80 C90 74 112 74 132 80 L133 86 C112 81 90 81 67 86Z" fill="#d9a441" />
      <Circle cx="100" cy="188" r="44" fill="url(#isik)" />
      <Circle cx="100" cy="188" r="25" fill="url(#kure)" />
      <Ellipse cx="92" cy="180" rx="7" ry="4" fill="#fff" opacity={0.6} />
      <Path d="M68 200 C74 214 86 216 92 208 M132 200 C126 214 114 216 108 208" stroke="#f1d9e6" strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M82 214 h36 l-4 10 h-28z" fill="#d9a441" />
      <G fill="#ffe7a0">
        <Path d="M30 30 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2z" />
        <Path d="M178 140 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5z" />
      </G>
    </Svg>
  );
}

export function Fincan({ genislik = 60 }: { genislik?: number }) {
  return (
    <Svg width={genislik} height={(genislik * 100) / 120} viewBox="0 0 120 100">
      <Path d="M50 20 C46 12 54 8 50 0 M62 20 C58 12 66 8 62 0" stroke="#e7d6ff" strokeOpacity={0.5} strokeWidth={2} fill="none" />
      <Ellipse cx="60" cy="86" rx="52" ry="10" fill="#e8dccd" />
      <Ellipse cx="60" cy="84" rx="40" ry="6" fill="#cdbfb0" />
      <Path d="M28 34 h64 c0 30 -12 48 -32 48 s-32 -18 -32 -48z" fill="#f7f1ea" />
      <Path d="M92 42 c14 0 14 22 -2 24" stroke="#ece2d6" strokeWidth={5} fill="none" />
      <Ellipse cx="60" cy="34" rx="32" ry="7" fill="#4a2814" />
      <Path d="M34 52 h52" stroke="#7c3aed" strokeWidth={3} />
      <Path d="M36 58 h48" stroke="#d9a441" strokeWidth={1.5} />
    </Svg>
  );
}
