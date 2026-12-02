export type Nutrients = {
  portion_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Değerleri yeni grama orantılar. Hep yapay zekânın verdiği ilk değerden (base) hesapla,
 * böylece art arda düzenlemelerde yuvarlama hatası birikmez.
 */
export function scaleToGrams<T extends Nutrients>(base: T, grams: number): T {
  const g = Number.isFinite(grams) && grams > 0 ? grams : 0;
  const f = base.portion_grams > 0 ? g / base.portion_grams : 0;
  return {
    ...base,
    portion_grams: g,
    calories: Math.round(base.calories * f),
    protein_g: round1(base.protein_g * f),
    carbs_g: round1(base.carbs_g * f),
    fat_g: round1(base.fat_g * f),
  };
}

export function sumTotals(items: Omit<Nutrients, "portion_grams">[]) {
  const t = items.reduce(
    (a, i) => ({
      calories: a.calories + Number(i.calories),
      protein_g: a.protein_g + Number(i.protein_g),
      carbs_g: a.carbs_g + Number(i.carbs_g),
      fat_g: a.fat_g + Number(i.fat_g),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
  return {
    calories: Math.round(t.calories),
    protein_g: round1(t.protein_g),
    carbs_g: round1(t.carbs_g),
    fat_g: round1(t.fat_g),
  };
}
