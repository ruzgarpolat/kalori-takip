import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { Media } from "../lib/ai";
import { detectMeal, type Meal } from "../lib/meal";
import { audioFromUri, pickPhoto } from "../lib/media";
import { setPendingMedia } from "../lib/pending";
import { getApiKey } from "../lib/store";
import { Button, Card, IconButton, Input, notify, T, useColors } from "./ui";

/**
 * "Ne yedin?" kartı: yazı, fotoğraf, galeri ve ses.
 * meal verilmezse öğün metinden ("akşam yemeği olarak …") ya da saatten bulunur.
 */
export function MealInput(props: { meal?: Meal; autoFocus?: boolean }) {
  const c = useColors();
  const [text, setText] = useState("");
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Fotoğraf ve ses sadece yapay zekâyla çözülebilir; anahtar yoksa ayarlara yönlendir */
  const needKey = async () => {
    if (await getApiKey()) return false;
    notify("Yapay zekâ anahtarı gerekli", "Fotoğraf ve sesle giriş için Ayarlar'dan ücretsiz Gemini anahtarını gir.");
    return true;
  };

  /** Metindeki "ara öğün olarak" gibi ifadeyi ayıklayıp sonuç ekranına gider */
  const go = (media?: Media) => {
    const found = detectMeal(text);
    const meal = props.meal ?? found.meal; // + ile seçilen öğün > metinde söylenen > (sonuç ekranında) saat
    if (media) setPendingMedia(media);
    router.push({
      pathname: "/result",
      params: { text: found.text, ...(meal ? { meal } : {}), ...(media ? { media: "1" } : {}) },
    });
    setText("");
  };
  const sendMedia = (media: Media) => go(media);

  const photo = async (camera: boolean) => {
    if (await needKey()) return;
    try {
      setBusy(true);
      const media = await pickPhoto(camera);
      if (media) sendMedia(media);
    } catch (e) {
      notify("Fotoğraf alınamadı", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = async () => {
    try {
      if (recording) {
        setRecording(false);
        await recorder.stop();
        if (recorder.uri) sendMedia(await audioFromUri(recorder.uri));
        return;
      }
      if (await needKey()) return;
      if (!(await requestRecordingPermissionsAsync()).granted) {
        return notify("Mikrofon izni yok", "Telefon ayarlarından mikrofon izni verebilirsin.");
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (e) {
      setRecording(false);
      notify("Ses kaydedilemedi", e instanceof Error ? e.message : String(e));
    }
  };


  return (
    <Card>
      <Input
        value={text}
        onChangeText={setText}
        placeholder={props.meal ? "1 porsiyon pilav, tavuk şiş, ayran" : "Ne yedin? Yaz, fotoğraf çek ya da söyle"}
        multiline
        autoFocus={props.autoFocus}
        style={{ minHeight: 56, textAlignVertical: "top" }}
        accessibilityLabel="Yediklerin"
      />
      {recording ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T bold color={c.accent}>Dinliyorum…</T>
            <T muted size={13}>Ne yediğini (ve hangi öğün olduğunu) söyle, bitince durdur.</T>
          </View>
          <IconButton icon="stop" label="Kaydı bitir" active onPress={toggleVoice} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button title="Hesapla" disabled={!text.trim() || busy} onPress={() => go()} />
          </View>
          <IconButton icon="camera-outline" label="Fotoğraf çek" disabled={busy} onPress={() => photo(true)} />
          <IconButton icon="images-outline" label="Galeriden fotoğraf seç" disabled={busy} onPress={() => photo(false)} />
          <IconButton
            icon="barcode-outline"
            label="Barkod okut"
            disabled={busy}
            onPress={() => router.push({ pathname: "/barcode", params: props.meal ? { meal: props.meal } : {} })}
          />
          <IconButton icon="mic-outline" label="Sesle söyle" disabled={busy} onPress={toggleVoice} />
        </View>
      )}
    </Card>
  );
}
