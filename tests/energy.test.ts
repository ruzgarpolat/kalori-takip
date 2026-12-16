import assert from "node:assert/strict";
import { test } from "node:test";
import { bmr, dailyNeed, goalCalories, liveGoal, macroTargets, type Profile, validateProfile } from "../src/lib/energy.ts";

const erkek: Profile = { sex: "erkek", age: 30, height: 180, weight: 80, activity: "hareketsiz", goal: "koru" };
const kadin: Profile = { sex: "kadin", age: 25, height: 165, weight: 60, activity: "orta", goal: "koru" };

test("Mifflin-St Jeor bazal metabolizma", () => {
  assert.equal(bmr(erkek), 1780); // 800 + 1125 - 150 + 5
  assert.equal(bmr(kadin), 1345); // 600 + 1031.25 - 125 - 161 → 1345.25
});

test("hareket katsayısı", () => {
  assert.equal(dailyNeed(erkek), 2136); // 1780 × 1.2
  assert.equal(dailyNeed(kadin), 2085); // 1345.25 → 1345 × 1.55
});

test("hedef: ver / koru / al", () => {
  assert.equal(goalCalories({ ...erkek, goal: "koru" }), 2136);
  assert.equal(goalCalories({ ...erkek, goal: "ver" }), 1780); // 1636 < BMR → BMR
  assert.equal(goalCalories({ ...kadin, goal: "ver" }), 1585);
  assert.equal(goalCalories({ ...kadin, goal: "al" }), 2385);
});

test("form doğrulama", () => {
  assert.equal(validateProfile({ age: 30, height: 180, weight: 80 }), null);
  assert.match(validateProfile({ age: 5, height: 180, weight: 80 })!, /Yaş/);
  assert.match(validateProfile({ age: 30, height: 18, weight: 80 })!, /Boy/);
  assert.match(validateProfile({ age: 30, height: 180, weight: NaN })!, /Kilo/);
});

test("makro hedefleri kaloriyle tutarlı", () => {
  const m = macroTargets(2000);
  assert.deepEqual(m, { carbs_g: 250, protein_g: 100, fat_g: 67 });
  const kcal = m.carbs_g * 4 + m.protein_g * 4 + m.fat_g * 9;
  assert.ok(Math.abs(kcal - 2000) < 10);
});

test("günlük harekete göre hedef", () => {
  assert.equal(liveGoal(erkek, 0), 1958); // 1780 × 1.1
  assert.equal(liveGoal(erkek, 600), 2558);
  assert.equal(liveGoal({ ...erkek, goal: "ver" }, 600), 2058);
  assert.equal(liveGoal({ ...erkek, goal: "ver" }, 0), 1780); // bazalın altına inmez
});
