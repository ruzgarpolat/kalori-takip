// Öğünler: saate göre varsayılan ve metinden ("ara öğün olarak", "akşam yemeğinde") tanıma.

export type Meal = "kahvalti" | "ogle" | "aksam" | "ara";

/** Öğünler: günlük hedefin payı ve simgesi */
export const MEALS: { key: Meal; label: string; share: number; icon: "cafe" | "restaurant" | "moon" | "nutrition" }[] = [
  { key: "kahvalti", label: "Kahvaltı", share: 0.25, icon: "cafe" },
  { key: "ogle", label: "Öğle yemeği", share: 0.35, icon: "restaurant" },
  { key: "aksam", label: "Akşam yemeği", share: 0.3, icon: "moon" },
  { key: "ara", label: "Ara öğün", share: 0.1, icon: "nutrition" },
];

export const isMeal = (v: unknown): v is Meal => MEALS.some((m) => m.key === v);

/** 06–12 kahvaltı, 12–16 öğle, 16'dan sonra (ve gece) akşam. Ara öğün sadece söylenince. */
export function mealAt(d: Date): Meal {
  const h = d.getHours();
  return h >= 6 && h < 12 ? "kahvalti" : h >= 12 && h < 16 ? "ogle" : "aksam";
}

// Türkçe harfleri ve eklerini esnek yakalar: "öğlen", "ogle yemeginde", "kahvaltıda", "ara öğün olarak"
const PATTERNS: [Meal, RegExp][] = [
  ["ara", /ara\s*[öo][ğg][üu]n(?:[üu]m|de|e|l[üu]k)?|at[ıi][şs]t[ıi]rma(?:l[ıi]k)?/],
  ["kahvalti", /(?:sabah\s+)?kahvalt[ıi](?:da|ya|m|mda|l[ıi]k)?|sabah(?:leyin)?/],
  ["ogle", /[öo][ğg]le(?:n|nde|den|de)?(?:\s+yeme[ğg]i(?:nde|m)?)?/],
  ["aksam", /ak[şs]am(?:da|[ıi])?(?:\s+yeme[ğg]i(?:nde|m)?)?/],
];
const SUFFIX = String.raw`(?:\s+(?:olarak|için|icin))?`;

/** Metindeki öğün ifadesini bulur ve metinden çıkarır; yoksa meal null */
export function detectMeal(text: string): { meal: Meal | null; text: string } {
  let best: { meal: Meal; index: number; length: number } | null = null;
  for (const [meal, re] of PATTERNS) {
    // Kelime başında başlamalı ve kelime sonunda bitmeli ("parasal" içindeki "ara" sayılmasın)
    const m = new RegExp(String.raw`(^|[\s,;.])((?:${re.source})${SUFFIX})(?=$|[\s,;.!?])`, "iu").exec(text);
    if (m && (!best || m.index < best.index)) best = { meal, index: m.index + m[1].length, length: m[2].length };
  }
  if (!best) return { meal: null, text };
  const rest = (text.slice(0, best.index) + " " + text.slice(best.index + best.length))
    .replace(/\s+([,;.])/g, "$1")
    .replace(/^[\s,;.]+|[\s,;]+$/g, "")
    .replace(/\s{2,}/g, " ");
  return { meal: best.meal, text: rest };
}
