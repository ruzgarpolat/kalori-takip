import assert from "node:assert/strict";
import { test } from "node:test";
import { parseProduct } from "../src/lib/barcode.ts";

test("Open Food Facts ürünü", () => {
  const p = parseProduct({
    status: 1,
    product: {
      brands: "Ülker, Yıldız",
      product_name: "Çikolatalı Gofret",
      serving_quantity: "36",
      nutriments: { "energy-kcal_100g": 530.4, proteins_100g: 6.2, carbohydrates_100g: "58,5", fat_100g: 30 },
    },
  });
  assert.deepEqual(p, { name: "Ülker Çikolatalı Gofret", kcal: 530, protein: 6.2, carbs: 58.5, fat: 30, serving: 36 });
});

test("sadece kJ varsa kcal'e çevrilir", () => {
  assert.equal(parseProduct({ status: 1, product: { product_name: "Ayran", nutriments: { energy_100g: 159 } } })!.kcal, 38);
});

test("bulunamayan ya da kalorisiz ürün", () => {
  assert.equal(parseProduct({ status: 0 }), null);
  assert.equal(parseProduct({ status: 1, product: { product_name: "Su", nutriments: {} } }), null);
});
