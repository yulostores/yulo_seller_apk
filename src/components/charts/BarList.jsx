import { View } from "react-native";

import Text from "../ui/Text";
import { Empty } from "../Feedback";
import { MAGNITUDE } from "./palette";

/** Parts of a whole: one bar per part, value and share at the end (gender, age bands). */
export function BarList({ items, sort = false, label }) {
  const rows = sort ? [...items].sort((a, b) => b.value - a.value) : items;
  const total = rows.reduce((n, r) => n + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (total === 0) return <Empty>No customers in this period yet.</Empty>;
  return (
    <View accessibilityLabel={label} className="gap-3">
      {rows.map((r) => (
        <View key={r.key} className="flex-row items-center gap-3" accessible accessibilityLabel={`${r.label}: ${r.value}`}>
          <Text className="w-20 text-muted-foreground" numberOfLines={1}>{r.label}</Text>
          <View className="h-3 flex-1 overflow-hidden rounded-r bg-secondary">
            <View style={{ width: `${(r.value / max) * 100}%`, backgroundColor: MAGNITUDE }} className="h-full rounded-r" />
          </View>
          <Text className="w-[72px] text-right">
            {r.value.toLocaleString("en-IN")} <Text className="text-xs text-muted-foreground">({Math.round((r.value / total) * 100)}%)</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}
