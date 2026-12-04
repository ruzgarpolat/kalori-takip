import { Stack, useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";
import { MealInput } from "../components/MealInput";
import { T, s } from "../components/ui";
import { isMeal, MEALS } from "../lib/meal";

/** + ile açılan, belirli bir öğüne ekleme ekranı */
export default function Add() {
  const params = useLocalSearchParams<{ meal?: string }>();
  const meal = isMeal(params.meal) ? params.meal : "aksam";
  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: MEALS.find((m) => m.key === meal)!.label }} />
      <MealInput meal={meal} autoFocus />
      <T muted size={12}>Fotoğraf ve seste yazdığın metin not olarak eklenir. Bunlar için yapay zekâ anahtarı gerekir.</T>
    </ScrollView>
  );
}
