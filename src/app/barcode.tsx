import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Button, Card, Input, T, s, useColors } from "../components/ui";
import { fetchProduct, type Product } from "../lib/barcode";
import { addLogs, isMeal, type Meal, mealAt, MEALS } from "../lib/store";

type State = { kind: "scan" } | { kind: "loading" } | { kind: "found"; product: Product } | { kind: "missing"; code: string } | { kind: "error"; message: string };

/** Paketli ürün: barkodu okut, gramı yaz, kaydet */
export default function Barcode() {
  const c = useColors();
  const params = useLocalSearchParams<{ meal?: string }>();
  const [perm, requestPerm] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: "scan" });
  const [gramsText, setGramsText] = useState("100");
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : mealAt(new Date()));
  const [saving, setSaving] = useState(false);

  const scanned = async (code: string) => {
    if (state.kind !== "scan") return; // kamera aynı barkodu art arda bildirir
    setState({ kind: "loading" });
    try {
      const product = await fetchProduct(code);
      if (!product) return setState({ kind: "missing", code });
      setGramsText(String(product.serving ?? 100));
      setState({ kind: "found", product });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  if (!perm) return <View style={{ flex: 1 }} />;
  if (!perm.granted) {
    return (
      <View style={[s.screen, { flex: 1, justifyContent: "center" }]}>
        <T muted>Barkod okumak için kamera izni gerekiyor.</T>
        <Button title="Kameraya izin ver" onPress={requestPerm} />
      </View>
    );
  }

  if (state.kind === "scan" || state.kind === "loading") {
    return (
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"] }}
          onBarcodeScanned={state.kind === "scan" ? (r) => scanned(r.data) : undefined}
        />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 48, alignItems: "center", gap: 8 }}>
          {state.kind === "loading" ? <ActivityIndicator color="#fff" /> : <T color="#fff">Barkodu çerçeveye getir</T>}
        </View>
      </View>
    );
  }

  const again = () => setState({ kind: "scan" });

  if (state.kind !== "found") {
    return (
      <View style={[s.screen, { flex: 1, justifyContent: "center" }]}>
        <T bold size={17}>{state.kind === "missing" ? "Ürün bulunamadı" : "Bir sorun oldu"}</T>
        <T muted>
          {state.kind === "missing"
            ? `${state.code} numaralı ürün veritabanında yok ya da kalori bilgisi eksik. Ne yediğini yazarak ekleyebilirsin.`
            : state.message}
        </T>
        <Button title="Tekrar tara" onPress={again} />
        <Button title="Yazarak ekle" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const p = state.product;
  const grams = parseFloat(gramsText.replace(",", ".")) || 0;
  const f = grams / 100;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const item = { name: p.name, portion_grams: grams, calories: Math.round(p.kcal * f), protein_g: r1(p.protein * f), carbs_g: r1(p.carbs * f), fat_g: r1(p.fat * f) };

  const save = async () => {
    setSaving(true);
    await addLogs([item], meal);
    router.dismissTo("/");
  };

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 4 }}>
        <T bold size={22}>{p.name}</T>
        <T muted size={13}>{`100 g: ${p.kcal} kcal · P ${p.protein} · K ${p.carbs} · Y ${p.fat}`}</T>
      </View>

      <Card>
        <T muted size={13}>Ne kadar yedin? (gram)</T>
        <Input value={gramsText} onChangeText={setGramsText} keyboardType="decimal-pad" accessibilityLabel="Gram" />
        {p.serving != null && <T muted size={12}>{`Paketteki porsiyon ${p.serving} g`}</T>}
        <T size={28}>{`${item.calories} kcal`}</T>
        <T muted size={13}>{`Protein ${item.protein_g} g · Karbonhidrat ${item.carbs_g} g · Yağ ${item.fat_g} g`}</T>
      </Card>

      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {MEALS.map((m) => {
          const on = m.key === meal;
          return (
            <Pressable
              key={m.key}
              onPress={() => setMeal(m.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={{ backgroundColor: on ? c.primary : c.soft, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}
            >
              <T size={13} color={on ? c.onPrimary : c.secondary}>{m.label}</T>
            </Pressable>
          );
        })}
      </View>

      <Button title="Kaydet" big loading={saving} disabled={grams <= 0} onPress={save} />
      <Button title="Başka ürün tara" variant="secondary" onPress={again} />
      <T muted size={12}>Değerler Open Food Facts topluluk veritabanından gelir. Paketteki etiketle farklıysa gramı ona göre ayarla.</T>
    </ScrollView>
  );
}
