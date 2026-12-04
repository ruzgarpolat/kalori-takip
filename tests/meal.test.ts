import assert from "node:assert/strict";
import { test } from "node:test";
import { detectMeal, mealAt } from "../src/lib/meal.ts";

const at = (h: number) => new Date(2026, 0, 1, h, 30);

test("saate göre öğün", () => {
  assert.equal(mealAt(at(6)), "kahvalti");
  assert.equal(mealAt(at(11)), "kahvalti");
  assert.equal(mealAt(at(12)), "ogle");
  assert.equal(mealAt(at(15)), "ogle");
  assert.equal(mealAt(at(16)), "aksam");
  assert.equal(mealAt(at(23)), "aksam");
  assert.equal(mealAt(at(3)), "aksam");
});

test("metinden öğün tanır ve çıkarır", () => {
  assert.deepEqual(detectMeal("ara öğün olarak 1 elma"), { meal: "ara", text: "1 elma" });
  assert.deepEqual(detectMeal("2 dilim pizza akşam yemeği olarak"), { meal: "aksam", text: "2 dilim pizza" });
  assert.deepEqual(detectMeal("kahvaltıda menemen ve çay"), { meal: "kahvalti", text: "menemen ve çay" });
  assert.deepEqual(detectMeal("Öğlen tavuk şiş, pilav"), { meal: "ogle", text: "tavuk şiş, pilav" });
  assert.deepEqual(detectMeal("akşam mercimek çorbası"), { meal: "aksam", text: "mercimek çorbası" });
  assert.deepEqual(detectMeal("1 porsiyon pilav, ara öğün"), { meal: "ara", text: "1 porsiyon pilav" });
});

test("öğün yoksa metne dokunmaz", () => {
  assert.deepEqual(detectMeal("1 porsiyon pilav"), { meal: null, text: "1 porsiyon pilav" });
  assert.deepEqual(detectMeal("paralel ara sıcak"), { meal: null, text: "paralel ara sıcak" });
});
