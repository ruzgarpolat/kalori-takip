import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Card, LogList, Macros, T, s } from "../components/ui";
import { sumTotals } from "../lib/nutrition";
import { deleteLog, type FoodLog, logsForDay } from "../lib/store";

const isToday = (d: Date) => d.toDateString() === new Date().toDateString();

export default function History() {
  const [day, setDay] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d;
  });
  const [logs, setLogs] = useState<FoodLog[]>([]);

  const load = useCallback(() => logsForDay(day).then(setLogs), [day]);
  useEffect(() => {
    load();
  }, [load]);

  const shift = (days: number) =>
    setDay((d) => {
      const n = new Date(d);
      n.setDate(n.getDate() + days);
      return n;
    });

  const remove = async (id: string) => {
    await deleteLog(id);
    setLogs((l) => l.filter((x) => x.id !== id));
  };

  const totals = sumTotals(logs);

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable onPress={() => shift(-1)} hitSlop={16} accessibilityRole="button" accessibilityLabel="Önceki gün">
          <T bold size={24}>◀</T>
        </Pressable>
        <T bold size={17}>
          {day.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </T>
        <Pressable
          onPress={() => shift(1)}
          disabled={isToday(day)}
          hitSlop={16}
          accessibilityRole="button"
          accessibilityLabel="Sonraki gün"
          style={{ opacity: isToday(day) ? 0.3 : 1 }}
        >
          <T bold size={24}>▶</T>
        </Pressable>
      </View>

      <Card>
        <T bold size={24}>{`${totals.calories} kcal`}</T>
        <Macros {...totals} />
      </Card>

      <Card>
        <LogList logs={logs} onDelete={remove} />
      </Card>
    </ScrollView>
  );
}
