import assert from "node:assert/strict";
import { test } from "node:test";
import { energyBalance, nutritionWeek, weekBounds } from "../src/lib/report.ts";

const log = (iso: string, calories: number, protein_g = 0) =>
  ({ id: iso, eaten_at: iso, name: "", portion_grams: 100, calories, protein_g, carbs_g: 0, fat_g: 0 }) as const;

test("hafta sınırları", () => {
  const now = new Date(2026, 11, 17, 12); // perşembe
  const { start, end } = weekBounds(-1, now);
  assert.equal(start.getDate(), 7);
  assert.equal(end.getDate(), 14);
});

test("beslenme ortalaması sadece kayıt girilen günlerden", () => {
  const w = nutritionWeek(
    [log("2026-12-08T08:00:00", 500, 20), log("2026-12-08T13:00:00", 1500, 60), log("2026-12-09T13:00:00", 2400, 100)],
    2000,
  );
  assert.deepEqual(w, { daysLogged: 2, avgKcal: 2200, avgProtein: 90, daysOver: 1 });
});

test("enerji dengesi", () => {
  assert.deepEqual(energyBalance(2000, 1800, 400), { perDay: -380, kgPerWeek: -0.3 });
});
