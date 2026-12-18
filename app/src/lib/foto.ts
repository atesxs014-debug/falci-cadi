import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "./supabase";

export async function fotoSec(kaynak: "kamera" | "galeri"): Promise<string | null> {
  const izin = kaynak === "kamera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!izin.granted) return null;
  const ayar: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.6, allowsEditing: false };
  const sonuc = kaynak === "kamera" ? await ImagePicker.launchCameraAsync(ayar) : await ImagePicker.launchImageLibraryAsync(ayar);
  if (sonuc.canceled || !sonuc.assets[0]) return null;
  // Uzun kenarı 1568 piksele küçült: yükleme hızlanır, yorum için yeterli netlik kalır.
  const a = sonuc.assets[0];
  const boyut = a.width >= a.height ? { width: Math.min(a.width, 1568) } : { height: Math.min(a.height, 1568) };
  const resim = await (await ImageManipulator.manipulate(a.uri).resize(boyut).renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return resim.uri;
}

/** Fotoğrafı kullanıcının klasörüne yükler, depolama yolunu döner. */
export async function fotoYukle(kullaniciNo: string, uri: string): Promise<string> {
  const veri = await (await fetch(uri)).arrayBuffer();
  const yol = `${kullaniciNo}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from("fotograflar").upload(yol, veri, { contentType: "image/jpeg" });
  if (error) throw new Error("Fotoğraf yüklenemedi");
  return yol;
}
