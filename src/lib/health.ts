// Samsung Health verileri telefondaki Health Connect üzerinden okunur (sadece Android)
import { Platform } from "react-native";
import {
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
} from "react-native-health-connect";
import { dedupe, parseZones, sportOf, type Workout } from "./training";

const PERMS = [
  { accessType: "read", recordType: "Steps" },
  { accessType: "read", recordType: "ActiveCaloriesBurned" },
  { accessType: "read", recordType: "ExerciseSession" },
  { accessType: "read", recordType: "SleepSession" },
  { accessType: "read", recordType: "Weight" },
  { accessType: "read", recordType: "Distance" },
  { accessType: "read", recordType: "HeartRate" },
] as const;

export type HealthStatus = "unsupported" | "unavailable" | "disconnected" | "ok";

export type HealthDay = {
  steps: number;
  activeKcal: number;
  exerciseMin: number;
  sleepMin: number; // dün akşam 18:00'den beri
  weightKg: number | null; // son 30 günün son ölçümü
};

export async function healthStatus(): Promise<HealthStatus> {
  if (Platform.OS !== "android") return "unsupported";
  try {
    if ((await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE) return "unavailable";
    await initialize();
    return (await getGrantedPermissions()).length > 0 ? "ok" : "disconnected";
  } catch {
    return "unavailable";
  }
}

/** İzin penceresini açar; en az bir izin verildiyse true */
export async function connectHealth(): Promise<boolean> {
  await initialize();
  const granted = await requestPermission([...PERMS]);
  return granted.length > 0;
}

export { openHealthConnectSettings };

const between = (start: Date, end: Date) => ({
  operator: "between" as const,
  startTime: start.toISOString(),
  endTime: end.toISOString(),
});

// İzni verilmemiş bir veri tüm kartı bozmasın
const safe = async <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

export async function healthToday(): Promise<HealthDay> {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lastEvening = new Date(today.getTime() - 6 * 3600_000);
  const monthAgo = new Date(today.getTime() - 30 * 86400_000);
  const day = { timeRangeFilter: between(today, now) };

  const [steps, kcal, exercise, sleep, weight] = await Promise.all([
    safe(aggregateRecord({ recordType: "Steps", ...day }).then((r) => r.COUNT_TOTAL), 0),
    safe(aggregateRecord({ recordType: "ActiveCaloriesBurned", ...day }).then((r) => r.ACTIVE_CALORIES_TOTAL.inKilocalories), 0),
    safe(aggregateRecord({ recordType: "ExerciseSession", ...day }).then((r) => r.EXERCISE_DURATION_TOTAL.inSeconds), 0),
    safe(
      aggregateRecord({ recordType: "SleepSession", timeRangeFilter: between(lastEvening, now) }).then((r) => r.SLEEP_DURATION_TOTAL),
      0,
    ),
    safe(
      readRecords("Weight", { timeRangeFilter: between(monthAgo, now), ascendingOrder: false, pageSize: 1 }).then(
        (r) => r.records[0]?.weight.inKilograms ?? null,
      ),
      null,
    ),
  ]);
  return {
    steps: Math.round(steps),
    activeKcal: Math.round(kcal),
    exerciseMin: Math.round(exercise / 60),
    sleepMin: Math.round(sleep / 60),
    weightKg: weight,
  };
}

/** Yeni eklenen izinler (mesafe, nabız) eksikse yeniden bağlanmak gerekir */
export async function missingPermissions(): Promise<boolean> {
  const granted = new Set((await getGrantedPermissions()).map((p) => p.recordType));
  return PERMS.some((p) => !granted.has(p.recordType));
}

/** Son 8 haftanın antrenmanları, yeniden eskiye; mesafe, kalori, nabız antrenman aralığından toplanır */
export async function workouts(): Promise<Workout[]> {
  const now = new Date();
  const from = new Date(now.getTime() - 8 * 7 * 86400_000);
  const { records } = await readRecords("ExerciseSession", { timeRangeFilter: between(from, now), ascendingOrder: false, pageSize: 200 });
  const list = await Promise.all(
    records.map(async (r) => {
      const range = { timeRangeFilter: between(new Date(r.startTime), new Date(r.endTime)) };
      const [km, kcal, hr] = await Promise.all([
        safe(aggregateRecord({ recordType: "Distance", ...range }).then((x) => x.DISTANCE.inKilometers), 0),
        safe(aggregateRecord({ recordType: "ActiveCaloriesBurned", ...range }).then((x) => x.ACTIVE_CALORIES_TOTAL.inKilocalories), 0),
        safe(aggregateRecord({ recordType: "HeartRate", ...range }).then((x) => x.BPM_AVG), 0),
      ]);
      const [sport, label] = sportOf(r.exerciseType);
      return {
        id: r.metadata?.id ?? r.startTime,
        sport,
        title: r.title || label,
        start: r.startTime,
        minutes: (+new Date(r.endTime) - +new Date(r.startTime)) / 60_000,
        km: km >= 0.1 ? Math.round(km * 10) / 10 : null,
        kcal: kcal > 0 ? Math.round(kcal) : null,
        avgHr: hr > 0 ? Math.round(hr) : null,
        zones: parseZones(r.notes),
      };
    }),
  );
  return dedupe(list);
}

export type HealthWeek = { steps: number; activeKcal: number; sleepMin: number; nights: number; weights: number[] };

/** Bir haftanın toplamları; uyku her gecenin 18:00–18:00 aralığına göre sayılır */
export async function healthRange(start: Date, end: Date): Promise<HealthWeek> {
  const range = { timeRangeFilter: between(start, end) };
  const shifted = { timeRangeFilter: between(new Date(+start - 6 * 3600_000), new Date(+end - 6 * 3600_000)) };
  const [steps, kcal, sleeps, weights] = await Promise.all([
    safe(aggregateRecord({ recordType: "Steps", ...range }).then((r) => r.COUNT_TOTAL), 0),
    safe(aggregateRecord({ recordType: "ActiveCaloriesBurned", ...range }).then((r) => r.ACTIVE_CALORIES_TOTAL.inKilocalories), 0),
    safe(readRecords("SleepSession", { ...shifted, pageSize: 100 }).then((r) => r.records), []),
    safe(readRecords("Weight", { ...range, ascendingOrder: true, pageSize: 100 }).then((r) => r.records.map((w) => w.weight.inKilograms)), []),
  ]);
  const nights = new Set(sleeps.map((x) => new Date(+new Date(x.endTime) - 12 * 3600_000).toDateString())).size;
  const sleepMs = sleeps.reduce((a, x) => a + (+new Date(x.endTime) - +new Date(x.startTime)), 0);
  return { steps: Math.round(steps), activeKcal: Math.round(kcal), sleepMin: Math.round(sleepMs / 60_000), nights, weights };
}
