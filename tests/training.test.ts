import assert from "node:assert/strict";
import { test } from "node:test";
import { coachNotes, dedupe, parseZones, sportOf, weeklyMinutes, weekStart, type Workout, zoneShare } from "../src/lib/training.ts";

const now = new Date(2026, 11, 17, 12); // perşembe
const w = (daysAgo: number, sport: Workout["sport"], minutes: number, km: number | null = null): Workout => ({
  id: String(Math.random()),
  sport,
  title: "",
  start: new Date(+now - daysAgo * 86400_000).toISOString(),
  minutes,
  km,
  kcal: null,
  avgHr: null,
});

test("tür eşleme", () => {
  assert.deepEqual(sportOf(56), ["run", "Koşu"]);
  assert.equal(sportOf(8)[0], "bike");
  assert.equal(sportOf(70)[0], "strength");
  assert.equal(sportOf(999)[0], "other");
});

test("hafta pazartesi başlar", () => {
  assert.equal(weekStart(now).getDay(), 1);
  assert.equal(weekStart(now).getDate(), 14);
});

test("haftalık dakika", () => {
  const weeks = weeklyMinutes([w(0, "run", 40), w(1, "bike", 60), w(7, "run", 30), w(100, "run", 30)], now);
  assert.equal(weeks.length, 8);
  assert.equal(weeks[7].run, 40);
  assert.equal(weeks[7].bike, 60);
  assert.equal(weeks[7].total, 100);
  assert.equal(weeks[6].run, 30);
});

test("koç: 3 hafta artış ve güç hatırlatması", () => {
  const ws = [w(24, "run", 60, 10), w(17, "run", 70, 12), w(10, "run", 80, 15), w(10, "strength", 50)]; // son 3 tam hafta
  const n = coachNotes(ws, now);
  assert.match(n[0], /3 haftadır artıyor \(10 → 12 → 15 km\)/);
  assert.match(n[1], /10 gün önce/);
});

test("koç: boş geçmiş ve uzun ara", () => {
  assert.match(coachNotes([], now)[0], /kaydettiğinde/);
  assert.ok(coachNotes([w(6, "strength", 40)], now).some((x) => /6 gündür/.test(x)));
});

test("aynı antrenmanın kopyası ayıklanır, verisi zengin olan kalır", () => {
  const samsung = { ...w(1, "run", 45, null), id: "s", avgHr: 150 };
  const strava = { ...w(1, "run", 46, 8.1), id: "v", start: new Date(+new Date(samsung.start) + 60_000).toISOString(), avgHr: 150 };
  const other = { ...w(3, "bike", 60), id: "b" };
  const out = dedupe([samsung, strava, other]);
  assert.deepEqual(out.map((x) => x.id), ["v", "b"]);
});

test("Zone Koçu notundan zone'lar okunur, Strava ikizine taşınır", () => {
  assert.deepEqual(parseZones("zones:0,60,1200,300,0,0"), [0, 60, 1200, 300, 0, 0]);
  assert.equal(parseZones("Sabah koşusu"), null);
  assert.equal(parseZones("zones:0,0,0,0,0,0"), null);
  const t = "2026-12-16T07:00:00Z";
  const strava = { id: "s", sport: "run" as const, title: "Koşu", start: t, minutes: 30, km: 5, kcal: 300, avgHr: 150 };
  const zk = { id: "z", sport: "run" as const, title: "Zone Koçu · Serbest", start: t, minutes: 29, km: 4.9, kcal: null, avgHr: 149, zones: [0, 0, 1200, 540, 0, 0] };
  const [kept] = dedupe([zk, strava]);
  assert.equal(kept.id, "s");
  assert.deepEqual(kept.zones, zk.zones);
  const share = zoneShare([kept], 0, Infinity)!;
  assert.equal(Math.round(share.easy * 100), 69);
});
