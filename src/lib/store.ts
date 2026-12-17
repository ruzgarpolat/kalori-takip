// Tüm veriler sadece telefonda (AsyncStorage) tutulur.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { goalCalories, type Profile } from "./energy";
import { type Meal, mealAt } from "./meal";

export { isMeal, type Meal, MEALS, mealAt } from "./meal";

export const mealOf = (log: FoodLog): Meal => log.meal ?? mealAt(new Date(log.eaten_at));

export type FoodLog = {
  meal?: Meal; // ilk sürümdeki kayıtlarda yok
  id: string;
  eaten_at: string; // ISO tarih
  name: string;
  portion_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

const LOGS_KEY = "food_logs";
const GOAL_KEY = "daily_calorie_goal";
export const DEFAULT_GOAL = 2000;

// shortcut: tüm kayıtlar tek anahtarda; kişisel kullanımda yıllarca yeter, çok büyürse güne göre böl.
async function readAll(): Promise<FoodLog[]> {
  const raw = await AsyncStorage.getItem(LOGS_KEY);
  return raw ? JSON.parse(raw) : [];
}

const writeAll = (logs: FoodLog[]) => AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs));

/** Telefonun yerel saatine göre o günün kayıtları */
export async function logsForDay(day: Date): Promise<FoodLog[]> {
  const key = day.toDateString();
  return (await readAll())
    .filter((l) => new Date(l.eaten_at).toDateString() === key)
    .sort((a, b) => a.eaten_at.localeCompare(b.eaten_at));
}

/** [start, end) aralığındaki kayıtlar */
export async function logsBetween(start: Date, end: Date): Promise<FoodLog[]> {
  return (await readAll()).filter((l) => {
    const t = +new Date(l.eaten_at);
    return t >= +start && t < +end;
  });
}

export async function addLogs(items: Omit<FoodLog, "id" | "eaten_at" | "meal">[], meal: Meal) {
  const now = new Date().toISOString();
  const added = items.map((item, i) => ({ ...item, meal, id: `${Date.now()}-${i}`, eaten_at: now }));
  await writeAll([...(await readAll()), ...added]);
}

export async function deleteLog(id: string) {
  await writeAll((await readAll()).filter((l) => l.id !== id));
}

export async function getGoal(): Promise<number> {
  return Number(await AsyncStorage.getItem(GOAL_KEY)) || DEFAULT_GOAL;
}

export const setGoal = (goal: number) => AsyncStorage.setItem(GOAL_KEY, String(goal));

const PROFILE_KEY = "profile";

export async function getProfile(): Promise<Profile | null> {
  const raw = await AsyncStorage.getItem(PROFILE_KEY);
  return raw ? JSON.parse(raw) : null;
}

/** Profili kaydeder ve günlük hedefi ondan hesaplar */
export async function saveProfile(p: Profile) {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  await setGoal(goalCalories(p));
}

const AI_KEY = "gemini_api_key";
export const getApiKey = async () => (await AsyncStorage.getItem(AI_KEY)) ?? "";
export const setApiKey = (key: string) => (key ? AsyncStorage.setItem(AI_KEY, key) : AsyncStorage.removeItem(AI_KEY));
