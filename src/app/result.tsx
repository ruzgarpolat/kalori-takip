import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Input, Label, Macros, T, s, useColors } from "../components/ui";
import foodsJson from "../data/foods.json";
import modifiersJson from "../data/modifiers.json";
import { scaleToGrams, sumTotals } from "../lib/nutrition";
import { defaultUnit, type Food, gramsFor, type Modifier, parseMeal, type ParsedItem, per100, searchFoods } from "../lib/parse";
import { aiParseMeal } from "../lib/ai";
import { getPendingMedia } from "../lib/pending";
import { addLogs, getApiKey, getGoal, isMeal, logsForDay, type Meal, mealAt, MEALS } from "../lib/store";

const FOODS = foodsJson as unknown as Food[]; // JSON tipi seyrek birimleri undefined olarak çıkarıyor
const MODIFIERS = modifiersJson as Modifier[];

type Row = ParsedItem & { key: number; gramsText: string; search: string };

const toRows = (items: ParsedItem[]): Row[] =>
  items.map((item, key) => ({ ...item, key, gramsText: String(item.grams), search: "" }));

/** Yemeğin (sıfatlar dahil) 100 g değerini satırdaki grama orantılar */
function nutrientsFor(r: Row) {
  if (!r.food) return { portion_grams: r.grams, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
  const p = per100(r.food, r.extras);
  return scaleToGrams({ portion_grams: 100, calories: p.kcal, protein_g: p.protein, carbs_g: p.carbs, fat_g: p.fat }, r.grams);
}

/** "Bulgur pilavı (salçalı)" */
const displayName = (r: Row) => r.food!.name + (r.extras.length ? ` (${r.extras.map((m) => m.word).join(", ")})` : "");

const unitLabel = (r: Row) =>
  r.unit === "gram" || r.unit === "kg" || !r.food ? "" : ` (${r.quantity} ${r.unit ?? defaultUnit(r.food)})`;

export default function Result() {
  const c = useColors();
  const { text = "", media: hasMedia, meal: mealParam } = useLocalSearchParams<{ text?: string; media?: string; meal?: Meal }>();
  const explicitMeal = isMeal(mealParam) ? mealParam : null; // + ile seçildi ya da metinde söylendi
  const [mealKey, setMealKey] = useState<Meal>(explicitMeal ?? mealAt(new Date()));
  const media = hasMedia === "1" ? getPendingMedia() : null;
  // Fotoğraf/seste yerleşik sistemin çözeceği metin yok; sadece varsa nota bakar
  const [rows, setRows] = useState<Row[]>(() => toRows(parseMeal(text, FOODS, MODIFIERS)));
  // "ai": yapay zekâ çözdü, "offline": yerleşik sistem, "loading": bekleniyor
  const [source, setSource] = useState<"ai" | "offline" | "loading">("loading");
  const [aiError, setAiError] = useState("");
  const [eatenToday, setEatenToday] = useState(0);
  const [goal, setGoalState] = useState(2000);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    logsForDay(new Date()).then((l) => setEatenToday(sumTotals(l).calories));
    getGoal().then(setGoalState);
    let alive = true;
    getApiKey().then(async (key) => {
      if (!key || (!text.trim() && !media)) return alive && setSource("offline");
      try {
        const { items, meal: aiMeal } = await aiParseMeal(text, key, media ?? undefined);
        if (!alive) return;
        // Yazıdaki öğünü detectMeal zaten buldu; AI'ya sadece seste güvenilir (yoksa "salata → öğle" diye tahmin ediyor)
        if (aiMeal && !explicitMeal && media?.type === "audio") setMealKey(aiMeal);
        if (items.length) {
          setRows(toRows(items));
          setSource("ai");
        } else {
          setAiError("Yapay zekâ yemek bulamadı.");
          setSource("offline");
        }
      } catch (e) {
        if (!alive) return;
        setAiError(e instanceof Error ? e.message : String(e));
        setSource("offline"); // internet yoksa / kota dolduysa yerleşik sonuç kalır
      }
    });
    return () => {
      alive = false;
    };
  }, [text]);

  const update = (key: number, fn: (r: Row) => Row) => setRows((rs) => rs.map((r) => (r.key === key ? fn(r) : r)));

  const choose = (key: number, food: Food) =>
    update(key, (r) => {
      const grams = gramsFor(food, r.unit, r.quantity);
      const alternatives = [r.food, ...r.alternatives].filter((f): f is Food => !!f && f !== food);
      const extras = r.extras.filter((m) => !(m.group && food.groups?.includes(m.group)));
      return { ...r, food, extras, grams, gramsText: String(grams), alternatives, search: "" };
    });

  const setGrams = (key: number, t: string) =>
    update(key, (r) => {
      const clean = t.replace(",", ".").replace(/[^\d.]/g, "");
      return { ...r, gramsText: clean, grams: parseFloat(clean) || 0 };
    });

  const known = rows.filter((r) => r.food && r.grams > 0);
  const meal = sumTotals(known.map(nutrientsFor));
  const remaining = goal - eatenToday - meal.calories;

  const save = async () => {
    setSaving(true);
    await addLogs(
      known.map((r) => {
        const n = nutrientsFor(r);
        return {
          name: displayName(r),
          portion_grams: r.grams,
          calories: n.calories,
          protein_g: n.protein_g,
          carbs_g: n.carbs_g,
          fat_g: n.fat_g,
        };
      }),
      mealKey,
    );
    router.dismissTo("/"); // ekleme ekranını da kapatıp ana sayfaya dön
  };

  if (source === "loading") {
    return (
      <View style={[s.screen, { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 }]}>
        <ActivityIndicator size="large" color={c.primary} />
        <T muted>Yapay zekâ hesaplıyor…</T>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      {aiError !== "" && (
        <Text style={{ color: c.danger, fontSize: 13 }}>{`Yapay zekâ kullanılamadı (${aiError}). Yerleşik sistemle hesaplandı.`}</Text>
      )}
      <Card>
        <Label>Bu öğün</Label>
        <T bold size={34}>{`${meal.calories} kcal`}</T>
        <Macros {...meal} />
        <T size={15}>
          {remaining >= 0
            ? `Bu öğünle bugün ${eatenToday + meal.calories} / ${goal} kcal. Kalan hakkın: ${remaining} kcal`
            : `Bu öğünle hedefi ${-remaining} kcal aşıyorsun (${eatenToday + meal.calories} / ${goal} kcal)`}
        </T>
      </Card>

      {rows.map((r) => {
        const n = nutrientsFor(r);
        return (
          <Card key={r.key}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <T muted size={13}>{`"${r.text}"`}</T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${r.text} satırını sil`}
                hitSlop={12}
                onPress={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              >
                <Ionicons name="trash-outline" size={20} color={c.muted} />
              </Pressable>
            </View>

            {r.food ? (
              <>
                <T bold size={17}>{displayName(r)}</T>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Input
                    style={{ width: 90 }}
                    value={r.gramsText}
                    onChangeText={(t) => setGrams(r.key, t)}
                    keyboardType="decimal-pad"
                    accessibilityLabel="Gram"
                  />
                  <T muted>{`g${unitLabel(r)}`}</T>
                  <View style={{ flex: 1 }} />
                  <T bold size={18}>{`${n.calories} kcal`}</T>
                </View>
                <T muted size={13}>
                  {`Protein ${n.protein_g} g · Karbonhidrat ${n.carbs_g} g · Yağ ${n.fat_g} g`}
                </T>
                {r.alternatives.length > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    <T muted size={13}>Bunu mu demek istedin?</T>
                    {r.alternatives.map((f) => (
                      <Chip key={f.name} label={f.name} onPress={() => choose(r.key, f)} />
                    ))}
                  </View>
                )}
              </>
            ) : (
              <>
                <T>
                  {r.alternatives.length && !r.search
                    ? "Bu yemeği tam tanıyamadım. Bunlardan biri mi? Değilse ara:"
                    : "Bu yemeği tanıyamadım. Listeden ara:"}
                </T>
                <Input
                  value={r.search}
                  onChangeText={(search) => update(r.key, (x) => ({ ...x, search }))}
                  placeholder="ör. börek"
                  accessibilityLabel="Yemek ara"
                />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {(r.search ? searchFoods(r.search, FOODS, 8) : r.alternatives).map((f) => (
                    <Chip key={f.name} label={f.name} onPress={() => choose(r.key, f)} />
                  ))}
                </View>
              </>
            )}
          </Card>
        );
      })}

      {rows.length === 0 && <T muted center>Hesaplanacak yemek kalmadı.</T>}

      <View style={{ borderLeftWidth: 3, borderLeftColor: c.primary, paddingLeft: 10 }}>
        <T size={13} muted>
          {source === "ai"
            ? "Değerler yapay zekânın (Google Gemini) tahminidir; gramı düzeltebilirsin. Tıbbi tavsiye değildir."
            : "Değerler USDA FoodData Central verisine dayalı tahminlerdir; porsiyonlar ortalamadır. Tıbbi tavsiye değildir."}
        </T>
      </View>

      <Card>
        <T bold size={15}>Hangi öğün?</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {MEALS.map((m) => (
            <Chip key={m.key} label={m.label} selected={m.key === mealKey} onPress={() => setMealKey(m.key)} />
          ))}
        </View>
      </Card>

      <Button big title="Kaydet" icon="checkmark" onPress={save} loading={saving} disabled={known.length === 0} />
      <Button title="Vazgeç" variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
    </ScrollView>
  );
}

function Chip({ label, onPress, selected }: { label: string; onPress: () => void; selected?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={{ backgroundColor: selected ? c.primary : c.soft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}
    >
      <Text style={{ color: selected ? c.onPrimary : c.primary, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
