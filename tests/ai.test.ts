import { test } from "node:test";
import assert from "node:assert/strict";
import { outputText, toItems } from "../src/lib/ai.ts";

test("Interactions yanıtından metin çıkar", () => {
  const res = { steps: [{ type: "thought", content: [] }, { type: "model_output", content: [{ type: "text", text: '{"items":[]}' }] }] };
  assert.equal(outputText(res), '{"items":[]}');
  assert.equal(outputText({ output_text: "x" }), "x");
});

test("AI öğeleri 100 g'a çevrilir, bozuklar atılır", () => {
  const items = toItems({
    items: [
      { text: "ton balıklı salata", name: "ton balıklı salata", grams: 250, kcal: 300, protein: 25, carbs: 10, fat: 18 },
      { text: "x", name: "Bozuk", grams: 0, kcal: 10, protein: 0, carbs: 0, fat: 0 },
    ],
  });
  assert.equal(items.length, 1);
  assert.equal(items[0].grams, 250);
  assert.equal(items[0].food!.name, "Ton balıklı salata");
  assert.equal(items[0].food!.kcal, 120);
  assert.equal(items[0].unit, "gram");
});

test("beklenmeyen yanıt hata verir", () => {
  assert.throws(() => toItems({}));
});
