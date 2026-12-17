import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import { MealInput } from "../../components/MealInput";
import { Button, Card, HeaderIcon, LogList, MacroBars, T, s, useColors } from "../../components/ui";
import { goalCalories, liveGoal, macroTargets } from "../../lib/energy";
import { connectHealth, type HealthDay, type HealthStatus, healthStatus, healthToday, openHealthConnectSettings } from "../../lib/health";
import { sumTotals } from "../../lib/nutrition";
import { deleteLog, type FoodLog, getGoal, getProfile, type Meal, mealOf, MEALS, logsForDay } from "../../lib/store";

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [goal, setGoal] = useState(2000);
  const [hasProfile, setHasProfile] = useState(true);
  const [open, setOpen] = useState<Meal | null>(null); // kayıtları açık olan öğün
  const [health, setHealth] = useState<HealthStatus>("unsupported");
  const [day, setDay] = useState<HealthDay | null>(null);
  const [live, setLive] = useState(false); // hedef bugünkü harekete göre mi

  const loadHealth = useCallback(async () => {
    const st = await healthStatus();
    setHealth(st);
    if (st !== "ok") return;
    const d = await healthToday();
    setDay(d);
    const [p, saved] = await Promise.all([getProfile(), getGoal()]);
    // Elle girilmiş hedefe dokunma; profilden hesaplanmışsa harekete göre yenile
    if (p && saved === goalCalories(p)) {
      setGoal(liveGoal({ ...p, weight: d.weightKg ?? p.weight }, d.activeKcal));
      setLive(true);
    }
  }, []);

  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    logsForDay(new Date()).then(setLogs);
    getProfile().then((p) => setHasProfile(!!p));
    setLive(false);
    setGoal(await getGoal());
    await loadHealth();
  }, [loadHealth]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Samsung Health'e bakıp geri dönünce de yenilensin
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => st === "active" && load());
    return () => sub.remove();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load().finally(() => setRefreshing(false));
  };

  const remove = async (id: string) => {
    await deleteLog(id);
    setLogs((l) => l.filter((x) => x.id !== id));
  };

  const totals = sumTotals(logs);
  const now = new Date();
  const date = `${now.toLocaleDateString("tr-TR", { weekday: "long" })}, ${now.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}`;

  return (
    <ScrollView
      contentContainerStyle={[s.screen, { paddingTop: insets.top + 16 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.muted} colors={[c.accent]} progressBackgroundColor={c.card} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
        <View style={{ flex: 1 }}>
          <T muted size={13}>{date}</T>
          <T bold size={28}>Bugün</T>
        </View>
        <HeaderIcon icon="document-text-outline" label="Haftalık rapor" onPress={() => router.push("/report")} />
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

      <View style={{ flexDirection: "row", alignItems: "center", gap: 24 }}>
        <Remaining eaten={totals.calories} goal={goal} />
        <View style={{ flex: 1, gap: 12 }}>
          <Stat label="Yenen" value={totals.calories.toLocaleString("tr-TR")} />
          {day && <Stat label="Hareketle yakılan" value={`+ ${day.activeKcal.toLocaleString("tr-TR")}`} />}
          <Stat label={live ? "Bugünkü hedef" : "Hedef"} value={goal.toLocaleString("tr-TR")} />
        </View>
      </View>

      <MacroBars eaten={totals} target={macroTargets(goal)} />

      {health === "disconnected" && (
        <Card>
          <T bold size={17}>Samsung Health'i bağla</T>
          <T muted>Adım, yakılan kalori, antrenman, uyku ve kilon otomatik gelsin.</T>
          <Button
            title="Bağlan"
            onPress={async () => {
              if (await connectHealth()) loadHealth();
            }}
          />
        </Card>
      )}

      {health === "ok" && day && <Activity day={day} live={live} />}

      <View>
        {MEALS.map((m, i) => {
          const mealLogs = logs.filter((l) => mealOf(l) === m.key);
          const eaten = sumTotals(mealLogs).calories;
          const expanded = open === m.key;
          const names = mealLogs.map((l) => l.name).join(", ");
          return (
            <View key={m.key} style={i > 0 && { borderTopWidth: 1, borderColor: c.border }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
                <Pressable
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}
                  onPress={() => mealLogs.length && setOpen(expanded ? null : m.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.label}: ${eaten} kcal. ${mealLogs.length ? `Kayıtları ${expanded ? "gizle" : "göster"}` : "Kayıt yok"}`}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <T size={16}>{m.label}</T>
                    <T muted size={13}>{names || "Henüz kayıt yok"}</T>
                  </View>
                  <T color={eaten ? c.secondary : c.muted}>{eaten.toLocaleString("tr-TR")}</T>
                </Pressable>
                <Pressable
                  onPress={() => router.push({ pathname: "/add", params: { meal: m.key } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.label} ekle`}
                  hitSlop={10}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Ionicons name="add" size={22} color={c.muted} />
                </Pressable>
              </View>
              {expanded && mealLogs.length > 0 && (
                <View style={{ paddingBottom: 8 }}>
                  <LogList logs={mealLogs} onDelete={remove} />
                </View>
              )}
            </View>
          );
        })}
      </View>

      <MealInput />
    </ScrollView>
  );
}

/** Tek vurgu: kalan kalori halkası; hedef aşılınca kırmızı */
function Remaining({ eaten, goal }: { eaten: number; goal: number }) {
  const c = useColors();
  const size = 136;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = goal > 0 ? Math.min(eaten / goal, 1) : 0;
  const over = eaten > goal;
  return (
    <View
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: goal, now: eaten }}
    >
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.soft} strokeWidth={stroke} fill="none" />
        {p > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={over ? c.danger : c.accent}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${len * p} ${len}`}
          />
        )}
      </Svg>
      <T bold size={28} color={over ? c.danger : c.text}>{Math.abs(goal - eaten).toLocaleString("tr-TR")}</T>
      <T muted size={12}>{over ? "kcal fazla" : "kcal kaldı"}</T>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <T muted size={12}>{label}</T>
      <T size={17}>{value}</T>
    </View>
  );
}

function Activity({ day, live }: { day: HealthDay; live: boolean }) {
  const c = useColors();
  const empty = !day.steps && !day.activeKcal && !day.exerciseMin && !day.sleepMin;
  const sleep = day.sleepMin ? `${Math.floor(day.sleepMin / 60)} s ${day.sleepMin % 60} dk` : "–";
  const items: [string, string][] = [
    ["Adım", day.steps.toLocaleString("tr-TR")],
    ["Antrenman", `${day.exerciseMin} dk`],
    ["Uyku", sleep],
    ...(day.weightKg != null ? ([["Kilo", `${day.weightKg.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} kg`]] as [string, string][]) : []),
  ];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.border, paddingVertical: 12 }}>
        {items.map(([label, value]) => (
          <View key={label} style={{ flex: 1, gap: 2 }}>
            <T muted size={12}>{label}</T>
            <T size={15}>{value}</T>
          </View>
        ))}
      </View>
      {live && <T muted size={12}>Hedefin bugünkü hareketine göre hesaplanıyor, hareket ettikçe artar</T>}
      {empty && (
        <Pressable onPress={openHealthConnectSettings} accessibilityRole="button">
          <T muted size={12}>Veri gelmiyorsa Samsung Health › Ayarlar › Health Connect'ten paylaşımı aç. Ayarlar için dokun</T>
        </Pressable>
      )}
    </View>
  );
}
