import assert from "node:assert/strict";
import { test } from "node:test";
import foodsJson from "../src/data/foods.json" with { type: "json" };
import modifiersJson from "../src/data/modifiers.json" with { type: "json" };
import { fold, type Food, type Modifier, parseMeal, per100, searchFoods } from "../src/lib/parse.ts";

const foods = foodsJson as Food[];
const modifiers = modifiersJson as Modifier[];
const parse = (text: string) => parseMeal(text, foods, modifiers).map((i) => [i.food?.name ?? null, i.grams]);

test("örnek cümle", () => {
  assert.deepEqual(parse("1 porsiyon pilav, 1 porsiyon tavuk şiş, çeyrek avuç fındık"), [
    ["Pilav", 150],
    ["Tavuk şiş", 150],
    ["Fındık", 8],
  ]);
});

test("miktar sonda ve dolgu kelimeleri", () => {
  assert.deepEqual(parse("ıspanak yedim 1 porsiyon"), [["Ispanak yemeği", 200]]);
});

test("miktarsız yazınca 1 birim", () => {
  assert.deepEqual(parse("yumurta"), [["Haşlanmış yumurta", 50]]);
  assert.deepEqual(parse("ayran"), [["Ayran", 200]]);
});

test("sayıyla adet: birim yoksa adet tercih edilir", () => {
  assert.deepEqual(parse("2 yumurta ve 3 dilim ekmek"), [
    ["Haşlanmış yumurta", 100],
    ["Ekmek", 90],
  ]);
});

test("yarım, buçuk, ondalık ve kesir", () => {
  assert.deepEqual(parse("yarım kase yoğurt"), [["Yoğurt", 100]]);
  assert.deepEqual(parse("bir buçuk porsiyon makarna"), [["Makarna", 300]]);
  assert.deepEqual(parse("1,5 porsiyon makarna"), [["Makarna", 300]]);
  assert.deepEqual(parse("1/2 porsiyon pilav"), [["Pilav", 75]]);
});

test("gram ve kaşık birimleri", () => {
  assert.deepEqual(parse("200 gr tavuk göğsü"), [["Tavuk göğsü", 200]]);
  assert.deepEqual(parse("150g somon"), [["Somon", 150]]);
  assert.deepEqual(parse("2 yemek kaşığı bal"), [["Bal", 40]]);
  assert.deepEqual(parse("1 çay kaşığı şeker"), [["Şeker", 4]]);
});

test("yemekte olmayan birim genel değere düşer", () => {
  assert.deepEqual(parse("1 kase pilav"), [["Pilav", 200]]);
  assert.deepEqual(parse("1 kupa yoğurt"), [["Yoğurt", 250]]);
});

test("ek ve yazım hatası toleransı", () => {
  assert.deepEqual(parse("pilavı"), [["Pilav", 150]]);
  assert.deepEqual(parse("mercimek corbasi"), [["Mercimek çorbası", 250]]);
  assert.deepEqual(parse("lahmacunn"), [["Lahmacun", 130]]);
  assert.deepEqual(parse("CİĞ KÖFTE"), [["Çiğ köfte", 25]]);
});

test("birim kelimesi yemek adının içindeyse bozulmaz", () => {
  assert.deepEqual(parse("yaprak sarma"), [["Yaprak sarma", 25]]);
  assert.deepEqual(parse("3 yaprak sarma"), [["Yaprak sarma", 75]]);
});

test("tanınmayan yemek null döner", () => {
  const [item] = parseMeal("uzaylı yemeği", foods);
  assert.equal(item.food, null);
  assert.equal(item.grams, 0);
  assert.equal(item.alternatives.length, 0); // "yemeği" tek başına öneri üretmez
});

test("tanımadığı kelimeleri atlayıp en yakın yemeği seçer, alternatif sunar", () => {
  const [item] = parseMeal("annemin gözlemesi", foods);
  assert.equal(item.food?.name, "Peynirli gözleme");
  assert.ok(item.alternatives.some((f) => f.name === "Ispanaklı gözleme"));
});

test("sıfatlı yemekler: cevizli baklava, salçalı bulgur pilavı", () => {
  assert.deepEqual(parse("cevizli baklava"), [["Baklava", 30]]);
  assert.deepEqual(parse("salçalı bulgur pilavı"), [["Bulgur pilavı", 150]]);
  assert.deepEqual(parse("2 dilim cevizli kek"), [["Kek", 120]]);
});

test("virgülsüz yazılan birden fazla yemek", () => {
  assert.deepEqual(
    parse("domates çorbası 1 kase nohut yemeği 1 porsiyon  salçalı bulgur pilavı 1 porsiyon 3 adet  cevizli baklava az turşu\n"),
    [
      ["Domates çorbası", 250],
      ["Nohut yemeği", 250],
      ["Bulgur pilavı", 150],
      ["Baklava", 90],
      ["Turşu", 18],
    ],
  );
  assert.deepEqual(parse("1 porsiyon pilav 2 adet köfte"), [["Pilav", 150], ["Köfte", 50]]);
  assert.deepEqual(parse("pilav cacık"), [["Pilav", 150], ["Cacık", 200]]);
});

test("ekrandaki satır metni miktarı da içerir", () => {
  const items = parseMeal("salçalı bulgur pilavı 1 porsiyon 3 adet cevizli baklava", foods);
  assert.deepEqual(items.map((i) => i.text), ["salçalı bulgur pilavı 1 porsiyon", "3 adet cevizli baklava"]);
});

test("belirsiz isimde alternatif önerir", () => {
  const [item] = parseMeal("ıspanak", foods);
  assert.equal(item.food?.name, "Ispanak yemeği");
  assert.ok(item.alternatives.some((f) => f.name === "Haşlanmış ıspanak"));
});

test("arama", () => {
  assert.equal(searchFoods("kofte", foods)[0].name, "Köfte");
  assert.equal(fold("Çiğ Köfte İSPANAK"), "cig kofte ispanak");
});

test("sıfatlar kaloriyi artırır", () => {
  const kcal = (text: string) => {
    const [i] = parseMeal(text, foods, modifiers);
    return Math.round((per100(i.food!, i.extras).kcal * i.grams) / 100);
  };
  assert.ok(kcal("salçalı bulgur pilavı") > kcal("bulgur pilavı"));
  assert.ok(kcal("kıymalı makarna") > kcal("makarna") + 50);
  assert.ok(kcal("sucuklu yumurta") > kcal("yumurta"));
});

test("tarifte zaten olan malzeme iki kez sayılmaz", () => {
  const extras = (text: string) => parseMeal(text, foods, modifiers)[0].extras.map((m) => m.word);
  assert.deepEqual(extras("cevizli baklava"), []); // baklavada fıstık var
  assert.deepEqual(extras("salçalı kuru fasulye"), []); // tarifte salça var
  assert.deepEqual(extras("kıymalı pide"), []); // adın kendisi
  assert.deepEqual(extras("salçalı bulgur pilavı"), ["salçalı"]);
  assert.deepEqual(extras("tereyağlı peynirli omlet"), ["tereyağlı", "peynirli"]);
});
