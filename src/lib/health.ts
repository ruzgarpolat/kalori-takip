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

const PERMS = [
  { accessType: "read", recordType: "Steps" },
  { accessType: "read", recordType: "ActiveCaloriesBurned" },
  { accessType: "read", recordType: "ExerciseSession" },
  { accessType: "read", recordType: "SleepSession" },
  { accessType: "read", recordType: "Weight" },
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
