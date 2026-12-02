import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Button, Card, Input, LogList, Macros, T, s, useColors } from "../components/ui";
import { sumTotals } from "../lib/nutrition";
import { deleteLog, type FoodLog, getGoal, getProfile, logsForDay } from "../lib/store";

export default function Home() {
  const c = useColors();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [goal, setGoal] = useState(2000);
  const [text, setText] = useState("");
  const [hasProfile, setHasProfile] = useState(true);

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
  const progress = Math.min(totals.calories / goal, 1);
  const over = totals.calories > goal;

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 16 }}>
              <Pressable onPress={() => router.push("/history")} accessibilityRole="button">
                <T bold>Geçmiş</T>
              </Pressable>
              <Pressable onPress={() => router.push("/settings")} accessibilityRole="button">
                <T bold>Ayarlar</T>
              </Pressable>
            </View>
          ),
        }}
      />

      {!hasProfile && (
        <Card>
          <T bold size={17}>Günlük ihtiyacını hesaplayalım</T>
          <T muted>Boy, kilo, yaş ve hareket düzeyine göre sana özel kalori hedefi belirleyelim. Şu an varsayılan 2000 kcal kullanılıyor.</T>
          <Button title="Bilgilerimi Gir" onPress={() => router.push("/settings")} />
        </Card>
      )}

      <Card>
        <T muted>Bugün</T>
        <T bold size={32}>{`${totals.calories} / ${goal} kcal`}</T>
        <View
          style={{ height: 12, borderRadius: 6, backgroundColor: c.border, overflow: "hidden" }}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: goal, now: totals.calories }}
        >
          <View style={{ width: `${progress * 100}%`, height: "100%", backgroundColor: over ? c.danger : c.primary }} />
        </View>
        <T muted size={13}>
          {over ? `Hedefi ${totals.calories - goal} kcal aştın` : `Kalan hakkın: ${goal - totals.calories} kcal`}
        </T>
        <Macros {...totals} />
      </Card>

      <Card>
        <T bold size={17}>Ne yedin?</T>
        <Input
          value={text}
          onChangeText={setText}
          placeholder="ör. 1 porsiyon pilav, 1 porsiyon tavuk şiş, çeyrek avuç fındık"
          multiline
          style={{ minHeight: 80, textAlignVertical: "top" }}
          accessibilityLabel="Yediklerin"
        />
        <Button
          big
          title="Hesapla"
          disabled={!text.trim()}
          onPress={() => router.push({ pathname: "/result", params: { text } })}
        />
      </Card>

      <Card>
        <T bold size={17}>Bugünkü kayıtlar</T>
        <LogList logs={logs} onDelete={remove} />
      </Card>
    </ScrollView>
  );
}
