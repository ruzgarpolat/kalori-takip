// Web'de Health Connect yok; kütüphane web'de yüklenirken çöktüğü için yerine bu dosya kullanılır
import type { Workout } from "./training";
import type { HealthDay, HealthStatus } from "./health";

export type { HealthDay, HealthStatus };
export const healthStatus = async (): Promise<HealthStatus> => "unsupported";
export const connectHealth = async () => false;
export const openHealthConnectSettings = () => {};
export const healthToday = async (): Promise<HealthDay> => ({ steps: 0, activeKcal: 0, exerciseMin: 0, sleepMin: 0, weightKg: null });
export const missingPermissions = async () => false;
export const workouts = async (): Promise<Workout[]> => [];
