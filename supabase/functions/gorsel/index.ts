// Shopier ürünleri için zorunlu görsel: mor-altın degrade bir PNG'yi kod ile üretir. Herkese açık, JWT gerekmez.
const BOYUT = 400;

const crcTablo = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const x of b) c = crcTablo[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function parca(tur: string, veri: Uint8Array): Uint8Array {
  const p = new Uint8Array(12 + veri.length);
  const dv = new DataView(p.buffer);
  dv.setUint32(0, veri.length);
  p.set(new TextEncoder().encode(tur), 4);
  p.set(veri, 8);
  dv.setUint32(8 + veri.length, crc32(p.subarray(4, 8 + veri.length)));
  return p;
}

async function pngUret(): Promise<Uint8Array<ArrayBuffer>> {
  const ham = new Uint8Array(BOYUT * (BOYUT * 3 + 1));
  const merkez = BOYUT / 2;
  for (let y = 0; y < BOYUT; y++) {
    const s = y * (BOYUT * 3 + 1);
    for (let x = 0; x < BOYUT; x++) {
      const t = (x + y) / (2 * BOYUT);
      const d = Math.hypot(x - merkez, y - merkez) / merkez;
      const isik = Math.max(0, 1 - d) * 0.6;
      // Koyu mor (#2a1446) → mor (#7b3fc4), ortada altın (#e8c26a) parıltı
      const r = 42 + (123 - 42) * t, g = 20 + (63 - 20) * t, b = 70 + (196 - 70) * t;
      ham[s + 1 + x * 3] = Math.round(r + (232 - r) * isik);
      ham[s + 2 + x * 3] = Math.round(g + (194 - g) * isik);
      ham[s + 3 + x * 3] = Math.round(b + (106 - b) * isik);
    }
  }
  const sikisik = new Uint8Array(await new Response(new Blob([ham]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, BOYUT); dv.setUint32(4, BOYUT);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const parcalar = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), parca("IHDR", ihdr), parca("IDAT", sikisik), parca("IEND", new Uint8Array())];
  const toplam = new Uint8Array(parcalar.reduce((a, p) => a + p.length, 0));
  let i = 0;
  for (const p of parcalar) { toplam.set(p, i); i += p.length; }
  return toplam;
}

let onbellek: Uint8Array<ArrayBuffer> | null = null;
Deno.serve(async () => {
  onbellek ??= await pngUret();
  return new Response(onbellek, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
});
