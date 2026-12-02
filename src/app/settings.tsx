import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Button, Card, Input, T, s, useColors } from "../components/ui";
import { ACTIVITY, bmr, dailyNeed, GOALS, goalCalories, type Profile, validateProfile } from "../lib/energy";
import { getApiKey, getGoal, getProfile, saveProfile, setApiKey, setGoal } from "../lib/store";

const num = (t: string) => parseFloat(t.replace(",", "."));

export default function Settings() {
  const [sex, setSex] = useState<Profile["sex"]>("erkek");
  const [age, setAge] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [activity, setActivity] = useState<Profile["activity"]>("az");
  const [goal, setGoalChoice] = useState<Profile["goal"]>("koru");
  const [manualGoal, setManualGoal] = useState("");
  const [apiKey, setApiKeyText] = useState("");
  const [keySaved, setKeySaved] = useState(false);

  useEffect(() => {
    getProfile().then((p) => {
      if (!p) return;
      setSex(p.sex);
      setAge(String(p.age));
      setHeight(String(p.height));
      setWeight(String(p.weight));
      setActivity(p.activity);
      setGoalChoice(p.goal);
    });
    getGoal().then((g) => setManualGoal(String(g)));
    getApiKey().then(setApiKeyText);
  }, []);

  const profile: Profile = { sex, age: num(age), height: num(height), weight: num(weight), activity, goal };
  const error = validateProfile(profile);

  const save = async () => {
    if (error) return Alert.alert("Eksik veya hatalı bilgi", error);
    await saveProfile(profile);
    setManualGoal(String(goalCalories(profile)));
    if (router.canGoBack()) router.back();
  };

  const saveManual = async () => {
    const value = parseInt(manualGoal, 10);
    if (!(value >= 800 && value <= 10000)) return Alert.alert("Geçersiz hedef", "Hedef 800 ile 10000 kcal arasında olmalı.");
    await setGoal(value);
    Alert.alert("Kaydedildi", "Günlük hedefin elle ayarlandı.");
  };

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Card>
        <T bold size={17}>Bilgilerin</T>
        <T muted size={13}>Günlük kalori ihtiyacın bunlardan hesaplanır. Bilgiler sadece bu telefonda kalır.</T>
        <Options
          value={sex}
          onChange={setSex}
          options={[
            ["erkek", "Erkek"],
            ["kadin", "Kadın"],
          ]}
        />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Field label="Yaş" value={age} onChange={setAge} />
          <Field label="Boy (cm)" value={height} onChange={setHeight} />
          <Field label="Kilo (kg)" value={weight} onChange={setWeight} />
        </View>

        <T bold>Hareket düzeyin</T>
        <Options
          vertical
          value={activity}
          onChange={setActivity}
          options={Object.entries(ACTIVITY).map(([k, v]) => [k as Profile["activity"], v.label])}
        />

        <T bold>Hedefin</T>
        <Options
          value={goal}
          onChange={setGoalChoice}
          options={Object.entries(GOALS).map(([k, v]) => [k as Profile["goal"], v.label])}
        />

        {!error && (
          <View style={{ gap: 4 }}>
            <T>{`Bazal metabolizman: ${bmr(profile)} kcal`}</T>
            <T>{`Günlük ihtiyacın: ${dailyNeed(profile)} kcal`}</T>
            <T bold size={17}>{`Günlük hedefin: ${goalCalories(profile)} kcal`}</T>
          </View>
        )}
        <Button title="Kaydet ve Hedefi Ayarla" onPress={save} disabled={!!error} />
      </Card>

      <Card>
        <T bold size={17}>Hedefi elle ayarla</T>
        <Input
          value={manualGoal}
          onChangeText={(t) => setManualGoal(t.replace(/\D/g, ""))}
          keyboardType="number-pad"
          accessibilityLabel="Günlük kalori hedefi"
        />
        <Button title="Elle Kaydet" variant="secondary" onPress={saveManual} />
      </Card>

      <Card>
        <T bold size={17}>Yapay zekâ ile anlama (ücretsiz)</T>
        <T muted size={13}>
          Google Gemini anahtarı girersen yazdıkların yapay zekâyla çözümlenir ("ton balıklı salata", "tereyağlı pilav"
          gibi her şeyi anlar). Anahtarı aistudio.google.com/apikey adresinden ücretsiz alabilirsin. Ücretsiz katmanda
          yazdığın öğün metinleri Google'a gider ve Google tarafından ürün geliştirmede kullanılabilir. Boş bırakırsan
          internetsiz yerleşik sistem kullanılır.
        </T>
        <Input
          value={apiKey}
          onChangeText={(t) => {
            setApiKeyText(t.trim());
            setKeySaved(false);
          }}
          placeholder="Gemini API anahtarı"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          accessibilityLabel="Gemini API anahtarı"
        />
        <Button
          title={keySaved ? "Kaydedildi ✓" : "Anahtarı Kaydet"}
          variant="secondary"
          onPress={async () => {
            await setApiKey(apiKey);
            setKeySaved(true);
          }}
        />
      </Card>

      <T muted size={13}>
        Hesap Mifflin-St Jeor formülüyle yapılır; kilo verirken hedef bazal metabolizmanın altına inmez. Tıbbi tavsiye
        değildir. Besin değerleri: USDA FoodData Central (SR Legacy). Kayıtların sadece bu telefonda saklanır.
      </T>
    </ScrollView>
  );
}

function Field(props: { label: string; value: string; onChange: (t: string) => void }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <T muted size={13}>{props.label}</T>
      <Input
        value={props.value}
        onChangeText={(t) => props.onChange(t.replace(/[^\d.,]/g, ""))}
        keyboardType="decimal-pad"
        accessibilityLabel={props.label}
      />
    </View>
  );
}

function Options<K extends string>(props: {
  value: K;
  onChange: (k: K) => void;
  options: [K, string][];
  vertical?: boolean;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: props.vertical ? "column" : "row", gap: 6, flexWrap: "wrap" }}>
      {props.options.map(([k, label]) => {
        const selected = k === props.value;
        return (
          <Pressable
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => props.onChange(k)}
            style={{
              borderWidth: 1.5,
              borderColor: selected ? c.primary : c.border,
              backgroundColor: selected ? c.primary : "transparent",
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            <Text style={{ color: selected ? "#fff" : c.text, fontSize: 14 }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
