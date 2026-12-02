// USDA SR Legacy CSV'lerini okur: açıklama → 100 g başına kcal/protein/karbonhidrat/yağ
import { readFileSync } from "node:fs";
import { join } from "node:path";

const NUTRIENTS = { 1008: "kcal", 1003: "protein", 1005: "carbs", 1004: "fat" };

function* rows(file) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  for (const line of lines.slice(1)) {
    if (!line) continue;
    // Tüm alanlar tırnaklı; içteki tırnaklar "" olarak kaçışlı.
    yield [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replaceAll('""', '"'));
  }
}

/** Map<description, {kcal, protein, carbs, fat}> */
export function loadUsda(dir) {
  const byId = new Map();
  for (const [id, , description] of rows(join(dir, "food.csv"))) byId.set(id, { description });
  for (const [, id, nutrientId, amount] of rows(join(dir, "food_nutrient.csv"))) {
    const key = NUTRIENTS[nutrientId];
    if (key && byId.has(id)) byId.get(id)[key] = Number(amount);
  }
  const byDesc = new Map();
  for (const f of byId.values()) {
    if (f.kcal == null) continue;
    byDesc.set(f.description, { kcal: f.kcal, protein: f.protein ?? 0, carbs: f.carbs ?? 0, fat: f.fat ?? 0 });
  }
  return byDesc;
}

// `node scripts/usda.mjs <usda-klasörü>` → arama için TSV döker
if (import.meta.url.endsWith(process.argv[1].replaceAll("\\", "/").split("/").pop())) {
  for (const [d, n] of loadUsda(process.argv[2])) console.log([d, n.kcal, n.protein, n.carbs, n.fat].join("\t"));
}
