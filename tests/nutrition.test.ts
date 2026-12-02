import assert from "node:assert/strict";
import { test } from "node:test";
import { scaleToGrams, sumTotals } from "../src/lib/nutrition.ts";

const pilav = { name: "Pilav", portion_grams: 200, calories: 260, protein_g: 4.8, carbs_g: 56, fat_g: 2.5 };

test("gram iki katına çıkınca değerler iki katına çıkar", () => {
  const r = scaleToGrams(pilav, 400);
  assert.deepEqual(r, { name: "Pilav", portion_grams: 400, calories: 520, protein_g: 9.6, carbs_g: 112, fat_g: 5 });
});

test("yarı porsiyon ve yuvarlama", () => {
  const r = scaleToGrams(pilav, 150);
  assert.equal(r.calories, 195);
  assert.equal(r.protein_g, 3.6);
  assert.equal(r.fat_g, 1.9); // 1.875 → 1.9
});

test("0, boş veya geçersiz gram her şeyi sıfırlar ama orijinal korunur", () => {
  for (const g of [0, NaN, -50]) {
    const r = scaleToGrams(pilav, g);
    assert.equal(r.portion_grams, 0);
    assert.equal(r.calories, 0);
  }
  assert.equal(scaleToGrams(pilav, 200).calories, 260); // base'den tekrar hesaplanabilir
});

test("base gramı 0 ise bölme hatası olmaz", () => {
  const r = scaleToGrams({ ...pilav, portion_grams: 0 }, 100);
  assert.equal(r.calories, 0);
});

test("toplamlar", () => {
  const t = sumTotals([pilav, { calories: 150, protein_g: 9.1, carbs_g: 20, fat_g: 3.3 }]);
  assert.deepEqual(t, { calories: 410, protein_g: 13.9, carbs_g: 76, fat_g: 5.8 });
});
