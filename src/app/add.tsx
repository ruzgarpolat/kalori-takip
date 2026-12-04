import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Button, Card, IconButton, Input, notify, T, s, useColors } from "../components/ui";
import type { Media } from "../lib/ai";
import { audioFromUri, pickPhoto } from "../lib/media";
import { setPendingMedia } from "../lib/pending";
import { getApiKey, type Meal, mealAt, MEALS } from "../lib/store";

/** Bir öğüne yemek ekleme: yazı, fotoğraf ya da ses */
export default function Add() {
  const c = useColors();
  const params = useLocalSearchParams<{ meal?: Meal }>();
  const meal = MEALS.some((m) => m.key === params.meal) ? params.meal! : mealAt(new Date());
  const label = MEALS.find((m) => m.key === meal)!.label;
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

  const sendMedia = (media: Media) => {
    setPendingMedia(media);
    router.push({ pathname: "/result", params: { text, media: "1", meal } });
  };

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
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: label }} />
      <Card>
        <T bold size={17}>Ne yedin?</T>
        <Input
          value={text}
          onChangeText={setText}
          placeholder="ör. 1 porsiyon pilav, tavuk şiş, çeyrek avuç fındık"
          multiline
          autoFocus
          style={{ minHeight: 110, textAlignVertical: "top" }}
          accessibilityLabel="Yediklerin"
        />
        <Button
          big
          title="Hesapla"
          disabled={!text.trim() || busy || recording}
          onPress={() => router.push({ pathname: "/result", params: { text, meal } })}
        />
      </Card>

      <Card>
        <T bold size={17}>Ya da</T>
        {recording ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T bold color={c.danger}>Dinliyorum…</T>
              <T muted size={13}>Ne yediğini söyle, bitince durdur.</T>
            </View>
            <IconButton icon="stop" label="Kaydı bitir" active onPress={toggleVoice} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
            <Choice icon="camera-outline" label="Fotoğraf çek" disabled={busy} onPress={() => photo(true)} />
            <Choice icon="images-outline" label="Galeriden" disabled={busy} onPress={() => photo(false)} />
            <Choice icon="mic-outline" label="Sesle söyle" disabled={busy} onPress={toggleVoice} />
          </View>
        )}
        <T muted size={12}>Fotoğraf ve seste, yukarıya yazdığın metin not olarak eklenir. Yapay zekâ anahtarı gerekir.</T>
      </Card>
    </ScrollView>
  );
}

function Choice(props: { icon: "camera-outline" | "images-outline" | "mic-outline"; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <View style={{ alignItems: "center", gap: 6 }}>
      <IconButton icon={props.icon} label={props.label} onPress={props.onPress} disabled={props.disabled} />
      <T muted size={12}>{props.label}</T>
    </View>
  );
}
