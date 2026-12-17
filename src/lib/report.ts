// Haftalık rapor hesapları (saf, test edilir)
import type { FoodLog } from "./store";
import { weekStart } from "./training.ts"; // .ts: node testleri de çalıştırabilsin

const DAY = 86400_000;

/** offset 0: bu hafta, -1: geçen hafta (pazartesi–pazartesi) */
export function weekBounds(offset: number, now: Date) {
  const start = new Date(+weekStart(now) + offset * 7 * DAY);
  return { start, end: new Date(+start + 7 * DAY) };
}

export function nutritionWeek(logs: FoodLog[], goal: number) {
  const byDay = new Map<string, { kcal: number; protein: number }>();
  for (const l of logs) {
    const k = new Date(l.eaten_at).toDateString();
    const d = byDay.get(k) ?? { kcal: 0, protein: 0 };
    d.kcal += Number(l.calories);
    d.protein += Number(l.protein_g);
    byDay.set(k, d);
  }
  const days = [...byDay.values()];
  const n = days.length;
  const avg = (f: (d: { kcal: number; protein: number }) => number) => (n ? Math.round(days.reduce((a, d) => a + f(d), 0) / n) : 0);
  return {
    daysLogged: n,
    avgKcal: avg((d) => d.kcal),
    avgProtein: avg((d) => d.protein),
    daysOver: days.filter((d) => d.kcal > goal).length,
  };
}

/**
 * Ortalama günlük enerji dengesi: yenen − (bazal × 1,1 + aktif).
 * Eksi ise açık. 7700 kcal ≈ 1 kg yağ.
 */
export function energyBalance(avgKcal: number, bmr: number, avgActive: number) {
  const perDay = Math.round(avgKcal - (bmr * 1.1 + avgActive));
  return { perDay, kgPerWeek: Math.round(((perDay * 7) / 7700) * 10) / 10 };
}

export const fmtRange = (start: Date, end: Date) => {
  const last = new Date(+end - DAY);
  const sameMonth = start.getMonth() === last.getMonth();
  const a = start.toLocaleDateString("tr-TR", sameMonth ? { day: "numeric" } : { day: "numeric", month: "long" });
  return `${a} – ${last.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}`;
};
