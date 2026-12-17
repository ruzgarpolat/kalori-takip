import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Rect } from "react-native-svg";
import { Button, Card, T, s, useColors } from "../../components/ui";
import { connectHealth, healthStatus, missingPermissions, workouts } from "../../lib/health";
import { coachNotes, fmtDuration, type Sport, SPORTS, weeklyMinutes, type Workout } from "../../lib/training";

type Filter = Sport | "all";

export default function Training() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<"loading" | "unsupported" | "connect" | "ok">("loading");
  const [list, setList] = useState<Workout[]>([]);
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async () => {
    const st = await healthStatus();
    if (st === "unsupported" || st === "unavailable") return setState("unsupported");
    if (st === "disconnected" || (await missingPermissions())) return setState("connect");
    setList(await workouts());
    setState("ok");
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => setState("unsupported"));
    }, [load]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => st === "active" && load().catch(() => {}));
    return () => sub.remove();
  }, [load]);

  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await load()
      .catch(() => {})
      .finally(() => setRefreshing(false));
  };

  const now = new Date();
  const weeks = weeklyMinutes(list, now);
  const thisWeek = weeks[weeks.length - 1].total;
  const lastWeek = weeks[weeks.length - 2].total;
  const diff = Math.round(thisWeek - lastWeek);
  const shown = filter === "all" ? list : list.filter((w) => w.sport === filter);

  return (
    <ScrollView
      contentContainerStyle={[s.screen, { paddingTop: insets.top + 16 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.muted} colors={[c.accent]} progressBackgroundColor={c.card} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          <T muted size={13}>Son 8 hafta</T>
          <T bold size={28}>Antrenman</T>
        </View>
        <Pressable onPress={() => router.push("/report")} accessibilityRole="button" accessibilityLabel="Haftalık rapor" hitSlop={10}>
          <Ionicons name="document-text-outline" size={24} color={c.text} />
        </Pressable>
      </View>

      {state === "loading" && <ActivityIndicator color={c.muted} />}

      {state === "unsupported" && (
        <T muted>Antrenmanlar Samsung Health'ten Health Connect ile okunur. Bu cihazda Health Connect kullanılamıyor.</T>
      )}

      {state === "connect" && (
        <Card>
          <T bold size={17}>Antrenmanlarını getir</T>
          <T muted>Koşu, bisiklet ve güç antrenmanların için mesafe ve nabız izni de gerekiyor.</T>
          <Button
            title="İzin ver"
            onPress={async () => {
              if (await connectHealth()) load();
            }}
          />
        </Card>
      )}

      {state === "ok" && (
        <>
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <T size={24}>{fmtDuration(thisWeek)}</T>
              <T muted size={13}>
                {`bu hafta · geçen haftadan ${fmtDuration(Math.abs(diff))} ${diff >= 0 ? "fazla" : "az"}`}
              </T>
            </View>
            <WeekChart weeks={weeks} />
            <View style={{ flexDirection: "row", gap: 16 }}>
              {(["run", "bike", "strength", "other"] as Sport[]).map((k) => (
                <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: SPORTS[k].color }} />
                  <T muted size={12}>{SPORTS[k].label}</T>
                </View>
              ))}
            </View>
          </View>

          <Card>
            <T muted size={13}>Koç notu</T>
            {coachNotes(list, now).map((n, i) => (
              <T key={n} size={15} color={i === 0 ? c.text : c.secondary}>{n}</T>
            ))}
          </Card>

          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["all", "run", "bike", "strength"] as Filter[]).map((k) => {
                const on = filter === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setFilter(k)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={{ backgroundColor: on ? c.primary : c.soft, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}
                  >
                    <T size={13} color={on ? c.onPrimary : c.secondary}>{k === "all" ? "Tümü" : SPORTS[k].label}</T>
                  </Pressable>
                );
              })}
            </View>
            {shown.length === 0 && <T muted>Bu türde antrenman yok</T>}
            {shown.map((w, i) => (
              <Row key={w.id} w={w} first={i === 0} />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

/** Haftalık dakika, türlere göre üst üste; bu hafta tam renk, geçmiş haftalar soluk */
function WeekChart({ weeks }: { weeks: ReturnType<typeof weeklyMinutes> }) {
  const c = useColors();
  const h = 120;
  const max = Math.max(60, ...weeks.map((w) => w.total));
  const bw = 100 / weeks.length;
  return (
    <View>
      <Svg width="100%" height={h} viewBox={`0 0 100 ${h}`} preserveAspectRatio="none">
        {weeks.map((w, i) => {
          let y = h;
          return (["run", "bike", "strength", "other"] as Sport[]).map((k) => {
            const hh = (w[k] / max) * (h - 4);
            if (!hh) return null;
            y -= hh;
            return (
              <Rect
                key={`${i}${k}`}
                x={i * bw + bw * 0.18}
                y={y}
                width={bw * 0.64}
                height={hh}
                fill={SPORTS[k].color}
                opacity={i === weeks.length - 1 ? 1 : 0.55}
              />
            );
          });
        })}
      </Svg>
      <View style={{ flexDirection: "row", marginTop: 4 }}>
        {weeks.map((w, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center" }}>
            <T size={11} color={i === weeks.length - 1 ? c.text : c.muted}>
              {i === weeks.length - 1 ? "Bu h." : w.start.toLocaleDateString("tr-TR", { day: "numeric", month: "short" }).replace(" ", "\n")}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

// Saatteki Zone Koçu ile aynı renkler: zone altı, 1..5
const ZONE_COLORS = ["#5E5E63", "#378ADD", "#1D9E75", "#EF9F27", "#D85A30", "#E24B4A"];

/** Koşu süresinin zone'lara dağılımı, ince yığılı çubuk */
function ZoneBar({ zones }: { zones: number[] }) {
  const total = zones.reduce((a, b) => a + b, 0);
  const top = zones.indexOf(Math.max(...zones));
  return (
    <View style={{ gap: 4, marginTop: 4 }}>
      <View style={{ flexDirection: "row", height: 4, borderRadius: 2, overflow: "hidden" }}>
        {zones.map((z, i) => (z > 0 ? <View key={i} style={{ flex: z, backgroundColor: ZONE_COLORS[i] }} /> : null))}
      </View>
      <T muted size={12}>{top === 0 ? "Çoğu zone altında" : `Çoğu zone ${top}'de · %${Math.round((zones[top] / total) * 100)}`}</T>
    </View>
  );
}

function Row({ w, first }: { w: Workout; first: boolean }) {
  const c = useColors();
  const d = new Date(w.start);
  const today = new Date().toDateString() === d.toDateString();
  const when = `${today ? "Bugün" : d.toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "short" })} ${d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;
  const main = w.km ? `${w.km.toLocaleString("tr-TR")} km` : fmtDuration(w.minutes);
  const sub = [w.km ? fmtDuration(w.minutes) : null, w.kcal ? `${w.kcal} kcal` : null].filter(Boolean).join(" · ");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderColor: c.border }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: SPORTS[w.sport].color }} />
      <View style={{ flex: 1, gap: 2 }}>
        <T size={16}>{w.title}</T>
        <T muted size={13}>{w.avgHr ? `${when} · ort. ${w.avgHr} bpm` : when}</T>
        {w.zones && <ZoneBar zones={w.zones} />}
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        <T size={15}>{main}</T>
        {!!sub && <T muted size={12}>{sub}</T>}
      </View>
    </View>
  );
}
