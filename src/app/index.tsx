import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { Button, CalorieRing, Card, HeaderIcon, IconButton, Input, LogList, Macros, notify, T, s, useColors } from "../components/ui";
import type { Media } from "../lib/ai";
import { audioFromUri, pickPhoto } from "../lib/media";
import { sumTotals } from "../lib/nutrition";
import { setPendingMedia } from "../lib/pending";
import { deleteLog, type FoodLog, getApiKey, getGoal, getProfile, logsForDay } from "../lib/store";

export default function Home() {
  const c = useColors();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [goal, setGoal] = useState(2000);
  const [text, setText] = useState("");
  const [hasProfile, setHasProfile] = useState(true);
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
    router.push({ pathname: "/result", params: { text, media: "1" } });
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

  useFocusEffect(
    useCallback(() => {
      logsForDay(new Date()).then(setLogs);
      getGoal().then(setGoal);
      getProfile().then((p) => setHasProfile(!!p));
      setText("");
    }, []),
  );

  const remove = async (id: string) => {
    await deleteLog(id);
    setLogs((l) => l.filter((x) => x.id !== id));
  };

  const totals = sumTotals(logs);

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 20 }}>
              <HeaderIcon icon="calendar-outline" label="Geçmiş" onPress={() => router.push("/history")} />
              <HeaderIcon icon="person-circle-outline" label="Ayarlar" onPress={() => router.push("/settings")} />
            </View>
          ),
        }}
      />

      {!hasProfile && (
        <Card>
          <T bold size={17}>Günlük ihtiyacını hesaplayalım</T>
          <T muted>Boy, kilo ve yaşına göre sana özel hedef belirleyelim. Şimdilik 2000 kcal kullanılıyor.</T>
          <Button title="Bilgilerimi gir" icon="arrow-forward" onPress={() => router.push("/settings")} />
        </Card>
      )}

      <Card>
        <CalorieRing eaten={totals.calories} goal={goal} />
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 24 }}>
          <Stat label="Yenen" value={totals.calories} />
          <Stat label="Hedef" value={goal} />
        </View>
        <Macros {...totals} />
      </Card>

      <Card>
        <T bold size={17}>Ne yedin?</T>
        <Input
          value={text}
          onChangeText={setText}
          placeholder="ör. 1 porsiyon pilav, tavuk şiş, çeyrek avuç fındık"
          multiline
          style={{ minHeight: 88, textAlignVertical: "top" }}
          accessibilityLabel="Yediklerin"
        />
        {recording ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T bold color={c.danger}>Dinliyorum…</T>
              <T muted size={13}>Ne yediğini söyle, bitince durdur.</T>
            </View>
            <IconButton icon="stop" label="Kaydı bitir" active onPress={toggleVoice} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Hesapla"
                disabled={!text.trim() || busy}
                onPress={() => router.push({ pathname: "/result", params: { text } })}
              />
            </View>
            <IconButton icon="camera-outline" label="Fotoğraf çek" disabled={busy} onPress={() => photo(true)} />
            <IconButton icon="images-outline" label="Galeriden fotoğraf seç" disabled={busy} onPress={() => photo(false)} />
            <IconButton icon="mic-outline" label="Sesle söyle" disabled={busy} onPress={toggleVoice} />
          </View>
        )}
        <T muted size={12}>Fotoğraf ve seste yazdığın metin not olarak eklenir.</T>
      </Card>

      <Card>
        <T bold size={17}>Bugünkü kayıtlar</T>
        <LogList logs={logs} onDelete={remove} />
      </Card>
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ alignItems: "center" }}>
      <T bold size={17}>{`${value}`}</T>
      <T muted size={12}>{`${label} · kcal`}</T>
    </View>
  );
}
