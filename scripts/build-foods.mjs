// Kullanım: node scripts/build-foods.mjs <USDA SR Legacy CSV klasörü>
// Veri: https://fdc.nal.usda.gov/download-datasets → "SR Legacy" (CSV). Kamu malı (CC0).
// Çıktı: src/data/foods.json ve src/data/modifiers.json (uygulama sadece bu dosyayı kullanır, internete çıkmaz)
import { writeFileSync } from "node:fs";
import { fold } from "../src/lib/parse.ts";
import { FOODS, GROUPS, MODIFIERS } from "./foods-tr.mjs";
import { loadUsda } from "./usda.mjs";

const usda = loadUsda(process.argv[2] ?? "");
if (usda.size === 0) throw new Error("USDA klasörü bulunamadı. Kullanım: node scripts/build-foods.mjs <klasör>");

const round1 = (n) => Math.round(n * 10) / 10;
const lookup = (desc) => {
  const n = usda.get(desc);
  if (!n) throw new Error(`USDA'da bulunamadı: "${desc}"`);
  return n;
};

const groupOf = (desc) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(desc));

const seen = new Set();
const out = FOODS.map(([name, aliases, source, units]) => {
  for (const key of [name, ...aliases].map((s) => s.toLocaleLowerCase("tr-TR"))) {
    if (seen.has(key)) throw new Error(`Aynı ad iki kez kullanılmış: "${key}"`);
    seen.add(key);
  }
  const recipe = typeof source === "string" ? { [source]: 100 } : source;
  const total = Object.values(recipe).reduce((a, g) => a + g, 0);
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const [desc, grams] of Object.entries(recipe)) {
    const n = lookup(desc);
    for (const k of Object.keys(sum)) sum[k] += (n[k] * grams) / total;
  }
  return {
    name,
    aliases,
    kcal: Math.round(sum.kcal),
    protein: round1(sum.protein),
    carbs: round1(sum.carbs),
    fat: round1(sum.fat),
    units,
    groups: [...new Set(Object.keys(recipe).map(groupOf).filter(Boolean))],
  };
});

writeFileSync(new URL("../src/data/foods.json", import.meta.url), JSON.stringify(out, null, 0).replaceAll("},{", "},\n{") + "\n");
console.log(`${out.length} yemek yazıldı → src/data/foods.json`);

// Sıfat başına: 100 g yemeğe eklenen besin değerleri
const modifiers = MODIFIERS.map(([word, add]) => {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const [desc, grams] of Object.entries(add)) {
    const n = lookup(desc);
    for (const k of Object.keys(sum)) sum[k] += (n[k] * grams) / 100;
  }
  // Çift sayım kontrolü ana malzemeye göre (salçalı → salça; yanındaki yağ değil)
  const group = groupOf(Object.keys(add)[0]) ?? null;
  return { word, key: fold(word), group, kcal: round1(sum.kcal), protein: round1(sum.protein), carbs: round1(sum.carbs), fat: round1(sum.fat) };
});
writeFileSync(new URL("../src/data/modifiers.json", import.meta.url), JSON.stringify(modifiers, null, 0).replaceAll("},{", "},\n{") + "\n");
console.log(`${modifiers.length} sıfat yazıldı → src/data/modifiers.json`);
