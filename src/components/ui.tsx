import { useTheme } from "expo-router";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import type { FoodLog } from "../lib/store";
import { sumTotals } from "../lib/nutrition";

export function useColors() {
  const { colors, dark } = useTheme();
  return { ...colors, muted: dark ? "#9ca3af" : "#6b7280", danger: "#dc2626" };
}

export function Button(props: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  big?: boolean;
  loading?: boolean;
  disabled?: boolean;
}) {
  const c = useColors();
  const variant = props.variant ?? "primary";
  const bg = variant === "primary" ? c.primary : "transparent";
  const fg = variant === "primary" ? "#fff" : variant === "danger" ? c.danger : c.primary;
  const disabled = props.disabled || props.loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.button,
        props.big && s.buttonBig,
        { backgroundColor: bg, borderColor: variant === "primary" ? bg : fg },
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      {props.loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[s.buttonText, props.big && s.buttonTextBig, { color: fg }]}>{props.title}</Text>
      )}
    </Pressable>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[s.card, { backgroundColor: c.card, borderColor: c.border }]}>{children}</View>;
}

export function Input(props: TextInputProps) {
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.muted}
      {...props}
      style={[s.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }, props.style]}
    />
  );
}

export function T(props: { children: ReactNode; muted?: boolean; size?: number; bold?: boolean; center?: boolean }) {
  const c = useColors();
  return (
    <Text
      style={{
        color: props.muted ? c.muted : c.text,
        fontSize: props.size ?? 15,
        fontWeight: props.bold ? "700" : "400",
        textAlign: props.center ? "center" : "auto",
      }}
    >
      {props.children}
    </Text>
  );
}

export function Macros(props: { protein_g: number; carbs_g: number; fat_g: number }) {
  return (
    <View style={s.macros}>
      <Macro label="Protein" value={props.protein_g} />
      <Macro label="Karbonhidrat" value={props.carbs_g} />
      <Macro label="Yağ" value={props.fat_g} />
    </View>
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return (
    <View style={s.macro}>
      <T bold size={17}>{`${value} g`}</T>
      <T muted size={13}>{label}</T>
    </View>
  );
}

/** Günün kayıt listesi; silmeden önce onay sorar. */
export function LogList(props: { logs: FoodLog[]; onDelete: (id: string) => void }) {
  const c = useColors();
  if (props.logs.length === 0) return <T muted center>Bu gün için kayıt yok.</T>;
  const totals = sumTotals(props.logs);
  const confirmDelete = (log: FoodLog) =>
    // Web'de Alert butonları çalışmaz; tarayıcının kendi onay kutusu kullanılır
    Platform.OS === "web"
      ? window.confirm(`"${log.name}" silinsin mi?`) && props.onDelete(log.id)
      : Alert.alert("Kaydı sil", `"${log.name}" silinsin mi?`, [
      { text: "Vazgeç", style: "cancel" },
      { text: "Sil", style: "destructive", onPress: () => props.onDelete(log.id) },
    ]);
  return (
    <View style={{ gap: 8 }}>
      {props.logs.map((log) => (
        <View key={log.id} style={[s.row, { borderColor: c.border }]}>
          <View style={{ flex: 1 }}>
            <T bold>{log.name}</T>
            <T muted size={13}>
              {`${new Date(log.eaten_at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} · ${log.portion_grams} g · P ${log.protein_g} / K ${log.carbs_g} / Y ${log.fat_g}`}
            </T>
          </View>
          <T bold>{`${Math.round(log.calories)} kcal`}</T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${log.name} kaydını sil`}
            onPress={() => confirmDelete(log)}
            hitSlop={12}
            style={{ paddingLeft: 12 }}
          >
            <Text style={{ color: c.danger, fontSize: 18 }}>✕</Text>
          </Pressable>
        </View>
      ))}
      <T muted size={13}>{`Toplam: ${totals.calories} kcal`}</T>
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { padding: 16, gap: 16 },
  button: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  buttonBig: { paddingVertical: 20, borderRadius: 16 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  buttonTextBig: { fontSize: 19 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  macros: { flexDirection: "row", justifyContent: "space-between" },
  macro: { alignItems: "center", flex: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
