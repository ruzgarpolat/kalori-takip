import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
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
import Svg, { Circle } from "react-native-svg";
import { sumTotals } from "../lib/nutrition";
import type { FoodLog } from "../lib/store";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** Bilgi mesajı; web'de Alert görünmediği için tarayıcının uyarısı kullanılır */
export const notify = (title: string, message: string) =>
  Platform.OS === "web" ? window.alert(`${title}\n\n${message}`) : Alert.alert(title, message);

export function useColors() {
  const { colors, dark } = useTheme();
  // Tema renkleri _layout.tsx'te düz metin olarak verilir; ikon/SVG bileşenleri string ister
  const str = (v: unknown) => v as string;
  return {
    primary: str(colors.primary),
    background: str(colors.background),
    card: str(colors.card),
    text: str(colors.text),
    border: str(colors.border),
    muted: dark ? "#9AA29C" : "#6F746C",
    soft: dark ? "#1F2A23" : "#E6F0E8", // birincil rengin açık tonu: ikincil düğmeler, çipler
    field: dark ? "#202421" : "#F3F1EC",
    onPrimary: dark ? "#0B1A11" : "#FFFFFF", // açık yeşil üstünde koyu yazı okunur
    danger: dark ? "#FF8A65" : "#C2410C",
    protein: "#D1603D",
    carbs: "#D99A2B",
    fat: "#4F86B8",
  };
}

export function Button(props: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  icon?: IconName;
  big?: boolean;
  loading?: boolean;
  disabled?: boolean;
}) {
  const c = useColors();
  const variant = props.variant ?? "primary";
  const bg = variant === "primary" ? c.primary : variant === "danger" ? c.danger : c.soft;
  const fg = variant === "secondary" ? c.primary : variant === "primary" ? c.onPrimary : "#fff";
  const disabled = props.disabled || props.loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={props.onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.button,
        props.big && s.buttonBig,
        { backgroundColor: bg },
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {props.loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {props.icon && <Ionicons name={props.icon} size={props.big ? 22 : 18} color={fg} />}
          <Text style={[s.buttonText, props.big && s.buttonTextBig, { color: fg }]}>{props.title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Yuvarlak, sadece simgeli düğme (kamera, mikrofon…) */
export function IconButton(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.disabled }}
      onPress={props.onPress}
      disabled={props.disabled}
      hitSlop={4}
      style={({ pressed }) => [
        s.iconButton,
        { backgroundColor: props.active ? c.danger : c.soft },
        props.disabled && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Ionicons name={props.icon} size={22} color={props.active ? "#fff" : c.primary} />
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
      style={[s.input, { color: c.text, backgroundColor: c.field }, props.style]}
    />
  );
}

export function T(props: {
  children: ReactNode;
  muted?: boolean;
  size?: number;
  bold?: boolean;
  center?: boolean;
  color?: string;
}) {
  const c = useColors();
  return (
    <Text
      style={{
        color: props.color ?? (props.muted ? c.muted : c.text),
        fontSize: props.size ?? 15,
        fontWeight: props.bold ? "700" : "400",
        textAlign: props.center ? "center" : "auto",
        fontVariant: ["tabular-nums"],
      }}
    >
      {props.children}
    </Text>
  );
}

/** Küçük, büyük harfsiz bölüm başlığı */
export function Label({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ color: c.muted, fontSize: 13, fontWeight: "600" }}>{children}</Text>;
}

/** Günlük hedefe göre halka: ortada kalan (ya da aşılan) kalori */
export function CalorieRing({ eaten, goal }: { eaten: number; goal: number }) {
  const c = useColors();
  const size = 196;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const progress = goal > 0 ? Math.min(eaten / goal, 1) : 0;
  const over = eaten > goal;
  return (
    <View
      style={{ width: size, height: size, alignSelf: "center", justifyContent: "center", alignItems: "center" }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: goal, now: eaten }}
    >
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.field} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? c.danger : c.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={len * (1 - progress)}
        />
      </Svg>
      <T bold size={40} color={over ? c.danger : c.text}>{Math.abs(goal - eaten)}</T>
      <T muted size={13}>{over ? "kcal fazla" : "kcal kaldı"}</T>
    </View>
  );
}

export function Macros(props: { protein_g: number; carbs_g: number; fat_g: number }) {
  const c = useColors();
  return (
    <View style={s.macros}>
      <Macro label="Protein" value={props.protein_g} color={c.protein} />
      <Macro label="Karbonhidrat" value={props.carbs_g} color={c.carbs} />
      <Macro label="Yağ" value={props.fat_g} color={c.fat} />
    </View>
  );
}

function Macro({ label, value, color }: { label: string; value: number; color: string }) {
  const c = useColors();
  return (
    <View style={[s.macro, { backgroundColor: c.field }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
        <T muted size={12}>{label}</T>
      </View>
      <T bold size={17}>{`${value} g`}</T>
    </View>
  );
}

/** Günün kayıt listesi; silmeden önce onay sorar. */
export function LogList(props: { logs: FoodLog[]; onDelete: (id: string) => void }) {
  const c = useColors();
  if (props.logs.length === 0) return <T muted>Henüz kayıt yok.</T>;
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
    <View>
      {props.logs.map((log, i) => (
        <View key={log.id} style={[s.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <T bold>{log.name}</T>
            <T muted size={13}>
              {`${new Date(log.eaten_at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} · ${log.portion_grams} g · P ${log.protein_g} · K ${log.carbs_g} · Y ${log.fat_g}`}
            </T>
          </View>
          <T bold>{`${Math.round(log.calories)} kcal`}</T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${log.name} kaydını sil`}
            onPress={() => confirmDelete(log)}
            hitSlop={12}
            style={{ paddingLeft: 4 }}
          >
            <Ionicons name="close-circle" size={22} color={c.muted} />
          </Pressable>
        </View>
      ))}
      <View style={[s.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
        <T muted>Toplam</T>
        <View style={{ flex: 1 }} />
        <T bold>{`${totals.calories} kcal`}</T>
        <View style={{ width: 26 }} />
      </View>
    </View>
  );
}

/** Başlık çubuğundaki simge düğmesi */
export function HeaderIcon(props: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.label} onPress={props.onPress} hitSlop={10}>
      <Ionicons name={props.icon} size={24} color={c.text} />
    </Pressable>
  );
}

export const s = StyleSheet.create({
  screen: { padding: 16, gap: 14, paddingBottom: 40 },
  button: {
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonBig: { paddingVertical: 17, borderRadius: 16 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  buttonTextBig: { fontSize: 17 },
  iconButton: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 18, gap: 14 },
  input: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  macros: { flexDirection: "row", gap: 8 },
  macro: { flex: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, gap: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
});
