// Antrenman geçmişinden türler, haftalık hacim ve koç notları (saf hesap, test edilir)

export type Sport = "run" | "bike" | "strength" | "other";

export const SPORTS: Record<Sport, { label: string; color: string }> = {
  run: { label: "Koşu", color: "#FF7A45" },
  bike: { label: "Bisiklet", color: "#5A8DEE" },
  strength: { label: "Güç", color: "#A1A1A6" },
  other: { label: "Diğer", color: "#5E5E63" },
};

export type Workout = {
  id: string;
  sport: Sport;
  title: string; // "Koşu", "Yürüyüş", Samsung'daki başlık…
  start: string; // ISO
  minutes: number;
  km: number | null;
  kcal: number | null;
  avgHr: number | null;
};

// Health Connect ExerciseType kodları
const TYPES: Record<number, [Sport, string]> = {
  56: ["run", "Koşu"],
  57: ["run", "Koşu bandı"],
  8: ["bike", "Bisiklet"],
  9: ["bike", "Sabit bisiklet"],
  70: ["strength", "Güç antrenmanı"],
  81: ["strength", "Ağırlık"],
  13: ["strength", "Vücut ağırlığı"],
  36: ["strength", "HIIT"],
  79: ["other", "Yürüyüş"],
  37: ["other", "Doğa yürüyüşü"],
  74: ["other", "Yüzme"],
  73: ["other", "Açık su yüzme"],
  83: ["other", "Yoga"],
  48: ["other", "Pilates"],
  25: ["other", "Eliptik"],
  54: ["other", "Kürek"],
};

export function sportOf(exerciseType: number): [Sport, string] {
  return TYPES[exerciseType] ?? ["other", "Antrenman"];
}

const DAY = 86400_000;

/**
 * Aynı antrenman iki uygulamadan gelebilir (saat → Samsung Health, bir de Strava).
 * Süresinin yarısından fazlası çakışan kayıtlardan daha çok veri taşıyanı kalır.
 */
export function dedupe(ws: Workout[]): Workout[] {
  const score = (w: Workout) => (w.km ? 2 : 0) + (w.avgHr ? 2 : 0) + (w.kcal ? 1 : 0) + w.minutes / 1e4;
  const span = (w: Workout) => [+new Date(w.start), +new Date(w.start) + w.minutes * 60_000];
  const kept: Workout[] = [];
  for (const w of [...ws].sort((a, b) => score(b) - score(a))) {
    const [s1, e1] = span(w);
    const dup = kept.some((k) => {
      const [s2, e2] = span(k);
      const overlap = Math.min(e1, e2) - Math.max(s1, s2);
      return overlap > 0.5 * Math.min(e1 - s1, e2 - s2);
    });
    if (!dup) kept.push(w);
  }
  return kept.sort((a, b) => +new Date(b.start) - +new Date(a.start));
}

/** Pazartesi 00:00 */
export function weekStart(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return new Date(x.getTime() - ((x.getDay() + 6) % 7) * DAY);
}

/** Son n hafta, eskiden yeniye: her hafta türlere göre dakika */
export function weeklyMinutes(ws: Workout[], now: Date, n = 8) {
  const thisWeek = weekStart(now).getTime();
  const weeks = Array.from({ length: n }, (_, i) => ({
    start: new Date(thisWeek - (n - 1 - i) * 7 * DAY),
    run: 0,
    bike: 0,
    strength: 0,
    other: 0,
    total: 0,
  }));
  for (const w of ws) {
    const i = n - 1 - Math.floor((thisWeek - weekStart(new Date(w.start)).getTime()) / (7 * DAY));
    if (i < 0 || i >= n) continue;
    weeks[i][w.sport] += w.minutes;
    weeks[i].total += w.minutes;
  }
  return weeks;
}

const runKm = (ws: Workout[], from: number, to: number) =>
  ws.filter((w) => w.sport === "run" && +new Date(w.start) >= from && +new Date(w.start) < to).reduce((a, w) => a + (w.km ?? 0), 0);

/** Geçmişe bakan basit kurallar; en önemli 3 not */
export function coachNotes(ws: Workout[], now: Date): string[] {
  const notes: string[] = [];
  if (ws.length === 0) return ["Saatinle bir antrenman kaydettiğinde burada geçmişine göre öneriler göreceksin."];
  const week = weekStart(now).getTime();
  const km = [3, 2, 1, 0].map((k) => runKm(ws, week - k * 7 * DAY, week - (k - 1) * 7 * DAY)); // son 3 tam hafta + bu hafta
  const [a, b, c] = km;
  const r = (x: number) => Math.round(x);

  // Koşu hacmi 3 hafta üst üste arttıysa toparlanma; tek haftada %30+ sıçrama sakatlık riski
  if (a > 0 && b > a && c > b) notes.push(`Koşu hacmin 3 haftadır artıyor (${r(a)} → ${r(b)} → ${r(c)} km). Bu hafta yaklaşık ${r(c * 0.8)} km'de kalıp toparlan.`);
  else if (b > 5 && c > b * 1.3) notes.push(`Geçen hafta koşu hacmin %${r((c / b - 1) * 100)} arttı. Haftalık artışı %10 civarında tutmak sakatlık riskini düşürür.`);

  const lastStrength = ws.filter((w) => w.sport === "strength").map((w) => +new Date(w.start)).sort((x, y) => y - x)[0];
  const daysSince = lastStrength ? Math.floor((+now - lastStrength) / DAY) : null;
  if (daysSince === null) notes.push("Son 8 haftada güç antrenmanı yok. Haftada 1–2 kez kuvvet çalışması koşu ve bisiklet performansını destekler.");
  else if (daysSince >= 7) notes.push(`Son güç antrenmanın ${daysSince} gün önce. Bu hafta bir tane ekle.`);

  const recent = ws.filter((w) => +new Date(w.start) > +now - 3 * DAY);
  const hard = recent.filter((w) => w.minutes >= 60 || (w.avgHr ?? 0) >= 160).length;
  if (hard >= 3) notes.push("Son 3 günde 3 zorlu antrenman yaptın. Bugün dinlenme ya da hafif bir yürüyüş iyi gelir.");

  const lastAny = Math.max(...ws.map((w) => +new Date(w.start)));
  const idle = Math.floor((+now - lastAny) / DAY);
  if (idle >= 5) notes.push(`${idle} gündür antrenman kaydı yok. Kısa, hafif bir antrenmanla ritmi geri kazan.`);

  if (notes.length === 0) notes.push("Dengeli gidiyorsun. Bu haftayı aynı tempoda tamamla.");
  return notes.slice(0, 3);
}

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} s ${m} dk` : `${m} dk`;
}
