import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MealInput } from "../components/MealInput";
import { Button, CalorieGauge, Card, HeaderIcon, LogList, MacroBars, MealRing, T, s, useColors } from "../components/ui";
import { macroTargets } from "../lib/energy";
import { sumTotals } from "../lib/nutrition";
import { deleteLog, type FoodLog, getGoal, getProfile, type Meal, mealOf, MEALS, logsForDay } from "../lib/store";

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [goal, setGoal] = useState(2000);
  const [hasProfile, setHasProfile] = useState(true);
  const [open, setOpen] = useState<Meal | null>(null); // kayıtları açık olan öğün

  useFocusEffect(
    useCallback(() => {
      logsForDay(new Date()).then(setLogs);
      getGoal().then(setGoal);
      getProfile().then((p) => setHasProfile(!!p));
    }, []),
  );

  const remove = async (id: string) => {
    await deleteLog(id);
    setLogs((l) => l.filter((x) => x.id !== id));
  };

  const totals = sumTotals(logs);

  return (
    <ScrollView contentContainerStyle={[s.screen, { paddingTop: insets.top + 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
        <View style={{ flex: 1 }}>
          <T bold size={34}>Bugün</T>
        </View>
        <HeaderIcon icon="calendar-outline" label="Geçmiş" onPress={() => router.push("/history")} />
        <HeaderIcon icon="person-circle-outline" label="Ayarlar" onPress={() => router.push("/settings")} />
      </View>

      {!hasProfile && (
        <Card>
          <T bold size={17}>Günlük ihtiyacını hesaplayalım</T>
          <T muted>Boy, kilo ve yaşına göre sana özel hedef belirleyelim. Şimdilik 2000 kcal kullanılıyor.</T>
          <Button title="Bilgilerimi gir" icon="arrow-forward" onPress={() => router.push("/settings")} />
        </Card>
      )}

      <Card>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Side value={totals.calories} label="Yenen" />
          <CalorieGauge eaten={totals.calories} goal={goal} />
          <Side value={goal} label="Hedef" />
        </View>
        <MacroBars eaten={totals} target={macroTargets(goal)} />
      </Card>

      <MealInput />

      <Card>
        {MEALS.map((m, i) => {
          const mealLogs = logs.filter((l) => mealOf(l) === m.key);
          const eaten = sumTotals(mealLogs).calories;
          const target = Math.round(goal * m.share);
          const expanded = open === m.key;
          return (
            <View key={m.key} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 }}>
                <Pressable
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 14 }}
                  onPress={() => setOpen(expanded ? null : m.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.label}: ${eaten} / ${target} kcal. Kayıtları ${expanded ? "gizle" : "göster"}`}
                >
                  <MealRing icon={m.icon} value={eaten} max={target} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T bold size={18}>{m.label}</T>
                    <T muted size={14}>{`${eaten} / ${target} kcal`}</T>
                  </View>
                  {mealLogs.length > 0 && (
                    <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={c.muted} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => router.push({ pathname: "/add", params: { meal: m.key } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.label} ekle`}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    backgroundColor: c.primary,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <Ionicons name="add" size={26} color={c.onPrimary} />
                </Pressable>
              </View>
              {expanded && mealLogs.length > 0 && (
                <View style={{ paddingLeft: 8, paddingBottom: 8 }}>
                  <LogList logs={mealLogs} onDelete={remove} />
                </View>
              )}
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

function Side({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <T bold size={20}>{value.toLocaleString("tr-TR")}</T>
      <T muted size={14}>{label}</T>
    </View>
  );
}
