// Kamera/galeriden fotoğraf ve ses kaydını Gemini'ye gönderilecek biçime çevirir.
import * as ImagePicker from "expo-image-picker";
import type { Media } from "./ai";

/** Fotoğraf çeker ya da galeriden seçer; vazgeçilirse null */
export async function pickPhoto(camera: boolean): Promise<Media | null> {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error("Kamera izni verilmedi. Telefon ayarlarından izin verebilirsin.");
  }
  // Düşük kalite yeterli: yemeği tanımak için büyük dosya gerekmez, yükleme hızlı olur
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.4, base64: true };
  const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const asset = res.canceled ? null : res.assets[0];
  if (!asset?.base64) return null;
  return { type: "image", data: stripDataUrl(asset.base64), mime_type: asset.mimeType ?? "image/jpeg" };
}

/** Kaydedilen ses dosyasını base64'e çevirir (Android: .m4a, web: .webm) */
export async function audioFromUri(uri: string): Promise<Media> {
  const blob = await (await fetch(uri)).blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Ses kaydı okunamadı."));
    reader.readAsDataURL(blob);
  });
  const mime = /\.webm/i.test(uri) || blob.type.includes("webm") ? "audio/webm" : "audio/m4a";
  return { type: "audio", data: stripDataUrl(dataUrl), mime_type: mime };
}

const stripDataUrl = (s: string) => s.replace(/^data:[^,]*,/, "");
