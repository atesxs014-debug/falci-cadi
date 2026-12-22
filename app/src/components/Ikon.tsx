import Svg, { Circle, Path, Rect } from "react-native-svg";

const YOLLAR = {
  ev: <Path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" />,
  kum: <Path d="M6 2h12v5l-4 5 4 5v5H6v-5l4-5-4-5z" />,
  kalp: <Path d="M12 21s-8-5.5-8-11a5 5 0 0 1 8-3 5 5 0 0 1 8 3c0 5.5-8 11-8 11z" />,
  kisi: <><Circle cx="12" cy="8" r="4" /><Path d="M4 21c0-4 4-6 8-6s8 2 8 6z" /></>,
  oynat: <Path d="M8 5v14l11-7z" />,
  duraklat: <><Rect x="6" y="5" width="4" height="14" rx="1" /><Rect x="14" y="5" width="4" height="14" rx="1" /></>,
  ay: <Path d="M20 15A8 8 0 1 1 9 4a7 7 0 0 0 11 11z" />,
  yildiz: <Path d="M12 2l3 7 7 .6-5.4 4.7 1.7 7.2L12 17.8 5.7 21.5l1.7-7.2L2 9.6 9 9z" />,
  isilti: <Path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z" />,
  kamera: <Path d="M4 7h4l2-3h4l2 3h4v13H4zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" fillRule="evenodd" />,
  kilit: <Path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z" fillRule="evenodd" />,
  dukkan: <Path d="M4 3h16l2 6a2.7 2.7 0 0 1-5 1.3 2.9 2.9 0 0 1-5 0 2.9 2.9 0 0 1-5 0A2.7 2.7 0 0 1 2 9zM4 13.500h16V21h-6v-5h-4v5H4z" />,
  kart: <Path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v1H2zm0 4h20v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" />,
  simsek: <Path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  hediye: <Path d="M3 9h18v3H3zM4 12h7v9H4zm9 0h7v9h-7zM11 9h2v12h-2z" />,
  kalkan: <Path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" />,
  paylas: <><Circle cx="6" cy="12" r="3" /><Circle cx="18" cy="6" r="3" /><Circle cx="18" cy="18" r="3" /><Path d="M8 11l8-4M8 13l8 4" strokeWidth={2} /></>,
  tac: <Path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" />,
  el: <Path d="M7 11V5a1.5 1.5 0 0 1 3 0v5V3.5a1.5 1.5 0 0 1 3 0V10V4.5a1.5 1.5 0 0 1 3 0V11V7.5a1.5 1.5 0 0 1 3 0V15c0 4-3 7-7 7s-6-2-8-5l-2.5-4a1.5 1.5 0 0 1 2.5-1.6z" />,
  insanlar: <><Circle cx="9" cy="8" r="3.5" /><Path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5z" /><Circle cx="17" cy="9" r="2.8" /><Path d="M17 13.5c3 0 5 1.6 5 4.5h-4.5c0-1.8-.6-3.3-1.8-4.4z" /></>,
  zil: <><Path d="M12 2a6 6 0 0 1 6 6v5l2 3H4l2-3V8a6 6 0 0 1 6-6z" /><Circle cx="12" cy="19.5" r="2.5" /></>,
  ses: <><Path d="M3 9h4l5-5v16l-5-5H3z" /><Path d="M15 8.5a5 5 0 0 1 0 7M17.5 6a8.5 8.5 0 0 1 0 12" fill="none" strokeWidth={2} strokeLinecap="round" /></>,
  ates: <Path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" />,
  grafik: <><Rect x="3" y="12" width="4" height="9" rx="1" /><Rect x="10" y="7" width="4" height="14" rx="1" /><Rect x="17" y="3" width="4" height="18" rx="1" /></>,
  geri: <Path d="M15 4 7 12l8 8" fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />,
  tik: <Path d="M4 12l5 5L20 6" fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />,
  kapat: <Path d="M6 6l12 12M18 6 6 18" strokeWidth={2.5} strokeLinecap="round" />,
  gonder: <Path d="M3 20l18-8L3 4v6l12 2-12 2z" />,
  dunya: <><Circle cx="12" cy="12" r="9" fill="none" strokeWidth={2} /><Path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" fill="none" strokeWidth={1.6} /></>,
  goz: <Path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fillRule="evenodd" />,
  galeri: <Path d="M3 5h18v14H3zm2 12h14l-4.5-6-3.5 4.5-2.5-3z" fillRule="evenodd" />,
  sohbet: <Path d="M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 4.5V17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 6a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 7 9zm5 0a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 12 9zm5 0a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 17 9z" fillRule="evenodd" />,
  tarot: <><Path d="M3.2 6.2 9 4.3v15.4l-1.6.5a1.5 1.5 0 0 1-1.9-1L2.2 8.1a1.5 1.5 0 0 1 1-1.9z" /><Path d="M12 3h8a1.6 1.6 0 0 1 1.6 1.6v14.8A1.6 1.6 0 0 1 20 21h-8a1.6 1.6 0 0 1-1.6-1.6V4.6A1.6 1.6 0 0 1 12 3zm4 4.6-1.2 3.2L11.6 12l3.2 1.2L16 16.4l1.2-3.2 3.2-1.2-3.2-1.2z" fillRule="evenodd" /></>,
  fincan: <Path d="M3 7h14v2h1.5a3.5 3.5 0 0 1 0 7h-2A7 7 0 0 1 13 18H7a5 5 0 0 1-4-5zm14 4v2.6c0 .2 0 .3-.1.4h1.6a1.5 1.5 0 0 0 0-3zM2 19.5h17V21H2zM7 1.5h1.6v4H7zm4 0h1.6v4H11z" fillRule="evenodd" />,
  canta: <Path d="M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6h4a2 2 0 0 1 2 2v4H2V8a2 2 0 0 1 2-2zm2 0h4V5h-4zM2 13.5h8V15h4v-1.5h8V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fillRule="evenodd" />,
  yardim: <Path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.2 13.6h2.4V18h-2.4zM12 5.8c2.4 0 4 1.4 4 3.4 0 1.6-.9 2.4-1.8 3.1-.8.6-1 .9-1 1.8h-2.4c0-2 .8-2.7 1.7-3.4.7-.5 1.1-.8 1.1-1.5 0-.8-.6-1.3-1.6-1.3s-1.7.6-1.8 1.7H7.8c.1-2.3 1.8-3.8 4.2-3.800z" fillRule="evenodd" />,
  zarf: <Path d="M4 5h16a2 2 0 0 1 2 2v.4l-10 6.200L2 7.400V7a2 2 0 0 1 2-2zM2 9.600l10 6.2 10-6.200V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" />,
  cikis: <><Path d="M4 3h9v2.200H6v13.600h7V21H4z" /><Path d="M10 12h10M16.5 7.5 21 12l-4.5 4.5" fill="none" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></>,
  cop: <Path d="M9 3h6l1 2h4v2H4V5h4zM5.5 8.500h13l-1 11a2 2 0 0 1-2 1.800h-7a2 2 0 0 1-2-1.800z" />,
  karistir: <Path d="M3 7h3.500c5 0 5.5 10 10.5 10h3M3 17h3.500c1.7 0 2.9-1.2 3.9-2.700M13.5 9.600C14.5 8.1 15.5 7 17 7h3M17.5 4 21 7l-3.5 3M17.5 14l3.5 3-3.5 3" fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />,
} as const;

export type IkonAdi = keyof typeof YOLLAR;

export function Ikon({ ad, boyut = 22, renk = "currentColor" }: { ad: IkonAdi; boyut?: number; renk?: string }) {
  return (
    <Svg width={boyut} height={boyut} viewBox="0 0 24 24" fill={renk} stroke={renk} strokeWidth={0}>
      {YOLLAR[ad]}
    </Svg>
  );
}
