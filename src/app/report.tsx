import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { T, s, useColors } from "../components/ui";
import { bmr, macroTargets } from "../lib/energy";
import { type HealthWeek, healthRange, healthStatus, workouts } from "../lib/health";
import { energyBalance, fmtRange, nutritionWeek, weekBounds } from "../lib/report";
import { getGoal, getProfile, logsBetween } from "../lib/store";
import { fmtDuration, type Workout, zoneShare } from "../lib/training";

type Data = {
  food: ReturnType<typeof nutritionWeek>;
  goal: number;
  proteinTarget: number;
  health: HealthWeek | null;
  ws: Workout[];
  prevMinutes: number;
  bmr: number | null;
};

/** Bir haftanın özeti: beslenme, enerji dengesi, kilo, antrenman, uyku */
export default function Report() {
  const c = useColors();
  const [offset, setOffset] = useState(-1); // varsayılan: geçen hafta
  const [data, setData] = useState<Data | null>(null);
  const { start, end } = weekBounds(offset, new Date());

  const load = useCallback(async () => {
    setData(null);
    const [logs, goal, profile, st] = await Promise.all([logsBetween(start, end), getGoal(), getProfile(), healthStatus()]);
    const ok = st === "ok";
    const [health, all] = ok ? await Promise.all([healthRange(start, end), workouts().catch(() => [])]) : [null, []];
    const inWeek = (w: Workout, a: Date, b: Date) => +new Date(w.start) >= +a && +new Date(w.start) < +b;
    const prev = weekBounds(offset - 1, new Date());
    setData({
      food: nutritionWeek(logs, goal),
      goal,
      proteinTarget: macroTargets(goal).protein_g,
      health,
      ws: all.filter((w) => inWeek(w, start, end)),
      prevMinutes: all.filter((w) => inWeek(w, prev.start, prev.end)).reduce((a, w) => a + w.minutes, 0),
      bmr: profile ? bmr(profile) : null,
    });
  }, [offset]); // start/end offset'ten türüyor

  useEffect(() => {
    load();
  }, [load]);

  const days = offset === 0 ? Math.max(1, Math.ceil((Date.now() - +start) / 86400_000)) : 7;

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable onPress={() => setOffset((o) => o - 1)} accessibilityRole="button" accessibilityLabel="Önceki hafta" hitSlop={12}>
          <Ionicons name="chevron-back" size={22} color={c.text} />
        </Pressable>
        <View style={{ alignItems: "center" }}>
          <T bold size={17}>{fmtRange(start, end)}</T>
          <T muted size={12}>{offset === 0 ? "Bu hafta" : offset === -1 ? "Geçen hafta" : `${-offset} hafta önce`}</T>
        </View>
        <Pressable
          onPress={() => setOffset((o) => Math.min(0, o + 1))}
          disabled={offset === 0}
          accessibilityRole="button"
          accessibilityLabel="Sonraki hafta"
          hitSlop={12}
          style={{ opacity: offset === 0 ? 0.3 : 1 }}
        >
          <Ionicons name="chevron-forward" size={22} color={c.text} />
        </Pressable>
      </View>

      {!data ? (
        <ActivityIndicator color={c.muted} />
      ) : (
        <ReportBody d={data} days={days} />
      )}
    </ScrollView>
  );
}

function ReportBody({ d, days }: { d: Data; days: number }) {
  const c = useColors();
  const { food, health } = d;
  const avgActive = health ? Math.round(health.activeKcal / days) : 0;
  const balance = d.bmr && food.daysLogged ? energyBalance(food.avgKcal, d.bmr, avgActive) : null;
  const w = health?.weights ?? [];
  const weightChange = w.length >= 2 ? Math.round((w[w.length - 1] - w[0]) * 10) / 10 : null;
  const minutes = d.ws.reduce((a, x) => a + x.minutes, 0);
  const zs = zoneShare(d.ws, -Infinity, Infinity);
  const runKm = Math.round(d.ws.filter((x) => x.sport === "run").reduce((a, x) => a + (x.km ?? 0), 0) * 10) / 10;
  const diff = Math.round(minutes - d.prevMinutes);
  const tr = (n: number) => n.toLocaleString("tr-TR");

  // Öne çıkanlar: en çok işe yarayacak 3 cümle
  const notes: string[] = [];
  if (food.daysLogged < days) notes.push(`Kayıt girilen gün: ${food.daysLogged} / ${days}. Eksik günler ortalamayı yanıltabilir.`);
  if (balance) {
    notes.push(
      balance.perDay < 0
        ? `Günde ortalama ${tr(-balance.perDay)} kcal açıktaydın, haftalık yaklaşık ${tr(-balance.kgPerWeek)} kg yağ kaybına denk.`
        : `Günde ortalama ${tr(balance.perDay)} kcal fazladaydın, haftalık yaklaşık ${tr(balance.kgPerWeek)} kg alıma denk.`,
    );
  }
  if (food.daysLogged && food.avgProtein < d.proteinTarget * 0.8) notes.push(`Protein hedefinin altındasın (${food.avgProtein} / ${d.proteinTarget} g). Her öğüne bir protein kaynağı ekle.`);
  if (health && health.nights && health.sleepMin / health.nights < 7 * 60) notes.push(`Gece ortalama ${fmtDuration(health.sleepMin / health.nights)} uyudun. 7 saatin altı toparlanmayı yavaşlatır.`);

  return (
    <>
      {notes.length > 0 && (
        <View style={{ gap: 8 }}>
          {notes.slice(0, 3).map((n, i) => (
            <T key={n} size={15} color={i === 0 ? c.text : c.secondary}>{n}</T>
          ))}
        </View>
      )}

      <Section title="Beslenme">
        <Line label="Günlük ortalama" value={food.daysLogged ? `${tr(food.avgKcal)} kcal` : "–"} />
        <Line label="Hedef" value={`${tr(d.goal)} kcal`} />
        <Line label="Hedefi aşan gün" value={`${food.daysOver} / ${food.daysLogged}`} />
        <Line label="Ortalama protein" value={food.daysLogged ? `${food.avgProtein} / ${d.proteinTarget} g` : "–"} />
      </Section>

      {health && (
        <Section title="Vücut ve hareket">
          <Line label="Kilo" value={w.length ? `${tr(Math.round(w[w.length - 1] * 10) / 10)} kg` : "Ölçüm yok"} />
          {weightChange != null && <Line label="Hafta içinde değişim" value={`${weightChange > 0 ? "+" : ""}${tr(weightChange)} kg`} />}
          <Line label="Günlük ortalama adım" value={tr(Math.round(health.steps / days))} />
          <Line label="Günlük hareketle yakılan" value={`${tr(avgActive)} kcal`} />
          <Line label="Gece ortalama uyku" value={health.nights ? fmtDuration(health.sleepMin / health.nights) : "–"} />
        </Section>
      )}

      {health && (
        <Section title="Antrenman">
          <Line label="Toplam süre" value={fmtDuration(minutes)} />
          <Line label="Önceki haftaya göre" value={`${diff >= 0 ? "+" : "−"}${fmtDuration(Math.abs(diff))}`} />
          <Line label="Antrenman sayısı" value={String(d.ws.length)} />
          {runKm > 0 && <Line label="Koşu" value={`${tr(runKm)} km`} />}
          {zs && <Line label="Koşuda zone 1–2" value={`%${Math.round(zs.easy * 100)}`} />}
        </Section>
      )}

      {!health && <T muted size={13}>Samsung Health bağlanınca kilo, adım, uyku ve antrenmanlar da rapora eklenir.</T>}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <T muted size={13}>{title}</T>
      {children}
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderColor: c.border }}>
      <T color={c.secondary}>{label}</T>
      <T>{value}</T>
    </View>
  );
}
