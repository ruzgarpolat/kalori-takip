// Günlük kalori ihtiyacı: Mifflin-St Jeor bazal metabolizma × hareket katsayısı

export const ACTIVITY = {
  hareketsiz: { label: "Hareketsiz (masa başı, spor yok)", factor: 1.2 },
  az: { label: "Az hareketli (haftada 1-3 gün spor)", factor: 1.375 },
  orta: { label: "Orta (haftada 3-5 gün spor)", factor: 1.55 },
  cok: { label: "Çok hareketli (haftada 6-7 gün spor)", factor: 1.725 },
  asiri: { label: "Çok yoğun (ağır iş veya günde 2 antrenman)", factor: 1.9 },
} as const;

export const GOALS = {
  ver: { label: "Kilo vermek", delta: -500 },
  koru: { label: "Kilomu korumak", delta: 0 },
  al: { label: "Kilo almak", delta: 300 },
} as const;

export type Profile = {
  sex: "erkek" | "kadin";
  age: number; // yıl
  height: number; // cm
  weight: number; // kg
  activity: keyof typeof ACTIVITY;
  goal: keyof typeof GOALS;
};

/** Form değerleri mantıklı aralıkta mı? Hata mesajı ya da null döner. */
export function validateProfile(p: Pick<Profile, "age" | "height" | "weight">): string | null {
  if (!(p.age >= 13 && p.age <= 100)) return "Yaş 13 ile 100 arasında olmalı.";
  if (!(p.height >= 120 && p.height <= 230)) return "Boy 120 ile 230 cm arasında olmalı.";
  if (!(p.weight >= 30 && p.weight <= 300)) return "Kilo 30 ile 300 kg arasında olmalı.";
  return null;
}

/** Bazal metabolizma hızı (kcal/gün) */
export function bmr(p: Profile): number {
  return Math.round(10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "erkek" ? 5 : -161));
}

/** Hareket dahil günlük ihtiyaç (kcal/gün) */
export function dailyNeed(p: Profile): number {
  return Math.round(bmr(p) * ACTIVITY[p.activity].factor);
}

/** Hedefe göre günlük kalori; kilo verirken bile bazal metabolizmanın altına inmez */
export function goalCalories(p: Profile): number {
  return Math.max(dailyNeed(p) + GOALS[p.goal].delta, bmr(p));
}

/**
 * Saatin ölçtüğü güne göre hedef: bazal + %10 sindirim + bugün yakılan aktif kalori.
 * Hareket katsayısı yerine geçer; gün içinde hareket ettikçe artar.
 */
export function liveGoal(p: Profile, activeKcal: number): number {
  const base = bmr(p);
  return Math.max(Math.round(base * 1.1 + activeKcal) + GOALS[p.goal].delta, base);
}

/** Hedef kaloriden makro hedefleri (g): %50 karbonhidrat, %20 protein, %30 yağ */
export function macroTargets(goal: number) {
  return {
    carbs_g: Math.round((goal * 0.5) / 4),
    protein_g: Math.round((goal * 0.2) / 4),
    fat_g: Math.round((goal * 0.3) / 9),
  };
}
